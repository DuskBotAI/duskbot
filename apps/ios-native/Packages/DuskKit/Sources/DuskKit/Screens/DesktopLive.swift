import CoreGraphics
import Foundation

/// A drawn desktop frame; CGImage is immutable once made.
public struct DesktopFrame: @unchecked Sendable {
  public let image: CGImage
  public let size: Extent
}

public enum DesktopPhase: Sendable, Hashable { case finding, starting, connecting, live }

/// What the whole-computer view hears, always on the main actor.
public enum DesktopLiveEvent: Sendable {
  case phase(DesktopPhase)
  case connected(Bool)
  /// A whole update. Call `ack()` once it is on screen.
  case frame(DesktopFrame)
  case control(Controller)
  case clipboard(String)
  case notice(String)
  /// The view is gone for good (retries ran out or it was refused); the server's words when it gave any.
  case gone(String?)
}

/// Names and paths of the desktop proxy (shared/desktop-viewer.ts).
public enum DesktopTargets {
  public static func vps(_ botId: String) -> String { "vps/\(botId)" }

  /// A Local VM's proxy name from its target key (`shared`, `bot:<sha256>` or `pool:<seat>`).
  public static func local(_ targetKey: String) -> String {
    guard let colon = targetKey.firstIndex(of: ":") else { return "local/" + targetKey }
    return "local/" + targetKey.replacingCharacters(in: colon...colon, with: "-")
  }

  public static func valid(_ target: String) -> Bool {
    target.wholeMatch(of: /local\/(?:shared|bot-[a-f0-9]{64}|pool-\d+)|vps\/[\w-]+/) != nil
  }

  /// Shared and pool desktops have other users a bot's hold cannot keep out: the phone may only watch them.
  public static func shared(_ target: String) -> Bool { target == "local/shared" || target.hasPrefix("local/pool-") }

  /// The proxy's query: a VPS asks the server to answer the desktop's handshake; a Local VM held through `leaseId` is
  /// bound to that hold (and only then may name the conversation).
  public static func query(_ target: String, botId: String, threadId: String?, leaseId: String?, socket: Bool) -> [URLQueryItem] {
    var items: [URLQueryItem] = []
    if target.hasPrefix("vps/") {
      if let threadId { items.append(URLQueryItem(name: "threadId", value: threadId)) }
      if socket { items.append(URLQueryItem(name: "rfb", value: "server")) }
    } else if let leaseId, !shared(target) {
      items.append(URLQueryItem(name: "botId", value: botId))
      if let threadId { items.append(URLQueryItem(name: "threadId", value: threadId)) }
      items.append(URLQueryItem(name: "controlLeaseId", value: leaseId))
    }
    return items
  }

  public static func viewerPath(_ target: String) -> String { "/api/desktop-viewer/\(target)" }
  public static func socketPath(_ target: String) -> String { "/api/desktop-viewer/\(target)/websockify" }

  /// The socket address for an http(s) request: the same place over ws(s).
  public static func socketURL(_ request: URLRequest) -> URLRequest {
    var request = request
    if var components = request.url.flatMap({ URLComponents(url: $0, resolvingAgainstBaseURL: false) }) {
      components.scheme = components.scheme == "http" ? "ws" : "wss"
      request.url = components.url
    }
    return request
  }
}

/// The RFB stream's own place off the main actor: bytes in, what to send and the drawn frames out.
actor RfbPipe {
  private let client: RfbClient
  init(password: String?) { client = RfbClient(password: password) }

  struct Heard: Sendable {
    var outputs: [RfbOutput]
    var frame: DesktopFrame?
  }

  func feed(_ data: Data) -> Heard {
    let outputs = client.feed(data)
    var frame: DesktopFrame?
    if outputs.contains(.update), let image = client.framebuffer.image() {
      frame = DesktopFrame(image: image, size: Extent(Double(client.framebuffer.width), Double(client.framebuffer.height)))
    }
    return Heard(outputs: outputs, frame: frame)
  }

  func requestUpdate() -> Data? { client.requestUpdate() }
  var size: (Int, Int) { (client.framebuffer.width, client.framebuffer.height) }
  var ready: Bool { client.ready }
}

/// A bot's whole desktop (its VPS or its Local VM) through the place's desktop proxy: finds the screen, holds the
/// computer with a control lease checked every 20 s, fetches the VNC password and streams RFB over a WebSocket. Input
/// goes only while this view holds the computer. A dropped socket reconnects after 1, 2, 4, 8 and 15 s with the same
/// hold. A relayed place has no WebSocket, so it is refused up front.
@MainActor
public final class DesktopLive {
  public nonisolated static let reconnectDelays: [Duration] = [.seconds(1), .seconds(2), .seconds(4), .seconds(8), .seconds(15)]
  nonisolated static let relayed = "The whole computer needs a direct connection to your computer. Connect on the same network, then try again."
  nonisolated static let asleep = "This computer is asleep. Wake it from the chat, then try again."
  nonisolated static let notUsed = "This conversation isn't using a computer right now."
  nonisolated static let sharedOnly = "This computer is shared, so you can only watch it from your phone."
  nonisolated static let someoneElse = "Someone else is using this computer right now."
  nonisolated static let takeFailed = "Couldn't take control."
  nonisolated static let ownerOnly = "Only the owner's phone can use this computer."

  public private(set) var controller: Controller = .unclaimed
  public private(set) var target: String?
  public private(set) var clipboard: String?

  private let client: APIClient
  private let botId: String
  private let threadId: String?
  private let computer: String?
  private let onEvent: @MainActor (DesktopLiveEvent) -> Void
  var heartbeat: Duration = .seconds(20)
  var startingPoll: Duration = .seconds(2)

  private var leaseId: String?
  private var socket: URLSessionWebSocketTask?
  private var pipe: RfbPipe?
  private var pointer = RfbPointer()
  private var generation = 0
  private var attempts = 0
  private var stopped = true
  private var opening: Task<Void, Never>?
  private var heartbeatTask: Task<Void, Never>?
  private var reading: Task<Void, Never>?
  private var live = false

  public init(client: APIClient, botId: String, threadId: String?, computer: String?, onEvent: @escaping @MainActor (DesktopLiveEvent) -> Void) {
    self.client = client
    self.botId = botId
    self.threadId = threadId
    self.computer = computer
    self.onEvent = onEvent
  }

  public func start() {
    stopped = false
    attempts = 0
    generation += 1
    let turn = generation
    opening = Task { await open(turn) }
  }

  /// Closes the stream and lets go of a hold this view took, without waiting for the answer.
  public func stop() {
    stopped = true
    generation += 1
    opening?.cancel()
    heartbeatTask?.cancel()
    closeSocket()
    if let lease = leaseId {
      leaseId = nil
      let client = client, botId = botId
      Task.detached { _ = try? await Self.control(client, botId: botId, action: "release", lease: lease) }
    }
  }

  public func reconnect() {
    stop()
    start()
  }

  private func closeSocket() {
    reading?.cancel()
    reading = nil
    socket?.cancel(with: .normalClosure, reason: nil)
    socket = nil
    pipe = nil
    live = false
  }

  private func open(_ turn: Int) async {
    if client.isRelay { return gone(Self.relayed) }
    onEvent(.phase(.finding))
    do throws(DuskError) {
      guard let found = try await find(turn), turn == generation else { return }
      target = found
      if DesktopTargets.shared(found) {
        setController(.anotherViewer)
      } else if leaseId == nil {
        // a hold that is not given still leaves the picture to watch
        do throws(DuskError) { _ = try await takeLease(turn) } catch { onEvent(.notice(Self.words(error) ?? Self.takeFailed)) }
      }
      guard turn == generation else { return }
      try await connect(turn)
    } catch {
      guard turn == generation, error != .cancelled else { return }
      gone(Self.words(error))
    }
  }

  private var threadQuery: [URLQueryItem] { threadId.map { [URLQueryItem(name: "threadId", value: $0)] } ?? [] }

  /// The desktop's proxy name, or nil once `.gone` has said why there is none.
  private func find(_ turn: Int) async throws(DuskError) -> String? {
    if computer == "vm" { return try await local() }
    for _ in 0..<40 {
      let answer = try await client.decode(JSONObject.self, APIRequest("GET", "/api/bots/\(try pathId(botId))/computer", query: threadQuery))
      let surface = answer["surface"]?.stringValue, state = answer["state"]?.stringValue
      if surface == "vm" { return try await local() }
      if let surface, surface != "cloud" { gone(Self.notUsed); return nil }
      if state == "ready" { return DesktopTargets.vps(botId) }
      guard state == "starting" else { gone(answer["problem"]?.stringValue ?? Self.asleep); return nil }
      onEvent(.phase(.starting))
      try? await Task.sleep(for: startingPoll)
      guard turn == generation, !Task.isCancelled else { return nil }
    }
    gone(Self.asleep)
    return nil
  }

  private func local() async throws(DuskError) -> String? {
    let answer = try await client.decode(JSONObject.self, APIRequest("GET", "/api/bots/\(try pathId(botId))/local-computer", query: threadQuery))
    guard answer["ready"]?.boolValue == true, let key = answer["target_key"]?.stringValue else {
      gone(answer["problem"]?.stringValue ?? Self.asleep)
      return nil
    }
    let found = DesktopTargets.local(key)
    guard DesktopTargets.valid(found) else { gone(Self.asleep); return nil }
    return found
  }

  nonisolated static func control(_ client: APIClient, botId: String, action: String, lease: String) async throws(DuskError) -> (held: Bool, owned: Bool) {
    let answer = try await client.decode(JSONObject.self, .json("POST", "/api/bots/\(try pathId(botId))/computer/control",
                                                                ["action": .string(action), "controlLeaseId": .string(lease)]))
    return (answer["held"]?.boolValue == true, answer["owned"]?.boolValue == true)
  }

  private func takeLease(_ turn: Int) async throws(DuskError) -> Bool {
    let id = Self.newLeaseId()
    let answer = try await Self.control(client, botId: botId, action: "take", lease: id)
    if answer.owned {
      guard !stopped, turn == generation, leaseId == nil else {
        let client = client, botId = botId
        Task.detached { _ = try? await Self.control(client, botId: botId, action: "release", lease: id) }
        return false
      }
      leaseId = id
      startHeartbeat()
      setController(.you)
      return true
    }
    setController(answer.held ? .anotherViewer : .unclaimed)
    return false
  }

  private func startHeartbeat() {
    heartbeatTask?.cancel()
    heartbeatTask = Task {
      while !Task.isCancelled {
        try? await Task.sleep(for: heartbeat)
        guard !Task.isCancelled, let id = leaseId else { return }
        guard let answer = try? await Self.control(client, botId: botId, action: "check", lease: id) else { continue }
        if !answer.owned {
          if leaseId == id { leaseId = nil }
          setController(answer.held ? .anotherViewer : .unclaimed)
          return
        }
      }
    }
  }

  private func setController(_ next: Controller) {
    controller = next
    onEvent(.control(next))
  }

  /// Takes control: on a shared desktop the server's refusal comes back as a notice instead.
  public func take() {
    guard let at = target, !stopped, leaseId == nil else { return }
    if DesktopTargets.shared(at) { return onEvent(.notice(Self.sharedOnly)) }
    let turn = generation
    Task {
      do throws(DuskError) {
        guard try await takeLease(turn) else {
          if !stopped, leaseId == nil { onEvent(.notice(controller == .anotherViewer ? Self.someoneElse : Self.takeFailed)) }
          return
        }
        // a Local VM's picture is bound to the hold: the socket opens again under it
        if !at.hasPrefix("vps/") {
          closeSocket()
          attempts = 0
          onEvent(.connected(false))
          try await connect(turn)
        }
      } catch {
        onEvent(.notice(Self.words(error) ?? Self.takeFailed))
      }
    }
  }

  /// Hands the computer back to the bot; the picture stays.
  public func release() async {
    heartbeatTask?.cancel()
    guard let id = leaseId else { return }
    leaseId = nil
    _ = try? await Self.control(client, botId: botId, action: "release", lease: id)
    setController(.unclaimed)
  }

  private func password(_ at: String) async throws(DuskError) -> String? {
    if at.hasPrefix("vps/") {
      var join = APIRequest.json("POST", "/api/bots/\(try pathId(botId))/computer/join", [:])
      join.query = [URLQueryItem(name: "viewer", value: "proxy")] + threadQuery
      let joined = try await client.decode(JSONObject.self, join)
      if let viewer = joined["viewer"], !viewer.isNull { return viewer["password"]?.stringValue }
    }
    let query = DesktopTargets.query(at, botId: botId, threadId: threadId, leaseId: leaseId, socket: false)
    return try await client.decode(JSONObject.self, APIRequest("GET", DesktopTargets.viewerPath(at), query: query))["password"]?.stringValue
  }

  private func connect(_ turn: Int) async throws(DuskError) {
    guard let at = target, DesktopTargets.valid(at) else { return }
    onEvent(.phase(.connecting))
    let secret = try await password(at)
    guard turn == generation, !stopped else { return }
    let query = DesktopTargets.query(at, botId: botId, threadId: threadId, leaseId: leaseId, socket: true)
    let request = DesktopTargets.socketURL(try client.urlRequest(APIRequest("GET", DesktopTargets.socketPath(at), query: query, timeout: 30)))
    let task = client.session.webSocketTask(with: request)
    task.maximumMessageSize = 64 * 1024 * 1024
    let pipe = RfbPipe(password: secret)
    socket = task
    self.pipe = pipe
    pointer.reset()
    task.resume()
    reading = Task { await read(task, pipe: pipe, turn: turn) }
  }

  private func read(_ task: URLSessionWebSocketTask, pipe: RfbPipe, turn: Int) async {
    while !Task.isCancelled {
      let message: URLSessionWebSocketTask.Message
      do {
        message = try await task.receive()
      } catch {
        guard socket === task, turn == generation else { return }
        return dropped(nil, retryable: true)
      }
      guard socket === task else { return }
      let bytes: Data = switch message {
      case .data(let data): data
      case .string(let text): Data(text.utf8)
      @unknown default: Data()
      }
      let heard = await pipe.feed(bytes)
      guard socket === task else { return }
      for output in heard.outputs {
        switch output {
        case .send(let data): task.send(.data(data)) { _ in }
        case .ready:
          attempts = 0
          live = true
          onEvent(.connected(true))
          onEvent(.phase(.live))
        case .resize, .update: break
        case .clipboard(let text):
          clipboard = text
          onEvent(.clipboard(text))
        case .failure(let reason):
          closeSocket()
          stopped = true
          onEvent(.connected(false))
          return gone(reason)
        }
      }
      if let frame = heard.frame { onEvent(.frame(frame)) }
    }
  }

  private func dropped(_ reason: String?, retryable: Bool) {
    let wasLive = live
    closeSocket()
    guard !stopped else { return }
    if wasLive { onEvent(.connected(false)) }
    guard retryable, attempts < Self.reconnectDelays.count else {
      stopped = true
      return gone(reason)
    }
    let delay = Self.reconnectDelays[attempts]
    attempts += 1
    let turn = generation
    Task {
      try? await Task.sleep(for: delay)
      guard !stopped, turn == generation else { return }
      do throws(DuskError) { try await connect(turn) } catch { dropped(Self.words(error), retryable: error.isTransient) }
    }
  }

  private func gone(_ reason: String?) {
    heartbeatTask?.cancel()
    onEvent(.gone(reason))
  }

  /// The frame is on screen: the desktop may send the next change.
  public func ack() {
    guard let pipe, let task = socket else { return }
    Task {
      guard let request = await pipe.requestUpdate(), socket === task else { return }
      task.send(.data(request)) { _ in }
    }
  }

  public var mayInput: Bool { socket != nil && live && controller == .you }

  /// Sends pointer input; false when this view does not hold the computer.
  @discardableResult
  public func input(_ event: RemoteEvent, size: Extent) -> Bool {
    guard mayInput, let task = socket else { return false }
    for data in pointer.encode(event, width: Int(size.width), height: Int(size.height)) { task.send(.data(data)) { _ in } }
    return true
  }

  /// Types `text` key by key: each character pressed and let go.
  @discardableResult
  public func text(_ text: String) -> Bool {
    guard mayInput, let task = socket else { return false }
    for scalar in text.unicodeScalars {
      let keysym = Keysyms.forScalar(scalar)
      task.send(.data(RfbMessages.key(down: true, keysym: keysym))) { _ in }
      task.send(.data(RfbMessages.key(down: false, keysym: keysym))) { _ in }
    }
    return true
  }

  /// One key that is not text (a `Keysyms` value), pressed and let go.
  @discardableResult
  public func key(_ keysym: UInt32) -> Bool {
    guard mayInput, let task = socket else { return false }
    task.send(.data(RfbMessages.key(down: true, keysym: keysym))) { _ in }
    task.send(.data(RfbMessages.key(down: false, keysym: keysym))) { _ in }
    return true
  }

  /// Puts phone text on the desktop's clipboard (ClientCutText, Latin-1).
  public func paste(_ text: String) {
    guard mayInput, let task = socket else { return }
    task.send(.data(RfbMessages.cutText(text))) { _ in }
  }

  nonisolated static func newLeaseId() -> String {
    (0..<18).map { _ in String(format: "%02x", UInt8.random(in: 0...255)) }.joined()
  }

  /// The server's own sentence from a refusal; a 403 is a phone without owner rights.
  nonisolated static func words(_ error: DuskError) -> String? {
    switch error {
    case .http(403, _, _): return ownerOnly
    case .http(_, _, let message?): return message.trimmingCharacters(in: .whitespaces).isEmpty ? nil : message
    default: return nil
    }
  }
}

extension WireBot {
  /// Whether the bot may run on a whole desktop the phone can watch: its VPS or its Local VM.
  public var hasDesktop: Bool { ["cloud", "vm", "auto"].contains(computerPlace) }
}
