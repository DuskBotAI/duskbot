import Foundation

/// Nothing the person types, says or attaches reaches an AI before they allowed it for the place in use ("Before you
/// chat"). Every request passes here on its way out, whichever screen, extension or queue it came from; a client nobody
/// gave a gate refuses.
public struct AIGate: Sendable {
  let allows: @MainActor @Sendable () -> Bool

  public init(allows: @escaping @MainActor @Sendable () -> Bool) {
    self.allows = allows
  }

  public static let closed = AIGate { false }
  /// For requests made with nobody's words in them (tests, tools).
  static let open = AIGate { true }

  /// The routes that carry the person's words, voice or files to an AI, ids written as `:id`.
  static let routes: Set<String> = [
    "POST /api/bots/:id/messages",
    "POST /api/bots/:id/messages/:id/edit",
    "POST /api/groups/:id/messages",
    "POST /api/attachments",
    "POST /api/files",
    "POST /api/voice/local/transcribe",
    "POST /api/tts/transcribe",
    "POST /api/routines/:id/run",
    "PUT /api/bots/:id/memory/file",
    "POST /api/bots/:id/skills",
  ]
  /// Answers a bot's question or permission: guarded when it carries the person's words (an answer, an edited mail), open for a plain allow or deny.
  static let answerRoute = "POST /api/threads/:id/respond"

  /// A bot's settings: guarded when they carry its instructions, which its AI reads before every reply.
  static let botRoute = "PATCH /api/bots/:id"

  static func guards(_ request: APIRequest) -> Bool {
    if request.saysNothingNew { return false }
    let route = Self.route(request.method, request.path)
    if route == botRoute { return request.body.flatMap { try? JSONDecoder().decode(JSONObject.self, from: $0) }?["soul"].isTruthy == true }
    if route == answerRoute {
      let body = request.body.flatMap { try? JSONDecoder().decode(JSONObject.self, from: $0) }
      return body?["edits"].isTruthy == true || (body?["behavior"]?.stringValue == "answer" && body?["message"].isTruthy == true)
    }
    return routes.contains(route)
  }

  /// `POST /api/bots/b1/messages/m1/edit` as `POST /api/bots/:id/messages/:id/edit`.
  static func route(_ method: String, _ path: String) -> String {
    var parts = path.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
    for index in parts.indices.dropFirst() where ["bots", "groups", "threads", "messages", "routines"].contains(parts[index - 1]) { parts[index] = ":id" }
    return "\(method.uppercased()) \(parts.joined(separator: "/"))"
  }
}
