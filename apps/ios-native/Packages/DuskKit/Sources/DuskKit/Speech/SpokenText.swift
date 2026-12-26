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
    // a chat card's steps and buttons in plain lines: their words, not their marks
    text = text.replacing(/(?m)^[☑☐→]\s+/, with: "")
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

  /// Where `said`, the start of a reply already spoken from an earlier copy of it (the live stream), ends in `text`,
  /// a later copy (the saved reply) whose spacing or markup may differ. A copy that differs inside what was said
  /// resumes at the next sentence, so a swap never says a fragment.
  public static func offset(after said: String, in text: String) -> Int {
    if text.hasPrefix(said) { return said.count }
    let want = said.filter { !$0.isWhitespace }
    var next = want.startIndex
    var position = 0
    for char in text {
      guard next < want.endIndex else { break }
      if !char.isWhitespace {
        guard char == want[next] else { return boundary(in: text, from: position) }
        next = want.index(after: next)
      }
      position += 1
    }
    return next < want.endIndex ? boundary(in: text, from: position) : position
  }

  /// The offset just after the first sentence end at or after `offset`, or the end of `text`.
  private static func boundary(in text: String, from offset: Int) -> Int {
    guard offset < text.count else { return text.count }
    var index = text.index(text.startIndex, offsetBy: offset)
    var position = offset
    while index < text.endIndex {
      let char = text[index]
      let next = text.index(after: index)
      position += 1
      if char == "\n" || "。！？".contains(char) || (".!?…:;".contains(char) && next < text.endIndex && text[next].isWhitespace) {
        return position
      }
      index = next
    }
    return text.count
  }

  /// Says a reply as it grows, sentence by sentence, across the swap from the live stream to the saved reply.
  public struct Follower: Sendable {
    private var copy = ""
    private var offset = 0

    public init() {}

    /// The sentences of `markdown` not said yet; with `final`, the unfinished rest too.
    public mutating func next(_ markdown: String, final: Bool) -> [String] {
      let plain = SpokenText.plain(markdown)
      if offset > 0, plain != copy {
        let said = String(copy.prefix(offset))
        if !plain.hasPrefix(said) { offset = SpokenText.offset(after: said, in: plain) }
      }
      copy = plain
      let (sentences, end) = SpokenText.sentences(in: plain, from: min(offset, plain.count), final: final)
      offset = end
      return sentences
    }
  }

  /// Says every reply of one turn in order: a bot can answer with several messages, each streamed, then saved.
  public struct Turn: Sendable {
    private var follower = Follower()
    private var said: Set<String> = []

    public init() {}

    /// The sentences not said yet. `landed` are the turn's saved replies in order (id, markdown); `live` is the one
    /// streaming now, if any.
    public mutating func next(landed: [(id: String, text: String)], live: String?) -> [String] {
      var out: [String] = []
      for row in landed where !said.contains(row.id) {
        said.insert(row.id)
        out += follower.next(row.text, final: true)
        follower = Follower()
      }
      if let live, !live.isEmpty, !landed.contains(where: { $0.text.hasPrefix(live) }) {
        out += follower.next(live, final: false)
      }
      return out
    }
  }

  /// Every sayable sentence of a finished markdown reply.
  public static func sentences(of markdown: String) -> [String] {
    sentences(in: plain(markdown), from: 0, final: true).sentences
  }
}
