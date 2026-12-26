import Foundation

/// Plain http is allowed only to IP literals, `localhost`, `*.local` and `*.ts.net` (src/mobile/cleartext.ts).
/// Security invariant: this guard is what keeps plain http (and so the bearer) off public names.
public func cleartextAllowed(host: String) -> Bool {
  var host = host.lowercased()
  if host.hasSuffix(".") { host.removeLast() }
  if host.hasPrefix("[") && host.hasSuffix("]") { return true }
  if host.contains(":") { return true } // a bare IPv6 literal, as URL.host() gives it
  if host.wholeMatch(of: /\d{1,3}(?:\.\d{1,3}){3}/) != nil { return true }
  if host == "localhost" { return true }
  if host.split(separator: ".", omittingEmptySubsequences: false).contains(where: \.isEmpty) { return false }
  return host.hasSuffix(".local") || host.hasSuffix(".ts.net")
}

/// Reports bytes sent and, like `NoRedirects`, refuses every redirect.
final class UploadProgress: NSObject, URLSessionTaskDelegate, Sendable {
  let report: @Sendable (Double) -> Void

  init(_ report: @escaping @Sendable (Double) -> Void) {
    self.report = report
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
    guard totalBytesExpectedToSend > 0 else { return }
    report(min(0.96, Double(totalBytesSent) / Double(totalBytesExpectedToSend)))
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
    completionHandler(nil)
  }
}

/// Refuses every redirect: a redirect must never carry the bearer to another origin (transport.ts:363-366).
final class NoRedirects: NSObject, URLSessionTaskDelegate, Sendable {
  static let shared = NoRedirects()
  // the completion-handler form: the async form of this Objective-C requirement crashes swift-frontend 6.4.2 in SILGen
  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
    completionHandler(nil)
  }
}

extension URLSession {
  /// The session every place call uses: no cookies, no cache, no Origin header (URLSession sends none).
  public static let dusk: URLSession = {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.httpCookieStorage = nil
    configuration.httpShouldSetCookies = false
    configuration.httpCookieAcceptPolicy = .never
    configuration.urlCache = nil
    configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
    configuration.timeoutIntervalForRequest = 30
    configuration.timeoutIntervalForResource = 7 * 24 * 3600
    configuration.waitsForConnectivity = false
    return URLSession(configuration: configuration)
  }()
}

/// One HTTP request to a place.
public struct APIRequest: Sendable {
  public var method: String
  public var path: String
  public var query: [URLQueryItem]
  public var body: Data?
  public var contentType: String?
  /// Sends `x-dusk-background: 1` so a dusk cloud may sleep (presence, routes, probes).
  public var background: Bool
  public var timeout: TimeInterval
  /// Only takes away or copies what the place already holds, so nothing new of the person's reaches an AI.
  var saysNothingNew = false

  public init(_ method: String, _ path: String, query: [URLQueryItem] = [], body: Data? = nil, contentType: String? = nil, background: Bool = false, timeout: TimeInterval = 30) {
    self.method = method
    self.path = path
    self.query = query
    self.body = body
    self.contentType = contentType
    self.background = background
    self.timeout = timeout
  }

  /// A request whose body is `json` encoded.
  public static func json(_ method: String, _ path: String, _ json: JSONObject, query: [URLQueryItem] = [], background: Bool = false) -> APIRequest {
    // a JSONObject always encodes
    let data = (try? JSONEncoder().encode(json)) ?? Data("{}".utf8)
    return APIRequest(method, path, query: query, body: data, contentType: "application/json", background: background)
  }
}

/// Talks to one place over one https or companion route with its `dusk_sess_` bearer (protocol.md 1.8). Value type:
/// make a new one when the route or token changes.
public struct APIClient: Sendable {
  public let baseURL: URL
  public let token: String?
  let session: URLSession
  /// The sealed tunnel this client talks through; nil for an https or companion route.
  public let relay: RelayChannel?
  /// Asked before anything of the person's goes to an AI.
  var gate = AIGate.closed

  /// Fails with `.invalidInput` for plain http to a host the cleartext rule refuses.
  public init(baseURL: URL, token: String?, session: URLSession? = nil) throws(DuskError) {
    guard let scheme = baseURL.scheme?.lowercased(), scheme == "https" || scheme == "http", let host = baseURL.host() else {
      throw .invalidInput("not an http(s) url")
    }
    if scheme == "http" && !cleartextAllowed(host: host) { throw .invalidInput("plain http to \(host) is not allowed") }
    self.baseURL = baseURL
    self.token = token
    self.session = session ?? .dusk
    relay = nil
  }

  /// Talks to the place through its relay channel (protocol.md 3.2); the bearer rides inside each sealed request.
  public init(relay: RelayChannel, token: String?) {
    baseURL = URL(string: "https://mobile-relay.invalid")!
    self.token = token
    session = relay.session
    self.relay = relay
  }

  /// The same client, asking `gate` before anything of the person's goes to an AI.
  public func gated(by gate: AIGate) -> APIClient {
    var copy = self
    copy.gate = gate
    return copy
  }

  /// The route kind this client uses: `relay` or `direct`.
  public var isRelay: Bool { relay != nil }

  /// Closes the relay channel underneath, if any. Requests in flight fail.
  public func close() async {
    await relay?.close()
  }

  /// The URLRequest for `request`, with the bearer and no Origin.
  public func urlRequest(_ request: APIRequest) throws(DuskError) -> URLRequest {
    guard var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false) else { throw .invalidInput("bad base url") }
    components.path = (components.path.hasSuffix("/") ? String(components.path.dropLast()) : components.path) + request.path
    if !request.query.isEmpty { components.queryItems = request.query }
    guard let url = components.url else { throw .invalidInput("bad path \(request.path)") }
    var urlRequest = URLRequest(url: url, timeoutInterval: request.timeout)
    urlRequest.httpMethod = request.method
    urlRequest.httpBody = request.body
    urlRequest.httpShouldHandleCookies = false
    urlRequest.setValue("application/json", forHTTPHeaderField: "Accept")
    if let token { urlRequest.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
    if let contentType = request.contentType { urlRequest.setValue(contentType, forHTTPHeaderField: "Content-Type") }
    if request.background { urlRequest.setValue("1", forHTTPHeaderField: "x-dusk-background") }
    return urlRequest
  }

  /// Sends `request` and returns the body of a 2xx answer.
  public func data(_ request: APIRequest) async throws(DuskError) -> Data {
    try await data(request, progress: nil)
  }

  /// `progress` hears the share of the body sent, short of 1 until the answer is back; the relay route reports none.
  func data(_ request: APIRequest, progress: (@Sendable (Double) -> Void)?) async throws(DuskError) -> Data {
    if AIGate.guards(request), await !gate.allows() { throw .consentNeeded }
    let urlRequest = try urlRequest(request)
    let data: Data, response: URLResponse
    if relay != nil {
      (response, data) = try await relayData(urlRequest, timeout: request.timeout)
    } else {
      do {
        if let progress, let body = urlRequest.httpBody {
          var bodiless = urlRequest
          bodiless.httpBody = nil
          (data, response) = try await session.upload(for: bodiless, from: body, delegate: UploadProgress(progress))
        } else {
          (data, response) = try await session.data(for: urlRequest, delegate: NoRedirects.shared)
        }
      } catch {
        throw Self.map(error)
      }
    }
    try Self.check(response, body: data)
    return data
  }

  /// Opens a streaming request (the live stream): the answer's head and its body as it arrives, over either route.
  func open(_ urlRequest: URLRequest) async throws(DuskError) -> (HTTPURLResponse, AsyncThrowingStream<Data, any Error>) {
    if let relay {
      let answer = try await relay.request(urlRequest.httpMethod ?? "GET", Self.relayPath(urlRequest), headers: urlRequest.allHTTPHeaderFields ?? [:], body: urlRequest.httpBody)
      return (Self.response(answer, for: urlRequest), answer.body)
    }
    let bytes: URLSession.AsyncBytes, response: URLResponse
    do {
      (bytes, response) = try await session.bytes(for: urlRequest, delegate: NoRedirects.shared)
    } catch {
      throw Self.map(error)
    }
    guard let http = response as? HTTPURLResponse else { throw .network(code: -1, description: "not an http answer") }
    let body = AsyncThrowingStream<Data, any Error> { continuation in
      let task = Task {
        do {
          var chunk = Data()
          chunk.reserveCapacity(4096)
          for try await byte in bytes {
            chunk.append(byte)
            if byte == 0x0A || chunk.count >= 4096 {
              continuation.yield(chunk)
              chunk.removeAll(keepingCapacity: true)
            }
          }
          if !chunk.isEmpty { continuation.yield(chunk) }
          continuation.finish()
        } catch {
          continuation.finish(throwing: error)
        }
      }
      continuation.onTermination = { _ in task.cancel() }
    }
    return (http, body)
  }

  private func relayData(_ urlRequest: URLRequest, timeout: TimeInterval) async throws(DuskError) -> (URLResponse, Data) {
    guard let relay else { throw .invalidInput("no relay") }
    let path = Self.relayPath(urlRequest)
    let result: Result<(URLResponse, Data), DuskError> = await withTaskGroup(of: Result<(URLResponse, Data), DuskError>?.self) { group in
      group.addTask {
        do throws(DuskError) {
          let answer = try await relay.request(urlRequest.httpMethod ?? "GET", path, headers: urlRequest.allHTTPHeaderFields ?? [:], body: urlRequest.httpBody)
          var body = Data()
          do {
            for try await chunk in answer.body {
              body.append(chunk)
              if body.count > 64 * 1024 * 1024 { throw DuskError.decoding("answer too large") }
            }
          } catch {
            throw Self.map(error)
          }
          return .success((Self.response(answer, for: urlRequest), body))
        } catch {
          return .failure(error)
        }
      }
      group.addTask {
        try? await Task.sleep(for: .seconds(timeout))
        return Task.isCancelled ? nil : .failure(.network(code: URLError.timedOut.rawValue, description: "relay request timed out"))
      }
      defer { group.cancelAll() }
      while let next = await group.next() {
        if let next { return next }
      }
      return .failure(.cancelled)
    }
    return try result.get()
  }

  static func relayPath(_ request: URLRequest) -> String {
    guard let url = request.url, let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return "/" }
    return components.percentEncodedPath + (components.percentEncodedQuery.map { "?\($0)" } ?? "")
  }

  static func response(_ answer: RelayResponse, for request: URLRequest) -> HTTPURLResponse {
    HTTPURLResponse(url: request.url ?? URL(string: "https://mobile-relay.invalid")!, statusCode: answer.status, httpVersion: "HTTP/1.1", headerFields: answer.headers)!
  }

  /// Sends `request` and decodes a 2xx answer as `T`.
  public func decode<T: Decodable>(_ request: APIRequest) async throws(DuskError) -> T {
    try await decode(T.self, request)
  }

  /// Sends `request` and decodes a 2xx answer as `type`.
  public func decode<T: Decodable>(_ type: T.Type, _ request: APIRequest) async throws(DuskError) -> T {
    let data = try await data(request)
    do {
      return try JSONDecoder().decode(T.self, from: data)
    } catch {
      throw .decoding("\(request.method) \(request.path): \(error)")
    }
  }

  static func map(_ error: any Error) -> DuskError {
    if let error = error as? DuskError { return error }
    if error is CancellationError { return .cancelled }
    if let error = error as? URLError {
      if error.code == .cancelled { return .cancelled }
      return .network(code: error.code.rawValue, description: error.localizedDescription)
    }
    return .network(code: -1, description: String(describing: error))
  }

  /// Throws the typed error for a non-2xx response.
  static func check(_ response: URLResponse, body: Data?) throws(DuskError) {
    guard let http = response as? HTTPURLResponse else { throw .network(code: -1, description: "not an http answer") }
    let status = http.statusCode
    if (200..<300).contains(status) { return }
    let power = http.value(forHTTPHeaderField: "x-dusk-cloud-power")?.lowercased()
    if status == 410 && power == "gone" { throw .gone }
    if status == 503, let power, power == "asleep" || power == "waking" { throw .asleep(state: power) }
    if status == 401 { throw .unauthorized }
    var code: String?, message: String?
    if let body, let object = try? JSONDecoder().decode(JSONObject.self, from: body) {
      message = object["error"]?.stringValue
      code = object["code"]?.stringValue
    }
    if status == 503, message == "asleep" || message == "waking" { throw .asleep(state: message ?? "asleep") }
    throw .http(status: status, code: code, message: message)
  }
}

// MARK: - Endpoints

/// Path segments are ids matching `[\w-]+` (protocol.md 1.8); anything else is refused before it reaches a path.
func pathId(_ id: String) throws(DuskError) -> String {
  guard !id.isEmpty, id.count <= 200, id.wholeMatch(of: /[\w.:-]+/) != nil else { throw .invalidInput("bad id") }
  return id
}

/// What `send` posts (section 2.5).
public struct OutgoingMessage: Sendable, Hashable {
  public var text: String
  public var threadId: String
  /// `[A-Za-z0-9_-]{16,80}`; the same id again returns the same stored message.
  public var sendId: String
  public var replyToId: String?
  public var followUp: FollowUp?
  public var mode: String?
  public var mentions: [String]
  /// Set on words spoken during a voice call (protocol.md 2.14); the place answers them as speech. Only on a plain
  /// message: no `followUp`, `mode` or `mentions` alongside it.
  public var voiceCall: VoiceCallRef?

  public init(text: String, threadId: String, sendId: String = UUID().uuidString, replyToId: String? = nil, followUp: FollowUp? = nil, mode: String? = nil, mentions: [String] = [], voiceCall: VoiceCallRef? = nil) {
    self.text = text
    self.threadId = threadId
    self.sendId = sendId
    self.replyToId = replyToId
    self.followUp = followUp
    self.mode = mode
    self.mentions = mentions
    self.voiceCall = voiceCall
  }
}

/// The call a spoken message belongs to: `voiceCall: {callId}` on the send body.
public struct VoiceCallRef: Sendable, Hashable, Codable {
  public var callId: String

  public init(callId: String) {
    self.callId = callId
  }
}

/// A push token registration (section 2.12).
public struct PushRegistration: Sendable, Hashable, Codable {
  public var service: String
  public var token: String
  /// `sandbox` or `production`.
  public var environment: String
  /// X25519 public key (base64url) enabling sealed previews.
  public var previewKey: String?

  public init(apnsToken: Data, environment: String, previewKey: String? = nil) {
    service = "apns"
    token = apnsToken.map { String(format: "%02x", $0) }.joined()
    self.environment = environment
    self.previewKey = previewKey
  }
}

extension APIClient {
  /// `GET /api/auth/session`: who this bearer is.
  public func authSession(background: Bool = false) async throws(DuskError) -> AuthSession {
    try await decode(APIRequest("GET", "/api/auth/session", background: background, timeout: 15))
  }

  /// `GET /.well-known/duskbot/environment` (no auth needed).
  public func environment() async throws(DuskError) -> EnvironmentInfo {
    try await decode(APIRequest("GET", "/.well-known/duskbot/environment", background: true, timeout: 15))
  }

  /// `GET /api/health` with the background header.
  public func health() async throws(DuskError) {
    _ = try await data(APIRequest("GET", "/api/health", background: true, timeout: 10))
  }

  /// `GET /api/bots`: the home list; `selected` carries a full transcript page of `messages` rows.
  public func bots(messages: Int = 50, selected: String? = nil) async throws(DuskError) -> BotsSnapshot {
    var query = [URLQueryItem(name: "messages", value: String(min(max(messages, 0), 200)))]
    if let selected { query.append(URLQueryItem(name: "selected", value: try pathId(selected))) }
    return try await decode(APIRequest("GET", "/api/bots", query: query))
  }

  /// `GET /api/threads/:threadId/messages`, oldest to newest. Pass `before` (the oldest id held) to page back.
  public func messages(threadId: String, limit: Int = 50, before: String? = nil, around: String? = nil) async throws(DuskError) -> MessagesPage {
    var query = [URLQueryItem(name: "limit", value: String(min(max(limit, 1), 200)))]
    if let before { query.append(URLQueryItem(name: "before", value: try pathId(before))) }
    else if let around { query.append(URLQueryItem(name: "around", value: try pathId(around))) }
    return try await decode(APIRequest("GET", "/api/threads/\(try pathId(threadId))/messages", query: query))
  }

  /// `POST /api/bots/:botId/tasks/:threadId`: switch to a thread (marks it read) and get its newest page.
  public func openThread(botId: String, threadId: String, messages: Int = 200) async throws(DuskError) -> WireBot {
    let request = APIRequest.json("POST", "/api/bots/\(try pathId(botId))/tasks/\(try pathId(threadId))", [:], query: [URLQueryItem(name: "messages", value: String(messages))])
    return try await decode(Envelope<WireBot>.self, request).bot
  }

  /// `POST /api/bots/:botId/tasks`: a new thread (an empty one may be reused).
  public func newThread(botId: String) async throws(DuskError) -> (bot: WireBot, task: WireTask) {
    let answer = try await decode(BotAndTask.self, .json("POST", "/api/bots/\(try pathId(botId))/tasks", [:]))
    return (answer.bot, answer.task)
  }

  /// `PATCH /api/bots/:botId/tasks/:threadId` with any of `title`, `pinned`, `archivedAt`, `modelSelection`, ….
  public func patchThread(botId: String, threadId: String, _ fields: JSONObject) async throws(DuskError) -> (bot: WireBot, task: WireTask) {
    let answer = try await decode(BotAndTask.self, .json("PATCH", "/api/bots/\(try pathId(botId))/tasks/\(try pathId(threadId))", fields))
    return (answer.bot, answer.task)
  }

  /// `DELETE /api/bots/:botId/tasks/:threadId`.
  public func deleteThread(botId: String, threadId: String) async throws(DuskError) -> WireBot {
    try await decode(Envelope<WireBot>.self, APIRequest("DELETE", "/api/bots/\(try pathId(botId))/tasks/\(try pathId(threadId))")).bot
  }

  /// `POST /api/bots/:botId/messages`. Idempotent per `sendId`.
  public func send(botId: String, _ message: OutgoingMessage) async throws(DuskError) -> SendOutcome {
    guard !message.text.isEmpty, !message.text.contains("\0") else { throw .invalidInput("empty text") }
    guard message.sendId.wholeMatch(of: /[A-Za-z0-9_-]{16,80}/) != nil else { throw .invalidInput("bad sendId") }
    var body: JSONObject = ["text": .string(message.text), "threadId": .string(try pathId(message.threadId)), "sendId": .string(message.sendId)]
    if let replyToId = message.replyToId { body["replyToId"] = .string(replyToId) }
    if let followUp = message.followUp { body["followUp"] = .string(followUp.rawValue) }
    if let mode = message.mode { body["mode"] = .string(mode) }
    if !message.mentions.isEmpty { body["mentions"] = .array(message.mentions.prefix(20).map(JSONValue.string)) }
    if let call = message.voiceCall { body["voiceCall"] = .object(["callId": .string(String(call.callId.prefix(80)))]) }
    return try await decode(.json("POST", "/api/bots/\(try pathId(botId))/messages", body))
  }

  /// `POST /api/bots/:botId/interrupt`: stop the running turn. `said` is the streamed text shown at the press.
  public func interrupt(botId: String, threadId: String?, turnId: String? = nil, said: String? = nil) async throws(DuskError) {
    var body: JSONObject = [:]
    if let threadId { body["threadId"] = .string(threadId) }
    if let turnId { body["turnId"] = .string(String(turnId.prefix(200))) }
    if let said, !said.isEmpty { body["said"] = .string(String(said.prefix(100_000))) }
    _ = try await data(.json("POST", "/api/bots/\(try pathId(botId))/interrupt", body))
  }

  /// `POST /api/bots/:botId/read`.
  public func markRead(botId: String, threadId: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/bots/\(try pathId(botId))/read", ["threadId": .string(threadId)]))
  }

  /// `DELETE /api/bots/:botId`; the stream follows with `bot.deleted`.
  public func deleteBot(botId: String) async throws(DuskError) {
    _ = try await data(APIRequest("DELETE", "/api/bots/\(try pathId(botId))"))
  }

  /// `GET /api/search`: stored messages matching `query`, best first.
  public func search(_ query: String, limit: Int = 40, threadId: String? = nil) async throws(DuskError) -> [SearchHit] {
    var items = [URLQueryItem(name: "q", value: query), URLQueryItem(name: "limit", value: String(min(max(limit, 1), 100)))]
    if let threadId { items.append(URLQueryItem(name: "threadId", value: try pathId(threadId))) }
    return try await decode(SearchAnswer.self, APIRequest("GET", "/api/search", query: items)).hits
  }

  /// `PATCH /api/bots/:botId` (`section`, `pinned`, `unread`, bot settings).
  public func patchBot(botId: String, _ fields: JSONObject, copied: Bool = false) async throws(DuskError) -> WireBot {
    var request = APIRequest.json("PATCH", "/api/bots/\(try pathId(botId))", fields)
    request.saysNothingNew = copied
    return try await decode(Envelope<WireBot>.self, request).bot
  }

  /// `PUT /api/bots/order`: the home list order.
  public func reorderBots(_ botIds: [String]) async throws(DuskError) {
    guard !botIds.isEmpty, Set(botIds).count == botIds.count else { throw .invalidInput("bot order must be non-empty and distinct") }
    _ = try await data(.json("PUT", "/api/bots/order", ["botIds": .array(botIds.map(JSONValue.string))]))
  }

  /// `POST /api/bots/:botId/queue/:queueId/steer` or `DELETE …/queue/:queueId`.
  public func queued(botId: String, queueId: String, threadId: String, steer: Bool) async throws(DuskError) {
    let path = "/api/bots/\(try pathId(botId))/queue/\(try pathId(queueId))" + (steer ? "/steer" : "")
    _ = try await data(.json(steer ? "POST" : "DELETE", path, ["threadId": .string(threadId)]))
  }

  /// `POST /api/bots/:botId/messages/:messageId/truncate {threadId}`: hides the message and everything after it on the
  /// active branch; the bot's next reply starts from what is left. Answers the new `activeLeafId`. 409 while a turn runs
  /// or for the thread's first message.
  public func truncate(botId: String, messageId: String, threadId: String) async throws(DuskError) -> String? {
    let path = "/api/bots/\(try pathId(botId))/messages/\(try pathId(messageId))/truncate"
    let answer = try await decode(JSONObject.self, .json("POST", path, ["threadId": .string(try pathId(threadId))]))
    return answer["activeLeafId"]?.stringValue
  }

  /// What the place did with an answer.
  public enum RespondOutcome: Sendable, Hashable {
    case taken
    /// Nobody waits on the card any more; the answer was not used.
    case unavailable
  }

  /// `POST /api/threads/:threadId/respond`: answer a card or approval (`allow`, `deny`, `answer`). `edits` is what the
  /// person changed in a mail or message before it goes out.
  @discardableResult
  public func respond(threadId: String, requestId: String, behavior: String, message: String? = nil, always: Bool? = nil, rememberCommand: Bool? = nil,
                      reviewedSha256: String? = nil, edits: JSONObject? = nil) async throws(DuskError) -> RespondOutcome {
    var body: JSONObject = ["requestId": .string(requestId), "behavior": .string(behavior)]
    if let message { body["message"] = .string(message) }
    if let always { body["always"] = .bool(always) }
    if let rememberCommand { body["rememberCommand"] = .bool(rememberCommand) }
    if let reviewedSha256 { body["reviewedSha256"] = .string(reviewedSha256) }
    if let edits { body["edits"] = .object(edits) }
    let answer = try await data(.json("POST", "/api/threads/\(try pathId(threadId))/respond", body))
    let outcome = (try? JSONDecoder().decode(JSONObject.self, from: answer))?["outcome"]?.stringValue
    return outcome == "unavailable" ? .unavailable : .taken
  }

  /// `POST /api/bots/:botId/always-allow`: the bot stops asking about what a waiting card names.
  public func alwaysAllow(botId: String, threadId: String, key: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/bots/\(try pathId(botId))/always-allow", ["threadId": .string(try pathId(threadId)), "allowKey": .string(key)]))
  }

  /// `GET /api/instances`: the AI engines and their models.
  public func instances(fresh: Bool = false) async throws(DuskError) -> [EngineInstance] {
    let query = fresh ? [URLQueryItem(name: "fresh", value: "1")] : []
    return try await decode(InstanceList.self, APIRequest("GET", "/api/instances", query: query)).instances
  }

  /// Sets a chat's model (section 2.9). `nextTurn` when the bot is busy.
  public func setModel(botId: String, threadId: String, _ selection: ModelSelection, updateBotDefault: Bool = true, nextTurn: Bool = false) async throws(DuskError) -> (bot: WireBot, task: WireTask) {
    let encoded = (try? JSONEncoder().encode(selection)).flatMap { try? JSONDecoder().decode(JSONValue.self, from: $0) } ?? .null
    var fields: JSONObject = ["modelSelection": encoded]
    if updateBotDefault { fields["updateBotDefault"] = .bool(true) }
    if nextTurn { fields["nextTurn"] = .bool(true) }
    return try await patchThread(botId: botId, threadId: threadId, fields)
  }

  /// `POST /api/attachments`: raw image bytes (png, jpeg, gif, webp; ≤ 10 MB). Idempotent per `uploadId`; retried twice
  /// on 408/425/429/5xx.
  public func uploadImage(_ bytes: Data, mime: String, uploadId: String = UUID().uuidString, progress: (@Sendable (Double) -> Void)? = nil) async throws(DuskError) -> UploadedImage {
    guard ["image/png", "image/jpeg", "image/gif", "image/webp"].contains(mime) else { throw .invalidInput("unsupported image type") }
    guard bytes.count <= 10 * 1024 * 1024 else { throw .invalidInput("image over 10 MB; send it as a file") }
    let request = APIRequest("POST", "/api/attachments", query: [URLQueryItem(name: "uploadId", value: uploadId)], body: bytes, contentType: mime, timeout: 120)
    return try await retryingUpload(UploadedImage.self, request, progress: progress)
  }

  /// `POST /api/files`: raw file bytes (≤ 25 MB). Idempotent per `uploadId`.
  public func uploadFile(_ bytes: Data, name: String, mime: String, uploadId: String = UUID().uuidString, progress: (@Sendable (Double) -> Void)? = nil) async throws(DuskError) -> UploadedFile {
    guard bytes.count <= 25 * 1024 * 1024 else { throw .invalidInput("file over 25 MB") }
    let request = APIRequest("POST", "/api/files", query: [URLQueryItem(name: "name", value: name), URLQueryItem(name: "uploadId", value: uploadId)], body: bytes, contentType: mime, timeout: 300)
    return try await retryingUpload(UploadedFile.self, request, progress: progress)
  }

  /// Uploads one attachment as an image when the place takes it as one, else as a file.
  public func upload(_ attachment: OutgoingAttachment, progress: (@Sendable (Double) -> Void)? = nil) async throws(DuskError) -> UploadedAttachment {
    if attachment.isImage {
      let image = try await uploadImage(attachment.data, mime: attachment.mime, uploadId: attachment.id, progress: progress)
      return UploadedAttachment(path: image.path, name: attachment.name, isImage: true)
    }
    let file = try await uploadFile(attachment.data, name: attachment.name, mime: attachment.mime, uploadId: attachment.id, progress: progress)
    return UploadedAttachment(path: file.path, name: file.name, isImage: false)
  }

  private func retryingUpload<T: Decodable>(_ type: T.Type, _ request: APIRequest, progress: (@Sendable (Double) -> Void)?) async throws(DuskError) -> T {
    var attempt = 0
    while true {
      do throws(DuskError) {
        let body = try await data(request, progress: progress)
        guard let answer = try? JSONDecoder().decode(T.self, from: body) else {
          throw DuskError.decoding("\(request.method) \(request.path): unreadable answer")
        }
        progress?(1)
        return answer
      } catch {
        attempt += 1
        guard attempt <= 2, error.isTransient else { throw error }
        try? await Task.sleep(for: .milliseconds(500 * attempt))
        if Task.isCancelled { throw .cancelled }
      }
    }
  }

  /// `GET /api/attachments/<basename>`: an image's bytes.
  public func attachment(basename: String) async throws(DuskError) -> Data {
    guard basename.wholeMatch(of: /[A-Za-z0-9-]+\.(png|jpg|gif|webp)/) != nil else { throw .invalidInput("bad attachment name") }
    return try await data(APIRequest("GET", "/api/attachments/\(basename)", timeout: 60))
  }

  /// `POST /api/threads/:t/messages/:m/file`: a file attachment's raw bytes.
  public func file(threadId: String, messageId: String, path: String) async throws(DuskError) -> Data {
    try await data(.json("POST", "/api/threads/\(try pathId(threadId))/messages/\(try pathId(messageId))/file", ["path": .string(path)]))
  }

  /// `GET /api/config`.
  public func config() async throws(DuskError) -> JSONObject {
    try await decode(APIRequest("GET", "/api/config"))
  }

  /// `PUT /api/config`: a partial config write (needs the admin scope).
  public func putConfig(_ fields: JSONObject) async throws(DuskError) -> JSONObject {
    try await decode(.json("PUT", "/api/config", fields))
  }

  /// `GET /api/settings-sync/ui`: synced UI prefs by name.
  public func syncedPrefs() async throws(DuskError) -> [String: SyncedPref] {
    try await decode(PrefsEnvelope.self, APIRequest("GET", "/api/settings-sync/ui")).prefs
  }

  /// `PUT /api/settings-sync/ui`: one synced pref; `at` orders writes across devices.
  public func putSyncedPref(name: String, value: JSONValue, at: EpochMillis = EpochMillis(Date().timeIntervalSince1970 * 1000)) async throws(DuskError) {
    _ = try await data(.json("PUT", "/api/settings-sync/ui", ["name": .string(name), "value": value, "at": .number(Double(at))]))
  }

  /// `PUT /api/mobile/presence` (background).
  public func presence(away: Bool, threadId: String?) async throws(DuskError) {
    _ = try await data(.json("PUT", "/api/mobile/presence", ["away": .bool(away), "threadId": threadId.map(JSONValue.string) ?? .null], background: true))
  }

  /// `GET /api/mobile/device`; `nil` when this session is not a paired phone yet (404 `not_paired`).
  public func deviceStatus() async throws(DuskError) -> DeviceStatus? {
    do {
      return try await decode(APIRequest("GET", "/api/mobile/device", background: true))
    } catch {
      if error.status == 404 { return nil }
      throw error
    }
  }

  /// `POST /api/mobile/device`: adopt a legacy session as a paired phone.
  public func adoptDevice(_ device: DeviceDescription) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/mobile/device", device.json))
  }

  /// `PUT /api/mobile/push`; returns whether the place delivers to it now.
  public func registerPush(_ registration: PushRegistration) async throws(DuskError) -> Bool {
    var body: JSONObject = ["service": .string(registration.service), "token": .string(registration.token), "environment": .string(registration.environment)]
    if let key = registration.previewKey { body["previewKey"] = .string(key) }
    let answer = try await decode(JSONObject.self, .json("PUT", "/api/mobile/push", body))
    return answer["delivering"]?.boolValue ?? false
  }

  /// `PUT /api/mobile/activity` (protocol.md 2.12): the push token of the Live Activity showing a thread's running turn,
  /// so the place can update it while the app sleeps. Returns whether the place can deliver to it.
  @discardableResult
  public func registerActivity(threadId: String, token: Data, environment: String, startedAt: Date) async throws(DuskError) -> Bool {
    let body: JSONObject = [
      "threadId": .string(threadId),
      "token": .string(token.map { String(format: "%02x", $0) }.joined()),
      "environment": .string(environment),
      "startedAt": .number(startedAt.timeIntervalSince1970.rounded(.down)),
    ]
    let answer = try await decode(JSONObject.self, .json("PUT", "/api/mobile/activity", body, background: true))
    return answer["delivering"]?.boolValue ?? false
  }

  /// `DELETE /api/mobile/activity`: the thread's Live Activity ended or was turned off.
  public func unregisterActivity(threadId: String) async throws(DuskError) {
    _ = try await data(.json("DELETE", "/api/mobile/activity", ["threadId": .string(threadId)], background: true))
  }

  /// `DELETE /api/mobile/activity-start`: Live Activities were turned off on this phone.
  public func unregisterActivityStart() async throws(DuskError) {
    _ = try await data(.json("DELETE", "/api/mobile/activity-start", [:], background: true))
  }

  /// `DELETE /api/mobile/devices/:id`: unpair this phone.
  public func removeDevice(id: String) async throws(DuskError) {
    var request = APIRequest("DELETE", "/api/mobile/devices/\(try pathId(id))")
    request.timeout = 5
    _ = try await data(request)
  }

  /// `GET /api/mobile/routes`: the place's current addresses, raw.
  public func routes() async throws(DuskError) -> JSONObject {
    try await decode(APIRequest("GET", "/api/mobile/routes", background: true))
  }
}

/// The phone as it introduces itself to a place.
public struct DeviceDescription: Sendable, Hashable, Codable {
  public var name: String
  /// `ios`, `android`, `other`.
  public var platform: String
  public var app: String
  /// One UUID per install.
  public var install: String

  public init(name: String, platform: String = "ios", app: String, install: String) {
    self.name = String(name.prefix(100))
    self.platform = platform
    self.app = app
    self.install = install
  }

  var json: JSONObject {
    ["name": .string(name), "platform": .string(platform), "app": .string(app), "install": .string(install)]
  }
}

struct Envelope<T: Decodable & Sendable>: Decodable, Sendable { var bot: T }
struct BotAndTask: Decodable, Sendable { var bot: WireBot; var task: WireTask }
struct InstanceList: Decodable, Sendable { var instances: [EngineInstance] }
struct PrefsEnvelope: Decodable, Sendable { var prefs: [String: SyncedPref] }
