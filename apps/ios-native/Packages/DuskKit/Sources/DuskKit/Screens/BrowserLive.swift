import Foundation

/// Who drives the bot's browser right now, from this view's side (`liveControl` in the web client).
public enum Controller: Sendable, Hashable { case you, agent, anotherViewer, unclaimed }

public struct BrowserTab: Sendable, Hashable, Identifiable {
  public var tabId: String
  public var title: String
  public var url: String
  public var active: Bool
  public var id: String { tabId }
}

/// What the live view hears, always on the main actor.
public enum BrowserLiveEvent: Sendable {
  case connected(Bool)
  /// A whole JPEG and the page size it shows in css px. Call `ack(_:)` once it is on screen.
  case frame(seq: Int64, jpeg: Data, viewport: Extent)
  case viewport(Extent)
  case control(Controller)
  case tabs([BrowserTab])
  case url(String)
  case clipboard(String)
  /// A problem worth a line on screen; `asleep` is the cloud going to sleep.
  case notice(String)
  /// The view is gone for good (retries ran out or it was refused); the server's words when it gave any. `canRetry`
  /// is false when the place has no browser to show, so another try cannot help.
  case gone(String?, canRetry: Bool)
}

/// A bot's built-in browser as the v1 live view serves it (protocol.md 2.15): `GET /api/bots/:id/browser/live` (named
/// server-sent events, base64 JPEG frames that each wait for an ack) and one `POST /api/bots/:id/browser/action` per
/// action. Rides the place's own client, so a relayed place works the same. Input goes one request at a time in order,
/// consecutive moves and wheel turns merge, and what queues behind a request goes in the next one as a batch. A dropped
/// view reconnects after 1, 2, 4, 8 and 15 s, never replaying input, and asks for the hold its last view had.
@MainActor
public final class BrowserLive {
  public static let reconnectDelays: [Duration] = [.seconds(1), .seconds(2), .seconds(4), .seconds(8), .seconds(15)]
  static let charLimit = 4096

  public private(set) var viewerId = ""
  public private(set) var controller: Controller = .unclaimed

  private let client: APIClient
  private let botId: String
  private let size: Extent
  private let onEvent: @MainActor (BrowserLiveEvent) -> Void

  private var resume = ""
  private var loop: Task<Void, Never>?
  private var generation = 0
  private var attempts = 0
  private var stopped = true
  private var errorDrop: Drop?
  private var viewport: Extent?
  private var inputBatch = 1
  /// The take this view asked for came back: input may go before the control event says so.
  private var granted = false
  private var queue = InputQueue()
  private var draining: Task<Void, Never>?

  struct Drop: Sendable {
    var retryable: Bool
    var reason: String?
    /// The place answered the request with an error status, rather than the stream breaking.
    var answered = false
  }

  public init(client: APIClient, botId: String, size: Extent = Extent(1280, 800), onEvent: @escaping @MainActor (BrowserLiveEvent) -> Void) {
    self.client = client
    self.botId = botId
    self.size = size
    self.onEvent = onEvent
  }

  public func start() {
    stopped = false
    attempts = 0
    generation += 1
    let turn = generation
    loop?.cancel()
    loop = Task { await run(turn) }
  }

  public func stop() {
    stopped = true
    generation += 1
    loop?.cancel()
    loop = nil
    if !viewerId.isEmpty { resume = viewerId }
    viewerId = ""
    granted = false
    queue.removeAll()
  }

  /// A fresh try after the view was given up: the retries start over.
  public func reconnect() {
    stop()
    start()
  }

  private func run(_ turn: Int) async {
    while !Task.isCancelled && turn == generation {
      errorDrop = nil
      var query = [URLQueryItem(name: "width", value: String(Int(size.width))), URLQueryItem(name: "height", value: String(Int(size.height)))]
      if !resume.isEmpty { query.insert(URLQueryItem(name: "resume", value: resume), at: 0) }
      let path: String
      do throws(DuskError) { path = "/api/bots/\(try pathId(botId))/browser/live" } catch {
        onEvent(.gone(nil, canRetry: true))
        return
      }
      let outcome = await Self.read(client: client, path: path, query: query) { [weak self] event in
        await self?.handle(event, turn) ?? false
      }
      guard turn == generation, !Task.isCancelled else { return }
      let drop = errorDrop ?? outcome
      if drop.answered, drop.retryable, attempts == 0, let missing = await Self.browserMissing(client: client) {
        guard turn == generation, !Task.isCancelled else { return }
        stopped = true
        onEvent(.gone(missing, canRetry: false))
        return
      }
      guard turn == generation, !Task.isCancelled else { return }
      let wasConnected = !viewerId.isEmpty
      if wasConnected { resume = viewerId }
      viewerId = ""
      granted = false
      queue.removeAll()
      if wasConnected { onEvent(.connected(false)) }
      let delay = drop.retryable && attempts < Self.reconnectDelays.count ? Self.reconnectDelays[attempts] : nil
      attempts += 1
      guard let delay else {
        stopped = true
        onEvent(.gone(drop.reason, canRetry: true))
        return
      }
      try? await Task.sleep(for: delay)
    }
  }

  /// Why the place has no browser to show, as the web client tells it from the place's `browserEngine`; nil when it
  /// has one (or the config did not answer), so a refused view is a passing failure worth retrying.
  static func browserMissing(client: APIClient) async -> String? {
    guard let config = try? await client.config(), let engine = config["browserEngine"], engine["kind"]?.stringValue == "unavailable" else {
      return nil
    }
    if engine["installable"].isTruthy { return "The browser isn't set up yet. Open this bot's screen on your computer to install it." }
    return engine["reason"]?.stringValue ?? "The browser isn't available here."
  }

  /// One parsed event off the stream. Frames arrive with their bytes already decoded.
  enum Incoming: Sendable {
    case event(type: String, data: JSONObject)
    case frame(seq: Int64, jpeg: Data, image: (width: Int, height: Int)?, device: (width: Int, height: Int)?)
  }

  /// Opens the stream and reads it off the main actor until it ends, `deliver` says stop, or the task is cancelled.
  @concurrent
  static func read(client: APIClient, path: String, query: [URLQueryItem], deliver: @Sendable (Incoming) async -> Bool) async -> Drop {
    do throws(DuskError) {
      var request = try client.urlRequest(APIRequest("GET", path, query: query, timeout: 3600))
      request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
      let (response, body) = try await client.open(request)
      if !(200..<300).contains(response.statusCode) {
        var answer = Data()
        do { for try await chunk in body where answer.count < 8192 { answer.append(chunk) } } catch {}
        try APIClient.check(response, body: answer)
      }
      var parser = SSEParser()
      var pending = Data()
      do {
        for try await chunk in body {
          let scanned = pending.count
          pending.append(chunk)
          var from = pending.startIndex + scanned
          while let newline = pending[from...].firstIndex(of: 0x0A) {
            var line = pending[pending.startIndex..<newline]
            if line.last == 0x0D { line = line.dropLast() }
            let text = String(decoding: line, as: UTF8.self)
            pending.removeSubrange(pending.startIndex...newline)
            from = pending.startIndex
            guard let event = parser.feed(text[...]), let incoming = parse(event) else { continue }
            if !(await deliver(incoming)) { return Drop(retryable: false, reason: nil) }
          }
        }
      } catch {
        throw APIClient.map(error)
      }
      return Drop(retryable: true, reason: nil)
    } catch {
      if case .http(let status, _, let message) = error { return Drop(retryable: status >= 500, reason: message ?? error.userMessage, answered: true) }
      if error == .unauthorized || error == .gone { return Drop(retryable: false, reason: error.userMessage) }
      return Drop(retryable: error != .cancelled, reason: nil)
    }
  }

  nonisolated static func parse(_ event: SSEEvent) -> Incoming? {
    guard let object = try? JSONDecoder().decode(JSONObject.self, from: Data(event.data.utf8)) else { return nil }
    let type = event.event ?? "message"
    guard type == "frame" else { return .event(type: type, data: object) }
    guard let seq = int64(object["seq"]), let b64 = object["data"]?.stringValue, let jpeg = Data(base64Encoded: b64) else { return nil }
    let meta = object["metadata"]
    let device = meta?["deviceWidth"]?.intValue.flatMap { w in meta?["deviceHeight"]?.intValue.map { (w, $0) } }
    return .frame(seq: seq, jpeg: jpeg, image: ScreenGeometry.jpegSize(jpeg), device: device)
  }

  nonisolated private static func int64(_ value: JSONValue?) -> Int64? {
    if let number = value?.doubleValue { return Int64(number) }
    return value?.stringValue.flatMap { Int64($0) }
  }

  /// Returns false to drop the stream (an `error` event).
  private func handle(_ incoming: Incoming, _ turn: Int) -> Bool {
    guard turn == generation else { return false }
    switch incoming {
    case .frame(let seq, let jpeg, let image, let device):
      guard !viewerId.isEmpty else { return true }
      let shown: Extent
      if let image, let device {
        shown = ScreenGeometry.browserFrameSize(imageWidth: image.width, imageHeight: image.height, width: device.width, height: device.height)
      } else {
        shown = viewport ?? image.map { Extent(Double($0.width), Double($0.height)) } ?? size
      }
      if shown != viewport {
        viewport = shown
        onEvent(.viewport(shown))
      }
      onEvent(.frame(seq: seq, jpeg: jpeg, viewport: shown))
    case .event(let type, let data):
      switch type {
      case "ready":
        guard let id = data["viewerId"]?.stringValue else { return true }
        viewerId = id
        resume = ""
        granted = false
        inputBatch = min(64, max(1, data["inputBatch"]?.intValue ?? 1))
        onEvent(.connected(true))
        take()
      case "heartbeat":
        attempts = 0
      case "status":
        let w = data["viewportWidth"]?.intValue ?? 0, h = data["viewportHeight"]?.intValue ?? 0
        if viewport == nil, w > 0, h > 0 {
          viewport = Extent(Double(w), Double(h))
          onEvent(.viewport(Extent(Double(w), Double(h))))
        }
      case "control":
        let next: Controller = data["owned"].isTruthy ? (data["controlling"].isTruthy ? .you : .agent) : (data["held"].isTruthy ? .anotherViewer : .unclaimed)
        if next != .you { granted = false }
        controller = next
        onEvent(.control(next))
      case "tabs":
        let tabs = (data["tabs"]?.arrayValue ?? []).compactMap { tab -> BrowserTab? in
          guard let id = tab["tabId"]?.stringValue else { return nil }
          return BrowserTab(tabId: id, title: tab["title"]?.stringValue ?? "", url: tab["url"]?.stringValue ?? "", active: tab["active"].isTruthy)
        }
        onEvent(.tabs(tabs))
      case "url":
        if let url = data["url"]?.stringValue { onEvent(.url(url)) }
      case "clipboard":
        if let text = data["text"]?.stringValue { onEvent(.clipboard(text)) }
      case "error":
        if data["asleep"].isTruthy { onEvent(.notice("asleep")) }
        let message = data["message"]?.stringValue
        if let message { onEvent(.notice(message)) }
        errorDrop = Drop(retryable: data["retryable"].isTruthy, reason: message)
        return false
      default:
        break
      }
    }
    return true
  }

  // MARK: actions

  /// The frame is on screen: the server may send the next one.
  public func ack(_ seq: Int64) {
    let to = viewerId
    guard !to.isEmpty else { return }
    Task { try? await post(["type": .string("ack"), "seq": .number(Double(seq))], to: to) }
  }

  public func take() {
    let to = viewerId
    guard !to.isEmpty else { return }
    Task {
      do throws(DuskError) {
        try await post(["type": .string("take")], to: to)
        granted = true
        drain()
      } catch {
        onEvent(.notice(error.userMessage))
      }
    }
  }

  /// Hands the browser back to the bot; what was typed goes first.
  public func release() async {
    let to = viewerId
    guard !to.isEmpty else { return }
    await draining?.value
    try? await post(["type": .string("release")], to: to)
  }

  /// A toolbar action (navigate, reload, back, forward, tab-new, tab-select, copy); false with no open view.
  @discardableResult
  public func command(_ body: JSONObject) -> Bool {
    let to = viewerId
    guard !to.isEmpty else { return false }
    Task {
      do throws(DuskError) { try await post(body, to: to) } catch { onEvent(.notice(error.userMessage)) }
    }
    return true
  }

  public var mayInput: Bool { !viewerId.isEmpty && (granted || controller == .you) }

  /// Queues remote input; false when this view does not hold the browser.
  @discardableResult
  public func input(_ event: RemoteEvent) -> Bool { enqueue(Self.body(event)) }

  @discardableResult
  public func text(_ text: String) -> Bool {
    var ok = true
    var rest = Substring(text)
    while !rest.isEmpty {
      let part = rest.prefix(Self.charLimit)
      rest = rest.dropFirst(part.count)
      ok = enqueue(["type": .string("input_keyboard"), "eventType": .string("char"), "text": .string(String(part))]) && ok
    }
    return ok
  }

  /// A key that is not text: Backspace (8), Tab (9), Enter (13), Escape (27) and the arrows (37 to 40).
  @discardableResult
  public func key(_ key: String, code: String, keyCode: Int, text: String? = nil) -> Bool {
    var down: JSONObject = ["type": .string("input_keyboard"), "eventType": .string("keyDown"), "key": .string(key), "code": .string(code),
                            "windowsVirtualKeyCode": .number(Double(keyCode)), "modifiers": .number(0)]
    if let text { down["text"] = .string(text) }
    let sent = enqueue(down)
    enqueue(["type": .string("input_keyboard"), "eventType": .string("keyUp"), "key": .string(key), "code": .string(code),
             "windowsVirtualKeyCode": .number(Double(keyCode)), "modifiers": .number(0)])
    return sent
  }

  @discardableResult
  private func enqueue(_ body: JSONObject) -> Bool {
    guard mayInput else { return false }
    queue.push(body)
    drain()
    return true
  }

  private func drain() {
    guard draining == nil else { return }
    draining = Task {
      var failedBefore = false
      while !viewerId.isEmpty, !queue.isEmpty {
        let to = viewerId
        let taken = queue.take(limit: inputBatch)
        let body: JSONObject = taken.count == 1 ? taken[0] : ["type": .string("input_batch"), "events": .array(taken.map(JSONValue.object))]
        do throws(DuskError) {
          try await post(body, to: to)
          failedBefore = false
        } catch {
          if failedBefore { queue.removeAll() } else { queue.dropAllButReleases() }
          failedBefore = true
          onEvent(.notice(error.userMessage))
        }
      }
      draining = nil
    }
  }

  private func post(_ body: JSONObject, to viewer: String) async throws(DuskError) {
    var full = body
    full["viewerId"] = .string(viewer)
    var request = APIRequest.json("POST", "/api/bots/\(try pathId(botId))/browser/action", full)
    request.timeout = 120
    _ = try await client.data(request)
  }

  nonisolated static func body(_ event: RemoteEvent) -> JSONObject {
    switch event {
    case .mouse(let type, let x, let y, let button, let clickCount):
      ["type": .string("input_mouse"), "eventType": .string(type), "x": .number(x.clamped(0, 8192)), "y": .number(y.clamped(0, 8192)),
       "button": .string(button), "clickCount": .number(Double(min(3, max(0, clickCount)))), "modifiers": .number(0)]
    case .wheel(let x, let y, let dx, let dy):
      ["type": .string("input_mouse"), "eventType": .string("mouseWheel"), "x": .number(x.clamped(0, 8192)), "y": .number(y.clamped(0, 8192)),
       "button": .string("none"), "deltaX": .number(dx.clamped(-10_000, 10_000)), "deltaY": .number(dy.clamped(-10_000, 10_000)), "modifiers": .number(0)]
    }
  }
}

/// The order-keeping, move-merging input queue behind one request at a time.
struct InputQueue: Sendable {
  static let limit = 32
  static let batchBytes = 24_000

  private(set) var items: [JSONObject] = []

  var isEmpty: Bool { items.isEmpty }
  mutating func removeAll() { items.removeAll() }

  static func movement(_ b: JSONObject) -> Bool {
    b["type"]?.stringValue == "input_mouse" && ["mouseMoved", "mouseWheel"].contains(b["eventType"]?.stringValue ?? "")
  }

  static func releases(_ b: JSONObject) -> Bool {
    (b["type"]?.stringValue == "input_mouse" && b["eventType"]?.stringValue == "mouseReleased")
      || (b["type"]?.stringValue == "input_keyboard" && b["eventType"]?.stringValue == "keyUp")
  }

  mutating func push(_ body: JSONObject) {
    if let last = items.last, Self.movement(body), last["eventType"] == body["eventType"], last["button"] == body["button"] {
      if body["eventType"]?.stringValue == "mouseWheel" {
        var merged = body
        merged["deltaX"] = .number((last["deltaX"]?.doubleValue ?? 0) + (body["deltaX"]?.doubleValue ?? 0))
        merged["deltaY"] = .number((last["deltaY"]?.doubleValue ?? 0) + (body["deltaY"]?.doubleValue ?? 0))
        items[items.count - 1] = merged
      } else {
        items[items.count - 1] = body
      }
      return
    }
    if items.count >= Self.limit {
      if Self.movement(body) { return }
      if let at = items.firstIndex(where: Self.movement) { items.remove(at: at) }
    }
    items.append(body)
  }

  mutating func take(limit: Int) -> [JSONObject] {
    var taken = [items.removeFirst()]
    var bytes = Self.size(taken[0])
    while taken.count < limit, let next = items.first {
      let size = Self.size(next)
      if bytes + size > Self.batchBytes { break }
      bytes += size
      taken.append(items.removeFirst())
    }
    return taken
  }

  /// After a failed request: what is still queued is stale, but a button or key must not stay down on the remote.
  mutating func dropAllButReleases() { items.removeAll { !Self.releases($0) } }

  private static func size(_ body: JSONObject) -> Int { (try? JSONEncoder().encode(body).count) ?? 0 }
}
