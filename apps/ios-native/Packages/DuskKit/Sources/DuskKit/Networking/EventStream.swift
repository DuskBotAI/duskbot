import Foundation

/// One dispatched Server-Sent Event.
public struct SSEEvent: Sendable, Hashable {
  public var id: String?
  public var event: String?
  public var data: String
}

/// Incremental `text/event-stream` parser (WHATWG rules: `:` comments, `id`, `event`, multi-line `data`, blank line
/// dispatches). Feed it lines without their terminator.
public struct SSEParser: Sendable {
  private var data: [String] = []
  private var id: String?
  private var event: String?
  /// The last `id:` seen, kept across events (the resume cursor).
  public private(set) var lastEventId: String?

  public init() {}

  /// Takes one line; returns an event when the line ends one.
  public mutating func feed(_ line: Substring) -> SSEEvent? {
    if line.isEmpty {
      defer { data = []; id = nil; event = nil }
      guard !data.isEmpty else { return nil }
      return SSEEvent(id: id ?? lastEventId, event: event, data: data.joined(separator: "\n"))
    }
    if line.first == ":" { return nil }
    let field: Substring, value: Substring
    if let colon = line.firstIndex(of: ":") {
      field = line[..<colon]
      var rest = line[line.index(after: colon)...]
      if rest.first == " " { rest = rest.dropFirst() }
      value = rest
    } else {
      field = line
      value = ""
    }
    switch field {
    case "data": data.append(String(value))
    case "id" where !value.contains("\0"):
      id = String(value)
      lastEventId = String(value)
    case "event": event = String(value)
    default: break
    }
    return nil
  }
}

/// Splits a byte stream into lines on LF, dropping a CR before it. Empty lines are kept (they end SSE events), which
/// `URLSession.AsyncBytes.lines` does not do.
public struct LineSplitter: Sendable {
  private var line: [UInt8] = []

  public init() {}

  /// Takes one byte; returns the line it ends, without its terminator.
  public mutating func feed(_ byte: UInt8) -> String? {
    guard byte == 0x0A else {
      line.append(byte)
      return nil
    }
    if line.last == 0x0D { line.removeLast() }
    defer { line.removeAll(keepingCapacity: true) }
    return String(decoding: line, as: UTF8.self)
  }
}

/// What the live stream reports.
public enum StreamEvent: Sendable {
  /// The `hello` frame. `resumed == false`: reload the snapshot, then apply frames; also clear stale working states.
  case connected(cursor: String, resumed: Bool)
  case frame(ServerFrame)
  /// The connection dropped; the stream redials by itself unless the error is final (`.unauthorized`, `.gone`).
  case disconnected(DuskError)
}

/// The live channel `GET /api/events?screens=off` (protocol.md 2.7), with hello and silence watchdogs, Last-Event-ID
/// resume and backoff. Iterate `events()`; cancel the iterating task to close it.
public struct EventStream: Sendable {
  /// Client timers (src/lib/live-events.ts:10-26).
  public struct Timing: Sendable {
    public var helloTimeout: Duration = .seconds(8)
    public var silenceTimeout: Duration = .seconds(40)
    public var firstBackoff: Duration = .milliseconds(500)
    public var maxBackoff: Duration = .seconds(10)
    /// The server pings every 15 s: silence this long after hello asks `/api/health` whether the place still answers.
    public var pingOverdue: Duration = .seconds(18)
    /// How long that health probe waits.
    public var answerWait: Duration = .seconds(5)
    public init() {}
  }

  public var client: APIClient
  public var timing: Timing
  private let resume: Locked<ResumePoint>

  public init(client: APIClient, cursor: String? = nil, timing: Timing = Timing()) {
    self.client = client
    self.timing = timing
    resume = Locked(ResumePoint(cursor: cursor))
  }

  /// Where the next dial resumes: the last frame id delivered, or the hello cursor once its snapshot loaded.
  public var cursor: String? { resume.value.cursor }

  /// After a `resumed: false` hello, the consumer loaded the snapshot: resume from that hello from now on. Until then
  /// no cursor is kept past the old one, so a drop mid-reload replays rather than skips (live-events.ts:406).
  public func commitSnapshot(cursor hello: String) {
    resume.withLock { point in
      guard point.snapshotPending == hello else { return }
      point.snapshotPending = nil
      if !hello.isEmpty { point.cursor = hello }
    }
  }

  /// The event sequence. It ends after a final error (`.unauthorized`, `.gone`) or when the consumer stops.
  public func events() -> AsyncStream<StreamEvent> {
    AsyncStream(bufferingPolicy: .unbounded) { continuation in
      let task = Task { await run(continuation) }
      continuation.onTermination = { _ in task.cancel() }
    }
  }

  private func run(_ continuation: AsyncStream<StreamEvent>.Continuation) async {
    let cursor = resume
    var backoff = timing.firstBackoff
    while !Task.isCancelled {
      do {
        try await connectOnce(cursor: cursor, continuation: continuation) { backoff = timing.firstBackoff }
        continuation.yield(.disconnected(.network(code: 0, description: "stream ended")))
      } catch {
        if Task.isCancelled || error == .cancelled { break }
        continuation.yield(.disconnected(error))
        if error == .unauthorized || error == .gone { break }
        // a sleeping cloud answers the same until something wakes it; the wake walks the connection again
        if case .asleep = error { break }
      }
      try? await Task.sleep(for: backoff)
      backoff = min(backoff * 2, timing.maxBackoff)
    }
    continuation.finish()
  }

  private func connectOnce(cursor: Locked<ResumePoint>, continuation: AsyncStream<StreamEvent>.Continuation, onHello: () -> Void) async throws(DuskError) {
    let since = cursor.value.cursor
    var query = [URLQueryItem(name: "screens", value: "off")]
    if let since { query.append(URLQueryItem(name: "since", value: since)) }
    var request = try client.urlRequest(APIRequest("GET", "/api/events", query: query, background: true, timeout: 3600))
    request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
    if let since { request.setValue(since, forHTTPHeaderField: "Last-Event-ID") }

    let (response, body) = try await client.open(request)
    if !(200..<300).contains(response.statusCode) {
      // the refusal's own words tell a sleeping cloud (`{"error":"asleep"}`) from a failing one
      var answer = Data()
      do {
        for try await chunk in body where answer.count < 8192 { answer.append(chunk) }
      } catch {}
      try APIClient.check(response, body: answer)
    }

    let clock = ContinuousClock()
    let state = Locked(Activity(last: clock.now, hello: false))
    let timing = self.timing
    let helloSeen = Locked(false)

    let client = self.client
    do {
      try await withThrowingTaskGroup(of: Void.self) { group in
        group.addTask {
          var parser = SSEParser()
          var lines = LineSplitter()
          for try await chunk in body {
            for byte in chunk {
              guard let text = lines.feed(byte) else { continue }
              state.withLock { $0.last = clock.now }
              guard let event = parser.feed(text[...]) else { continue }
              guard let frame = try? ServerFrame.decode(Data(event.data.utf8)) else { continue }
              switch frame {
              case .hello(let helloCursor, let resumed):
                state.withLock { $0.hello = true }
                helloSeen.withLock { $0 = true }
                cursor.withLock { point in
                  if resumed {
                    point.snapshotPending = nil
                    if !helloCursor.isEmpty { point.cursor = helloCursor }
                  } else {
                    point.snapshotPending = helloCursor
                  }
                }
                continuation.yield(.connected(cursor: helloCursor, resumed: resumed))
              case .ping:
                break
              default:
                continuation.yield(.frame(frame))
                if let id = event.id { cursor.withLock { if $0.snapshotPending == nil { $0.cursor = id } } }
              }
            }
          }
        }
        group.addTask {
          let started = clock.now
          var askedFor: ContinuousClock.Instant?
          while true {
            // one wake per quiet stretch rather than one a second: a phone's battery pays for every timer
            let seen = state.value
            let untilOverdue = seen.hello && askedFor != seen.last ? timing.pingOverdue - (clock.now - seen.last) : .zero
            try await Task.sleep(for: max(.seconds(1), untilOverdue))
            let activity = state.value
            let last = activity.last, hello = activity.hello
            if !hello && clock.now - started > timing.helloTimeout { throw DuskError.network(code: -1001, description: "no hello") }
            if clock.now - last > timing.silenceTimeout { throw DuskError.network(code: -1001, description: "stream silent") }
            // a route that dropped without closing the stream leaves it open and silent: a place that still answers gets
            // a new stream at once instead of after the silence limit (live-events.ts LIVE_EVENTS_PING_OVERDUE_MS)
            if hello && clock.now - last >= timing.pingOverdue && askedFor != last {
              askedFor = last
              var probe = APIRequest("GET", "/api/health", background: true)
              probe.timeout = Double(timing.answerWait.components.seconds)
              if (try? await client.data(probe)) != nil, clock.now - state.value.last >= timing.pingOverdue {
                throw DuskError.network(code: -1001, description: "stream quiet while the place answers")
              }
            }
          }
        }
        defer { group.cancelAll() }
        try await group.next()
      }
    } catch {
      if helloSeen.value { onHello() }
      throw APIClient.map(error)
    }
    if helloSeen.value { onHello() }
  }
}

private struct ResumePoint: Sendable {
  var cursor: String?
  /// The hello cursor of a `resumed: false` connect whose snapshot has not loaded yet.
  var snapshotPending: String?
}

private struct Activity: Sendable {
  var last: ContinuousClock.Instant
  var hello: Bool
}
