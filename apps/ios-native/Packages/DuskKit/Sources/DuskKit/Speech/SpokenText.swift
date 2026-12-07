import Foundation

/// Splits a streaming reply into sayable sentences: markdown marks, code and links are dropped or reduced to their words.
public enum SpokenText {
  /// What can be said aloud of a markdown reply.
  public static func plain(_ markdown: String) -> String {
    var text = markdown
    text = text.replacing(/```[\s\S]*?(```|$)/, with: " ")
    text = text.replacing(/!\[[^\]]*\]\([^)]*\)/, with: "")
    text = text.replacing(/\[([^\]]+)\]\([^)]*\)/) { String($0.output.1) }
    text = text.replacing(/`([^`]*)`/) { String($0.output.1) }
    text = text.replacing(/(\*\*|__|\*|_|~~)/, with: "")
    text = text.replacing(/(?m)^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, with: "")
    text = text.replacing(/(?m)^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/, with: "")
    text = text.replacing(/\|/, with: " ")
    text = text.replacing(/<[^>]+>/, with: "")
    return text
  }

  /// Complete sentences in `text` after `offset` characters, and the offset after the last one. With `final`, the
  /// rest counts as a sentence too.
  public static func sentences(in text: String, from offset: Int, final: Bool) -> (sentences: [String], offset: Int) {
    guard offset < text.count else { return ([], offset) }
    let rest = text.dropFirst(offset)
    var out: [String] = []
    var start = rest.startIndex
    var consumed = offset
    var index = rest.startIndex
    while index < rest.endIndex {
      let char = rest[index]
      let next = rest.index(after: index)
      let ends = char == "\n" || "。！？".contains(char)
        || ((".!?…:;".contains(char)) && (next == rest.endIndex ? false : rest[next].isWhitespace))
      if ends {
        let piece = String(rest[start...index]).trimmingCharacters(in: .whitespacesAndNewlines)
        if piece.count > 1 { out.append(piece) }
        consumed = offset + rest.distance(from: rest.startIndex, to: next)
        start = next
      }
      index = next
    }
    if final {
      let piece = String(rest[start...]).trimmingCharacters(in: .whitespacesAndNewlines)
      if !piece.isEmpty { out.append(piece) }
      consumed = text.count
    }
    return (out, consumed)
  }

  /// Every sayable sentence of a finished markdown reply.
  public static func sentences(of markdown: String) -> [String] {
    sentences(in: plain(markdown), from: 0, final: true).sentences
  }
}
