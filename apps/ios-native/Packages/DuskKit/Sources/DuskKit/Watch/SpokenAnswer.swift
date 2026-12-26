import Foundation

/// Reads a spoken (or typed) answer to a card on the wrist. An approval grants the whole action, so only a clear yes
/// and nothing else allows it (shared/call-consent.ts); a question, a condition or a misheard line decides nothing.
public enum SpokenAnswer {
  nonisolated(unsafe) private static let yes = /(?i)(?:yes|yeah|yep|yup|sure|ok|okay|fine|go ahead|do it|allow(?: it)?|approve(?: it)?|approved|please do)(?:[\s,.!]+(?:yes|please|go ahead|do it|allow it|approve it|thanks|thank you))*[\s,.!]*/
  nonisolated(unsafe) private static let no = /(?i)(?:no|nope|don'?t|do not|stop|deny|denied|cancel|never|skip it|not now)\b/
  nonisolated(unsafe) private static let filler = /(?i)(?:(?:um+|uh+|er+|so|well|hmm+)[\s,.!?-]+)+/

  /// True to allow, false to deny, nil when the words are not a clear decision.
  public static func consent(_ words: String) -> Bool? {
    var said = words.replacing("\u{2019}", with: "'").trimmingCharacters(in: .whitespacesAndNewlines)
    if let lead = said.prefixMatch(of: filler) { said = String(said[lead.range.upperBound...]) }
    if said.wholeMatch(of: yes) != nil { return true }
    if said.prefixMatch(of: no) != nil { return false }
    return nil
  }

  /// The one choice the words name, matched as whole words; nil when they name none or more than one.
  public static func option(_ options: [String], in words: String) -> String? {
    let said = plain(words)
    if let exact = options.first(where: { plain($0) == said }) { return exact }
    let named = options.filter { option in
      let name = plain(option)
      return !name.isEmpty && " \(said) ".contains(" \(name) ")
    }
    return named.count == 1 ? named[0] : nil
  }

  private static func plain(_ text: String) -> String {
    text.lowercased().split { !$0.isLetter && !$0.isNumber }.joined(separator: " ")
  }
}
