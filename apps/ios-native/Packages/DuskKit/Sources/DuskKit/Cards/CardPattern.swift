import Foundation

/// A regular expression written for JavaScript, as `shared/chat-card.ts` writes them, read here with the same meaning:
/// `\d`, `\w` and `\b` are ASCII, `$` is the very end, and a `[` inside a class is a character. One that cannot run on a
/// text matches nothing, so reading a card never fails.
struct CardPattern: Sendable {
  private let expression: NSRegularExpression?

  init(_ source: String, ignoreCase: Bool = false) {
    expression = try? NSRegularExpression(pattern: Self.translate(source), options: ignoreCase ? .caseInsensitive : [])
    assert(expression != nil, "unreadable card pattern: \(source)")
  }

  struct Match {
    let text: NSString
    let result: NSTextCheckingResult

    /// A group's words; nil when the group took no part.
    subscript(_ group: Int) -> String? {
      guard group < result.numberOfRanges else { return nil }
      let range = result.range(at: group)
      return range.location == NSNotFound ? nil : text.substring(with: range)
    }

    var whole: String { text.substring(with: result.range) }
    var start: Int { result.range.location }
    var end: Int { NSMaxRange(result.range) }
  }

  func first(_ text: String) -> Match? {
    let words = text as NSString
    guard let found = expression?.firstMatch(in: text, range: NSRange(location: 0, length: words.length)) else { return nil }
    return Match(text: words, result: found)
  }

  func all(_ text: String) -> [Match] {
    let words = text as NSString
    return (expression?.matches(in: text, range: NSRange(location: 0, length: words.length)) ?? []).map { Match(text: words, result: $0) }
  }

  func matches(_ text: String) -> Bool { first(text) != nil }

  func replace(_ text: String, once: Bool = false, _ with: (Match) -> String) -> String {
    let found = once ? first(text).map { [$0] } ?? [] : all(text)
    guard !found.isEmpty else { return text }
    let words = text as NSString
    var out = ""
    var at = 0
    for match in found {
      out += words.substring(with: NSRange(location: at, length: match.start - at))
      out += with(match)
      at = match.end
    }
    return out + words.substring(from: at)
  }

  func replace(_ text: String, with words: String, once: Bool = false) -> String {
    replace(text, once: once) { _ in words }
  }

  func split(_ text: String) -> [String] {
    let words = text as NSString
    var out: [String] = []
    var at = 0
    for match in all(text) where match.end > match.start {
      out.append(words.substring(with: NSRange(location: at, length: match.start - at)))
      at = match.end
    }
    out.append(words.substring(from: at))
    return out
  }

  private static let space = #"\t\n\x{0B}\f\r \x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}"#

  static func translate(_ source: String) -> String {
    var out = ""
    var inClass = false
    var escaped = false
    for char in source.unicodeScalars {
      if escaped {
        escaped = false
        switch char {
        case "d": out += inClass ? "0-9" : "[0-9]"
        case "D": out += "[^0-9]"
        case "w": out += inClass ? "A-Za-z0-9_" : "[A-Za-z0-9_]"
        case "W": out += "[^A-Za-z0-9_]"
        case "s": out += inClass ? space : "[\(space)]"
        case "S": out += "[^\(space)]"
        case "b" where !inClass: out += "(?:(?<![A-Za-z0-9_])(?=[A-Za-z0-9_])|(?<=[A-Za-z0-9_])(?![A-Za-z0-9_]))"
        default: out += "\\"; out.unicodeScalars.append(char)
        }
        continue
      }
      switch char {
      case "\\": escaped = true
      case "[": out += inClass ? "\\[" : "["; inClass = true
      case "]" where inClass: out += "]"; inClass = false
      case "$" where !inClass: out += "\\z"
      case "$": out += "\\$"
      case "." where !inClass: out += "[^\\n\\r\\x{2028}\\x{2029}]"
      default: out.unicodeScalars.append(char)
      }
    }
    return out
  }
}

extension String {
  private static let cardSpace: Set<Unicode.Scalar> = {
    var all: Set<Unicode.Scalar> = ["\t", "\n", "\u{0B}", "\u{0C}", "\r", " ", "\u{A0}", "\u{1680}", "\u{2028}", "\u{2029}", "\u{202F}", "\u{205F}", "\u{3000}", "\u{FEFF}"]
    for value in 0x2000...0x200A { if let scalar = Unicode.Scalar(value) { all.insert(scalar) } }
    return all
  }()

  /// Without the space around it, by JavaScript's own list.
  var cardTrimmed: String {
    let scalars = unicodeScalars
    guard let first = scalars.firstIndex(where: { !Self.cardSpace.contains($0) }),
          let last = scalars.lastIndex(where: { !Self.cardSpace.contains($0) }) else { return "" }
    return String(scalars[first...last])
  }

  /// Its lines, cut at "\n" alone: Swift takes "\r\n" for one character.
  var cardLines: [String] {
    unicodeScalars.split(separator: "\n", omittingEmptySubsequences: false).map { String($0) }
  }

  var scalarCount: Int { unicodeScalars.count }
}
