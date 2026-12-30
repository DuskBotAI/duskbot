import Foundation

/// One live turn event (`RuntimeEvent`, shared/runtime-events.ts). Only the fields the chat reads are typed; the rest
/// stay in `raw`.
public struct RuntimeEvent: Decodable, Sendable, Hashable {
  /// `turn.started`, `content.delta`, `turn.progress`, `item.started`, `item.completed`, `turn.completed`, …
  public var type: String
  public var threadId: String
  public var turnId: String?
  public var itemId: String?
  /// `content.delta`: `assistant_text` or `reasoning_text`.
  public var streamKind: String?
  public var delta: String?
  /// `item.*`: `assistant_text`, `tool`, `reasoning`.
  public var itemType: String?
  public var text: String?
  /// `turn.completed`.
  public var ok: Bool?
  /// `runtime.error` / `runtime.notice`.
  public var message: String?
  /// `turn.progress`.
  public var progress: TurnProgress?
  public var raw: JSONObject

  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    try self.init(raw: raw)
  }

  init(raw: JSONObject) throws {
    guard let type = raw["type"]?.stringValue, let threadId = raw["threadId"]?.stringValue else {
      throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "runtime event needs type and threadId"))
    }
    self.type = type
    self.threadId = threadId
    turnId = raw["turnId"]?.stringValue
    itemId = raw["itemId"]?.stringValue
    streamKind = raw["streamKind"]?.stringValue
    delta = raw["delta"]?.stringValue
    itemType = raw["itemType"]?.stringValue
    text = raw["text"]?.stringValue
    ok = raw["ok"]?.boolValue
    message = raw["message"]?.stringValue
    progress = type == "turn.progress" ? TurnProgress(raw: raw) : nil
    self.raw = raw
  }
}

/// A live status step (`turn.progress`, shared/turn-progress.ts:24-46).
public struct TurnProgress: Sendable, Hashable {
  /// `write|edit|command|web|read|fetch|search|tool`.
  public var activity: String
  public var tool: String?
  public var file: String?
  public var bytes: Int?
  public var itemId: String?
  public var target: String?
  public var detail: String?
  /// `{kind:"output",at}` or `{kind:"network"|"busy"|"idle"}`.
  public var quiet: JSONValue?
  public var tail: [String]?
  /// The bot's own status words (≤ 40 chars).
  public var label: String?

  init(raw: JSONObject) {
    activity = raw["activity"]?.stringValue ?? "tool"
    tool = raw["tool"]?.stringValue
    file = raw["file"]?.stringValue
    bytes = raw["bytes"]?.intValue
    itemId = raw["itemId"]?.stringValue
    target = raw["target"]?.stringValue
    detail = raw["detail"]?.stringValue
    quiet = raw["quiet"]
    tail = raw["tail"]?.arrayValue?.compactMap(\.stringValue)
    label = raw["label"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 }
  }

  public init(activity: String, tool: String? = nil, file: String? = nil, bytes: Int? = nil, itemId: String? = nil, target: String? = nil, detail: String? = nil, label: String? = nil) {
    self.activity = activity
    self.tool = tool
    self.file = file
    self.bytes = bytes
    self.itemId = itemId
    self.target = target
    self.detail = detail
    self.label = label
  }
}

/// One frame of `GET /api/events` (`ServerFrame`, shared/wire.ts:1001-1050).
public enum ServerFrame: Sendable {
  /// First frame of a connection; `resumed:false` means the client must reload its snapshot.
  case hello(cursor: String, resumed: Bool)
  case ping
  case message(threadId: String, message: WireMessage)
  case messagePatch(threadId: String, message: WireMessage)
  case thread(threadId: String, activeLeafId: String?)
  case bot(WireBot)
  case botDeleted(botId: String)
  case botsOrder(botIds: [String])
  case sections([String])
  case group(WireGroup)
  case groupDeleted(groupId: String)
  case botQueued(queues: [String: [QueuedFollowUp]])
  case notify(JSONValue)
  case runtime(RuntimeEvent)
  /// A frame kind the core chat does not use (`config`, `routine*`, `screen`, …).
  case other(kind: String, raw: JSONObject)

  /// Decodes the JSON of one `data:` line.
  public static func decode(_ data: Data) throws -> ServerFrame {
    let raw = try JSONDecoder().decode(JSONObject.self, from: data)
    guard let kind = raw["kind"]?.stringValue else {
      throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "frame without kind"))
    }
    func message() throws -> WireMessage {
      guard let object = raw["message"]?.objectValue else { throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "\(kind) without message")) }
      return try WireMessage(raw: object)
    }
    let threadId = raw["threadId"]?.stringValue ?? ""
    switch kind {
    case "hello": return .hello(cursor: raw["cursor"]?.stringValue ?? "", resumed: raw["resumed"]?.boolValue ?? false)
    case "ping": return .ping
    case "message": return .message(threadId: threadId, message: try message())
    case "message.patch": return .messagePatch(threadId: threadId, message: try message())
    case "thread": return .thread(threadId: threadId, activeLeafId: raw["activeLeafId"]?.stringValue)
    case "bot":
      guard let bot = raw["bot"] else { break }
      return .bot(try bot.decode(WireBot.self))
    case "bot.deleted": return .botDeleted(botId: raw["botId"]?.stringValue ?? "")
    case "bots.order": return .botsOrder(botIds: raw["botIds"]?.arrayValue?.compactMap(\.stringValue) ?? [])
    case "sections": return .sections(raw["sections"]?.arrayValue?.compactMap(\.stringValue) ?? [])
    case "group":
      guard let group = raw["group"] else { break }
      return .group(try group.decode(WireGroup.self))
    case "group.deleted": return .groupDeleted(groupId: raw["groupId"]?.stringValue ?? "")
    case "bot.queued": return .botQueued(queues: (try? raw["queues"]?.decode([String: [QueuedFollowUp]].self)) ?? [:])
    case "notify": return .notify(raw["notification"] ?? .null)
    case "runtime":
      guard let event = raw["event"]?.objectValue else { break }
      return .runtime(try RuntimeEvent(raw: event))
    default: break
    }
    return .other(kind: kind, raw: raw)
  }
}
