import Foundation

/// One entry of the place's notification inbox (`GET /api/notifications`).
public struct WireNotification: Decodable, Sendable, Hashable, Identifiable {
  public var id: String
  public var at: EpochMillis
  public var read: Bool
  /// `approval|question|done|routine-failed|turn-failed|mention|…`.
  public var kind: String
  public var botId: String?
  public var botName: String?
  public var threadId: String?
  public var title: String
  public var body: String

  enum CodingKeys: String, CodingKey { case id, at, read, kind, botId, botName, threadId, title, body }

  public init(from decoder: any Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = try c.decode(String.self, forKey: .id)
    at = EpochMillis((try? c.decode(Double.self, forKey: .at)) ?? 0)
    read = (try? c.decode(Bool.self, forKey: .read)) ?? false
    kind = (try? c.decode(String.self, forKey: .kind)) ?? "notice"
    botId = try? c.decode(String.self, forKey: .botId)
    botName = try? c.decode(String.self, forKey: .botName)
    threadId = try? c.decode(String.self, forKey: .threadId)
    title = (try? c.decode(String.self, forKey: .title)) ?? ""
    body = (try? c.decode(String.self, forKey: .body)) ?? ""
  }

  public init(id: String, at: EpochMillis, read: Bool, kind: String = "notice", botId: String? = nil, botName: String? = nil, threadId: String? = nil, title: String, body: String) {
    self.id = id
    self.at = at
    self.read = read
    self.kind = kind
    self.botId = botId
    self.botName = botName
    self.threadId = threadId
    self.title = title
    self.body = body
  }
}

struct NotificationList: Decodable, Sendable { var notifications: [WireNotification] }
struct MessageAnswer: Decodable, Sendable { var message: WireMessage }

/// The reactions a message takes, in the order the picker shows them (`server/reactions.ts`).
public enum Reactions {
  public static let all = ["👍", "👎", "❤️", "😂", "🎉", "👀"]
}

extension APIClient {
  /// `POST /api/bots {name, greeting: false, settings: {color, mascotBody}}`: a new bot with an empty chat. The look
  /// goes in `settings`; top-level look fields are dropped by the place's new-bot defaults. A full plan answers 409 with
  /// `code: bot_limit`.
  public func createBot(name: String, color: String, mascotBody: String) async throws(DuskError) -> WireBot {
    try await createBot(["name": .string(String(name.prefix(80))), "greeting": .bool(false),
                         "settings": .object(["color": .string(color), "mascotBody": .string(mascotBody)])])
  }

  /// `POST /api/bots/:id/messages/:mid/edit {text, threadId, sendId}`: the edited words go in as a sibling of the
  /// original and a turn starts from them.
  public func editMessage(botId: String, messageId: String, text: String, threadId: String, sendId: String) async throws(DuskError) -> WireMessage {
    let path = "/api/bots/\(try pathId(botId))/messages/\(try pathId(messageId))/edit"
    let body: JSONObject = ["text": .string(text), "threadId": .string(try pathId(threadId)), "sendId": .string(sendId)]
    return try await decode(MessageAnswer.self, .json("POST", path, body)).message
  }

  /// `POST /api/bots/:id/active-branch {messageId, threadId}`: shows the branch that ends at `messageId`.
  public func activeBranch(botId: String, messageId: String, threadId: String) async throws(DuskError) -> String? {
    let path = "/api/bots/\(try pathId(botId))/active-branch"
    let answer = try await decode(JSONObject.self, .json("POST", path, ["messageId": .string(try pathId(messageId)), "threadId": .string(try pathId(threadId))]))
    return answer["activeLeafId"]?.stringValue
  }

  /// `POST /api/threads/:tid/messages/:mid/reactions {emoji, on}`: one reaction per person; a new one replaces theirs.
  public func react(threadId: String, messageId: String, emoji: String, on: Bool) async throws(DuskError) -> WireMessage {
    let path = "/api/threads/\(try pathId(threadId))/messages/\(try pathId(messageId))/reactions"
    return try await decode(MessageAnswer.self, .json("POST", path, ["emoji": .string(emoji), "on": .bool(on)])).message
  }

  /// `GET /api/notifications`: the inbox, newest first.
  public func notifications() async throws(DuskError) -> [WireNotification] {
    try await decode(NotificationList.self, APIRequest("GET", "/api/notifications")).notifications
  }

  /// `POST /api/notifications/read-all`.
  public func readAllNotifications() async throws(DuskError) {
    _ = try await data(.json("POST", "/api/notifications/read-all", [:]))
  }

  /// `POST /api/notifications/:id/read`.
  public func readNotification(id: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/notifications/\(try pathId(id))/read", [:]))
  }
}
