import SwiftUI
import UIKit

/// An assistant message's markdown (design-spec 2.8). The one place markdown is drawn, so moving to MarkdownView is a
/// change to `body` alone. Text is split into blocks; finished blocks parse once and are cached, so a streaming reply
/// only re-reads its last block as words arrive.
struct MessageMarkdown: View {
  let text: String

  var body: some View {
    let blocks = MarkdownBlock.split(text)
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
        MarkdownBlockView(block: block)
          .equatable()
          .padding(.top, index == 0 ? 0 : block.spacingAbove(after: blocks[index - 1]))
      }
    }
    .fixedSize(horizontal: false, vertical: true)
  }
}

/// One block of a message: a paragraph, heading, list, quote, rule or code fence.
struct MarkdownBlock: Equatable, Sendable {
  enum Kind: Equatable, Sendable {
    case paragraph
    case heading(level: Int)
    case list(items: [ListItem])
    case quote
    case rule
    case code(language: String?)
  }

  struct ListItem: Equatable, Sendable {
    var marker: String
    var depth: Int
    var text: String
  }

  var kind: Kind
  var text: String

  /// 10 between blocks, 18 above a heading after a block (chat.css).
  func spacingAbove(after previous: MarkdownBlock) -> CGFloat {
    if case .heading = kind { return 18 }
    return 10
  }

  static func split(_ source: String) -> [MarkdownBlock] {
    var blocks: [MarkdownBlock] = []
    var paragraph: [Substring] = []
    var quote: [Substring] = []
    var items: [ListItem] = []
    var fence: (language: String?, lines: [Substring], marker: Substring)?

    func flush() {
      if !paragraph.isEmpty { blocks.append(MarkdownBlock(kind: .paragraph, text: paragraph.joined(separator: "\n"))); paragraph = [] }
      if !quote.isEmpty { blocks.append(MarkdownBlock(kind: .quote, text: quote.joined(separator: "\n"))); quote = [] }
      if !items.isEmpty { blocks.append(MarkdownBlock(kind: .list(items: items), text: "")); items = [] }
    }

    for line in source.split(separator: "\n", omittingEmptySubsequences: false) {
      let trimmed = line.drop(while: { $0 == " " || $0 == "\t" })
      if var open = fence {
        if trimmed.hasPrefix(open.marker) && trimmed.allSatisfy({ $0 == open.marker.first }) {
          blocks.append(MarkdownBlock(kind: .code(language: open.language), text: open.lines.joined(separator: "\n")))
          fence = nil
        } else {
          open.lines.append(line)
          fence = open
        }
        continue
      }
      if trimmed.hasPrefix("```") || trimmed.hasPrefix("~~~") {
        flush()
        let marker = trimmed.prefix(while: { $0 == "`" || $0 == "~" })
        let language = trimmed.dropFirst(marker.count).trimmingCharacters(in: .whitespaces)
        fence = (language.isEmpty ? nil : language, [], marker)
        continue
      }
      if trimmed.isEmpty {
        flush()
        continue
      }
      if let heading = trimmed.wholeMatch(of: /(#{1,6})\s+(.*)/) {
        flush()
        blocks.append(MarkdownBlock(kind: .heading(level: heading.1.count), text: String(heading.2)))
        continue
      }
      if trimmed.wholeMatch(of: /(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,}/) != nil, paragraph.isEmpty || trimmed.first != "-" {
        flush()
        blocks.append(MarkdownBlock(kind: .rule, text: ""))
        continue
      }
      if trimmed.hasPrefix(">") {
        if !paragraph.isEmpty || !items.isEmpty { flush() }
        quote.append(trimmed.dropFirst().drop(while: { $0 == " " }))
        continue
      }
      let indent = line.prefix(while: { $0 == " " || $0 == "\t" }).reduce(0) { $0 + ($1 == "\t" ? 4 : 1) }
      if let bullet = trimmed.wholeMatch(of: /[-*+]\s+(.*)/) {
        if !paragraph.isEmpty || !quote.isEmpty { flush() }
        items.append(ListItem(marker: "•", depth: indent / 2, text: String(bullet.1)))
        continue
      }
      if let numbered = trimmed.wholeMatch(of: /(\d{1,9})[.)]\s+(.*)/) {
        if !paragraph.isEmpty || !quote.isEmpty { flush() }
        items.append(ListItem(marker: "\(numbered.1).", depth: indent / 2, text: String(numbered.2)))
        continue
      }
      if !items.isEmpty, indent >= 2 {
        items[items.count - 1].text += " " + trimmed
        continue
      }
      if !quote.isEmpty || !items.isEmpty { flush() }
      paragraph.append(trimmed)
    }
    if let open = fence {
      flush()
      blocks.append(MarkdownBlock(kind: .code(language: open.language), text: open.lines.joined(separator: "\n")))
    }
    flush()
    return blocks
  }
}

private struct MarkdownBlockView: View, Equatable {
  let block: MarkdownBlock

  var body: some View {
    switch block.kind {
    case .paragraph:
      MarkdownText(source: block.text, size: 17, weight: .regular)
    case .heading(let level):
      let size: CGFloat = level == 1 ? 22 : level == 2 ? 17 : 15
      MarkdownText(source: block.text, size: size, weight: .semibold, lineHeight: level == 1 ? 28 : level == 2 ? 24 : 22)
        .tracking(level == 1 ? -0.26 : -0.14)
        .accessibilityAddTraits(.isHeader)
    case .list(let items):
      VStack(alignment: .leading, spacing: 4) {
        ForEach(Array(items.enumerated()), id: \.offset) { _, item in
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(item.depth > 0 && item.marker == "•" ? "◦" : item.marker)
              .font(DuskFont.geist(17))
              .monospacedDigit()
              .foregroundStyle(DuskColor.ink.opacity(0.56))
              .frame(minWidth: 12, alignment: .leading)
            MarkdownText(source: item.text, size: 17, weight: .regular)
          }
          .padding(.leading, CGFloat(item.depth) * 16)
        }
      }
    case .quote:
      HStack(alignment: .top, spacing: 0) {
        Capsule().fill(DuskColor.ink.opacity(0.24)).frame(width: 2)
        MarkdownText(source: block.text, size: 17, weight: .regular)
          .foregroundStyle(DuskColor.inkSecondary)
          .padding(.leading, 12)
      }
      .fixedSize(horizontal: false, vertical: true)
    case .rule:
      Rectangle().fill(DuskColor.ink.opacity(0.12)).frame(height: 1).padding(.vertical, 6)
    case .code(let language):
      CodeBlockView(code: block.text, language: language)
    }
  }
}

/// Inline markdown for one block: bold at 600, inline code in mono on a 4% wash, links in the accent text colour.
private struct MarkdownText: View {
  let source: String
  let size: CGFloat
  let weight: Font.Weight
  var lineHeight: CGFloat = 24

  var body: some View {
    Text(InlineMarkdownCache.shared.attributed(source, size: size, weight: weight))
      .lineSpacing(max(0, lineHeight - size * 1.19))
      .tracking(size >= 17 ? 0.17 : 0)
      .foregroundStyle(DuskColor.ink)
      .frame(maxWidth: .infinity, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
  }
}

/// Parsed inline runs per block text. A streaming reply's earlier blocks hit the cache; only its last block parses.
final class InlineMarkdownCache {
  static let shared = InlineMarkdownCache()
  private let cache = NSCache<NSString, Box>()

  private final class Box {
    let value: AttributedString
    init(_ value: AttributedString) { self.value = value }
  }

  init() { cache.countLimit = 600 }

  func attributed(_ source: String, size: CGFloat, weight: Font.Weight) -> AttributedString {
    let key = "\(size)|\(weight == .semibold ? 1 : 0)|\(source)" as NSString
    if let hit = cache.object(forKey: key) { return hit.value }
    let value = Self.parse(source, size: size, weight: weight)
    cache.setObject(Box(value), forKey: key)
    return value
  }

  private static func parse(_ source: String, size: CGFloat, weight: Font.Weight) -> AttributedString {
    let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace, failurePolicy: .returnPartiallyParsedIfPossible)
    var text = (try? AttributedString(markdown: source, options: options)) ?? AttributedString(source)
    for run in text.runs {
      let intent = run.inlinePresentationIntent ?? []
      let strong = intent.contains(.stronglyEmphasized) || weight == .semibold
      var font = DuskFont.geist(size, strong ? .semibold : .regular)
      if intent.contains(.emphasized) { font = font.italic() }
      if intent.contains(.code) {
        text[run.range].font = .system(size: (size * 0.93).rounded(), design: .monospaced)
        text[run.range].backgroundColor = DuskColor.ink.opacity(0.06)
      } else {
        text[run.range].font = font
      }
      if intent.contains(.strikethrough) { text[run.range].strikethroughStyle = .single }
      if run.link != nil {
        text[run.range].foregroundColor = DuskColor.accentText
      }
    }
    return text
  }
}

/// A fenced code block: mono 12/18 on the composer colour, radius 14 with a language (8 without), a copy key always
/// visible, and long lines scrolling sideways instead of wrapping.
private struct CodeBlockView: View {
  let code: String
  let language: String?
  @State private var copied = false

  var body: some View {
    let radius: CGFloat = language == nil ? 8 : 14
    ZStack(alignment: .topTrailing) {
      VStack(alignment: .leading, spacing: 0) {
        Text(language ?? " ")
          .font(DuskFont.geist(12))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(height: 28, alignment: .center)
          .padding(.horizontal, 14)
          .accessibilityHidden(language == nil)
        ScrollView(.horizontal, showsIndicators: false) {
          Text(code)
            .font(.system(size: 12, design: .monospaced))
            .lineSpacing(18 - 12 * 1.19)
            .foregroundStyle(DuskColor.ink)
            .fixedSize(horizontal: true, vertical: true)
            .padding(.horizontal, 14)
            .padding(.bottom, 12)
            .textSelection(.enabled)
        }
      }
      Button {
        UIPasteboard.general.string = code
        copied = true
        Task {
          try? await Task.sleep(for: .seconds(1.6))
          copied = false
        }
      } label: {
        Image(systemName: copied ? "checkmark" : "doc.on.doc")
          .font(.system(size: 13, weight: .medium))
          .contentTransition(.symbolEffect(.replace))
          .foregroundStyle(DuskColor.inkSecondary)
          .frame(width: 44, height: 36)
          .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityLabel(copied ? "Copied" : "Copy code")
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(DuskColor.composer, in: .rect(cornerRadius: radius))
  }
}
