import Foundation

/// A chat card's arithmetic as plain data (docs/chat-cards.md, "Results"): a number, a name, or an operator with its
/// parts. Angles are radians and percentages already shares by the time they are here.
public indirect enum CardSum: Equatable, Sendable {
  case number(Double)
  case name(String)
  case apply(String, [CardSum])

  /// What it comes to for these values; NaN when a name has none.
  public func reckon(_ values: [String: Double]) -> Double {
    switch self {
    case .number(let value): return value
    case .name(let key): return values[key] ?? .nan
    case .apply(let name, let parts):
      let all = parts.map { $0.reckon(values) }
      let a = all.first ?? .nan
      let b = all.count > 1 ? all[1] : .nan
      switch name {
      case "+": return a + b
      case "-": return all.count == 1 ? -a : a - b
      case "*": return a * b
      case "/": return a / b
      case "%": return a.truncatingRemainder(dividingBy: b)
      case "^": return Self.power(a, b)
      default:
        let found = Self.function(name, all, a, b)
        return abs(found) < 1e-12 ? 0 : found
      }
    }
  }

  /// `pow` as JavaScript has it: 1 to an endless power is not a number.
  private static func power(_ a: Double, _ b: Double) -> Double {
    b.isNaN || (abs(a) == 1 && b.isInfinite) ? .nan : pow(a, b)
  }

  private static func function(_ name: String, _ all: [Double], _ a: Double, _ b: Double) -> Double {
    switch name {
    case "sqrt": return a.squareRoot()
    case "cbrt": return cbrt(a)
    case "abs": return abs(a)
    case "floor": return a.rounded(.down)
    case "ceil", "ceiling": return a.rounded(.up)
    case "exp": return exp(a)
    case "ln": return log(a)
    case "log", "log10": return log10(a)
    case "log2": return log2(a)
    case "pow": return power(a, b)
    case "sin": return sin(a)
    case "cos": return cos(a)
    case "tan": return tan(a)
    case "asin": return asin(a)
    case "acos": return acos(a)
    case "atan": return atan(a)
    case "round":
      let places = all.count > 1 ? b : 0
      guard !places.isNaN else { return .nan }
      let by = pow(10, max(0, min(8, places.rounded(.towardZero))))
      return CardNumber.round(a * by) / by
    case "min": return all.contains(where: \.isNaN) ? .nan : all.min() ?? .nan
    case "max": return all.contains(where: \.isNaN) ? .nan : all.max() ?? .nan
    case "sum": return all.reduce(0, +)
    case "avg": return all.reduce(0, +) / Double(all.count)
    default: return .nan
    }
  }
}

/// A result's arithmetic, read from its line.
public struct CardFormula: Equatable, Sendable {
  public var sum: CardSum
  public var uses: Set<String>
  /// The words after the arithmetic, e.g. "m" in `20 / 4 m`.
  public var unit: String
  /// A currency sign written in the arithmetic itself.
  var currency: String
  /// The parts say the result is an amount of money.
  var money: Bool
}

struct FormulaName {
  var label: String
  /// Shown as a percentage, so 18 stands for 18%.
  var percent = false
  var money = false
  var degrees = false
}

/// The names a formula may use, in the order the card gives them.
struct FormulaNames {
  private(set) var keys: [String] = []
  private var names: [String: FormulaName] = [:]

  var count: Int { keys.count }
  func has(_ key: String) -> Bool { names[key] != nil }

  subscript(_ key: String) -> FormulaName? {
    get { names[key] }
    set {
      if names[key] == nil, newValue != nil { keys.append(key) }
      names[key] = newValue
    }
  }
}

/// Reads a formula with a closed grammar walked by hand (shared/card-formula.ts): numbers, names, + - * / ^ %, brackets
/// and a fixed list of functions. A model's text never reaches anything that runs code.
enum CardFormulaReader {
  static let currency = CardPattern(#"[$€£¥₹₩₺₽₴₫฿₱₦]"#)
  private static let word = CardPattern(#"[\p{L}\p{M}\p{N}]+"#)
  private static let bracketed = CardPattern(#"\([^)]*\)"#)

  static func words(of name: String) -> [String] {
    word.all(bracketed.replace(name, with: " ").precomposedStringWithCompatibilityMapping.lowercased()).map(\.whole)
  }

  private static let share = CardPattern(#"%\s*$"#)

  /// Two spellings of one name share a key: "Loan amount ($)", "loan_amount" and "LoanAmount". "Tip %" and "Tip" are two.
  static func key(_ name: String) -> String {
    let joined = words(of: name).joined()
    return joined.isEmpty ? name.cardTrimmed.lowercased() : share.matches(name) ? "\(joined)%" : joined
  }

  private static let remark = CardPattern(#"^(.*\S)\s*\(([\p{L}][\p{L}\s.%]{0,27})\)$"#)

  static func compile(_ source: String, _ names: FormulaNames) -> CardFormula? {
    if let read = compileWhole(source, names) { return read }
    guard let found = remark.first(source), let inner = found[1], let unit = found[2],
          var read = compileWhole(inner, names), read.unit.isEmpty else { return nil }
    read.unit = unit
    return read
  }

  /// What may follow the arithmetic: a unit or a short remark, never another operator.
  private static let unit = CardPattern(#"^\(?(?=[^\d\s])[\p{L}\p{M}°%/²³.\s'’]{1,28}(?:\^?[23])?\)?$"#)
  /// A formula that turns a percentage into a share itself.
  private static let shares = CardPattern(#"(?<![\d.])(?:100|1200|5200|36500)(?![\d.])|(?<!\d)0?\.01(?!\d)"#)
  private static let timesHundred = CardPattern(#"(?<![\d.])100\s*\)*\s*%$"#)
  private static let arithmetic = CardPattern(#"[\d+*/^()-]"#)
  private static let spaces = CardPattern(#"\s+"#)
  private static let wrapped = CardPattern(#"^\((.*)\)$"#)

  private static func compileWhole(_ source: String, _ names: FormulaNames) -> CardFormula? {
    guard !source.cardTrimmed.isEmpty, source.utf16.count <= 320 else { return nil }
    let sign = currency.first(source)?.whole ?? ""
    let written = plain(currency.replace(source, with: " ")).cardTrimmed
    // "part / whole * 100 %" already is the percentage: that sign is its unit
    let asPercent = timesHundred.matches(written)
    let text = asPercent ? String(written.dropLast()) : written
    var reader = Reader(text, names, scalePercent: !shares.matches(text))
    guard let node = try? reader.sum() else { return nil }
    let rest = asPercent ? "%" : reader.rest
    // "monthly savings growth formula" is a phrase that happens to start with a name
    let whole = text as NSString
    let sum = rest.isEmpty ? text : whole.substring(to: max(0, whole.length - rest.utf16.count))
    if !rest.isEmpty, !unit.matches(rest) || spaces.split(rest).count > 3 || !arithmetic.matches(sum) { return nil }
    return CardFormula(sum: node.sum, uses: reader.uses, unit: wrapped.replace(rest) { $0[1] ?? "" }.cardTrimmed,
                       currency: sign, money: !sign.isEmpty || node.money == 1)
  }

  private static let rewrites: [(CardPattern, String)] = [
    (CardPattern(#"\\(?=[*_^%$])|`"#), ""), (CardPattern(#"\*\*(?=\s*[\d(-])"#), "^"), (CardPattern("[×·∙⋅]"), "*"), (CardPattern("÷"), "/"),
    (CardPattern("[−–—]"), "-"), (CardPattern("²"), "^2"), (CardPattern("³"), "^3"), (CardPattern("√"), " sqrt "), (CardPattern("π"), " pi "),
    (CardPattern("[[{]"), "("), (CardPattern(#"[\]}]"#), ")"),
  ]

  private static func plain(_ source: String) -> String {
    rewrites.reduce(source) { text, rule in rule.0.replace(text, with: rule.1) }
  }

  private struct Unreadable: Error {}

  private struct Node {
    var sum: CardSum
    /// Power of money in the value: price * count is 1, price / price is 0.
    var money = 0
    var percent = false
    var names: [String] = []
    var pi = false
    var largest = 0.0

    /// What two parts share once joined; the sum, money and percentage are the operator's to say.
    func joined(_ other: Node, sum: CardSum, money: Int, percent: Bool = false) -> Node {
      Node(sum: sum, money: money, percent: percent, names: Array((names + other.names).prefix(64)), pi: pi || other.pi, largest: max(largest, other.largest))
    }
  }

  private static let functions: Set<String> = ["sqrt", "cbrt", "abs", "floor", "ceil", "ceiling", "exp", "ln", "log", "log10", "log2", "pow",
                                               "sin", "cos", "tan", "asin", "acos", "atan", "round", "min", "max", "sum", "avg"]
  private static let unturns = ["asin": "asin", "acos": "acos", "atan": "atan", "arcsin": "asin", "arccos": "acos", "arctan": "atan"]
  private static let maxDepth = 24
  private static let rad = Double.pi / 180

  private static let ofWord = CardPattern(#"^of\s"#, ignoreCase: true)
  private static let ends = CardPattern(#"^[-+^,)=;:]"#)
  private static let warmth = CardPattern(#"^°\s?[CFK]\b"#)
  private static let percentEnds = CardPattern(#"^[-+*/^),]|^of\s"#, ignoreCase: true)
  private static let number = CardPattern(#"^(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?(?:e[-+]?\d{1,3})?|^\.\d+"#, ignoreCase: true)
  private static let constant = CardPattern(#"^(?:pi|e)(?![\p{L}\p{N}])"#, ignoreCase: true)
  private static let functionWord = CardPattern(#"^[a-z]+(?:10|2)?"#, ignoreCase: true)
  private static let lastWord = CardPattern(#"^\p{L}[\p{L}\p{M}]{2,}$"#)
  private static let nameStart = CardPattern(#"^[\p{L}\p{N}]"#)
  private static let nameGap = CardPattern(#"^[\s_.-]*"#)
  private static let nameGoesOn = CardPattern(#"^[\p{L}\p{N}_]"#)
  private static let shareAhead = CardPattern(#"^[^+*/^()-]*%"#)
  private static let shareAfter = CardPattern(#"^\s*%"#)
  private static let unitAfter = CardPattern(#"^\s*\(\s*[\p{L}%°$€£/ ]{1,12}\s*\)(?!\s*[\p{L}\d(])"#)
  private static let unitMarks = CardPattern(#"[\s()]"#)
  private static let oneWord = CardPattern(#"^[\p{L}\p{M}][\p{L}\p{M}\p{N}]*"#)

  private struct Reader {
    private let text: NSString
    private let names: FormulaNames
    private let scalePercent: Bool
    private let known: [(key: String, words: [String], share: Bool)]
    private var at = 0
    private var depth = 0
    private var calls = 0
    private(set) var uses: Set<String> = []

    init(_ text: String, _ names: FormulaNames, scalePercent: Bool) {
      self.text = text as NSString
      self.names = names
      self.scalePercent = scalePercent
      let all = names.keys.map { (key: $0, words: CardFormulaReader.words(of: names[$0]?.label ?? ""), share: share.matches(names[$0]?.label ?? "")) }.filter { !$0.words.isEmpty }
      let sized = all.enumerated().map { (order: $0.offset, size: $0.element.words.joined().utf16.count, name: $0.element) }
      known = sized.sorted { $0.size != $1.size ? $0.size > $1.size : $0.order < $1.order }.map(\.name)
    }

    var rest: String { ahead.cardTrimmed }
    private var ahead: String { at < text.length ? text.substring(from: at) : "" }

    /// The next character that is not a space, "" at the end.
    private mutating func peek() -> String {
      while at < text.length, text.substring(with: NSRange(location: at, length: 1)).cardTrimmed.isEmpty { at += 1 }
      return at < text.length ? text.substring(with: NSRange(location: at, length: 1)) : ""
    }

    mutating func sum() throws(Unreadable) -> Node {
      depth += 1
      if depth > maxDepth { throw Unreadable() }
      var left = try product()
      while true {
        let sign = peek()
        guard sign == "+" || sign == "-" else { break }
        at += 1
        let a = left, b = try product()
        // "Bill + 18%" adds 18% of the bill, as a calculator does
        let share = b.percent && !a.percent
        left = a.joined(b, sum: share ? .apply("*", [a.sum, .apply(sign, [.number(1), b.sum])]) : .apply(sign, [a.sum, b.sum]),
                        money: max(a.money, b.money), percent: a.percent && b.percent)
      }
      depth -= 1
      return left
    }

    private mutating func product() throws(Unreadable) -> Node {
      var left = try signed()
      while true {
        let start = at
        let op = peek()
        if op == "*" || op == "/" || op == "%" {
          at += 1
          let a = left, b = try signed()
          left = a.joined(b, sum: .apply(op, [a.sum, b.sum]), money: op == "*" ? a.money + b.money : op == "/" ? a.money - b.money : a.money)
          continue
        }
        if ofWord.matches(ahead) {
          at += 2
        } else if op.isEmpty || ends.matches(op) || !(op == "(" || name() != nil || !function().isEmpty) || endsInUnit {
          at = start
          break
        }
        let a = left, b = try powered()
        left = a.joined(b, sum: .apply("*", [a.sum, b.sum]), money: a.money + b.money)
      }
      return left
    }

    private mutating func signed() throws(Unreadable) -> Node {
      depth += 1
      if depth > maxDepth { throw Unreadable() }
      let op = peek()
      var node: Node
      if op == "-" || op == "+" {
        at += 1
        node = try signed()
        if op == "-" { node.sum = .apply("-", [node.sum]) }
      } else {
        node = try powered()
      }
      depth -= 1
      return node
    }

    private mutating func powered() throws(Unreadable) -> Node {
      let base = try percented()
      guard peek() == "^" else { return base }
      at += 1
      let power = try signed()
      return base.joined(power, sum: .apply("^", [base.sum, power.sum]), money: base.money)
    }

    private mutating func percented() throws(Unreadable) -> Node {
      var a = try atom()
      if peek() == "°", !warmth.matches(ahead) {
        at += 1
        a.largest = max(a.largest, 7)
        return a
      }
      guard peek() == "%" else { return a }
      let after = String(ahead.unicodeScalars.dropFirst()).cardTrimmed
      if !after.isEmpty, !percentEnds.matches(after) { return a }
      at += 1
      // a name that already counts as a percentage is not divided twice
      if a.percent { return a }
      a.percent = true
      a.sum = .apply("/", [a.sum, .number(100)])
      return a
    }

    private mutating func atom() throws(Unreadable) -> Node {
      if peek() == "(" {
        at += 1
        var inner = try sum()
        guard peek() == ")" else { throw Unreadable() }
        at += 1
        inner.percent = false
        return inner
      }
      if let found = name() {
        at += found.length
        uses.insert(found.key)
        let name = names[found.key]
        let scaled = name?.percent == true && scalePercent
        return Node(sum: scaled ? .apply("/", [.name(found.key), .number(100)]) : .name(found.key), money: name?.money == true ? 1 : 0,
                    percent: scaled, names: [found.key])
      }
      if let digits = number.first(calls > 0 ? ahead.replacingOccurrences(of: ",", with: ";") : ahead)?.whole {
        at += digits.utf16.count
        let value = CardNumber.read(digits)
        return Node(sum: .number(value), largest: value)
      }
      let word = function()
      if !word.isEmpty {
        at += word.utf16.count
        return try call(word)
      }
      if let word = constant.first(ahead)?.whole.lowercased() {
        at += word.utf16.count
        return Node(sum: .number(word == "pi" ? .pi : M_E), pi: word == "pi")
      }
      throw Unreadable()
    }

    private mutating func call(_ word: String) throws(Unreadable) -> Node {
      var parts: [Node] = []
      if peek() == "(" {
        at += 1
        calls += 1
        while peek() != ")" {
          parts.append(try sum())
          let next = peek()
          if next == "," || next == ";" { at += 1 } else if next != ")" { throw Unreadable() }
          if parts.count > 12 { throw Unreadable() }
        }
        at += 1
        calls -= 1
      } else {
        parts.append(try atom())
      }
      guard let a = parts.first else { throw Unreadable() }
      var all = parts.dropFirst().reduce(a) { $0.joined($1, sum: $0.sum, money: 0) }
      if ["sin", "cos", "tan"].contains(word) {
        let degrees = !all.pi && ((all.largest > 6.3 && all.names.isEmpty) || all.names.contains { names[$0]?.degrees == true })
        all.money = 0
        all.sum = .apply(word, [degrees ? .apply("*", [a.sum, .number(rad)]) : a.sum])
        return all
      }
      if let turn = unturns[word] {
        all.money = 0
        all.sum = .apply("/", [.apply(turn, [a.sum]), .number(rad)])
        return all
      }
      if word == "rad" || word == "radians" {
        all.pi = true
        all.sum = .apply("*", [a.sum, .number(rad)])
        return all
      }
      if word == "deg" || word == "degrees" { return a }
      all.percent = false
      all.money = word == "pow" || word == "sqrt" ? 0 : parts.map(\.money).max() ?? 0
      all.sum = .apply(word, parts.map(\.sum))
      return all
    }

    /// "/ 100 litres" ends in its unit, even when a slider is called Litres.
    private var endsInUnit: Bool { lastWord.matches(rest) }

    private func function() -> String {
      let word = functionWord.first(ahead)?.whole.lowercased() ?? ""
      return functions.contains(word) || unturns[word] != nil || ["rad", "radians", "deg", "degrees"].contains(word) ? word : ""
    }

    /// The longest known name that starts here; failing that, the one name this whole word belongs to ("people" for
    /// "Number of people").
    private mutating func name() -> (key: String, length: Int)? {
      _ = peek()
      let here = ahead
      guard nameStart.matches(here) else { return nil }
      let lower = here.lowercased() as NSString
      func from(_ index: Int) -> String { index < lower.length ? lower.substring(from: index) : "" }
      // "Tip %" is meant before "Tip" where both are names, and either way where only one is
      for (key, words, isShare) in (shareAhead.matches(lower as String) ? known.filter(\.share) : []) + known {
        var length = 0
        var fits = true
        for (index, word) in words.enumerated() {
          if index > 0 { length += nameGap.first(from(length))?.whole.utf16.count ?? 0 }
          let size = word.utf16.count
          guard length + size <= lower.length, lower.substring(with: NSRange(location: length, length: size)) == word else { fits = false; break }
          length += size
        }
        guard fits, !nameGoesOn.matches(from(length)) else { continue }
        // the name written out with its unit: "Loan term (years) * 12", "Tip %"
        let after = (isShare ? shareAfter : unitAfter).first(from(length))?.whole ?? ""
        let inside = unitMarks.replace(after, with: "")
        return (key, length + (known.contains { $0.key == inside } ? 0 : after.utf16.count))
      }
      guard let word = oneWord.first(here)?.whole, word.utf16.count >= 3, function() != word.lowercased() else { return nil }
      let owners = known.filter { $0.words.contains(word.lowercased()) }
      return owners.count == 1 ? (owners[0].key, word.utf16.count) : nil
    }
  }
}

/// Numbers read, rounded and written as JavaScript does.
enum CardNumber {
  static func read(_ text: String) -> Double {
    Double(text.replacingOccurrences(of: ",", with: "").replacingOccurrences(of: "−", with: "-")) ?? .nan
  }

  static func round(_ value: Double) -> Double {
    let low = value.rounded(.down)
    return value - low >= 0.5 ? low + 1 : low
  }

  /// How many decimals a number is written with.
  static func decimals(_ value: Double) -> Int {
    let size = abs(value)
    guard value.isFinite, size >= 1e-6, size < 1e21 else { return 0 }
    let parts = "\(size)".lowercased().split(separator: "e")
    let fraction = parts[0].split(separator: ".").dropFirst().first.map { $0 == "0" ? "" : String($0) } ?? ""
    return max(0, fraction.count - (parts.count > 1 ? Int(parts[1]) ?? 0 : 0))
  }

  static func fixed(_ value: Double, _ places: Int) -> String {
    String(format: "%.\(places)f", locale: Locale(identifier: "en_US_POSIX"), value)
  }

  private static let letterEnd = CardPattern(#"\p{L}$"#)

  /// `places` fixes the decimals; without it a reckoned number keeps three figures and money its cents.
  static func format(_ value: Double, prefix: String, unit: String, places: Int? = nil) -> String {
    guard value.isFinite else { return "–" }
    let size = abs(value)
    if size >= 1e15 { return "\(prefix)\(String(format: "%.2e", locale: Locale(identifier: "en_US_POSIX"), value))\(unit.isEmpty ? "" : " \(unit)")" }
    let whole = abs(value - round(value)) < 1e-9
    let digits = places ?? (whole ? 0 : !prefix.isEmpty ? (size >= 10_000 ? 0 : 2) : size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3)
    let least = places ?? (!prefix.isEmpty && digits > 0 ? 2 : 0)
    // 53.475 is a hair under itself in binary; money still rounds up
    let number = (size * (1 + 1e-12)).formatted(.number.locale(Locale(identifier: "en_US")).precision(.fractionLength(min(least, digits)...digits)).grouping(.automatic).rounded(rule: .toNearestOrAwayFromZero))
    let minus = value < 0 && read(number) != 0 ? "-" : ""
    let end = unit.isEmpty ? "" : unit.hasPrefix("%") || unit.hasPrefix("°") ? unit : " \(unit)"
    return "\(minus)\(prefix)\(letterEnd.matches(prefix) ? " " : "")\(number)\(end)"
  }
}
