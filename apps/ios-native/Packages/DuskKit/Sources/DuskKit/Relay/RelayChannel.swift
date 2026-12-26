import CryptoKit
import Foundation

extension DuskError {
  /// The relay no longer has this channel at its home node: the phone was removed there, only pairing again helps.
  public static let relayGone = DuskError.http(status: 404, code: "relay_gone", message: "relay channel gone")

  /// True for `relayGone`.
  public var isRelayGone: Bool { self == .relayGone }
}

/// A place's answer that came through the relay.
public struct RelayResponse: Sendable {
  public var status: Int
  public var headers: [String: String]
  /// The body, chunk by chunk; it finishes when the place's `end` frame lands. Stop iterating to cancel the request.
  public var body: AsyncThrowingStream<Data, any Error>
}

/// An end-to-end sealed HTTP tunnel to a place through the link service (protocol.md 3.2; src/mobile/transport/relay.ts
/// `open`). The relay sees only ciphertext; every request still carries the place session's bearer inside its sealed
/// `req` frame. One per channel; `close()` when the route is dropped.
public actor RelayChannel {
  /// Limits the TypeScript client keeps (relay.ts).
  public struct Timing: Sendable {
    /// A request with no `head` this long after its last sent chunk fails.
    public var headTimeout: Duration = .seconds(15)
    /// A run with nothing in flight this long stops reading.
    public var idle: Duration = .seconds(60)
    public var postTimeout: TimeInterval = 15
    public var readTimeout: TimeInterval = 40
    public init() {}
  }

  public nonisolated let root: URL
  public nonisolated let channel: String
  nonisolated let token: String
  nonisolated let key: SymmetricKey
  nonisolated let session: URLSession
  nonisolated let clock: RelayClock
  nonisolated let frameGuard: FrameGuard
  nonisolated let timing: Timing

  private var node: URL
  private var known: [URL] = []
  private var lastLocate: ContinuousClock.Instant?
  private var locating = false
  private var link: Link?
  private var linkCount = 0
  private var pending: [String: Pending] = [:]
  private var closed = false
  private var gone = false
  private var agentSince: Double?
  private var idleTask: Task<Void, Never>?

  private final class Link {
    let id: Int
    let epoch = RelayChannel.randomId()
    var seq = 0
    var outbox: [(frames: [RelayFrame], done: CheckedContinuation<Void, any Error>)] = []
    var posting = false
    var pollTask: Task<Void, Never>?
    var aborted = false
    init(id: Int) { self.id = id }
  }

  private final class Pending {
    let linkId: Int
    let at: Double
    let method: String
    var head: CheckedContinuation<RelayResponse, any Error>?
    var control: CheckedContinuation<RelayFrame, any Error>?
    var body: AsyncThrowingStream<Data, any Error>.Continuation?
    var stream: AsyncThrowingStream<Data, any Error>?
    var headed = false
    var empty = false
    var timer: Task<Void, Never>?
    init(linkId: Int, at: Double, method: String) {
      self.linkId = linkId
      self.at = at
      self.method = method
    }
  }

  /// `base`: the link service origin the pairing named; `key`: the channel's 32-byte AES key.
  public init(base: URL, channel: String, token: String, key: SymmetricKey, session: URLSession = .dusk, clock: RelayClock = RelayClock(), frameGuard: FrameGuard? = nil, timing: Timing = Timing()) throws(DuskError) {
    guard let scheme = base.scheme?.lowercased(), scheme == "https" || scheme == "http", let host = base.host(),
          base.path.isEmpty || base.path == "/", base.query == nil, base.user == nil,
          channel.wholeMatch(of: /[a-z2-7]{10}/) != nil, key.bitCount == 256 else { throw .invalidInput("invalid relay route") }
    if scheme == "http" && !cleartextAllowed(host: host) { throw .invalidInput("plain http to \(host) is not allowed") }
    var components = URLComponents()
    components.scheme = scheme
    components.host = host
    components.port = base.port
    guard let origin = components.url else { throw .invalidInput("invalid relay route") }
    root = origin
    node = origin
    self.channel = channel
    self.token = token
    self.key = key
    self.session = session
    self.clock = clock
    self.frameGuard = frameGuard ?? FrameGuard(now: { [clock] in clock.now })
    self.timing = timing
    // learn the other nodes while the one it was given answers: once that node is down it is too late to ask it
    Task { await self.relocate() }
  }

  /// The channel of a place this phone paired with: its device channel key comes from the saved relay keys.
  public init(route: RelayRoute, secrets: RelaySecrets, session: URLSession = .dusk) throws(DuskError) {
    guard let agentPub = route.agentPub, let base = URL(string: route.base) else { throw .invalidInput("relay route without agent key") }
    let key = try LinkCrypto.deviceChannelKey(priv: secrets.priv, agentPub: agentPub, channel: route.channel)
    try self.init(base: base, channel: route.channel, token: secrets.token, key: key, session: session)
  }

  static func randomId() -> String {
    let alphabet = Array("abcdefghijklmnopqrstuvwxyz234567")
    return String(LinkCrypto.randomBytes(12).map { alphabet[Int($0 & 31)] })
  }

  private var route: String { "\(node.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/")))/v1/channels/\(channel)" }

  // MARK: requests

  /// Sends one HTTP request to the place through the tunnel and returns its head once the place answers.
  public func request(_ method: String, _ path: String, headers: [String: String] = [:], body: Data? = nil) async throws(DuskError) -> RelayResponse {
    if gone { throw .relayGone }
    if closed { throw .network(code: -999, description: "relay closed") }
    guard path.hasPrefix("/"), !path.hasPrefix("//") else { throw .invalidInput("invalid relay path") }
    let r = Self.randomId()
    let on = currentLink()
    let entry = Pending(linkId: on.id, at: clock.now, method: method)
    var continuation: AsyncThrowingStream<Data, any Error>.Continuation!
    entry.stream = AsyncThrowingStream(bufferingPolicy: .unbounded) { continuation = $0 }
    entry.body = continuation
    continuation.onTermination = { [weak self] reason in
      guard case .cancelled = reason else { return }
      Task { await self?.abandon(r) }
    }
    pending[r] = entry
    idleTask?.cancel()
    startPolling(on)
    var lowered: [String: String] = [:]
    for (name, value) in headers { lowered[name.lowercased()] = value }
    let chunks = body.map { stride(from: 0, to: $0.count, by: 128 * 1024).map { start in body![start..<min(start + 128 * 1024, body!.count)] } } ?? []
    do {
      return try await withTaskCancellationHandler {
        try await withCheckedThrowingContinuation { (head: CheckedContinuation<RelayResponse, any Error>) in
          entry.head = head
          armTimer(r)
          Task { await self.send(r, on: on, method: method, path: path, headers: lowered, chunks: chunks) }
        }
      } onCancel: {
        Task { await self.cancel(r, DuskError.cancelled) }
      }
    } catch {
      throw APIClient.map(error)
    }
  }

  /// One sealed control op to the place's link agent (`ctl`) and its answer.
  public func control(_ op: String, data: JSONValue) async throws(DuskError) -> RelayFrame {
    if gone { throw .relayGone }
    if closed { throw .network(code: -999, description: "relay closed") }
    let r = Self.randomId()
    let on = currentLink()
    let entry = Pending(linkId: on.id, at: clock.now, method: "CTL")
    pending[r] = entry
    idleTask?.cancel()
    startPolling(on)
    do {
      return try await withCheckedThrowingContinuation { (answer: CheckedContinuation<RelayFrame, any Error>) in
        entry.control = answer
        armTimer(r)
        Task {
          do { try await self.post(on, [RelayFrame(t: "ctl", r: r, op: op, data: data)]) } catch { self.fail(r, error) }
        }
      }
    } catch {
      throw APIClient.map(error)
    }
  }

  /// Stops every request and the polling; the channel cannot be used again.
  public func close() {
    closed = true
    idleTask?.cancel()
    if let link { drop(link, DuskError.network(code: -999, description: "relay closed")) }
  }

  private func send(_ r: String, on: Link, method: String, path: String, headers: [String: String], chunks: [Data]) async {
    do {
      try await post(on, [RelayFrame(t: "req", r: r, method: method, path: path, headers: headers, end: chunks.isEmpty)])
      for (index, chunk) in chunks.enumerated() {
        guard pending[r] != nil else { return }
        try await post(on, [RelayFrame(t: "body", r: r, end: index == chunks.count - 1, d: chunk.base64URLEncoded)])
        if pending[r]?.headed == false { armTimer(r) }
      }
    } catch {
      fail(r, error)
    }
  }

  private func armTimer(_ r: String) {
    guard let entry = pending[r] else { return }
    entry.timer?.cancel()
    let wait = timing.headTimeout
    entry.timer = Task { [weak self] in
      try? await Task.sleep(for: wait)
      guard !Task.isCancelled else { return }
      await self?.timedOut(r)
    }
  }

  private func timedOut(_ r: String) {
    guard pending[r] != nil else { return }
    Task { await relocate() }
    cancel(r, DuskError.network(code: -1001, description: "relay request timed out"))
  }

  /// The caller gave up: fail it here and tell the place to stop.
  private func cancel(_ r: String, _ error: any Error) {
    guard let entry = pending[r] else { return }
    fail(r, error)
    if let on = link, on.id == entry.linkId { Task { try? await self.post(on, [RelayFrame(t: "cancel", r: r)]) } }
  }

  /// The body's reader stopped before the end.
  private func abandon(_ r: String) {
    guard let entry = pending[r] else { return }
    finish(r)
    if let on = link, on.id == entry.linkId { Task { try? await self.post(on, [RelayFrame(t: "cancel", r: r)]) } }
  }

  private func finish(_ r: String) {
    guard let entry = pending.removeValue(forKey: r) else { return }
    entry.timer?.cancel()
    settled()
  }

  private func fail(_ r: String, _ error: any Error) {
    guard let entry = pending[r] else { return }
    finish(r)
    let mapped = APIClient.map(error)
    entry.head?.resume(throwing: mapped)
    entry.head = nil
    entry.control?.resume(throwing: mapped)
    entry.control = nil
    entry.body?.finish(throwing: mapped)
  }

  private func settled() {
    guard pending.isEmpty, let on = link else { return }
    idleTask?.cancel()
    let idle = timing.idle, id = on.id
    idleTask = Task { [weak self] in
      try? await Task.sleep(for: idle)
      guard !Task.isCancelled else { return }
      await self?.stopIdle(id)
    }
  }

  private func stopIdle(_ id: Int) {
    guard pending.isEmpty, let on = link, on.id == id else { return }
    link = nil
    on.aborted = true
    on.pollTask?.cancel()
  }

  // MARK: link runs

  private func currentLink() -> Link {
    if let link { return link }
    linkCount += 1
    let fresh = Link(id: linkCount)
    link = fresh
    return fresh
  }

  private func drop(_ broken: Link, _ error: any Error) {
    if link === broken { link = nil }
    broken.aborted = true
    broken.pollTask?.cancel()
    let waiting = broken.outbox
    broken.outbox = []
    for item in waiting { item.done.resume(throwing: error) }
    for (r, entry) in pending where entry.linkId == broken.id { fail(r, error) }
  }

  /// Queues frames on the run's next POST (≤ 64 frames, ≤ 1 MiB of body text each) and returns once they are posted.
  private func post(_ on: Link, _ frames: [RelayFrame]) async throws {
    if on.aborted { throw DuskError.network(code: -999, description: "relay closed") }
    try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, any Error>) in
      on.outbox.append((frames, done))
      if !on.posting {
        on.posting = true
        Task { await self.drain(on) }
      }
    }
  }

  private func drain(_ on: Link) async {
    while !on.outbox.isEmpty && !on.aborted {
      var batch: [(frames: [RelayFrame], done: CheckedContinuation<Void, any Error>)] = []
      var count = 0, size = 0
      while let next = on.outbox.first {
        let nextSize = next.frames.reduce(0) { $0 + ($1.d?.count ?? 0) }
        if !batch.isEmpty && (count + next.frames.count > 64 || size + nextSize > 1024 * 1024) { break }
        batch.append(on.outbox.removeFirst())
        count += next.frames.count
        size += nextSize
      }
      do {
        try await postBatch(on, batch.flatMap(\.frames))
        for item in batch { item.done.resume() }
      } catch {
        for item in batch { item.done.resume(throwing: error) }
        let mapped = APIClient.map(error)
        if !mapped.isRelayGone && !on.aborted { Task { await self.relocate() } }
        drop(on, mapped)
      }
    }
    on.posting = false
  }

  private func postBatch(_ on: Link, _ frames: [RelayFrame]) async throws(DuskError) {
    let ts = clock.now.rounded()
    let sealed = try frames.map { frame throws(DuskError) in try frame.sealed(key: key, channel: channel, direction: "to-vps", ts: ts) }
    let seq = on.seq
    on.seq += 1
    let body = try (try? JSONSerialization.data(withJSONObject: ["frames": sealed, "epoch": on.epoch, "seq": seq] as [String: Any])).orThrow()
    var used = route
    var (status, headers, text) = try await exchange(URL(string: "\(used)/to-vps")!, method: "POST", body: body, timeout: timing.postTimeout)
    if status == 409, follow(text, used: used) {
      used = route
      (status, headers, text) = try await exchange(URL(string: "\(used)/to-vps")!, method: "POST", body: body, timeout: timing.postTimeout)
    }
    clock.note(dateHeader: headers["date"])
    guard (200..<300).contains(status) else { throw refused(status) }
  }

  private nonisolated func exchange(_ url: URL, method: String, body: Data?, timeout: TimeInterval) async throws(DuskError) -> (Int, [String: String], String) {
    var request = URLRequest(url: url, timeoutInterval: timeout)
    request.httpMethod = method
    request.httpBody = body
    request.httpShouldHandleCookies = false
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    if body != nil { request.setValue("application/json", forHTTPHeaderField: "Content-Type") }
    do {
      let (data, response) = try await session.data(for: request, delegate: NoRedirects.shared)
      guard let http = response as? HTTPURLResponse else { throw DuskError.network(code: -1, description: "not an http answer") }
      return (http.statusCode, Self.lowered(http), String(decoding: data.prefix(64 * 1024), as: UTF8.self))
    } catch {
      throw APIClient.map(error)
    }
  }

  static func lowered(_ response: HTTPURLResponse) -> [String: String] {
    var headers: [String: String] = [:]
    for (name, value) in response.allHeaderFields {
      if let name = name as? String, let value = value as? String { headers[name.lowercased()] = value }
    }
    return headers
  }

  private func startPolling(_ on: Link) {
    guard on.pollTask == nil, !on.aborted else { return }
    on.pollTask = Task { await self.poll(on) }
  }

  private func poll(_ on: Link) async {
    do {
      while !on.aborted && !Task.isCancelled {
        let used = route
        var request = URLRequest(url: URL(string: "\(used)/to-app?wait=25&stream=1")!, timeoutInterval: timing.readTimeout)
        request.httpShouldHandleCookies = false
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let bytes: URLSession.AsyncBytes, response: URLResponse
        do {
          (bytes, response) = try await session.bytes(for: request, delegate: NoRedirects.shared)
        } catch {
          throw APIClient.map(error)
        }
        guard let http = response as? HTTPURLResponse else { throw DuskError.network(code: -1, description: "not an http answer") }
        if http.statusCode == 409 {
          var text = Data()
          for try await byte in bytes where text.count < 64 * 1024 { text.append(byte) }
          if follow(String(decoding: text, as: UTF8.self), used: used) { continue }
          throw refused(409)
        }
        guard (200..<300).contains(http.statusCode) else { throw refused(http.statusCode) }
        let headers = Self.lowered(http)
        clock.note(dateHeader: headers["date"])
        let beat = Double(headers["x-link-beat"] ?? "").flatMap { $0 > 0 ? $0 : nil }
        try await read(bytes, beat: beat)
      }
    } catch {
      let mapped = APIClient.map(error)
      if !mapped.isRelayGone && !on.aborted { Task { await self.relocate() } }
      drop(on, mapped)
    }
  }

  /// Reads one NDJSON response of `{ frames }` batches. A node that beats and then says nothing for two beats and 3 s
  /// is on a dead connection: the read ends and the next one dials afresh.
  private nonisolated func read(_ bytes: URLSession.AsyncBytes, beat: Double?) async throws {
    let clock = ContinuousClock()
    let heard = Locked(clock.now)
    try await withThrowingTaskGroup(of: Void.self) { group in
      group.addTask {
        var lines = LineSplitter()
        var size = 0
        for try await byte in bytes {
          size += 1
          if size > 24 * 1024 * 1024 { throw DuskError.network(code: -1, description: "relay batch too large") }
          guard let line = lines.feed(byte) else { continue }
          size = 0
          heard.withLock { $0 = clock.now }
          guard !line.trimmingCharacters(in: .whitespaces).isEmpty else { continue }
          guard let batch = try? JSONDecoder().decode(JSONObject.self, from: Data(line.utf8)), let frames = batch["frames"]?.arrayValue else {
            throw DuskError.decoding("invalid relay batch")
          }
          await self.receive(frames.compactMap(\.stringValue))
        }
      }
      if let beat {
        group.addTask {
          let limit = Duration.milliseconds(Int(beat * 2000 + 3000))
          while true {
            try await Task.sleep(for: max(.seconds(min(1, beat)), limit - (clock.now - heard.value)))
            if clock.now - heard.value > limit { throw DuskError.network(code: -1001, description: "relay read went silent") }
          }
        }
      }
      defer { group.cancelAll() }
      try await group.next()
    }
  }

  private func receive(_ sealed: [String]) {
    for one in sealed {
      guard let frame = (try? RelayFrame.open(one, key: key, channel: channel, direction: "to-app", guard: frameGuard)) ?? nil else { continue }
      if frame.t == "head", let since = frame.since {
        if let agentSince, since > agentSince {
          for (r, entry) in pending where r != frame.r && entry.at < since - 1000 {
            fail(r, DuskError.network(code: -1005, description: "relay restarted"))
          }
        }
        agentSince = max(agentSince ?? 0, since)
      }
      guard let entry = pending[frame.r] else { continue }
      switch frame.t {
      case "head":
        guard !entry.headed, let head = entry.head else { continue }
        entry.headed = true
        entry.head = nil
        entry.timer?.cancel()
        entry.empty = entry.method == "HEAD" || [204, 205, 304].contains(frame.status ?? 0)
        let body = entry.stream ?? AsyncThrowingStream { $0.finish() }
        head.resume(returning: RelayResponse(status: frame.status ?? 502, headers: (frame.headers ?? [:]).reduce(into: [:]) { $0[$1.key.lowercased()] = $1.value }, body: body))
        if entry.empty { entry.body?.finish() }
      case "data", "bytes":
        guard entry.headed else { fail(frame.r, DuskError.decoding("relay body before headers")); continue }
        let chunk = frame.b ?? frame.d.flatMap { Data(base64URL: $0) } ?? Data()
        if !entry.empty && !chunk.isEmpty { entry.body?.yield(chunk) }
      case "end":
        guard entry.headed else { fail(frame.r, DuskError.decoding("relay ended before headers")); continue }
        finish(frame.r)
        entry.body?.finish()
      case "err":
        fail(frame.r, DuskError.network(code: -1011, description: "relay request failed"))
      case "ctl":
        guard let control = entry.control else { continue }
        entry.control = nil
        finish(frame.r)
        control.resume(returning: frame)
      default:
        continue
      }
    }
  }

  // MARK: nodes

  private static func origin(_ value: JSONValue?) -> URL? {
    guard let text = value?.stringValue, let components = URLComponents(string: text), let scheme = components.scheme?.lowercased(),
          scheme == "https" || scheme == "http", let host = components.host else { return nil }
    var clean = URLComponents()
    clean.scheme = scheme
    clean.host = host
    clean.port = components.port
    return clean.url
  }

  /// A node that is not the channel's home answers 409 `{code:"moved", url, nodes}`: go there and send again, but only to
  /// the node the pairing named or one a node listed. `used`: the route that was refused.
  private func follow(_ text: String, used: String) -> Bool {
    if route != used { return true }
    guard let body = try? JSONDecoder().decode(JSONObject.self, from: Data(text.utf8)), body["code"]?.stringValue == "moved" else { return false }
    let listed = (body["nodes"]?.arrayValue ?? []).compactMap { Self.origin($0["url"]) }.prefix(16)
    guard let url = Self.origin(body["url"]), url != node, url == root || listed.contains(url) || known.contains(url) else { return false }
    if !listed.isEmpty { known = Array(listed) }
    node = url
    return true
  }

  private func refused(_ status: Int) -> DuskError {
    Task { await relocate() }
    guard status == 404 else { return .http(status: status, code: nil, message: "relay \(status)") }
    if node != root { return .network(code: -1, description: "relay moved") }
    gone = true
    return .relayGone
  }

  /// Asks the node it was given, then nodes it heard of, where the channel lives (at most every 10 s).
  private func relocate() async {
    let now = ContinuousClock.now
    if locating || closed { return }
    if let lastLocate, now - lastLocate < .seconds(10) { return }
    lastLocate = now
    locating = true
    defer { locating = false }
    var asked = Set<URL>()
    for at in [root] + known where asked.insert(at).inserted {
      let url = URL(string: "\(at.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/")))/v1/channels/\(channel)/node")!
      guard let (status, _, text) = try? await exchange(url, method: "GET", body: nil, timeout: 8) else { continue }
      if status == 404 && at == root {
        gone = true
        return
      }
      guard (200..<300).contains(status), let body = try? JSONDecoder().decode(JSONObject.self, from: Data(text.utf8)) else { continue }
      let nodes = (body["nodes"]?.arrayValue ?? []).compactMap { Self.origin($0["url"]) }
      if nodes.count < 2 { return }
      known = Array(nodes.prefix(16))
      if let url = Self.origin(body["url"]), url == root || known.contains(url), url != node {
        node = url
        if let link { drop(link, DuskError.network(code: -1005, description: "relay moved")) }
      }
      return
    }
  }
}

extension Optional {
  func orThrow() throws(DuskError) -> Wrapped {
    guard let self else { throw .invalidInput("missing value") }
    return self
  }
}
