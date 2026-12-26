import DuskKit
import OSLog
import SwiftUI

private let profileLog = Logger(subsystem: "bot.dusk.mobile", category: "profile")

/// What the profile reads beyond the bot itself (routines, notes, skills, voices, instructions) and how it saves.
@MainActor @Observable
final class ProfileModel {
  let botId: String
  @ObservationIgnored private let session: DuskSession

  var routines: [BotRoutine]?
  var routinesFailed = false
  var memory: [MemoryDoc]?
  var memoryFailed = false
  var skills: [BotSkill]?
  var skillsFailed = false
  var voices: [TTSVoice]?
  var soul: String?
  var problem: String?

  init(botId: String, session: DuskSession) {
    self.botId = botId
    self.session = session
  }

  var bot: WireBot? { session.home.bot(botId) }
  private var client: APIClient? { session.client }

  // MARK: bot settings

  /// Saves bot fields, shown at once and rolled back with a short line if the place refuses.
  func patch(_ fields: JSONObject) {
    problem = nil
    Task {
      do throws(DuskError) {
        try await session.home.patch(botId: botId, fields)
      } catch {
        Haptics.play(.error)
        withAnimation(.easeOut(duration: 0.2)) { problem = "Couldn't save that. Check your computer is online, then try again." }
      }
    }
  }

  func string(_ key: String) -> String? { bot?.raw[key]?.stringValue }
  func bool(_ key: String) -> Bool? { bot?.raw[key]?.boolValue }

  // MARK: routines

  func loadRoutines() async {
    guard let client else { routinesFailed = true; return }
    routinesFailed = false
    do throws(DuskError) {
      routines = try await client.routines().filter { $0.botId == botId }
      routinesFailed = false
    } catch {
      routinesFailed = routines == nil
    }
  }

  func setRoutine(_ routine: BotRoutine, enabled: Bool) {
    guard let client, let index = routines?.firstIndex(where: { $0.id == routine.id }) else { return }
    routines?[index].enabled = enabled
    Haptics.play(.selection)
    Task {
      do throws(DuskError) { try await client.setRoutine(id: routine.id, enabled: enabled) } catch {
        if let again = routines?.firstIndex(where: { $0.id == routine.id }) { routines?[again].enabled = !enabled }
        Haptics.play(.error)
        problem = "Couldn't change that routine. Try again."
      }
    }
  }

  func runRoutine(_ routine: BotRoutine) async -> Bool {
    guard let client else { return false }
    do throws(DuskError) { try await client.runRoutine(id: routine.id); return true } catch { return false }
  }

  func deleteRoutine(_ routine: BotRoutine) async -> Bool {
    guard let client else { return false }
    do throws(DuskError) {
      try await client.deleteRoutine(id: routine.id)
      routines?.removeAll { $0.id == routine.id }
      return true
    } catch { return false }
  }

  // MARK: memory

  static let memoryIndex = "MEMORY.md"

  func loadMemory() async {
    guard let client else { memoryFailed = true; return }
    memoryFailed = false
    do throws(DuskError) {
      memory = try await client.memoryDocs(botId: botId)
      memoryFailed = false
    } catch {
      memoryFailed = true
    }
  }

  var notes: [MemoryNote] { MemoryNote.all(in: memory ?? []) }

  /// Takes one note out of its file, or the whole topic file when it has no bullets.
  func forget(_ note: MemoryNote) async -> Bool {
    guard let client, let doc = memory?.first(where: { $0.path == note.path }) else { return false }
    do throws(DuskError) {
      if let line = note.line {
        var lines = doc.text.components(separatedBy: "\n")
        guard lines.indices.contains(line) else { return false }
        lines.remove(at: line)
        if case .conflict = try await client.saveMemory(botId: botId, path: doc.path, text: lines.joined(separator: "\n"), expectedHash: doc.exists ? doc.hash : nil, removing: true) {
          problem = "That note changed since it was read. Here's the latest."
        }
      } else {
        try await client.deleteMemory(botId: botId, path: doc.path)
      }
      await loadMemory()
      return true
    } catch {
      problem = "Couldn't forget that note. Try again."
      return false
    }
  }

  func addNote(_ text: String) async -> Bool {
    let note = text.trimmingCharacters(in: .whitespacesAndNewlines).replacing(/\s*\n\s*/, with: " ")
    guard let client, !note.isEmpty else { return false }
    let index = memory?.first { $0.path == Self.memoryIndex }
    let body = (index?.text ?? "").replacing(/\s+$/, with: "")
    let text = body.isEmpty ? "- \(note)\n" : "\(body)\n- \(note)\n"
    do throws(DuskError) {
      if case .conflict = try await client.saveMemory(botId: botId, path: Self.memoryIndex, text: text, expectedHash: index?.exists == true ? index?.hash : nil) {
        await loadMemory()
        problem = "Memory changed since it was read. Try adding it again."
        return false
      }
      await loadMemory()
      return true
    } catch {
      problem = "Couldn't add that note. Try again."
      return false
    }
  }

  // MARK: skills

  func loadSkills() async {
    guard let client else { skillsFailed = true; return }
    skillsFailed = false
    do throws(DuskError) {
      skills = try await client.skills(botId: botId)
      skillsFailed = false
    } catch {
      skillsFailed = skills == nil
    }
  }

  func setSkill(_ skill: BotSkill, enabled: Bool) {
    guard let client, let index = skills?.firstIndex(where: { $0.id == skill.id }) else { return }
    skills?[index].enabled = enabled
    Task {
      do throws(DuskError) { try await client.setSkill(botId: botId, name: skill.name, enabled: enabled) } catch {
        if let again = skills?.firstIndex(where: { $0.id == skill.id }) { skills?[again].enabled = !enabled }
        Haptics.play(.error)
        problem = "Couldn't change that skill. Try again."
      }
    }
  }

  func removeSkill(_ skill: BotSkill) async {
    guard let client else { return }
    do throws(DuskError) {
      try await client.removeSkill(botId: botId, name: skill.name)
      skills?.removeAll { $0.id == skill.id }
    } catch {
      problem = "Couldn't remove that skill. Try again."
    }
  }

  func addSkill(from source: String) async -> String? {
    guard let client else { return "Your computer isn't connected." }
    do throws(DuskError) {
      try await client.addSkill(botId: botId, source: source.trimmingCharacters(in: .whitespacesAndNewlines))
      await loadSkills()
      return nil
    } catch {
      profileLog.error("add skill failed: \(String(describing: error), privacy: .public)")
      if case .http(400..<500, _, _) = error { return "There's no skill at that link. Check it points to a skill, then try again." }
      return "Couldn't add a skill from that link. Try again."
    }
  }

  // MARK: voices and instructions

  func loadVoices() async {
    guard voices == nil, let client else { return }
    voices = (try? await client.voices()) ?? []
  }

  func loadSoul() async {
    guard let client else { return }
    if let loaded = try? await client.soul(botId: botId) { soul = loaded }
  }

  // MARK: conversations

  func deleteAllConversations() async -> Bool {
    guard let client, let bot else { return false }
    let ids = bot.tasks.filter { !$0.background }.map(\.threadId)
    guard !ids.isEmpty else { return true }
    do throws(DuskError) {
      _ = try await client.deleteThreads(botId: botId, threadIds: ids)
      return true
    } catch {
      problem = "Couldn't delete the conversations. Try again."
      return false
    }
  }

  func patchThread(_ threadId: String, _ fields: JSONObject) async -> Bool {
    guard let client else { return false }
    do throws(DuskError) {
      _ = try await client.patchThread(botId: botId, threadId: threadId, fields)
      return true
    } catch {
      problem = "Couldn't change that conversation. Try again."
      return false
    }
  }

  func deleteThread(_ threadId: String) async -> Bool {
    guard let client else { return false }
    do throws(DuskError) {
      _ = try await client.deleteThread(botId: botId, threadId: threadId)
      return true
    } catch {
      problem = "Couldn't delete that conversation. Try again."
      return false
    }
  }
}

/// A note the bot keeps: a bullet of MEMORY.md or of a topic file, or a whole topic file without bullets (`line` nil).
struct MemoryNote: Identifiable, Hashable {
  let path: String
  let topic: String?
  let line: Int?
  let text: String
  var id: String { "\(path):\(line ?? -1):\(text)" }

  static func all(in docs: [MemoryDoc]) -> [MemoryNote] {
    docs.flatMap { doc -> [MemoryNote] in
      let topic = doc.path == ProfileModel.memoryIndex ? nil : topicName(doc)
      let lines = doc.text.components(separatedBy: "\n")
      let bullets = lines.enumerated().compactMap { index, raw -> MemoryNote? in
        guard let match = raw.wholeMatch(of: /\s*[-*]\s+(.+?)\s*/) else { return nil }
        let text = String(match.1)
        // struck through by a correction: history the bot no longer loads
        if text.contains(/^(?:\d{4}-\d{2}-\d{2} · (?:from [^·\n]* · )?)?~~/) { return nil }
        return MemoryNote(path: doc.path, topic: topic, line: index, text: text)
      }
      if !bullets.isEmpty || doc.path == ProfileModel.memoryIndex { return bullets }
      let body = lines.filter { !$0.hasPrefix("---") && !$0.contains(/^\w+:\s/) }
        .map { $0.replacing(/^#+\s*/, with: "").trimmingCharacters(in: .whitespaces) }
        .filter { !$0.isEmpty }
        .joined(separator: " ")
      return body.isEmpty ? [] : [MemoryNote(path: doc.path, topic: topic, line: nil, text: body)]
    }
  }

  private static func topicName(_ doc: MemoryDoc) -> String {
    if let title = doc.text.firstMatch(of: /(?m)^title:\s*(.+)$/)?.1 { return String(title) }
    let name = doc.path.replacing(/^memory\//, with: "").replacing(/\.md$/, with: "").replacing(/[-_]+/, with: " ")
    return name.prefix(1).uppercased() + name.dropFirst()
  }
}

/// A routine's schedule in words: "Every weekday at 07:00", "Every 2 hours".
enum RoutineWhen {
  static func label(_ schedule: JSONObject) -> String {
    switch schedule["type"]?.stringValue {
    case "daily":
      let time = clock(schedule["time"]?.stringValue ?? "")
      let days = (schedule["weekdays"]?.arrayValue ?? []).compactMap(\.intValue).sorted()
      if days.count == 7 || days.isEmpty { return "Every day at \(time)" }
      if days == [1, 2, 3, 4, 5] { return "Every weekday at \(time)" }
      let names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      if days.count == 1, let day = days.first, names.indices.contains(day) {
        let full = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day]
        return "Every \(full) at \(time)"
      }
      return days.compactMap { names.indices.contains($0) ? names[$0] : nil }.joined(separator: ", ") + " at \(time)"
    case "interval":
      let minutes = schedule["everyMinutes"]?.intValue ?? 60
      if minutes == 1 { return "Every minute" }
      if minutes < 60 { return "Every \(minutes) minutes" }
      if minutes == 60 { return "Every hour" }
      if minutes % 60 == 0 { return "Every \(minutes / 60) hours" }
      return "Every \(minutes / 60) hr \(minutes % 60) min"
    case "once":
      guard let at = schedule["at"]?.doubleValue else { return "Once" }
      return Date(timeIntervalSince1970: at / 1000).formatted(.dateTime.weekday(.wide).month().day().hour().minute())
    case "limit_reset":
      return "When your AI's limit resets"
    default:
      return "On a custom schedule"
    }
  }

  private static func clock(_ time: String) -> String {
    let parts = time.split(separator: ":").compactMap { Int($0) }
    guard parts.count >= 2, let date = Calendar.current.date(bySettingHour: parts[0], minute: parts[1], second: 0, of: .now) else { return time }
    return date.formatted(date: .omitted, time: .shortened)
  }
}
