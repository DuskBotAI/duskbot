import DuskKit
import Foundation

/// The working line's words (src/lib/friendly-activity.ts, live-activity.ts): "Thinking" from the first frame, a step's
/// own word held at least 5.88s, plain words rotating only after 15s with fun ones mixed in, the typing pool only
/// moving forward, and the bot's own label over all of them.
struct ChatPhraseClock {
  static let normal = ["Thinking", "Working", "On it", "Getting it done", "Figuring it out", "Almost there"]
  static let fun = [
    "Pondering", "Mulling", "Noodling", "Percolating", "Simmering", "Marinating", "Brewing", "Cooking", "Tinkering",
    "Crafting", "Conjuring", "Hatching", "Whipping up", "Wrangling", "Rummaging", "Whirring", "Cogitating", "Synthesizing",
    "Triangulating", "Calibrating", "Combobulating", "Discombobulating", "Shenaniganing", "Bamboozling", "Doodling",
    "Stargazing", "Sleuthing", "Scheming",
  ]
  static let typing = ["Writing", "Wrapping up"]

  /// What the line says now and the mascot's mood for it.
  struct Phrase: Equatable {
    var text: String
    var mood: WorkingMood
  }

  let seed: String
  let startedAt: Date
  private(set) var shown: Phrase
  private var shownAt: Date
  private var holdUntil: Date
  private var step = 0
  private var typingIndex = 0

  init(seed: String, now: Date = Date()) {
    self.seed = seed
    startedAt = now
    shown = Phrase(text: Self.normal[0], mood: .thinking)
    shownAt = now
    holdUntil = now.addingTimeInterval(15)
  }

  /// Advances to what the line should say at `now` for the turn's live status.
  mutating func update(turn: TurnLive?, now: Date = Date()) -> Phrase {
    if let label = turn?.label {
      return show(Phrase(text: label, mood: shown.mood), now: now, hold: 5.88)
    }
    switch turn?.status {
    case .reply:
      if shown.mood != .replying {
        typingIndex = 0
        return show(Phrase(text: Self.typing[0], mood: .replying), now: now, hold: 5.88)
      }
      if now >= holdUntil, typingIndex + 1 < Self.typing.count {
        typingIndex += 1
        return show(Phrase(text: Self.typing[typingIndex], mood: .replying), now: now, hold: 5.88)
      }
      return shown
    case .step(let progress):
      let next = Self.stepPhrase(progress)
      if next.text != shown.text, now >= holdUntil || shown.mood == .thinking { return show(next, now: now, hold: 5.88) }
      return shown
    case .thinking, nil:
      if shown.mood != .thinking && now < holdUntil { return shown }
      if shown.mood != .thinking { return show(Phrase(text: Self.normal[0], mood: .thinking), now: now, hold: 7.88) }
      guard now >= holdUntil else { return shown }
      step += 1
      let elapsed = now.timeIntervalSince(startedAt)
      let word = workingWord(step: step, elapsed: elapsed)
      let hold = 7.88 + 2 * unit("\(seed)|hold|\(step)")
      return show(Phrase(text: word, mood: .thinking), now: now, hold: hold)
    }
  }

  /// When the line may next change without a new status, so a timer can wait for it.
  var nextChange: Date { holdUntil }

  private mutating func show(_ phrase: Phrase, now: Date, hold: TimeInterval) -> Phrase {
    if phrase != shown {
      shown = phrase
      shownAt = now
      holdUntil = now.addingTimeInterval(hold)
    }
    return shown
  }

  private func workingWord(step: Int, elapsed: TimeInterval) -> String {
    let chance = elapsed < 15 ? 0 : 0.25 + 0.25 * min(1, (elapsed - 15) / 45)
    let playful = unit("\(seed)|fun|\(step)") < chance
    let pool = playful ? Self.fun : Self.normal
    var index = Int(unit("\(seed)|\(playful ? "fun" : "normal")|\(step)") * Double(pool.count)) % pool.count
    if pool[index] == shown.text { index = (index + 1) % pool.count }
    return pool[index]
  }

  /// A step said by its kind, never by the command or address itself.
  static func stepPhrase(_ progress: TurnProgress) -> Phrase {
    let tool = progress.tool ?? ""
    if let service = toolService(tool) { return Phrase(text: "Working in \(service)", mood: .browsing) }
    switch progress.activity {
    case "command": return Phrase(text: "Running a command", mood: .running)
    case "web": return Phrase(text: "Searching", mood: .searching)
    case "fetch": return Phrase(text: "Reading", mood: .browsing)
    case "read", "search": return Phrase(text: "Checking files", mood: .reading)
    case "write":
      return isCode(progress.file) ? Phrase(text: "Writing code", mood: .writing) : Phrase(text: "Saving", mood: .writing)
    case "edit":
      return isCode(progress.file) ? Phrase(text: "Writing code", mood: .writing) : Phrase(text: "Editing files", mood: .writing)
    default: break
    }
    let byTool: [(words: [String], phrase: Phrase)] = [
      (["remember", "recall", "memory", "memories"], Phrase(text: "Remembering", mood: .thinking)),
      (["fill", "form", "select_option"], Phrase(text: "Filling a form", mood: .writing)),
      (["type", "keypress", "press_key"], Phrase(text: "Typing", mood: .writing)),
      (["click", "hover", "drag"], Phrase(text: "Clicking", mood: .browsing)),
      (["navigate", "open_url", "goto"], Phrase(text: "Opening a page", mood: .browsing)),
      (["screenshot", "screen_capture"], Phrase(text: "Looking at the screen", mood: .browsing)),
      (["scroll", "browse", "browser"], Phrase(text: "Browsing", mood: .browsing)),
      (["publish"], Phrase(text: "Publishing a page", mood: .writing)),
      (["ask", "handoff", "teammate", "room"], Phrase(text: "Asking a teammate", mood: .waiting)),
    ]
    let parts = Set(tool.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber }).map(String.init))
    for entry in byTool where entry.words.contains(where: { parts.contains($0) || ($0.contains("_") && tool.lowercased().contains($0)) }) {
      return entry.phrase
    }
    return Phrase(text: "Working", mood: .thinking)
  }

  private static let ownServers: Set<String> = ["dusk", "agents", "ogb", "omb", "duskbot", "computer", "browser", "harness"]

  /// The outside service an MCP tool works in, as a person names it ("mcp__google-calendar__list" is "Google Calendar").
  static func toolService(_ name: String) -> String? {
    guard name.hasPrefix("mcp__") else { return nil }
    let rest = name.dropFirst(5)
    guard let end = rest.range(of: "__") else { return nil }
    let server = String(rest[..<end.lowerBound])
    guard !server.isEmpty, !ownServers.contains(server.lowercased()) else { return nil }
    return server.split(separator: "-").map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined(separator: " ")
  }

  private static func isCode(_ file: String?) -> Bool {
    guard let file else { return false }
    return file.wholeMatch(of: /(?i).*\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kt|swift|c|cc|cpp|h|hpp|cs|php|sh|sql|vue|svelte|css|scss|html?)/) != nil
  }

  private func unit(_ text: String) -> Double {
    var h: UInt32 = 2166136261
    for byte in text.utf8 { h = (h ^ UInt32(byte)) &* 16777619 }
    h = (h ^ (h >> 16)) &* 0x85EBCA6B
    h = (h ^ (h >> 13)) &* 0xC2B2AE35
    return Double(h ^ (h >> 16)) / 4294967296
  }
}
