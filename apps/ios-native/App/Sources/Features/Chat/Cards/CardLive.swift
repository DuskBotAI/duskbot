import DuskKit
import SwiftUI

/// One card in the hand: where its sliders stand, which steps are ticked, and what its sums come to. It outlives the row
/// that draws it, so a card scrolled away and back, or opened tomorrow, is as the person left it.
@Observable
final class CardLive {
  /// Marks across a card's width: what every measured thing in it stands on.
  static let marks = 41

  let card: ChatCard
  /// The card reads right to left when its first letter does.
  let direction: LayoutDirection
  /// The result the card is about: its last one.
  let answer: ChatCard.Result?
  /// The answer over the only slider's range, 0 to 1 both ways, when it bends.
  let curve: [Double]?
  let steps: [Bool]
  private(set) var moved: [String: Double]
  private(set) var ticked: [Int: Bool]
  private(set) var values: [String: Double]
  /// Each button that was just pressed, until it can be pressed again.
  private(set) var resting: Set<Int> = []
  /// A finger is on a slider: a hold there is a hold on the slider, not on the message.
  @ObservationIgnored var touched = false
  @ObservationIgnored private let key: String

  init(card: ChatCard, source: String, key: String, kept: CardMemory.Kept?) {
    self.card = card
    self.key = key
    direction = Self.direction(of: source)
    let results = card.items.compactMap { if case .result(let one) = $0, !one.working { one } else { nil } }
    let sliders = card.items.compactMap { if case .slider(let one) = $0 { one } else { nil } }
    let given = kept?.moved ?? [:]
    let places = sliders.enumerated().reduce(into: [String: Double]()) { out, one in
      if let value = given[String(one.offset)] { out[one.element.key] = min(one.element.max, max(one.element.min, value)) }
    }
    answer = results.last
    steps = card.items.compactMap { if case .step(_, let done) = $0 { done } else { nil } }
    curve = results.last.flatMap { sliders.count == 1 ? Self.curve(card, sliders[0], $0) : nil }
    moved = places
    ticked = (kept?.ticked ?? [:]).reduce(into: [:]) { if let step = Int($1.key) { $0[step] = $1.value } }
    values = card.values(at: places)
  }

  func value(_ slider: ChatCard.Slider) -> Double { values[slider.key] ?? slider.start }

  func move(_ slider: ChatCard.Slider, to value: Double) {
    guard value != self.value(slider) else { return }
    moved[slider.key] = value
    values = card.values(at: moved)
    keep()
  }

  func isTicked(_ step: Int) -> Bool { ticked[step] ?? (steps.indices.contains(step) && steps[step]) }

  var done: Int { steps.indices.filter(isTicked).count }

  func tick(_ step: Int) {
    let now = !isTicked(step)
    ticked[step] = now
    Haptics.play(now && done == steps.count ? .success : .selection)
    keep()
  }

  /// Takes a button's press, or refuses it while an earlier one still rests: one press is one message.
  func press(_ button: Int) -> Bool { resting.insert(button).inserted }

  func rested(_ button: Int) { resting.remove(button) }

  private func keep() {
    var places: [String: Double] = [:]
    var index = 0
    for case .slider(let slider) in card.items {
      if let value = moved[slider.key] { places[String(index)] = value }
      index += 1
    }
    CardMemory.keep(CardMemory.Kept(moved: places, ticked: ticked.reduce(into: [:]) { $0[String($1.key)] = $1.value }), key: key)
  }

  /// A straight line says nothing a number does not, so only a bend is drawn.
  private static func curve(_ card: ChatCard, _ slider: ChatCard.Slider, _ answer: ChatCard.Result) -> [Double]? {
    let last = Double(marks - 1)
    let heights = (0..<marks).map { card.values(at: [slider.key: slider.min + (slider.max - slider.min) * Double($0) / last])[answer.key] ?? .nan }
    guard heights.allSatisfy(\.isFinite), let top = heights.max(), let bottom = heights.min(), top > bottom else { return nil }
    let low = min(0, bottom), from = heights[0], to = heights[marks - 1]
    let bends = heights.enumerated().contains { abs($0.element - (from + (to - from) * Double($0.offset) / last)) > (top - bottom) * 0.04 }
    return bends && top > low ? heights.map { max(0, ($0 - low) / (top - low)) } : nil
  }

  private static func direction(of text: String) -> LayoutDirection {
    guard let first = text.unicodeScalars.first(where: { $0.properties.isAlphabetic }) else { return .leftToRight }
    return switch first.value {
    case 0x0590...0x08FF, 0xFB1D...0xFDFF, 0xFE70...0xFEFF, 0x10800...0x10FFF, 0x1E800...0x1EFFF: .rightToLeft
    default: .leftToRight
    }
  }
}

/// The cards met since the app opened, and what the person did to the last couple of hundred, kept on this phone.
enum CardMemory {
  struct Kept: Codable {
    var moved: [String: Double] = [:]
    var ticked: [String: Bool] = [:]
    var at = Date()
  }

  private static let store = "dusk.chat.cards"
  private static let limit = 200
  private static var kept: [String: Kept] = UserDefaults.standard.data(forKey: store).flatMap { try? JSONDecoder().decode([String: Kept].self, from: $0) } ?? [:]
  private static var live = RecentValues<CardLive>(limit: limit)
  private static var saving: Task<Void, Never>?

  static func live(_ card: ChatCard, source: String, message: String) -> CardLive {
    let key = "\(message):\(hash(source))"
    if let hit = live[key] { return hit }
    let made = CardLive(card: card, source: source, key: key, kept: kept[key])
    live[key] = made
    return made
  }

  static func keep(_ one: Kept, key: String) {
    kept[key] = one
    if kept.count > limit, let oldest = kept.min(by: { $0.value.at < $1.value.at })?.key { kept[oldest] = nil }
    saving?.cancel()
    saving = Task {
      try? await Task.sleep(for: .milliseconds(400))
      guard !Task.isCancelled else { return }
      UserDefaults.standard.set(try? JSONEncoder().encode(kept), forKey: store)
    }
  }

  /// Goes with the place whose chats the cards were in.
  static func forget() {
    saving?.cancel()
    kept = [:]
    live = RecentValues(limit: limit)
    UserDefaults.standard.removeObject(forKey: store)
  }

  /// The same for the same words on every launch, which `Hasher` is not.
  private static func hash(_ text: String) -> String {
    String(text.utf8.reduce(0xcbf2_9ce4_8422_2325 as UInt64) { ($0 ^ UInt64($1)) &* 0x100_0000_01b3 }, radix: 36)
  }
}
