import Foundation

/// A bot's reply cut at its card blocks (docs/chat-cards.md, "The block").
public enum CardReply {
  /// One piece of a reply: ordinary Markdown, or a card with the lines it was read from.
  public enum Piece: Equatable, Sendable {
    case markdown(String)
    case card(ChatCard, source: String)
  }

  private static let kept = Locked(RecentValues<[Piece]>(limit: 300))
  private static let attached = CardPattern(#"<attached-(?:image|file)\s[^>]*\/>"#)

  /// The pieces of a bot's message that holds a card, nil for any other. The place sends the reply as the bot wrote it in
  /// `written`, beside a `text` of plain lines for everything that reads instead of draws. Read once per text.
  public static func pieces(of message: WireMessage) -> [Piece]? {
    guard message.isBot, let written = message.raw["written"]?.stringValue ?? message.text, hasFence(written) else { return nil }
    if let hit = kept.withLock({ $0[written] }) { return hit.isEmpty ? nil : hit }
    let read = pieces(attached.replace(written, with: ""))
    kept.withLock { $0[written] = read ?? [] }
    return read
  }

  struct Block: Equatable {
    /// Markdown words, or a card's own lines.
    var text: String
    var isCard = false
    var asked: ChatCard.Template?
    var open = false
  }

  /// The reply's pieces in order, or nil when it holds no card block and is drawn as it always was. A card block that cannot
  /// be read as one joins the words around it, so a broken card is plain text.
  public static func pieces(_ markdown: String) -> [Piece]? {
    guard hasFence(markdown) else { return nil }
    var out: [Piece] = []
    var found = false
    for block in blocks(markdown) {
      found = found || block.isCard
      if block.isCard, let card = ChatCard.read(block.text, asked: block.asked, open: block.open) {
        out.append(.card(card, source: block.text))
        continue
      }
      let words = block.isCard ? fallback(block.text) : block.text
      guard !words.cardTrimmed.isEmpty else { continue }
      if case .markdown(let before) = out.last { out[out.count - 1] = .markdown("\(before)\n\n\(words)") } else { out.append(.markdown(words)) }
    }
    return found ? out : nil
  }

  /// The reply with each card written out as plain lines: for a copy, a voice, a preview and a watch.
  public static func plain(_ markdown: String, buttons: Bool = true) -> String {
    guard hasFence(markdown) else { return markdown }
    let all = blocks(markdown)
    guard all.contains(where: \.isCard) else { return markdown }
    return all.map { block in
      guard block.isCard else { return newlines.replace(block.text, with: "") }
      return ChatCard.read(block.text, asked: block.asked, open: block.open)?.plainLines(buttons: buttons).joined(separator: "\n") ?? fallback(block.text)
    }.filter { !$0.isEmpty }.joined(separator: "\n\n")
  }

  /// What a block that is no card shows as: its own words, or code when that is what it holds.
  private static func fallback(_ source: String) -> String {
    CardReader.code.matches(source) ? "~~~~\n\(source)\n~~~~" : source.cardTrimmed
  }

  private static func hasFence(_ text: String) -> Bool {
    text.range(of: "```", options: .literal) != nil || text.range(of: "~~~", options: .literal) != nil
  }

  // MARK: fences

  private static let newlines = CardPattern(#"^\n+|\n+$"#)
  private static let opening = CardPattern(#"^ {0,3}(`{3,}|~{3,})[ \t]{0,8}([^\s`]*)(.*)$"#)
  private static let fenceShape = CardPattern(#"^[\W_]*\p{L}[\p{L}_:/\s-]*[\W_]*$"#)
  private static let cardThen = CardPattern(#"^card[\W_]"#, ignoreCase: true)
  private static let ownTitle = CardPattern(#"^\s*(?:#|title\s*:)"#, ignoreCase: true)
  private static let lastButtons = CardPattern(#"^([\s\S]*\n)?[ \t]*(\[[^\n]+\])\s*$"#)
  private static let spaces = CardPattern(#"\s+"#)
  private static let names: Set<String> = ["card", "cards", "ui", "chatcard", "infocard", "uicard", "cardui", "minicard", "duskcard"]

  private static func letters(_ text: String) -> String {
    String(text.lowercased().unicodeScalars.filter { ("a"..."z").contains($0) })
  }

  private static func afterCard(_ letters: String) -> ChatCard.Template? { CardReader.templates[String(letters.dropFirst(4))] }

  static func isCardFence(_ language: String) -> Bool {
    guard language.utf16.count <= 24, fenceShape.matches(language) else { return false }
    let name = letters(language)
    return names.contains(name) || cardThen.matches(language) && afterCard(name) != nil
  }

  /// Reads a fence's own words: `card`, `card plan`, `card:plan`, or a title written on the fence's line.
  static func fence(_ language: String, _ info: String) -> (template: ChatCard.Template?, open: Bool, title: String) {
    var words = spaces.split(info.cardTrimmed).filter { !$0.isEmpty }
    let open = words.last == "open"
    if open { words.removeLast() }
    func named(_ word: String?) -> ChatCard.Template? { word.flatMap { $0.hasPrefix("#") ? nil : CardReader.templates[letters($0)] } }
    let alone = words.count == 1 || words.count > 1 && words[1].hasPrefix("#")
    let template = named(String(letters(language).dropFirst(4))) ?? (alone ? named(words[0]) : nil)
    if template != nil, named(words.first) != nil { words.removeFirst() }
    return (template, open, words.joined(separator: " "))
  }

  static func blocks(_ markdown: String) -> [Block] {
    guard hasFence(markdown) else { return [Block(text: markdown)] }
    let lines = markdown.cardLines
    var blocks: [Block] = []
    var prose: [String] = []
    func flush() {
      if prose.contains(where: { !$0.cardTrimmed.isEmpty }) { blocks.append(Block(text: prose.joined(separator: "\n"))) }
      prose = []
    }
    var index = 0
    while index < lines.count {
      let line = lines[index]
      guard let opened = opening.first(line.unicodeScalars.last == "\r" ? String(line.unicodeScalars.dropLast()) : line), let mark = opened[1] else {
        prose.append(line)
        index += 1
        continue
      }
      let end = lines[(index + 1)...].firstIndex { closes($0, mark) } ?? lines.count
      let language = opened[2] ?? ""
      guard isCardFence(language) else {
        prose += lines[index..<min(end + 1, lines.count)]
        index = end + 1
        continue
      }
      flush()
      var next = end + 1
      // buttons on a line of their own right after the card belong to it
      let after = next < lines.count ? lines[next...].firstIndex { !$0.cardTrimmed.isEmpty } : nil
      let keys = after.map { lines[$0].cardTrimmed }.flatMap { CardReader.buttons($0) == nil ? nil : $0 }
      if let after, keys != nil { next = after + 1 }
      let (template, open, title) = fence(language, opened[3] ?? "")
      let own = lines[(index + 1)..<max(index + 1, end)]
      // a word on the fence's line that is no template is the title, unless the card has one of its own
      let named = title.isEmpty || own.contains(where: ownTitle.matches) ? [] : [title.hasPrefix("#") ? title : "# \(title)"]
      blocks.append(Block(text: (named + own + (keys.map { [$0] } ?? [])).joined(separator: "\n"), isCard: true, asked: template, open: open))
      index = next
    }
    flush()
    // keys a model leaves as the reply's own last line stay there, as keys
    if blocks.count > 1, let last = blocks.last, !last.isCard, let end = lastButtons.first(last.text), let keys = end[2], CardReader.buttons(keys) != nil {
      if let before = end[1], !before.cardTrimmed.isEmpty { blocks[blocks.count - 1].text = before } else { blocks.removeLast() }
      blocks.append(Block(text: keys, isCard: true))
    }
    return blocks
  }

  private static func closes(_ line: String, _ mark: String) -> Bool {
    let bare = line.cardTrimmed
    return bare.utf16.count >= mark.utf16.count && bare.utf16.allSatisfy { $0 == mark.utf16.first }
  }
}
