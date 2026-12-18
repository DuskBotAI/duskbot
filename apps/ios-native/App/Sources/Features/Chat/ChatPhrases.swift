import DuskKit
import Foundation

/// The working line's words (src/lib/friendly-activity.ts, live-activity.ts): "Thinking" from the first frame, a step's
/// words (DuskKit `StatusWords`) held at least 5.88s, plain words rotating only after 15s with fun ones mixed in, the typing pool only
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
    if turn?.label != nil, let line = StatusWords.line(for: turn) {
      return show(Phrase(text: line.text, mood: WorkingMood(line.mood)), now: now, hold: 5.88)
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
    case .step:
      guard let line = StatusWords.line(for: turn) else { return shown }
      let next = Phrase(text: line.text, mood: WorkingMood(line.mood))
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

  /// How much longer the line stays wordless, given how long the turn has run: a seeded 1.8 to 2.6s from its start.
  func quietDelay(sinceStart elapsed: TimeInterval) -> TimeInterval {
    let range = ChatMotion.lineQuiet
    let quiet = range.lowerBound + unit("\(seed)|quiet") * (range.upperBound - range.lowerBound)
    return max(0, quiet - elapsed)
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

  private func unit(_ text: String) -> Double {
    var h: UInt32 = 2166136261
    for byte in text.utf8 { h = (h ^ UInt32(byte)) &* 16777619 }
    h = (h ^ (h >> 16)) &* 0x85EBCA6B
    h = (h ^ (h >> 13)) &* 0xC2B2AE35
    return Double(h ^ (h >> 16)) / 4294967296
  }
}

extension WorkingMood {
  init(_ mood: StatusWords.Mood) {
    self = WorkingMood(rawValue: mood.rawValue) ?? .thinking
  }
}
