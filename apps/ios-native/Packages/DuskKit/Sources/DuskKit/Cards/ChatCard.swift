import Foundation

/// A chat card: the ```card block a bot writes inside a reply, one plain line per thing it shows (docs/chat-cards.md).
/// `ChatCard.read` is total: any text gives a card, or nil for a block better shown as Markdown, and a line it does not
/// know stays as text, so no word is lost. The web reader is shared/chat-card.ts; both are held to the same fixtures.
public struct ChatCard: Equatable, Sendable {
  /// What a card mostly is, so its main thing can lead.
  public enum Template: String, Sendable {
    case calculator, summary, compare, plan, checklist, chart, progress, stat, facts, choices
  }

  public struct Point: Equatable, Sendable {
    public var label: String
    public var value: Double
    public var text: String
  }

  public struct Slider: Equatable, Sendable {
    public var key: String
    public var label: String
    public var min: Double
    public var max: Double
    public var step: Double
    public var start: Double
    public var prefix: String
    public var suffix: String
  }

  public struct Result: Equatable, Sendable {
    public var key: String
    public var label: String
    public var formula: CardFormula
    public var prefix: String
    /// A step another result uses (a letter, a name_like_this, or a count on the way to an amount), reckoned but not shown.
    public var working = false
  }

  /// One day of a forecast; `value` is the line as written, `low` is nil when one temperature was given.
  public struct Day: Equatable, Sendable {
    public var label: String
    public var value: String
    public var text: String
    public var low: Double?
    public var high: Double
    public var unit: String
  }

  public struct Side: Equatable, Sendable {
    public var name: String
    public var score: Int
  }

  public enum Item: Equatable, Sendable {
    case title(String), section(String), text(String), button(String)
    case fact(label: String, value: String)
    case progress(label: String, value: String, ratio: Double)
    case chart(label: String, points: [Point])
    case step(text: String, done: Bool)
    case table(rows: [[String]], head: Bool)
    /// One stop of a plan: "Day 1", "9:00" or a step's number, and what happens then.
    case event(when: String, text: String)
    case day(Day)
    case score(label: String, home: Side, away: Side)
    case slider(Slider)
    case result(Result)
  }

  public var items: [Item]
  public var constants: [String: Double]
  public var template: Template

  enum Limit {
    static let source = 6_000, lines = 80, buttons = 3, buttonText = 60, sliders = 4, results = 6, charts = 3, points = 31
    static let rows = 14, steps = 14, tableRows = 12, tableColumns = 5, label = 48, title = 90
  }
}

// MARK: values

extension ChatCard {
  /// Every live result for these slider positions, with the constants and sliders it came from.
  public func values(at moved: [String: Double] = [:]) -> [String: Double] {
    var values = constants
    var waiting: [Result] = []
    for item in items {
      if case .slider(let slider) = item { values[slider.key] = moved[slider.key] ?? slider.start }
      if case .result(let result) = item { waiting.append(result) }
    }
    for _ in 0..<Limit.results where !waiting.isEmpty {
      waiting.removeAll { result in
        guard result.formula.uses.allSatisfy({ values[$0] != nil }) else { return false }
        values[result.key] = result.formula.sum.reckon(values)
        return true
      }
    }
    return values
  }

  /// A value short enough to be set large: "8,442", "$59.00", "12 km/h".
  public static func isFigure(_ value: String) -> Bool { CardReader.isFigure(value) }

  /// The two names of an "A vs B" title.
  public static func rivals(_ title: String) -> [String] { CardReader.rivals(title) }

  /// A line's words without Markdown marks; a link keeps its words and its address.
  public static func plainWords(_ text: String) -> String { CardReader.plainWords(text) }

  /// The card as plain lines, for everywhere it is read rather than drawn.
  public func plainLines(buttons: Bool = true) -> [String] {
    let values = values()
    return items.flatMap { item -> [String] in
      switch item {
      case .title(let text): return ["**\(text)**"]
      case .section(let text): return ["\(text):"]
      case .text(let text): return [text]
      case .fact(let label, let value), .progress(let label, let value, _): return ["\(label): \(value)"]
      case .chart(let label, let points):
        return ["\(label.isEmpty ? "" : "\(label): ")\(points.map { "\($0.label) \($0.text)".cardTrimmed }.joined(separator: ", "))"]
      case .event(let when, let text): return ["\(when)\(CardReader.isCount(when) ? "." : ":") \(text)"]
      case .day(let day): return ["\(day.label): \(day.value)"]
      case .score(let label, let home, let away): return ["\(label.isEmpty ? "" : "\(label): ")\(home.name) \(home.score) – \(away.score) \(away.name)"]
      case .step(let text, let done): return ["\(done ? "☑" : "☐") \(text)"]
      case .slider(let slider): return ["\(slider.label): \(slider.shown(slider.start))"]
      case .result(let result): return result.working ? [] : ["\(result.label): \(result.shown(values))"]
      case .table(let rows, let head):
        return rows.enumerated().map { index, row in row.filter { !$0.isEmpty }.joined(separator: index > 0 || !head ? ", " : " / ") }
      case .button(let text): return buttons ? ["→ \(text)"] : []
      }
    }
  }
}

extension ChatCard.Slider {
  /// What the person set, never rounded further than its step.
  public func shown(_ value: Double) -> String {
    let own = CardNumber.decimals(CardNumber.read(CardNumber.fixed(value, 6)))
    return CardNumber.format(value, prefix: prefix, unit: suffix, places: own > 0 && !prefix.isEmpty ? 2 : own)
  }

  /// The nearest step, inside the slider's own ends.
  public func snapped(_ value: Double) -> Double {
    let places = Swift.min(6, Swift.max(0, Int(-log10(step).rounded(.down))))
    return Swift.min(max, Swift.max(min, CardNumber.read(CardNumber.fixed(CardNumber.round(value / step) * step, places))))
  }

  /// Where a value stands along the slider, 0 to 1.
  public func place(_ value: Double) -> Double { (value - min) / (max - min) }
}

extension ChatCard.Result {
  public func shown(_ values: [String: Double]) -> String {
    CardNumber.format(values[key] ?? .nan, prefix: prefix, unit: formula.unit)
  }
}

// MARK: reading

extension ChatCard {
  /// Reads a block's lines. `asked` is the template named on the fence, which only settles a close call; `open` is a
  /// card still being written.
  public static func read(_ source: String, asked: Template? = nil, open: Bool = false) -> ChatCard? {
    CardReader.read(source, asked: asked, open: open)
  }
}

private struct Quantity {
  var value: Double
  var prefix: String
  var suffix: String
}

/// The reader itself, rule for rule as shared/chat-card.ts has it.
enum CardReader {
  typealias Item = ChatCard.Item
  typealias Limit = ChatCard.Limit

  static let templates: [String: ChatCard.Template] = [
    "calculator": .calculator, "calc": .calculator, "slider": .calculator, "summary": .summary, "weather": .summary, "forecast": .summary, "score": .summary,
    "compare": .compare, "comparison": .compare, "versus": .compare, "table": .compare, "plan": .plan, "timeline": .plan, "schedule": .plan, "itinerary": .plan, "steps": .plan,
    "checklist": .checklist, "todo": .checklist, "tasks": .checklist, "list": .checklist, "chart": .chart, "graph": .chart, "progress": .progress,
    "stat": .stat, "stats": .stat, "metric": .stat, "metrics": .stat, "facts": .facts, "info": .facts, "details": .facts, "choices": .choices, "options": .choices, "buttons": .choices,
  ]

  static let code = CardPattern(##"^\s*(?:\{\s*["}\n]|\[\s*[{"\]]|<(?:!|\/?[a-z][\w-]*[\s/>])|(?:import|export|const|let|var|function|class|def|return|SELECT|#include|#!)\b(?!\s*:))"##)
  private static let num = #"(?:(?<=^|[\s(,])[-−+])?(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?"#
  private static let money = #"[$€£¥₹₩₺₽₴₫฿₱₦]|(?:US|CA|AU|NZ|HK|S|R|C|A)\$|(?:Rs\.?|CHF|USD|EUR|GBP|INR|AED|SAR)(?=\s?\d)"#
  private static let isMoney = CardPattern("^(?:\(money))$")
  private static let dated = CardPattern(#"\b(?:date|due|when|day|deadline|born|birthday|dob|starts?|ends?|expires?|expiry|depart\w*|arriv\w*|check[\s-]?(?:in|out)|returns?|dates|holidays?|time|kick-?off)\b"#, ignoreCase: true)
  /// A percentage that says a rate or a change, not how much of something is done.
  private static let rate = CardPattern(#"\b(?:change|growth|discount|interest|apr|apy|rate|inflation|tax|vat|off|tip|yield|return|margin|up|down)\b"#, ignoreCase: true)
  private static let partWords = "(?:done|completed?|full|used|spent|saved|finished|read|left|packed|paid|there|steps?|tasks?|days?|stars?|points?|pages?)"

  // MARK: words

  private static let link = CardPattern(#"\[([^\]\n]+)\]\(([^)\s]+)\)"#)
  private static let address = CardPattern("^https?:|^mailto:", ignoreCase: true)
  private static let strong = CardPattern(#"(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1"#)
  private static let slanted = CardPattern(#"(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*]+?)(?<=\S)\*(?![\p{L}\p{N}*])"#)
  private static let ticked = CardPattern(#"(`+)([^`]+)\1"#)
  private static let marks = CardPattern(#"\*\*|\\(?=[*_[\]#$`])"#)

  static func plainWords(_ text: String) -> String {
    var words = link.replace(text) { found in
      let label = found[1] ?? "", url = found[2] ?? ""
      return address.matches(url) && url != label ? "\(label) (\(url))" : label
    }
    words = strong.replace(words) { $0[2] ?? "" }
    words = slanted.replace(words) { $0[1] ?? "" }
    words = ticked.replace(words) { $0[2] ?? "" }
    return marks.replace(words, with: "").cardTrimmed
  }

  private static let count = CardPattern(#"^\d+$"#)
  static func isCount(_ text: String) -> Bool { count.matches(text) }

  private static let figure = CardPattern(#"^[^\p{L}\d]{0,3}\d[\d.,:/]*\s*[^\s\d]{0,8}(?:\/[\p{L}]{1,6})?$"#)
  static func isFigure(_ value: String) -> Bool {
    let plain = plainWords(value)
    return plain.utf16.count <= 14 && figure.matches(plain)
  }

  private static let quantityPattern = CardPattern(#"^(\#(money))?\s*(\#(num))\s*([kK](?![\p{L}])|)\s*((?!\s*[/-])[\p{L}°%/²³$€£₹.'’\s-]{0,18}?)$"#)
  private static func quantity(_ text: String) -> Quantity? {
    guard let found = quantityPattern.first(text.cardTrimmed), let digits = found[2] else { return nil }
    return Quantity(value: CardNumber.read(digits) * (found[3]?.isEmpty == false ? 1000 : 1), prefix: (found[1] ?? "").cardTrimmed, suffix: (found[4] ?? "").cardTrimmed)
  }

  private static let colon = CardPattern(#"[:：](?!\/\/)(?!(?<=\d[:：])\d)"#)
  private static let boldStart = CardPattern(#"^(\*\*|__)"#)
  private static let boldEnd = CardPattern(#"(\*\*|__)$"#)

  /// Splits "Label: value" at the first colon that is not inside a time or an address.
  private static func pair(_ line: String) -> (label: String, value: String)? {
    guard let found = colon.first(line), found.start >= 1 else { return nil }
    let at = found.start
    let words = line as NSString
    let label = plainWords(boldEnd.replace(boldStart.replace(words.substring(to: at), with: ""), with: ""))
    var value = words.substring(from: at + 1).cardTrimmed
    if let bold = boldStart.first(line)?[1] {
      let inside = at > bold.utf16.count ? words.substring(with: NSRange(location: bold.utf16.count, length: at - bold.utf16.count)) : ""
      if inside.range(of: bold, options: .literal) == nil, let mark = value.range(of: bold, options: .literal) {
        value.removeSubrange(mark)
        value = value.cardTrimmed
      }
    }
    guard !label.isEmpty, label.scalarCount <= Limit.label else { return nil }
    return (label, value)
  }

  // MARK: sliders

  private static func sliderStep(_ low: Double, _ high: Double, _ start: Double, percent: Bool) -> Double {
    let range = high - low
    let places = min(4, max(CardNumber.decimals(low), CardNumber.decimals(high), CardNumber.decimals(start)))
    if places > 0 { return pow(10, Double(-places)) }
    if percent && range <= 12 || range <= 2 { return 0.1 }
    let rough = range / 200
    if rough <= 1 { return 1 }
    let ten = pow(10, log10(rough).rounded(.down))
    return ten * (rough / ten >= 5 ? 5 : rough / ten >= 2 ? 2 : 1)
  }

  private static let to = #"(?:(?<=^[01])\s+of\s+(?=[^,]*,)|\s*(?:\.{2,}|…|–|—|→)\s*|\s+(?:to|through|until|-|a|à|bis|до|से)\s+|(?<=[\d%°])-(?=[$€£¥₹]?\d))"#
  private static let sliderPattern = CardPattern(#"^(?:slider:?\s*)?(?:from\s+|between\s+)?((?:\#(money))?\s*\#(num)\s*(?:[kK](?!\p{L}))?[^\d,;(]{0,14}?)\#(to)((?:\#(money))?\s*\#(num)\s*(?:[kK](?!\p{L}))?[^\d,;(]{0,18}?)\s*(?:[,;(]\s*(.*?)\)?)?$"#, ignoreCase: true)
  private static let stepWords = CardPattern(#"(?:steps?(?:\s+of)?|by|increments?\s+of)\s*:?\s*(?:\#(money))?\s*(\#(num))[^\d,;]*"#, ignoreCase: true)
  private static let startWords = CardPattern(#"\b(?:default|start(?:s|ing)?|at|initial(?:ly)?|now|current(?:ly)?|value)\b[:=]?"#, ignoreCase: true)
  private static let looseEnds = CardPattern(#"^[\s,;=:]+|[\s,;)]+$"#)
  private static let unitInName = CardPattern(#"\(([^)]{1,8})\)\s*$|(%)\s*$"#)
  private static let unitAfterName = CardPattern(#"\s*\([^)]{1,8}\)\s*$"#)

  /// "0 to 90, 45". `sure` is false without the third number: then only a formula that uses it makes it a slider.
  private static func slider(_ label: String, _ value: String) -> (slider: ChatCard.Slider, sure: Bool)? {
    guard value.utf16.count <= 80, let found = sliderPattern.first(plainWords(value)),
          let low = quantity(found[1] ?? ""), let high = quantity(found[2] ?? ""), high.value > low.value, high.value <= 1e12 else { return nil }
    var rest = found[3] ?? ""
    var step: Double?
    rest = stepWords.replace(rest, once: true) { by in
      step = CardNumber.read(by[1] ?? "")
      return " "
    }
    rest = looseEnds.replace(startWords.replace(rest, with: " "), with: "")
    let first = rest.isEmpty ? nil : quantity(rest)
    if !rest.isEmpty && first == nil { return nil }
    if let first, first.value < low.value || first.value > high.value { return nil }
    let inName = unitInName.first(label)
    let named = (inName?[1] ?? inName?[2] ?? "").cardTrimmed
    let prefix = [low.prefix, high.prefix, first?.prefix ?? "", isMoney.matches(named) ? named : "", isMoney.matches(high.suffix) ? high.suffix : ""].first { !$0.isEmpty } ?? ""
    let suffix = isMoney.matches(high.suffix) ? "" : [high.suffix, low.suffix, first?.suffix ?? "", isMoney.matches(named) ? "" : named].first { !$0.isEmpty } ?? ""
    let range = high.value - low.value
    let usable = if let step, step > 0, step <= range { step } else { sliderStep(low.value, high.value, first?.value ?? low.value, percent: suffix.hasPrefix("%")) }
    let middle = low.value + CardNumber.round(range / 2 / usable) * usable
    let short = unitAfterName.replace(label, with: "")
    return (ChatCard.Slider(key: CardFormulaReader.key(label), label: short.isEmpty ? label : short, min: low.value, max: high.value, step: usable,
                            start: first?.value ?? middle, prefix: prefix, suffix: suffix), first != nil)
  }

  private static let startsWithLetter = CardPattern(#"^\p{L}"#)

  /// A slider no result uses would move nothing, so it shows where it stands: "14/20", or "$200 ($50 – $1,000)".
  private static func standing(_ slider: ChatCard.Slider, asFact: Bool = false) -> Item {
    let now = slider.shown(slider.start)
    var ends = slider
    if startsWithLetter.matches(slider.suffix) { ends.suffix = "" }
    let low = ends.shown(slider.min), high = ends.shown(slider.max)
    if !asFact, slider.min <= 1, slider.min >= 0, slider.prefix.isEmpty, !slider.suffix.hasPrefix("°"), slider.suffix != "%" || slider.max == 100 {
      return .progress(label: slider.label, value: slider.suffix == "%" ? now : "\(CardNumber.format(slider.start, prefix: "", unit: ""))/\(high)", ratio: slider.start / slider.max)
    }
    return .fact(label: slider.label, value: "\(now) (\(low) – \(high))")
  }

  // MARK: charts and progress

  private static let before = CardPattern(#"^(.{0,24}?[^\d\s.,+$€£¥₹-])?\s*[:=]?\s*((?:\#(money))?\s*\#(num)\s*[kK]?\s*[\p{L}°%/$€£₹]{0,8})$"#)
  private static let after = CardPattern(#"^(.{1,24}?)\s*[\s:=]\s*((?:\#(money))?\s*\#(num)\s*[\p{L}°%/$€£₹]{0,8})$"#)
  private static let bars = CardPattern("[;|]")
  private static let commaSpace = CardPattern(#",\s+"#)

  private static func chart(_ label: String, _ value: String) -> [ChatCard.Point]? {
    let words = plainWords(value)
    let cut = bars.matches(words) ? bars : commaSpace.matches(words) ? commaSpace : comma
    var whole = cut.split(words).map(\.cardTrimmed)
    while whole.last?.isEmpty == true { whole.removeLast() }
    guard whole.count >= 3, whole.count <= Limit.points else { return nil }
    var points: [ChatCard.Point] = []
    var unit: String?
    for part in whole {
      guard let found = before.first(part) ?? after.first(part), let text = found[2], let read = quantity(text) else { return nil }
      // "2 eggs, 100 g flour, 1 lemon" is a list, not measurements
      if unit == nil { unit = read.suffix } else if unit != read.suffix { return nil }
      points.append(ChatCard.Point(label: (found[1] ?? "").cardTrimmed, value: read.value, text: text.cardTrimmed))
    }
    let labelled = points.filter { !$0.label.isEmpty }.count
    if labelled > 0 && labelled != points.count || dated.matches(label) { return nil }
    return points
  }

  private static let comma = CardPattern(",")
  private static let wholePercent = CardPattern(#"^(\d+(?:\.\d+)?)\s*%\s*(?:\(.*\)|(?:\#(partWords)|of)\b.*)?$"#, ignoreCase: true)
  private static let partOf = CardPattern(#"^(\#(money))?\s*(\#(num))\s*([\p{L}%]{0,6})\s*(\/|\bof\b|\bout of\b)\s*(\#(money))?\s*(\#(num))\s*(.*)$"#, ignoreCase: true)
  private static let shareAfter = CardPattern(#"^[^()]*\d[^()]*\((\d+(?:\.\d+)?)\s*%\)$|^[^\d%]+[,(]\s*(\d+(?:\.\d+)?)\s*%\)?$"#)
  private static let shareInLabel = CardPattern(#"\((\d+(?:\.\d+)?)\s*%\)$"#)
  private static let digit = CardPattern(#"\d"#)

  private static func ratio(_ label: String, _ value: String) -> Double? {
    let text = plainWords(value)
    if let share = shareInLabel.first(label)?[1], digit.matches(text), CardNumber.read(share) <= 100 { return CardNumber.read(share) / 100 }
    if let percent = wholePercent.first(text) ?? shareAfter.first(text) {
      let share = CardNumber.read(percent[1] ?? percent[2] ?? "")
      return share <= 100 && !rate.matches(label) ? share / 100 : nil
    }
    guard let part = partOf.first(text) else { return nil }
    let done = CardNumber.read(part[2] ?? ""), all = CardNumber.read(part[6] ?? ""), tail = (part[7] ?? "").cardTrimmed
    guard all > 0, done >= 0, done <= all else { return nil }
    if part[4] == "/" {
      if dated.matches(label) { return nil }
      let unit = part[3] ?? ""
      if !tail.isEmpty, !CardPattern(#"^(?:\(.*\)|,.*|\#(partWords)(?:\s*[,(].*)?|\#(unit.isEmpty ? "%" : unit))$"#, ignoreCase: true).matches(tail) { return nil }
    }
    return done / all
  }

  // MARK: tables

  private static let ruleRow = CardPattern(#"^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$"#)
  private static let cellEdge = CardPattern(#"(?<!\\)\|"#)
  private static let lastEdge = CardPattern(#"(?<!\\)\|$"#)
  private static let firstEdge = CardPattern(#"^\|"#)

  private static func cells(_ line: String) -> [String] {
    cellEdge.split(lastEdge.replace(firstEdge.replace(line.cardTrimmed, with: ""), with: "")).map { $0.replacingOccurrences(of: "\\|", with: "|").cardTrimmed }
  }

  /// Reads rows from `at`; nil when the lines there are not a table.
  private static func table(_ lines: [String], _ at: Int) -> (rows: [[String]], head: Bool, next: Int)? {
    guard lines[at].contains("|") else { return nil }
    let end = lines[at...].firstIndex { !$0.contains("|") } ?? lines.count
    let block = lines[at..<end]
    let head = block.count > 1 && ruleRow.matches(block[at + 1])
    let rows = block.filter { !ruleRow.matches($0) }.map(cells)
    let width = rows.map(\.count).max() ?? 0
    guard rows.count >= 2, width >= 2, width <= Limit.tableColumns, rows.count <= Limit.tableRows + 1, head || rows.allSatisfy({ $0.count == width }) else { return nil }
    return (rows.map { $0 + Array(repeating: "", count: width - $0.count) }, head, end)
  }

  // MARK: buttons and equations

  private static let bullet = CardPattern(#"^(?:[-*+•▪◦‣·]|\d{1,3}[.)])\s+"#)
  private static let box = CardPattern(#"^(?:(?:[-*+•]|\d{1,3}[.)])\s*)?\[\s?([ xX✓✔vV]?)\s?\]\s+(\S.*)$"#)
  private static let tick = CardPattern(#"^(?:[-*+•]\s*)?(✅|☑\x{FE0F}?|✔\x{FE0F}?|✓|🗹|☐|⬜\x{FE0F}?|◻\x{FE0F}?|🔲)\s*(\S.*)$"#)
  private static let doneMark = CardPattern("[✅☑✔✓🗹]")
  private static let buttonLine = CardPattern(#"^(?:\[[^\][\n]+\](?:\([^()\n]*\))?[\s,|/·•]*)+$"#)
  private static let buttonsNamed = CardPattern(#"^(?:buttons?|actions?|options?)\s*:\s*(?=\[)"#, ignoreCase: true)
  private static let button = CardPattern(#"\[([^\][\n]+)\](?:\(([^()\n]*)\))?"#)
  private static let goesSomewhere = CardPattern(#"^\s*(?:[a-z][a-z\d+.-]*:|\/|www\.)"#, ignoreCase: true)
  private static let buttonNamed = CardPattern(#"^\s*button\s*:\s*"#, ignoreCase: true)
  private static let hasWord = CardPattern(#"[\p{L}\p{N}]"#)
  private static let justX = CardPattern("^[xX]$")

  static func buttons(_ line: String) -> [String]? {
    let bare = buttonsNamed.replace(bullet.replace(line, with: ""), with: "")
    guard buttonLine.matches(bare) else { return nil }
    var found: [String] = []
    for one in button.all(bare) {
      if let target = one[2], goesSomewhere.matches(target) { return nil }
      let words = plainWords(buttonNamed.replace(one[1] ?? "", with: ""))
      if words.isEmpty || !hasWord.matches(words) || justX.matches(words) || words.scalarCount > Limit.buttonText { return nil }
      found.append(words)
    }
    return found.isEmpty ? nil : found
  }

  private struct Equation {
    var label: String
    var source: String
    var loose: Bool
  }

  private static let equationPattern = CardPattern(#"^(?:\*\*)?([^=≈≅:<>!]{1,60}?)(?:\*\*)?\s*:?\s*(?<![<>!=])[=≈≅](?![=>])\s*(\S.*)$"#)
  private static let boldTail = CardPattern(#"\*\*$"#)
  private static let hasOperator = CardPattern(#"[-+*/^×÷(]"#)

  /// "Name = arithmetic", or "Name: arithmetic" when the card has names to reckon with.
  private static func equation(_ line: String) -> Equation? {
    let bare = bullet.replace(line, with: "")
    if let found = equationPattern.first(bare) { return Equation(label: plainWords(found[1] ?? ""), source: boldTail.replace(found[2] ?? "", with: ""), loose: false) }
    guard let split = pair(bare), hasOperator.matches(split.value) else { return nil }
    return Equation(label: split.label, source: split.value, loose: true)
  }

  private static let equals = CardPattern(#"\s*[=≈≅]\s*"#)

  /// "a * b = 40.8 m" keeps the arithmetic; the worked-out number after it only lends its unit.
  private static func compile(_ source: String, _ names: FormulaNames) -> CardFormula? {
    if let whole = CardFormulaReader.compile(source, names) { return whole }
    let parts = equals.split(source)
    guard parts.count == 2, let worked = quantity(plainWords(parts[1])), var formula = CardFormulaReader.compile(parts[0], names) else { return nil }
    if formula.unit.isEmpty { formula.unit = worked.suffix }
    if formula.currency.isEmpty { formula.currency = worked.prefix }
    return formula
  }

  // MARK: lines that belong together

  private static let tickLabel = CardPattern(#"^(?:.{1,4}|(?:19|20)\d\d|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:day|week|month|year|round|q)\s?\d{1,3})$"#, ignoreCase: true)
  private static let whenPattern = CardPattern(#"^(?:(?:day|week|month|step|phase|stage|part|hour|minute|year)\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?|\d{1,2}(?:[:.]\d\d)?\s?(?:[ap]\.?m\.?)?(?:\s?[-–]\s?\d{1,2}(?:[:.]\d\d)?\s?(?:[ap]\.?m\.?)?)?|(?:early |late |mid-?)?(?:morning|afternoon|evening|night|noon|midday|lunch|dinner|breakfast)|today|tomorrow|tonight|now|next|then|later|(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tue|wed|thu|fri|sat|sun|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2})(?:\s?\(.{1,20}\))?$"#, ignoreCase: true)
  private static let warmth = CardPattern(#"([-−]?\d{1,3}(?:\.\d)?)\s*°\s?([CF]?)"#)
  private static let scorePattern = CardPattern(#"^(\p{L}[^\d:]{0,28}?)\s+(\d{1,3})\s*[-–:]\s*(\d{1,3})\s+(\p{L}[^\d:]{0,28})$"#)
  private static let counted = CardPattern(#"^(?:days?|weeks?|months?|years?|hours?|hrs?|min(?:ute)?s?|people|persons?|times|am|pm|km|miles?|percent|steps?|nights?|guests?|items?)\b"#, ignoreCase: true)
  private static let warmthWords = CardPattern(#"\b(?:to|high|low|and|of)\b"#, ignoreCase: true)
  private static let warmthEnds = CardPattern(#"^[\s,;/|–-]+|[\s,;/|–-]+$"#)
  private static let onlyMarks = CardPattern(#"^[\s,;/|–:-]*$"#)
  private static let gaps = CardPattern(#"\s+"#)
  private static let twoLetters = CardPattern(#"\p{L}{2}"#)
  private static let barePercent = CardPattern(#"^[\d.]+\s*%$"#)
  private static let numberedLine = CardPattern(#"^(\d{1,3})[.)]\s+(\S.*)$"#)
  private static let versus = CardPattern(#"\s+(?:vs\.?|versus)\s+"#, ignoreCase: true)
  private static let versusOrBar = CardPattern(#"\s+(?:vs\.?|versus)\s+|\s+\|\s+"#, ignoreCase: true)

  /// The two names of an "A vs B" title.
  static func rivals(_ title: String) -> [String] { versus.split(title) }

  private static func score(_ text: String, _ label: String = "") -> Item? {
    guard let found = scorePattern.first(plainWords(text)), let home = found[1], let away = found[4], !counted.matches(away) else { return nil }
    return .score(label: label, home: ChatCard.Side(name: home.cardTrimmed, score: Int(found[2] ?? "") ?? 0), away: ChatCard.Side(name: away.cardTrimmed, score: Int(found[3] ?? "") ?? 0))
  }

  private static func day(_ item: Item) -> Item? {
    guard case .fact(let label, let written) = item, tickLabel.matches(label) || whenPattern.matches(label) else { return nil }
    let value = plainWords(written), marks = warmth.all(value)
    guard (1...2).contains(marks.count) else { return nil }
    let degrees = marks.map { CardNumber.read($0[1] ?? "") }
    let text = gaps.replace(warmthEnds.replace(warmthWords.replace(warmth.replace(value, with: " "), with: " "), with: ""), with: " ")
    let letter = marks.lazy.compactMap { $0[2] }.first { !$0.isEmpty } ?? ""
    return .day(ChatCard.Day(label: label, value: written, text: onlyMarks.matches(text) ? "" : text, low: degrees.count > 1 ? degrees.min() : nil,
                             high: degrees.max() ?? 0, unit: "°\(letter)"))
  }

  private static func event(_ item: Item, plan: Bool) -> Item? {
    guard case .fact(let label, let value) = item, plan || whenPattern.matches(label) && twoLetters.matches(value) else { return nil }
    return .event(when: label, text: value)
  }

  /// Lines that only mean something together: a week of numbers is a chart, a week of weather a forecast, times and what
  /// happens then a plan, "48MP vs 50MP" down a column a comparison.
  private static func gather(_ given: [Item], asked: ChatCard.Template?) -> [Item] {
    var items = given
    var title: String?
    for case .title(let text) in items { title = text; break }
    let parts = items.compactMap { if case .progress(_, let value, _) = $0 { value } else { nil } }
    let numbers = items.filter { if case .fact(_, let value) = $0 { isFigure(value) } else { false } }.count
    // "Returns: 3.1%" among other plain numbers is one more of them, not how far something is
    if parts.count == 1, numbers >= 2, barePercent.matches(parts[0]) {
      items = items.map { if case .progress(let label, let value, _) = $0 { .fact(label: label, value: value) } else { $0 } }
    }
    /// The run from `index` that `read` accepts, if it is long enough.
    func run<T>(_ index: Int, _ least: Int, _ read: (Item) -> T?) -> [T]? {
      var found: [T] = []
      for item in items[index...] {
        guard let one = read(item) else { break }
        found.append(one)
      }
      return found.count >= least ? found : nil
    }
    var out: [Item] = []
    var index = 0
    while index < items.count {
      let item = items[index]
      let score: Item? = switch item {
      case .title(let text), .text(let text): Self.score(text)
      case .fact(let label, let value): Self.score(value, label)
      default: nil
      }
      if let score {
        out.append(score)
        index += 1
        continue
      }
      if case .text(let text) = item {
        let lines = text.cardLines, steps = lines.compactMap { numberedLine.first($0) }
        if steps.count >= 2, steps.count == lines.count {
          out += steps.map { .event(when: $0[1] ?? "", text: $0[2] ?? "") }
          index += 1
          continue
        }
      }
      var unit: String?
      let points = run(index, 4) { one -> ChatCard.Point? in
        guard case .fact(let label, let value) = one, tickLabel.matches(label), let read = quantity(plainWords(value)) else { return nil }
        if unit == nil { unit = read.prefix + read.suffix }
        return unit == read.prefix + read.suffix ? ChatCard.Point(label: label, value: read.value, text: plainWords(value)) : nil
      }
      if let points, points.count <= Limit.points {
        out.append(.chart(label: "", points: points))
        index += points.count
      } else if let days = run(index, 3, day) {
        out += days
        index += days.count
      } else if let events = run(index, 2, { event($0, plan: false) ?? (asked == .plan ? event($0, plan: true) : nil) }) {
        out += events
        index += events.count
      } else if let sides = run(index, 2, { one -> [String]? in
        guard case .fact(let label, let value) = one else { return nil }
        let two = versusOrBar.split(value)
        return two.count == 2 ? [label] + two : nil
      }) {
        let heads = title.map(rivals) ?? []
        out.append(.table(rows: (heads.count == 2 ? [[""] + heads] : []) + sides, head: heads.count == 2))
        index += sides.count
      } else {
        out.append(item)
        index += 1
      }
    }
    return out
  }

  private static func template(_ items: [Item], asked: ChatCard.Template?) -> ChatCard.Template {
    var facts: [String] = []
    var tables = 0, events = 0, steps = 0, charts = 0, progress = 0
    var live = false, summary = false
    for item in items {
      switch item {
      case .slider, .result: live = true
      case .day, .score: summary = true
      case .fact(_, let value): facts.append(value)
      case .table(let rows, _): tables += rows.count
      case .event: events += 1
      case .step: steps += 1
      case .chart: charts = 6
      case .progress: progress += 1
      default: break
      }
    }
    if live { return .calculator }
    if summary { return .summary }
    // one step or one time beside other things is an aside
    let counts: [(ChatCard.Template, Int, Int)] = [(.compare, tables, 2), (.plan, events, 2), (.checklist, steps, 2), (.chart, charts, 1), (.progress, progress, 1)]
    let (most, size) = counts.filter { $0.1 >= $0.2 }.reduce((ChatCard.Template.choices, 0)) { $1.1 > $0.1 ? ($1.0, $1.1) : $0 }
    if size >= max(1, facts.count) { return most }
    if !facts.isEmpty {
      if asked == .stat { return .stat }
      return asked == .facts || facts.count > 4 || !facts.allSatisfy(isFigure) ? .facts : .stat
    }
    return size > 0 ? most : steps > 0 ? .checklist : .choices
  }

  // MARK: a whole card

  private enum Draft {
    case item(Item)
    case equation(line: String, Equation)
  }

  private enum Counted { case button, step, slider, chart, row }

  private static let quoted = CardPattern(#"^\s*>\s?"#)
  /// Thousands of spaces in a row would hold the patterns below for seconds.
  private static let longGap = CardPattern(#"\s{25,}"#)
  private static let saysTemplate = CardPattern(#"^(?:template|layout|type|card)\s*:\s*([a-z]+)$"#, ignoreCase: true)
  private static let rule = CardPattern(#"^(?:[-*_=]\s*){3,}$"#)
  private static let fenceLine = CardPattern(#"^(`{3,}|~{3,})$"#)
  private static let plainBullet = CardPattern(#"^[-*+•]\s+(?!\[)"#)
  private static let headings = [CardPattern(##"^#{1,6}\s*(?=[^\s#\d])(.+?)\s*#*$"##), CardPattern(##"^#{1,6}\s+(.+?)\s*#*$"##),
                                 CardPattern(#"^(?:\*\*|__)([^*_]+?):?(?:\*\*|__):?$"#), CardPattern(#"^title\s*[:=]\s*(.+)$"#, ignoreCase: true)]
  private static let numberedStart = CardPattern(#"^\d{1,3}[.)]\s"#)
  private static let shareTail = CardPattern(#"^(.*\S)\s*(\(\d+(?:\.\d+)?\s*%\))$"#)
  private static let sentenceEnd = CardPattern(#"[.!?,;]$"#)
  private static let letter = CardPattern(#"\p{L}"#)
  private static let degreeName = CardPattern(#"\b(?:angle|deg(?:rees?)?|theta|tilt|slope|pitch|bearing|latitude)\b|[θ°]|winkel|ángulo|angolo|угол"#, ignoreCase: true)
  private static let reckonable = CardPattern(#"\d\s*[-+*/^×÷]|\("#)
  private static let unitInResult = CardPattern(#"\(([^)]{2,8}|[%°$€£₹mgshLWVANJ])\)\s*$"#)
  private static let bracketTail = CardPattern(#"\s*\([^)]*\)\s*$"#)
  private static let asksForLive = CardPattern(#"^(?:re-?)?(?:(?:calculate|compute)\b.{0,30}|(?:update|submit|reset)(?:\s+(?:it|now|again|my \w+))?)$"#, ignoreCase: true)
  private static let noArithmetic = CardPattern(#"^[^-+*/^()=]+$"#)

  static func read(_ source: String, asked given: ChatCard.Template?, open: Bool) -> ChatCard? {
    guard source.utf16.count <= Limit.source, !code.matches(source) else { return nil }
    var asked = given
    let even = source.replacingOccurrences(of: "\r\n", with: "\n", options: .literal).replacingOccurrences(of: "\r", with: "\n", options: .literal)
    var lines = even.cardLines.map { longGap.replace(quoted.replace($0, with: "").cardTrimmed, with: String(repeating: " ", count: 24)) }
    guard lines.count(where: { !$0.isEmpty }) <= Limit.lines else { return nil }
    if let first = lines.firstIndex(where: { !$0.isEmpty }), let said = saysTemplate.first(lines[first])?[1]?.lowercased(), let named = templates[said] {
      asked = asked ?? named
      lines[first] = ""
    }

    var (drafts, unsure) = draft(lines, asked: asked, open: open)
    let (names, constants, sign) = name(drafts)
    let results = reckonable(drafts, names, sign: sign)
    let used = results.values.reduce(into: Set<String>()) { $0.formUnion($1.formula.uses) }
    var moving = Set(results.values.map(\.key))
    for case .item(.slider(let slider)) in drafts { moving.insert(slider.key) }
    unsure = unsure.filter { if case .item(.slider(let slider)) = drafts[$0.key] { !used.contains(slider.key) } else { false } }

    // with a sum nobody could reckon, a slider was one of its numbers, not how far something is
    let lost = drafts.enumerated().contains { if case .equation = $0.element { results[$0.offset] == nil } else { false } }

    var items: [Item] = []
    for (index, draft) in drafts.enumerated() {
      switch draft {
      case .item(.button(let text)) where !results.isEmpty && asksForLive.matches(text):
        // a live answer needs no key that asks for it
        continue
      case .item(let item):
        if lost, case .slider(let slider) = item, case .progress = unsure[index] { items.append(standing(slider, asFact: true)) } else { items.append(unsure[index] ?? item) }
      case .equation(let line, let sum):
        if var result = results[index] {
          let aside = result.label.scalarCount <= 2 || result.label.contains("_") || (!result.formula.money && result.formula.unit.isEmpty && results.values.contains { $0.formula.money })
          result.working = used.contains(result.key) && aside
          items.append(.result(result))
          continue
        }
        // a still copy of a number that moves
        if moving.contains(CardFormulaReader.key(sum.label)), quantity(plainWords(sum.source)) != nil { continue }
        let written = pair(bullet.replace(line, with: "")) ?? (noArithmetic.matches(sum.source) ? (sum.label, sum.source) : nil)
        if let written, !written.label.isEmpty, !written.value.isEmpty {
          items.append(.fact(label: written.label, value: written.value))
        } else if case .text(let before) = items.last {
          items[items.count - 1] = .text("\(before)\n\(line)")
        } else {
          items.append(.text(line))
        }
      }
    }
    let shown = gather(items, asked: asked)
    // a card still being written may have only its title yet
    let holds = shown.contains { item in
      switch item {
      case .text: false
      case .title, .section: open
      default: true
      }
    }
    return holds ? ChatCard(items: shown, constants: constants, template: template(shown, asked: asked)) : nil
  }

  /// Each line as the item it is; `unsure` holds what a slider shows as when no result uses it.
  private static func draft(_ lines: [String], asked: ChatCard.Template?, open: Bool) -> (drafts: [Draft], unsure: [Int: Item]) {
    var drafts: [Draft] = []
    var unsure: [Int: Item] = [:]
    var counts: [Counted: Int] = [:]
    func count(_ kind: Counted) -> Int { counts[kind, default: 0] }
    func add(_ item: Item, _ kind: Counted? = nil) {
      drafts.append(.item(item))
      if let kind { counts[kind, default: 0] += 1 }
    }
    func asText(_ text: String, _ gap: Bool = false) {
      if case .item(.text(let before)) = drafts.last { drafts[drafts.count - 1] = .item(.text("\(before)\(gap ? "\n\n" : "\n")\(text)")) } else { add(.text(text)) }
    }
    var blank = false
    var index = -1
    while index + 1 < lines.count {
      index += 1
      let line = lines[index]
      let gap = blank
      blank = line.isEmpty
      if line.isEmpty || rule.matches(line) || fenceLine.matches(line) { continue }

      if let table = table(lines, index) {
        if table.rows[0].count == 2, !table.head, table.rows.allSatisfy({ !$0[0].isEmpty && !$0[1].isEmpty }) {
          for row in table.rows { add(.fact(label: plainWords(row[0]), value: row[1]), .row) }
        } else {
          add(.table(rows: table.rows, head: table.head))
        }
        index = table.next - 1
        continue
      }

      if asked == .checklist, plainBullet.matches(line), count(.step) < Limit.steps {
        add(.step(text: bullet.replace(line, with: ""), done: false), .step)
        continue
      }

      if let heading = headings.lazy.compactMap({ $0.first(line) }).first {
        let text = plainWords(heading[1] ?? "")
        if !text.isEmpty, text.scalarCount <= Limit.title {
          add(drafts.isEmpty ? .title(text) : .section(text))
          continue
        }
      }

      let boxed = box.first(line)
      if let found = boxed ?? tick.first(line) {
        let mark = found[1] ?? ""
        if count(.step) < Limit.steps {
          add(.step(text: found[2] ?? "", done: boxed != nil ? !mark.cardTrimmed.isEmpty : doneMark.matches(mark)), .step)
        } else {
          asText(line, gap)
        }
        continue
      }

      if let buttons = buttons(line) {
        for text in buttons {
          if count(.button) < Limit.buttons { add(.button(text), .button) } else { asText(text, gap) }
        }
        continue
      }

      let numbered = numberedStart.matches(line)
      let bare = numbered ? line : bullet.replace(line, with: "")
      let sum = numbered ? nil : equation(line)
      if let sum, !sum.loose {
        drafts.append(.equation(line: line, sum))
        continue
      }
      if !numbered, let (label, value) = pair(bare) {
        if value.isEmpty {
          add(.section(label))
          continue
        }
        if count(.slider) < Limit.sliders, let (slider, sure) = slider(label, value) {
          if !open || !sure { unsure[drafts.count] = sure ? standing(slider) : .fact(label: label, value: value) }
          add(.slider(slider), .slider)
          continue
        }
        if let sum, count(.slider) > 0, quantity(plainWords(value)) == nil {
          drafts.append(.equation(line: line, sum))
          continue
        }
        if count(.chart) < Limit.charts, let points = chart(label, value) {
          add(.chart(label: label, points: points), .chart)
          continue
        }
        if count(.row) >= Limit.rows {
          asText(line, gap)
          continue
        }
        if let ratio = ratio(label, value) {
          let share = shareTail.first(label)
          add(.progress(label: share?[1] ?? label, value: share.map { "\(plainWords(value)) \($0[2] ?? "")" } ?? plainWords(value), ratio: ratio), .row)
        } else {
          add(.fact(label: label, value: value), .row)
        }
        continue
      }
      if drafts.isEmpty, !numbered, bare == line, line.scalarCount <= 60, !sentenceEnd.matches(line), lines[(index + 1)...].contains(where: { !$0.isEmpty }) {
        let words = plainWords(line)
        add(.title(words.isEmpty ? line : words))
      } else {
        asText(line, gap)
      }
    }
    return (drafts, unsure)
  }

  /// The names a formula may use, the still ones' values, and the card's own currency.
  private static func name(_ drafts: [Draft]) -> (names: FormulaNames, constants: [String: Double], sign: String) {
    var names = FormulaNames()
    var constants: [String: Double] = [:]
    var sign = ""
    var written: [String: Int] = [:]
    for case .equation(_, let sum) in drafts { written[CardFormulaReader.key(sum.label), default: 0] += 1 }
    for draft in drafts {
      let label: String, value: String
      switch draft {
      case .item(.slider(let slider)):
        names[slider.key] = FormulaName(label: slider.label, percent: slider.suffix.hasPrefix("%"), money: !slider.prefix.isEmpty, degrees: degreeName.matches("\(slider.label) \(slider.suffix)"))
        if sign.isEmpty { sign = slider.prefix }
        continue
      case .item(.fact(let name, let words)), .item(.progress(let name, let words, _)): (label, value) = (name, words)
      case .equation(_, let sum):
        if written[CardFormulaReader.key(sum.label), default: 0] > 1 { continue }
        (label, value) = (sum.label, sum.source)
      default: continue
      }
      let key = CardFormulaReader.key(label)
      guard let read = quantity(plainWords(value)), !names.has(key), names.count <= 40, letter.matches(key) else { continue }
      names[key] = FormulaName(label: label, percent: read.suffix.hasPrefix("%"), money: !read.prefix.isEmpty, degrees: degreeName.matches("\(label) \(read.suffix)"))
      constants[key] = read.value
      if sign.isEmpty { sign = read.prefix }
    }
    return (names, constants, sign)
  }

  /// The equations that can be reckoned, by their draft's place. A result may use one written below it, so go round
  /// until nothing new compiles.
  private static func reckonable(_ drafts: [Draft], _ given: FormulaNames, sign: String) -> [Int: ChatCard.Result] {
    var names = given
    var results: [Int: ChatCard.Result] = [:]
    for _ in 0..<Limit.results {
      let before = results.count
      for (index, draft) in drafts.enumerated() {
        guard case .equation(_, let sum) = draft, results[index] == nil, results.count < Limit.results,
              var formula = compile(sum.source, names), !formula.uses.isEmpty || (!sum.loose && reckonable.matches(sum.source)) else { continue }
        let key = CardFormulaReader.key(sum.label)
        guard !names.has(key), !sum.label.isEmpty else { continue }
        let inName = unitInResult.first(sum.label)?[1] ?? ""
        let money = isMoney.matches(inName)
        if formula.unit.isEmpty, !money { formula.unit = inName }
        let prefix = !formula.currency.isEmpty ? formula.currency : money ? inName : formula.money && formula.unit.isEmpty ? (sign.isEmpty ? "$" : sign) : ""
        results[index] = ChatCard.Result(key: key, label: inName.isEmpty ? sum.label : bracketTail.replace(sum.label, with: ""), formula: formula, prefix: prefix)
        names[key] = FormulaName(label: sum.label, percent: formula.unit == "%", money: formula.money)
      }
      if results.count == before { break }
    }
    return results
  }
}
