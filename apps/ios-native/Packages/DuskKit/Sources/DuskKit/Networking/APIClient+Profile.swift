import Foundation

/// A routine as the profile lists it.
public struct BotRoutine: Sendable, Hashable, Identifiable {
  public var id: String
  public var name: String
  public var botId: String
  public var enabled: Bool
  public var schedule: JSONObject
  public var prompt: String
  public var nextRunAt: Date?

  init?(raw: JSONObject) {
    guard let id = raw["id"]?.stringValue else { return nil }
    self.id = id
    name = raw["name"]?.stringValue ?? ""
    botId = raw["botId"]?.stringValue ?? ""
    enabled = raw["enabled"]?.boolValue ?? false
    schedule = raw["schedule"]?.objectValue ?? [:]
    prompt = raw["prompt"]?.stringValue ?? ""
    nextRunAt = raw["nextRunAt"]?.doubleValue.map { Date(timeIntervalSince1970: $0 / 1000) }
  }
}

/// One memory file: MEMORY.md or a topic file.
public struct MemoryDoc: Sendable, Hashable {
  public var path: String
  public var text: String
  public var hash: String
  public var exists: Bool

  init?(raw: JSONObject) {
    guard let path = raw["path"]?.stringValue else { return nil }
    self.path = path
    text = raw["text"]?.stringValue ?? ""
    hash = raw["hash"]?.stringValue ?? ""
    exists = raw["exists"]?.boolValue ?? true
  }
}

/// A skill installed on a bot.
public struct BotSkill: Sendable, Hashable, Identifiable {
  public var name: String
  public var description: String
  public var enabled: Bool
  public var id: String { name }

  init?(raw: JSONObject) {
    guard let name = raw["name"]?.stringValue else { return nil }
    self.name = name
    description = raw["description"]?.stringValue ?? ""
    enabled = raw["enabled"]?.boolValue ?? true
  }
}

/// A voice the place can speak in.
public struct TTSVoice: Sendable, Hashable, Identifiable {
  public var id: String
  public var label: String
}

/// The answer to saving a memory file: the saved doc, or the text that changed under the save.
public enum MemorySave: Sendable {
  case saved(MemoryDoc)
  case conflict
}

extension APIClient {
  /// `GET /api/routines`: every routine visible to this device.
  public func routines() async throws(DuskError) -> [BotRoutine] {
    let answer = try await decode(JSONObject.self, APIRequest("GET", "/api/routines"))
    return (answer["routines"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(BotRoutine.init(raw:)) }
  }

  /// `PATCH /api/routines/:id {enabled}`.
  public func setRoutine(id: String, enabled: Bool) async throws(DuskError) {
    _ = try await data(.json("PATCH", "/api/routines/\(try pathId(id))", ["enabled": .bool(enabled)]))
  }

  /// `POST /api/routines/:id/run`.
  public func runRoutine(id: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/routines/\(try pathId(id))/run", [:]))
  }

  /// `DELETE /api/routines/:id`.
  public func deleteRoutine(id: String) async throws(DuskError) {
    _ = try await data(APIRequest("DELETE", "/api/routines/\(try pathId(id))"))
  }

  /// `GET /api/bots/:id/memory?notes`: MEMORY.md, then each topic file.
  public func memoryDocs(botId: String) async throws(DuskError) -> [MemoryDoc] {
    let answer = try await decode(JSONObject.self, APIRequest("GET", "/api/bots/\(try pathId(botId))/memory", query: [URLQueryItem(name: "notes", value: "")]))
    return (answer["notes"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(MemoryDoc.init(raw:)) }
  }

  /// `PUT /api/bots/:id/memory/file {path, text, expectedHash}`; a 409 means the file changed since it was read.
  public func saveMemory(botId: String, path: String, text: String, expectedHash: String?, removing: Bool = false) async throws(DuskError) -> MemorySave {
    var body: JSONObject = ["path": .string(path), "text": .string(text)]
    if let expectedHash { body["expectedHash"] = .string(expectedHash) }
    do throws(DuskError) {
      var request = APIRequest.json("PUT", "/api/bots/\(try pathId(botId))/memory/file", body)
      request.saysNothingNew = removing
      let answer = try await decode(JSONObject.self, request)
      return MemoryDoc(raw: answer).map(MemorySave.saved) ?? .conflict
    } catch {
      if case .http(let status, _, _) = error, status == 409 { return .conflict }
      throw error
    }
  }

  /// `DELETE /api/bots/:id/memory/file?path=`.
  public func deleteMemory(botId: String, path: String) async throws(DuskError) {
    _ = try await data(APIRequest("DELETE", "/api/bots/\(try pathId(botId))/memory/file", query: [URLQueryItem(name: "path", value: path)]))
  }

  /// `GET /api/bots/:id/skills`.
  public func skills(botId: String) async throws(DuskError) -> [BotSkill] {
    let answer = try await decode(JSONObject.self, APIRequest("GET", "/api/bots/\(try pathId(botId))/skills"))
    return (answer["skills"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(BotSkill.init(raw:)) }
  }

  /// `PATCH /api/bots/:id/skills/:name {enabled}`.
  public func setSkill(botId: String, name: String, enabled: Bool) async throws(DuskError) {
    _ = try await data(.json("PATCH", "/api/bots/\(try pathId(botId))/skills/\(try pathId(name))", ["enabled": .bool(enabled)]))
  }

  /// `DELETE /api/bots/:id/skills/:name`.
  public func removeSkill(botId: String, name: String) async throws(DuskError) {
    _ = try await data(APIRequest("DELETE", "/api/bots/\(try pathId(botId))/skills/\(try pathId(name))"))
  }

  /// `POST /api/bots/:id/skills {source}`: installs from a GitHub or skills.sh link.
  public func addSkill(botId: String, source: String) async throws(DuskError) {
    var request = APIRequest.json("POST", "/api/bots/\(try pathId(botId))/skills", ["source": .string(source)])
    request.timeout = 60
    _ = try await data(request)
  }

  /// `GET /api/tts/voices`.
  public func voices() async throws(DuskError) -> [TTSVoice] {
    let answer = try await decode(JSONObject.self, APIRequest("GET", "/api/tts/voices"))
    return (answer["voices"]?.arrayValue ?? []).compactMap { value in
      guard let object = value.objectValue, let id = object["id"]?.stringValue else { return nil }
      return TTSVoice(id: id, label: object["label"]?.stringValue ?? id)
    }
  }

  /// `GET /api/bots/:id/soul`: the bot's standing instructions.
  public func soul(botId: String) async throws(DuskError) -> String {
    try await decode(JSONObject.self, APIRequest("GET", "/api/bots/\(try pathId(botId))/soul"))["soul"]?.stringValue ?? ""
  }

  /// `POST /api/bots` then `PATCH` the copy with what it takes from its source.
  public func createBot(_ fields: JSONObject) async throws(DuskError) -> WireBot {
    try await decode(Envelope<WireBot>.self, .json("POST", "/api/bots", fields)).bot
  }

  /// `POST /api/bots/:id/tasks/delete {threadIds}`.
  public func deleteThreads(botId: String, threadIds: [String]) async throws(DuskError) -> WireBot {
    try await decode(Envelope<WireBot>.self, .json("POST", "/api/bots/\(try pathId(botId))/tasks/delete", ["threadIds": .array(threadIds.map(JSONValue.string))])).bot
  }
}
