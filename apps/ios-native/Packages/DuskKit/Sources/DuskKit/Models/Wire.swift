import Foundation

// Wire types of a dusk bot place (shared/wire.ts). Each keeps its raw JSON object (`raw`) so fields not modelled here
// stay readable and a decoded value encodes back to what the server sent.

/// Milliseconds since 1970, as every place timestamp is sent.
public typealias EpochMillis = Int64

func rawObject(from decoder: any Decoder) throws -> JSONObject {
  try decoder.singleValueContainer().decode(JSONObject.self)
}

func requireString(_ raw: JSONObject, _ key: String, _ decoder: any Decoder) throws -> String {
  guard let value = raw[key]?.stringValue else {
    throw DecodingError.keyNotFound(AnyKey(key), .init(codingPath: decoder.codingPath, debugDescription: "missing string \(key)"))
  }
  return value
}

extension JSONValue {
  var millis: EpochMillis? { doubleValue.map { EpochMillis($0) } }
}

/// The model a chat runs on (`ModelSelection`, wire.ts:50-57).
public struct ModelSelection: Codable, Sendable, Hashable {
  public var instanceId: String
  public var model: String
  /// `none|low|medium|high|xhigh|max`.
  public var effort: String?
  public var variant: String?

  public init(instanceId: String, model: String, effort: String? = nil, variant: String? = nil) {
    self.instanceId = instanceId
    self.model = model
    self.effort = effort
    self.variant = variant
  }
}

/// One attachment on a message.
public struct WireAttachment: Codable, Sendable, Hashable {
  /// `image`, `file` or `audio`.
  public var kind: String
  public var path: String
  public var mime: String
  public var name: String?
  public var bytes: Int?
  public var durationMs: Int?
  public var text: String?

  /// The basename for `GET /api/attachments/<basename>` (images only).
  public var basename: String { (path as NSString).lastPathComponent }
}

/// The `tool` block of an activity row.
public struct WireTool: Codable, Sendable, Hashable {
  public var name: String
  public var ok: Bool?
  public var summary: String?
  public var label: String?
  public var partial: Bool?
  public var terminal: Bool?
  public var newSession: Bool?
}

/// One transcript row (`WireMessage`, wire.ts:465-663).
public struct WireMessage: Codable, Sendable, Hashable, Identifiable, RawBacked {
  public var id: String
  /// `bot` or `user`.
  public var role: String
  /// `text|options|activity|screen|connector|secret|signin|routine.run|goal.run|digest|compaction|call|widget|app`.
  public var kind: String
  public var text: String?
  public var at: EpochMillis
  public var parentId: String?
  public var sendId: String?
  public var turnId: String?
  public var requestMessageId: String?
  public var turnTerminal: Bool
  public var attachments: [WireAttachment]
  public var tool: WireTool?
  public var queued: Bool
  public var queueId: String?
  /// The full object the server sent, for fields not modelled above (card, reactions, media, from, …).
  public var raw: JSONObject

  public var isUser: Bool { role == "user" }
  public var isBot: Bool { role == "bot" }

  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    try self.init(raw: raw, decoder: decoder)
  }

  init(raw: JSONObject, decoder: (any Decoder)? = nil) throws {
    guard let id = raw["id"]?.stringValue, let role = raw["role"]?.stringValue, let kind = raw["kind"]?.stringValue else {
      throw DecodingError.dataCorrupted(.init(codingPath: decoder?.codingPath ?? [], debugDescription: "message needs id, role, kind"))
    }
    self.init(id: id, role: role, kind: kind, raw: raw)
  }

  private init(id: String, role: String, kind: String, raw: JSONObject) {
    self.id = id
    self.role = role
    self.kind = kind
    text = raw["text"]?.stringValue
    at = raw["at"]?.millis ?? 0
    parentId = raw["parentId"]?.stringValue
    sendId = raw["sendId"]?.stringValue
    turnId = raw["turnId"]?.stringValue
    requestMessageId = raw["requestMessageId"]?.stringValue
    turnTerminal = raw["turnTerminal"]?.boolValue ?? false
    attachments = (try? raw["attachments"]?.decode([WireAttachment].self)) ?? []
    tool = try? raw["tool"]?.decode(WireTool.self)
    queued = raw["queued"]?.boolValue ?? false
    queueId = raw["queueId"]?.stringValue
    self.raw = raw
  }

  /// A local message the client draws before the server echoes it (optimistic send, live reply bubble).
  public init(id: String, role: String, kind: String = "text", text: String?, at: EpochMillis, parentId: String? = nil, sendId: String? = nil, turnId: String? = nil) {
    var raw: JSONObject = ["id": .string(id), "role": .string(role), "kind": .string(kind), "at": .number(Double(at))]
    if let text { raw["text"] = .string(text) }
    if let parentId { raw["parentId"] = .string(parentId) }
    if let sendId { raw["sendId"] = .string(sendId) }
    if let turnId { raw["turnId"] = .string(turnId) }
    self.init(id: id, role: role, kind: kind, raw: raw)
  }

  public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    try container.encode(raw)
  }

  /// This message with `raw[key]` replaced, typed fields re-read.
  public func with(_ key: String, _ value: JSONValue?) -> WireMessage {
    var raw = self.raw
    raw[key] = value
    return WireMessage(id: id, role: role, kind: kind, raw: raw)
  }

  /// The `card` block (option cards, approvals), raw.
  public var card: JSONValue? { raw["card"] }
  /// Reactions `[{emoji, by, name?, at?}]`, raw.
  public var reactions: JSONValue? { raw["reactions"] }
  /// The sender in a room `{botId, name, color}`.
  public var from: JSONValue? { raw["from"] }
}

/// One thread of a bot (`WireTask`, wire.ts:136-211).
public struct WireTask: Codable, Sendable, Hashable, Identifiable, RawBacked {
  public var threadId: String
  public var title: String
  public var createdAt: EpochMillis
  public var updatedAt: EpochMillis?
  public var lastThreadOrderAt: EpochMillis?
  public var pinned: Bool
  public var archivedAt: EpochMillis?
  public var unread: Bool
  public var busy: Bool
  public var activity: String?
  public var modelSelection: ModelSelection?
  public var followsBotModel: Bool
  /// A routine's or background run's thread: never listed.
  public var background: Bool
  public var raw: JSONObject

  public var id: String { threadId }

  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    threadId = try requireString(raw, "threadId", decoder)
    title = raw["title"]?.stringValue ?? ""
    createdAt = raw["createdAt"]?.millis ?? 0
    updatedAt = raw["updatedAt"]?.millis
    lastThreadOrderAt = raw["lastThreadOrderAt"]?.millis
    pinned = raw["pinned"]?.boolValue ?? false
    archivedAt = raw["archivedAt"]?.millis
    unread = raw["unread"]?.boolValue ?? false
    busy = raw["busy"]?.boolValue ?? false
    activity = raw["activity"]?.stringValue
    modelSelection = try? raw["modelSelection"]?.decode(ModelSelection.self)
    followsBotModel = raw["followsBotModel"]?.boolValue ?? false
    background = raw["background"].isTruthy || raw["routineRunId"].isTruthy
    self.raw = raw
  }

  public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    try container.encode(raw)
  }

  /// Sort key of the thread list: `lastThreadOrderAt ?? createdAt` (wire.ts:668-679).
  public var orderAt: EpochMillis { lastThreadOrderAt ?? createdAt }
}

/// A bot as the place lists it (`WireBot`, wire.ts:280-425), plus the transcript page `/api/bots` attaches.
public struct WireBot: Codable, Sendable, Hashable, Identifiable, RawBacked {
  public var id: String
  /// The bot's current thread.
  public var threadId: String
  public var mainThreadId: String?
  public var name: String
  public var title: String
  public var description: String
  /// `green|blue|red|orange|purple|cyan|pink|yellow|teal|coral|brown|silver|chrome`.
  public var color: String
  public var avatarUrl: String?
  public var unread: Bool
  public var modelSelection: ModelSelection?
  public var pinned: Bool
  public var hidden: Bool
  /// The folder this chat sits in on the home screen.
  public var section: String?
  public var busy: Bool
  /// `working|waiting-on-you|idle|no-signal|dead|parked.computer`.
  public var activity: String?
  public var createdAt: EpochMillis
  public var chiefOfStaff: Bool
  /// Threads, newest first, as the server sends them.
  public var tasks: [WireTask]
  /// Present only on `/api/bots` and task-switch answers.
  public var messages: [WireMessage]?
  public var hasMore: Bool?
  public var activeLeafId: String?
  public var raw: JSONObject

  public init(from decoder: any Decoder) throws {
    var raw = try rawObject(from: decoder)
    id = try requireString(raw, "id", decoder)
    threadId = raw["threadId"]?.stringValue ?? ""
    mainThreadId = raw["mainThreadId"]?.stringValue
    name = raw["name"]?.stringValue ?? ""
    title = raw["title"]?.stringValue ?? ""
    description = raw["description"]?.stringValue ?? ""
    color = raw["color"]?.stringValue ?? "chrome"
    avatarUrl = raw["avatarUrl"]?.stringValue
    unread = raw["unread"]?.boolValue ?? false
    modelSelection = try? raw["modelSelection"]?.decode(ModelSelection.self)
    pinned = raw["pinned"]?.boolValue ?? false
    hidden = raw["hidden"]?.boolValue ?? false
    section = raw["section"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 }
    busy = raw["busy"]?.boolValue ?? false
    activity = raw["activity"]?.stringValue
    createdAt = raw["createdAt"]?.millis ?? 0
    chiefOfStaff = raw["chiefOfStaff"]?.boolValue ?? false
    tasks = (raw["tasks"]?.arrayValue ?? []).compactMap { try? $0.decode(WireTask.self) }
    messages = raw["messages"]?.arrayValue.map { $0.compactMap { $0.objectValue.flatMap { try? WireMessage(raw: $0) } } }
    hasMore = raw["hasMore"]?.boolValue
    activeLeafId = raw["activeLeafId"]?.stringValue
    // the transcript page is held by the chat store, not repeated in every copy of the bot
    raw["messages"] = nil
    raw["soul"] = nil
    self.raw = raw
  }

  public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    try container.encode(raw)
  }

  /// Threads a list shows: not background runs, not archived; pinned first, then newest activity.
  public var visibleTasks: [WireTask] {
    tasks.filter { !$0.background && $0.archivedAt == nil }.sorted { a, b in
      if a.pinned != b.pinned { return a.pinned }
      return a.orderAt > b.orderAt
    }
  }
}

/// A room (`WireGroup`, wire.ts:875-964).
public struct WireGroup: Codable, Sendable, Hashable, Identifiable, RawBacked {
  public var id: String
  public var threadId: String
  public var name: String
  public var memberIds: [String]
  public var unread: Bool
  public var section: String?
  public var working: Bool
  public var tasks: [WireTask]
  public var messages: [WireMessage]?
  public var hasMore: Bool?
  public var activeLeafId: String?
  public var raw: JSONObject

  public init(from decoder: any Decoder) throws {
    var raw = try rawObject(from: decoder)
    id = try requireString(raw, "id", decoder)
    threadId = raw["threadId"]?.stringValue ?? ""
    name = raw["name"]?.stringValue ?? ""
    memberIds = raw["memberIds"]?.arrayValue?.compactMap(\.stringValue) ?? []
    unread = raw["unread"]?.boolValue ?? false
    section = raw["section"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 }
    working = raw["working"]?.boolValue ?? false
    tasks = (raw["tasks"]?.arrayValue ?? []).compactMap { try? $0.decode(WireTask.self) }
    messages = raw["messages"]?.arrayValue.map { $0.compactMap { $0.objectValue.flatMap { try? WireMessage(raw: $0) } } }
    hasMore = raw["hasMore"]?.boolValue
    activeLeafId = raw["activeLeafId"]?.stringValue
    raw["messages"] = nil
    self.raw = raw
  }

  public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    try container.encode(raw)
  }
}

/// A follow-up waiting behind a running turn.
public struct QueuedFollowUp: Codable, Sendable, Hashable {
  public var queueId: String
  public var text: String
  /// `capacity` or `group-turn`.
  public var reason: String?
}

/// `GET /api/bots` (section 2.1).
public struct BotsSnapshot: Decodable, Sendable {
  public var bots: [WireBot]
  public var groups: [WireGroup]
  /// Folder names in workspace order.
  public var sections: [String]
  public var botQueuedMessages: [String: [QueuedFollowUp]]
  /// Resume point for `/api/events`.
  public var cursor: String?

  enum CodingKeys: String, CodingKey { case bots, groups, sections, botQueuedMessages, cursor }

  public init(from decoder: any Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    bots = try c.decode([WireBot].self, forKey: .bots)
    groups = c.lenient([WireGroup].self, .groups) ?? []
    sections = c.lenient([String].self, .sections) ?? []
    botQueuedMessages = c.lenient([String: [QueuedFollowUp]].self, .botQueuedMessages) ?? [:]
    cursor = c.lenient(String.self, .cursor)
  }

  public init(bots: [WireBot], groups: [WireGroup], sections: [String], botQueuedMessages: [String: [QueuedFollowUp]] = [:], cursor: String? = nil) {
    self.bots = bots
    self.groups = groups
    self.sections = sections
    self.botQueuedMessages = botQueuedMessages
    self.cursor = cursor
  }
}

/// `GET /api/threads/:threadId/messages` (section 2.4).
public struct MessagesPage: Decodable, Sendable {
  /// Oldest to newest.
  public var messages: [WireMessage]
  public var hasMore: Bool
  public var activeLeafId: String?

  enum CodingKeys: String, CodingKey { case messages, hasMore, activeLeafId }

  public init(from decoder: any Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    messages = try c.decode([WireMessage].self, forKey: .messages)
    hasMore = c.lenient(Bool.self, .hasMore) ?? false
    activeLeafId = c.lenient(String.self, .activeLeafId)
  }

  public init(messages: [WireMessage], hasMore: Bool, activeLeafId: String?) {
    self.messages = messages
    self.hasMore = hasMore
    self.activeLeafId = activeLeafId
  }
}

/// The `202` answer of `POST /api/bots/:id/messages` (section 2.5).
public enum SendOutcome: Sendable, Hashable {
  /// Delivered; `message` is the stored user row.
  case sent(threadId: String, message: WireMessage, steered: Bool)
  /// A turn is running; the text waits in the follow-up queue.
  case queued(threadId: String, queueId: String, reason: String?)
  /// A slash command (`/new`, `/compact`) ran.
  case command(threadId: String, command: String)
}

extension SendOutcome: Decodable {
  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    let threadId = raw["threadId"]?.stringValue ?? ""
    if raw["queued"]?.boolValue == true {
      self = .queued(threadId: threadId, queueId: raw["queueId"]?.stringValue ?? "", reason: raw["reason"]?.stringValue)
    } else if let command = raw["command"]?.stringValue {
      self = .command(threadId: threadId, command: command)
    } else if let message = raw["message"]?.objectValue {
      self = .sent(threadId: threadId, message: try WireMessage(raw: message, decoder: decoder), steered: raw["steered"]?.boolValue ?? false)
    } else {
      throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "unknown send answer"))
    }
  }
}

/// How a follow-up joins a running turn.
public enum FollowUp: String, Sendable, Codable {
  case steer, queue, restart
}

/// One model choice of an instance.
public struct ModelOption: Codable, Sendable, Hashable, Identifiable {
  public var id: String
  public var label: String?
  public var variants: [JSONValue]?
  public var effortLevels: [String]?
}

/// One AI engine connected to the place (`GET /api/instances`, section 2.9).
public struct EngineInstance: Codable, Sendable, Hashable, Identifiable {
  public var instanceId: String
  public var driverKind: String
  public var displayName: String
  /// `available` or `unavailable`.
  public var state: String
  public var reason: String?
  public var defaultModel: String?
  public var models: [ModelOption]
  public var raw: JSONObject

  public var id: String { instanceId }
  public var isAvailable: Bool { state == "available" }

  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    instanceId = try requireString(raw, "instanceId", decoder)
    driverKind = raw["driverKind"]?.stringValue ?? ""
    displayName = raw["displayName"]?.stringValue ?? instanceId
    state = raw["snapshot"]?["state"]?.stringValue ?? "unavailable"
    reason = raw["snapshot"]?["reason"]?.stringValue
    defaultModel = raw["models"]?["default"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 }
    models = (raw["models"]?["options"]?.arrayValue ?? []).compactMap { try? $0.decode(ModelOption.self) }
    self.raw = raw
  }

  /// The members this type reads, under their wire names.
  public func encode(to encoder: any Encoder) throws {
    let read: JSONObject = [
      "instanceId": raw["instanceId"] ?? .string(instanceId), "driverKind": .string(driverKind), "displayName": .string(displayName),
      "snapshot": raw["snapshot"] ?? .null, "models": raw["models"] ?? .null, "icon": raw["icon"] ?? .null,
    ]
    var container = encoder.singleValueContainer()
    try container.encode(read)
  }
}

/// `201` answer of an image upload.
public struct UploadedImage: Codable, Sendable, Hashable {
  public var path: String
  public var mime: String
  public var bytes: Int
  public var media: MediaSize?
}

/// `201` answer of a file upload.
public struct UploadedFile: Codable, Sendable, Hashable {
  public var path: String
  public var name: String
  public var bytes: Int
  public var mime: String?
}

public struct MediaSize: Codable, Sendable, Hashable {
  public var w: Double
  public var h: Double
}

/// `GET /api/auth/session`.
public struct AuthSession: Decodable, Sendable, Hashable {
  public var kind: String
  public var id: String?
  public var label: String?
  public var scopes: [String]
  public var expiresAt: EpochMillis?
  public var environmentId: String?
  public var email: String?
  /// The place is a dusk cloud: a bot's computer there is its own machine unless it is set to the browser.
  public var cloudHome: Bool?

  /// The session may change settings (`settingsWrite` capability).
  public var isAdmin: Bool { scopes.contains("admin") }
}

/// A paired phone as the place records it.
public struct PairedDevice: Codable, Sendable, Hashable {
  public var id: String
  public var name: String
  public var platform: String?
  public var createdAt: EpochMillis?
  public var lastSeenAt: EpochMillis?
  public var expiresAt: EpochMillis?
}

/// `GET /api/mobile/device`.
public struct DeviceStatus: Decodable, Sendable, Hashable {
  public var device: PairedDevice
  public var delivering: Bool?
  public var previewKey: Bool?
}

/// A synced UI preference `{value, at}` (`/api/settings-sync/ui`).
public struct SyncedPref: Codable, Sendable, Hashable {
  public var value: JSONValue?
  public var at: EpochMillis
}

/// What the place says about itself at `/.well-known/duskbot/environment`.
public struct EnvironmentInfo: Decodable, Sendable, Hashable {
  public var environmentId: String
  public var label: String?
  public var platform: String?
  public var version: String?
  public var minMobile: Int?

  enum CodingKeys: String, CodingKey { case environmentId, label, platform, version, capabilities }
  enum CapabilityKeys: String, CodingKey { case minMobile }

  public init(from decoder: any Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    environmentId = try c.decode(String.self, forKey: .environmentId)
    label = c.lenient(String.self, .label)
    platform = c.lenient(String.self, .platform)
    version = c.lenient(String.self, .version)
    minMobile = (try? c.nestedContainer(keyedBy: CapabilityKeys.self, forKey: .capabilities))?.lenient(Int.self, .minMobile)
  }
}

/// One stored message `GET /api/search` found.
public struct SearchHit: Decodable, Sendable, Hashable, Identifiable {
  public var botId: String?
  public var groupId: String?
  public var name: String
  public var threadId: String
  public var messageId: String
  public var role: String
  public var at: EpochMillis
  public var snippet: String
  /// UTF-16 offset of the match in `snippet`.
  public var matchStart: Int
  public var matchLength: Int
  public var task: String?

  public var id: String { messageId }
}

struct SearchAnswer: Decodable {
  var hits: [SearchHit]
}
