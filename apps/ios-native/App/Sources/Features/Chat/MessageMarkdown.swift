import Markdown
import MarkdownView
import SwiftUI
import UIKit

/// An assistant message's markdown (design-spec 2.8), drawn by MarkdownView one top-level block at a time. Blocks are
/// equatable, so while a reply streams only its last block parses and redraws; finished blocks are left alone.
struct MessageMarkdown: View {
  let text: String

  var body: some View {
    let blocks = MarkdownBlock.split(text)
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
        MarkdownBlockView(block: block)
          .equatable()
          .padding(.top, index == 0 ? 0 : block.spacingAbove)
      }
    }
    .markdownComponentSpacing(4)
    .markdownListIndent(0)
    .markdownUnorderedListMarker(DuskListMarker())
    .markdownCodeBlockStyle(DuskCodeBlockStyle())
    .markdownBlockQuoteStyle(DuskBlockQuoteStyle())
    .font(DuskFont.bubble, for: .body)
    .font(DuskFont.bubble, for: .blockQuote)
    .font(DuskFont.geist(22, .semibold, relativeTo: .title2), for: .h1)
    .font(DuskFont.geist(17, .semibold, relativeTo: .headline), for: .h2)
    .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline), for: .h3)
    .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline), for: .h4)
    .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline), for: .h5)
    .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline), for: .h6)
    .padding(EdgeInsets(), for: .h1, .h2, .h3, .h4, .h5, .h6)
    .tint(DuskColor.ink, for: .inlineCodeBlock)
    .tint(DuskColor.accentText, for: .link)
    .foregroundStyle(DuskColor.ink)
    .fixedSize(horizontal: false, vertical: true)
  }
}

/// One top-level block of a message and the source lines it came from.
struct MarkdownBlock: Equatable, Sendable {
  enum Kind: Equatable, Sendable {
    case prose
    case heading(level: Int)
    case rule
    case code(language: String?, code: String)
  }

  var kind: Kind
  var source: String

  /// 10 between blocks, 18 above a heading.
  var spacingAbove: CGFloat {
    if case .heading = kind { return 18 }
    return 10
  }

  /// Splits on the document's own top-level blocks, so a loose list or a fence with blank lines stays one block.
  static func split(_ text: String) -> [MarkdownBlock] {
    let lines = text.split(separator: "\n", omittingEmptySubsequences: false)
    let children = Array(Document(parsing: text).children)
    let starts = children.map { $0.range.map { $0.lowerBound.line - 1 } ?? lines.count }
    return children.enumerated().compactMap { index, child in
      guard let range = child.range else { return nil }
      let first = max(0, range.lowerBound.line - 1)
      // cmark can end a block (a setext heading, a list) on a later block's line, so the next block's start bounds it
      let next = index + 1 < starts.count ? starts[index + 1] : lines.count
      var last = min(range.upperBound.line - 1, next - 1, lines.count - 1)
      while last > first, lines[last].allSatisfy(\.isWhitespace) { last -= 1 }
      guard first <= last else { return nil }
      let source = lines[first...last].joined(separator: "\n")
      switch child {
      case let heading as Heading:
        return MarkdownBlock(kind: .heading(level: heading.level), source: source)
      case is ThematicBreak:
        return MarkdownBlock(kind: .rule, source: source)
      case let code as CodeBlock:
        let language = code.language.flatMap { $0.isEmpty ? nil : $0 }
        return MarkdownBlock(kind: .code(language: language, code: code.code.trimmingCharacters(in: .newlines)), source: source)
      default:
        return MarkdownBlock(kind: .prose, source: source)
      }
    }
  }
}

private struct MarkdownBlockView: View, Equatable {
  let block: MarkdownBlock

  var body: some View {
    switch block.kind {
    case .prose:
      MarkdownView(block.source)
        .lineSpacing(24 - 17 * 1.19)
        .tracking(0.17)
        .frame(maxWidth: .infinity, alignment: .leading)
    case .heading(let level):
      MarkdownView(block.source)
        .lineSpacing(level == 1 ? 28 - 22 * 1.19 : level == 2 ? 24 - 17 * 1.19 : 22 - 15 * 1.19)
        .tracking(level == 1 ? -0.26 : -0.14)
        .frame(maxWidth: .infinity, alignment: .leading)
    case .rule:
      Rectangle()
        .fill(DuskColor.ink.opacity(0.12))
        .frame(height: 1)
        .padding(.vertical, 6)
        .accessibilityHidden(true)
    case .code(let language, let code):
      CodeBlockView(code: code, language: language)
    }
  }
}

/// A bullet at the top level, a circle in nested lists.
private struct DuskListMarker: MarkdownUnorderedListMarkerProtocol {
  func marker(listDepth: Int) -> String { listDepth > 0 ? "◦" : "•" }
  var monospaced: Bool { false }
}

private struct DuskBlockQuoteStyle: MarkdownBlockQuoteStyle {
  func makeBody(configuration: Configuration) -> some View {
    HStack(alignment: .top, spacing: 0) {
      Capsule().fill(DuskColor.ink.opacity(0.24)).frame(width: 2)
      configuration.content
        .lineSpacing(24 - 17 * 1.19)
        .foregroundStyle(DuskColor.inkSecondary)
        .padding(.leading, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    .fixedSize(horizontal: false, vertical: true)
  }
}

private struct DuskCodeBlockStyle: MarkdownCodeBlockStyle {
  func makeBody(configuration: Configuration) -> some View {
    CodeBlockView(code: configuration.code, language: configuration.language.flatMap { $0.isEmpty ? nil : $0 })
  }
}

/// A fenced code block: mono 12/18 on the composer colour, radius 14 with a language (8 without), a copy key always
/// visible, and long lines scrolling sideways instead of wrapping.
private struct CodeBlockView: View {
  let code: String
  let language: String?
  @State private var copied = false

  var body: some View {
    let radius: CGFloat = language == nil ? 8 : DuskMetric.codeRadius
    ZStack(alignment: .topTrailing) {
      VStack(alignment: .leading, spacing: 0) {
        SwiftUI.Text(language ?? " ")
          .font(DuskFont.geist(12, relativeTo: .caption))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(height: 36, alignment: .center)
          .padding(.horizontal, 14)
          .accessibilityHidden(language == nil)
        ScrollView(.horizontal, showsIndicators: false) {
          SwiftUI.Text(verbatim: code)
            .font(.system(size: 12, design: .monospaced))
            .lineSpacing(18 - 12 * 1.19)
            .tracking(0)
            .foregroundStyle(DuskColor.ink)
            .fixedSize(horizontal: true, vertical: true)
            .padding(.horizontal, 14)
            .padding(.bottom, 12)
            .textSelection(.enabled)
        }
      }
      Button {
        UIPasteboard.general.string = code
        Haptics.play(.light)
        copied = true
        Task {
          try? await Task.sleep(for: .seconds(1.6))
          copied = false
        }
      } label: {
        SwiftUI.Image(systemName: copied ? "checkmark" : "doc.on.doc")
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
