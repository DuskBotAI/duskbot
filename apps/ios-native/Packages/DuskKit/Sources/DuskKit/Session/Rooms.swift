import Foundation

/// What became of a room line: it landed, or waits in the room's queue behind the running turn.
public enum RoomSent: Sendable, Equatable {
  case landed(threadId: String)
  case queued(queueId: String, threadId: String)
}

/// A room line waiting behind the running turn: Send now puts it into that turn, Delete drops it.
public struct RoomQueuedLine: Sendable, Hashable, Identifiable {
  public var queueId: String
  public var text: String
  public var id: String { queueId }

  public init(queueId: String, text: String) {
    self.queueId = queueId
    self.text = text
  }
}

/// Room names as the place takes them: trimmed, on one line, at most 100 characters.
public enum RoomNames {
  public static let max = 100

  public static func clean(_ name: String) -> String {
    let oneLine = name.replacing(/\s*[\r\n]+\s*/, with: " ").trimmingCharacters(in: .whitespacesAndNewlines)
    return String(oneLine.prefix(max)).trimmingCharacters(in: .whitespaces)
  }
}

/// The @ list of a room's composer (src/lib/mentions.ts) and the ids a send carries (shared/room-mentions.ts).
/// Offsets count Characters, as SwiftUI's text and selection do.
public enum RoomMentions {
  /// shared/room-mentions.ts MENTION_PICKS_MAX
  public static let max = 20
  static let queryMax = 24
  static let opening: Set<Character> = Set("(*_~[{<'\"‘“〈《「『【（")

  public struct Query: Sendable, Equatable {
    public var start: Int
    public var query: String
  }

  /// The @word being typed at `caret`, or nil when the caret is not in one.
  public static func query(in text: String, caret: Int) -> Query? {
    let chars = Array(text)
    let upto = chars.prefix(Swift.max(0, Swift.min(caret, chars.count)))
    guard let at = upto.lastIndex(of: "@") else { return nil }
    if at > 0, !upto[at - 1].isWhitespace { return nil }
    let query = String(upto[(at + 1)...])
    if query.count > queryMax || query.contains("@") || query.contains("\n") { return nil }
    return Query(start: at, query: query)
  }

  /// Members whose name holds `query`; none once a whole name has been typed and followed by a space.
  public static func choices<T>(_ pool: [T], query: String, name: (T) -> String) -> [T] {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    if query.hasSuffix(" ") && pool.contains(where: { name($0).lowercased() == q }) { return [] }
    return pool.filter { q.isEmpty || name($0).lowercased().contains(q) }
  }

  /// `text` with the @word at `query` replaced by `@name `, and where the caret goes after it.
  public static func insert(_ text: String, query: Query, caret: Int, name: String) -> (text: String, caret: Int) {
    let chars = Array(text)
    let end = Swift.min(Swift.max(caret, query.start), chars.count)
    let tag = "@\(name) "
    return (String(chars[..<query.start]) + tag + String(chars[end...]), query.start + tag.count)
  }

  /// The ids a send carries: of the bots picked from the @ list (`picked`, id to name), those whose name `text` still
  /// @-tags as a whole word, in the order the text names them, at most `max`.
  public static func picks(_ text: String, picked: [String: String]) -> [String] {
    let candidates = picked.filter { !$0.value.trimmingCharacters(in: .whitespaces).isEmpty }.sorted { $0.value.count > $1.value.count }
    guard !candidates.isEmpty else { return [] }
    let chars = Array(text)
    var out: [String] = []
    for at in chars.indices where chars[at] == "@" {
      guard at == 0 || chars[at - 1].isWhitespace || opening.contains(chars[at - 1]) else { continue }
      let rest = Array(chars[(at + 1)...])
      let hit = candidates.first { _, name in
        let named = Array(name)
        guard rest.count >= named.count, String(rest[..<named.count]).lowercased() == name.lowercased() else { return false }
        return !continues(rest, from: named.count)
      }
      if let hit, !out.contains(hit.key) { out.append(hit.key) }
    }
    return Array(out.prefix(max))
  }

  private static func continues(_ rest: [Character], from index: Int) -> Bool {
    guard index < rest.count else { return false }
    let next = rest[index]
    return next.isLetter || next.isNumber || next == "_" || next.unicodeScalars.contains { $0.properties.generalCategory == .nonspacingMark }
  }
}

extension APIClient {
  /// `POST /api/groups/:id/messages {text, threadId, sendId, mode, mentions}`: a line to a room. It lands at once, or
  /// waits in the room's queue while a turn runs.
  @discardableResult
  public func sendToRoom(groupId: String, threadId: String, text: String, sendId: String = UUID().uuidString, mentions: [String] = []) async throws(DuskError) -> RoomSent {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty, !words.contains("\0") else { throw .invalidInput("empty text") }
    var body: JSONObject = ["text": .string(words), "threadId": .string(try pathId(threadId)), "sendId": .string(sendId), "mode": .string("chat")]
    var seen = Set<String>()
    let picks = mentions.filter { seen.insert($0).inserted }.prefix(RoomMentions.max)
    if !picks.isEmpty { body["mentions"] = .array(picks.map(JSONValue.string)) }
    let answer = try await decode(JSONObject.self, .json("POST", "/api/groups/\(try pathId(groupId))/messages", body))
    let landed = answer["threadId"]?.stringValue ?? threadId
    if answer["queued"]?.boolValue == true, let queueId = answer["queueId"]?.stringValue { return .queued(queueId: queueId, threadId: landed) }
    return .landed(threadId: landed)
  }

  /// `POST /api/groups/:id/queue/:queueId/steer {threadId}`: Send now. False when the room keeps it queued.
  public func steerRoomQueued(groupId: String, threadId: String, queueId: String) async throws(DuskError) -> Bool {
    let answer = try await decode(JSONObject.self, .json("POST", "/api/groups/\(try pathId(groupId))/queue/\(try pathId(queueId))/steer", ["threadId": .string(try pathId(threadId))]))
    return answer["steered"]?.boolValue == true
  }

  /// `DELETE /api/groups/:id/queue/:queueId {threadId}`. False when it had already gone into a turn.
  public func deleteRoomQueued(groupId: String, threadId: String, queueId: String) async throws(DuskError) -> Bool {
    do throws(DuskError) {
      _ = try await data(.json("DELETE", "/api/groups/\(try pathId(groupId))/queue/\(try pathId(queueId))", ["threadId": .string(try pathId(threadId))]))
      return true
    } catch {
      if case .http(404, _, _) = error { return false }
      throw error
    }
  }

  /// `PATCH /api/groups/:id {name?, memberIds?}`: the room as it stands. A room keeps at least one member.
  public func updateRoom(groupId: String, name: String? = nil, memberIds: [String]? = nil) async throws(DuskError) -> WireGroup? {
    var body: JSONObject = [:]
    if let name {
      let clean = RoomNames.clean(name)
      guard !clean.isEmpty else { throw .invalidInput("empty room name") }
      body["name"] = .string(clean)
    }
    if let memberIds {
      var seen = Set<String>()
      let ids = memberIds.filter { seen.insert($0).inserted }
      guard !ids.isEmpty else { throw .invalidInput("a room keeps at least one member") }
      body["memberIds"] = .array(ids.map(JSONValue.string))
    }
    let answer = try await decode(JSONObject.self, .json("PATCH", "/api/groups/\(try pathId(groupId))", body))
    return try? answer["group"]?.decode(WireGroup.self)
  }
}
