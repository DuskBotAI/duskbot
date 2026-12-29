import DuskKit
import Markdown
import MarkdownView
import SwiftUI
import UIKit

/// An assistant message's markdown (design-spec 2.8), drawn by MarkdownView one top-level block at a time. Blocks are
/// equatable, so while a reply streams only its last block parses and redraws; finished blocks are left alone.
struct MessageMarkdown: View {
  let text: String
  /// The reply is still streaming: new words fade in by the chunk and new blocks fade in as they start.
  var live = false

  var body: some View {
    let blocks = MarkdownBlocks.of(text)
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
        MarkdownBlockView(block: block, live: live)
          .equatable()
          .modifier(BlockArrival(fades: live && !block.isPlainParagraph))
          .padding(.top, index == 0 ? 0 : block.spacingAbove)
      }
    }
    .markdownComponentSpacing(6)
    .markdownListIndent(0)
    .markdownUnorderedListMarker(DuskListMarker())
    .markdownCodeBlockStyle(DuskCodeBlockStyle())
    .markdownBlockQuoteStyle(DuskBlockQuoteStyle())
    // a reply's text comes from a model that may have read anything: an address it names is never fetched on its own,
    // and a picture loads only from the person's own place
    .markdownImageRenderer(TapToLoadImage(), forURLScheme: "https")
    .markdownImageRenderer(TapToLoadImage(), forURLScheme: "http")
    .markdownImageRenderer(PlaceImage(), forURLScheme: PlaceImage.scheme)
    .font(DuskFont.bubble, for: .body)
    .font(DuskFont.bubble, for: .blockQuote)
    .font(DuskFont.geist(18, .semibold, relativeTo: .title3), for: .h1)
    .font(DuskFont.geist(15, .semibold, relativeTo: .headline), for: .h2)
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

/// A message's blocks, parsed once per text and kept for the launch. A page about to show is parsed off the main thread
/// first, so opening a long chat lays out rows whose markdown is already split.
nonisolated enum MarkdownBlocks {
  private final class Parsed {
    let blocks: [MarkdownBlock]
    init(_ blocks: [MarkdownBlock]) { self.blocks = blocks }
  }

  // NSCache is thread safe
  nonisolated(unsafe) private static let parsed: NSCache<NSString, Parsed> = {
    let cache = NSCache<NSString, Parsed>()
    cache.countLimit = 600
    return cache
  }()

  static func of(_ text: String) -> [MarkdownBlock] {
    if let hit = parsed.object(forKey: text as NSString) { return hit.blocks }
    let blocks = MarkdownBlock.split(text)
    parsed.setObject(Parsed(blocks), forKey: text as NSString)
    return blocks
  }

  /// Splits each text into blocks and parses the inline markdown of its paragraphs and table cells.
  @concurrent static func prewarm(_ texts: [String]) async {
    for text in texts {
      for block in of(text) {
        switch block.kind {
        case .prose where block.isPlainParagraph:
          _ = InlineMarkdown.parsed(block.source)
        case .table(let header, let rows):
          for cell in header + rows.joined() { _ = InlineMarkdown.parsed(cell) }
        default:
          break
        }
      }
    }
  }
}

/// One top-level block of a message and the source lines it came from.
nonisolated struct MarkdownBlock: Equatable, Sendable {
  enum Kind: Equatable, Sendable {
    case prose
    case heading(level: Int)
    case rule
    case code(language: String?, code: String)
    /// Header cells, then body rows, each cell its inline markdown source.
    case table(header: [String], rows: [[String]])
  }

  var kind: Kind
  var source: String
  /// One paragraph of inline markdown: drawn as one `Text`, so streamed words can fade by the run.
  var isPlainParagraph = false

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
      case is Paragraph:
        return MarkdownBlock(kind: .prose, source: source, isPlainParagraph: true)
      case is ThematicBreak:
        return MarkdownBlock(kind: .rule, source: source)
      case let table as Markdown.Table:
        let text = { (cell: Markdown.Table.Cell) in cell.children.map { $0.format() }.joined() }
        let header: [String] = table.head.cells.map(text)
        let rows: [[String]] = table.body.rows.map { row in row.cells.map(text) }
        return MarkdownBlock(kind: .table(header: header, rows: rows), source: source)
      case let code as CodeBlock:
        let language = code.language.flatMap { $0.isEmpty ? nil : $0 }
        return MarkdownBlock(kind: .code(language: language, code: code.code.trimmingCharacters(in: .newlines)), source: source)
      default:
        return MarkdownBlock(kind: .prose, source: source)
      }
    }
  }
}

/// `![…](/path)`: a picture on the person's own place, fetched through the place's client.
private struct PlaceImage: MarkdownImageRenderer {
  static let scheme = "duskplace"

  /// Points place paths at this renderer; any other address keeps its own scheme (and its own renderer).
  static func marked(_ source: String) -> String {
    source.replacing(/(!\[[^\]]*\]\()(\/[^\/\s)][^\s)]*)/) { match in "\(match.1)\(scheme)://place\(match.2)" }
  }

  func makeBody(configuration: Configuration) -> some View {
    PlaceImageView(path: configuration.url.path(percentEncoded: true), alt: configuration.alternativeText)
  }
}

private struct PlaceImageView: View {
  let path: String
  let alt: String?
  @Environment(DuskSession.self) private var session
  @State private var image: UIImage?

  var body: some View {
    Group {
      if let image {
        Image(uiImage: image).resizable().scaledToFit().frame(maxWidth: 280, alignment: .leading)
      } else {
        Text(alt ?? "").foregroundStyle(DuskColor.inkSecondary)
      }
    }
    .accessibilityLabel(alt ?? "Picture")
    .task(id: "\(path)|\(session.isLive)") {
      guard image == nil, path.hasPrefix("/"), !path.hasPrefix("//"), let client = session.client,
            let data = try? await client.data(APIRequest("GET", path, timeout: 30)) else { return }
      image = UIImage(data: data)
    }
  }
}

/// A picture at an outside address: named, and fetched only when tapped.
private struct TapToLoadImage: MarkdownImageRenderer {
  func makeBody(configuration: Configuration) -> some View {
    TapToLoadImageView(url: configuration.url, alt: configuration.alternativeText)
  }
}

private struct TapToLoadImageView: View {
  let url: URL
  let alt: String?
  @State private var load = false

  var body: some View {
    if load {
      AsyncImage(url: url) { image in
        image.resizable().scaledToFit().frame(maxWidth: 280, alignment: .leading)
      } placeholder: {
        ProgressView()
      }
      .accessibilityLabel(alt ?? "Picture")
    } else {
      Button { load = true } label: {
        Label("Show picture from \(url.host() ?? "the web")", systemImage: "photo")
          .foregroundStyle(DuskColor.inkSecondary)
          .frame(minHeight: 44, alignment: .leading)
      }
      .buttonStyle(.plain)
      .accessibilityHint(alt ?? "")
    }
  }
}

private struct MarkdownBlockView: View, Equatable {
  let block: MarkdownBlock
  let live: Bool

  var body: some View {
    switch block.kind {
    case .prose where block.isPlainParagraph:
      InlineParagraph(source: block.source, live: live)
    case .prose:
      MarkdownView(PlaceImage.marked(block.source))
        .lineSpacing(DuskFont.lineSpacing(DuskFont.proseLeading, size: DuskFont.bubbleSize))
        .frame(maxWidth: .infinity, alignment: .leading)
    case .heading(let level):
      MarkdownView(block.source)
        .lineSpacing(level == 1 ? DuskFont.lineSpacing(24, size: 18) : DuskFont.lineSpacing(21, size: 15))
        .tracking(level == 1 ? -0.2 : 0)
        .frame(maxWidth: .infinity, alignment: .leading)
    case .rule:
      Rectangle()
        .fill(DuskColor.ink.opacity(0.12))
        .frame(height: 1)
        .padding(.vertical, 6)
        .accessibilityHidden(true)
    case .code(let language, let code):
      CodeBlockView(code: code, language: language)
    case .table(let header, let rows):
      TableBlockView(header: header, rows: rows, live: live)
    }
  }
}

/// A table keeps its columns at their natural width and scrolls sideways inside the bubble, on the code block's ground.
private struct TableBlockView: View {
  let header: [String]
  let rows: [[String]]
  var live = false
  var fullScreen = false
  @State private var expanded = false
  @Environment(\.chatBlocks) private var chatBlocks

  var body: some View {
    if fullScreen {
      ScrollView([.horizontal, .vertical]) { grid }
    } else {
      ScrollView(.horizontal, showsIndicators: false) { grid }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(DuskColor.menu, in: .rect(cornerRadius: DuskMetric.codeRadius))
        .overlay(alignment: .topTrailing) {
          Button { expand() } label: {
            SwiftUI.Image(systemName: "arrow.up.left.and.arrow.down.right")
              .font(.system(size: 12, weight: .medium))
              .foregroundStyle(DuskColor.inkSecondary)
              .frame(width: 28, height: 28)
              .background(DuskColor.menu.opacity(0.92), in: .circle)
              .frame(width: 44, height: 44)
              .contentShape(.rect)
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Open table full screen")
        }
        .fullScreenCover(isPresented: $expanded) { ChatBlockViewer(block: .table(header: header, rows: rows)) }
    }
  }

  private func expand() {
    if let chatBlocks { chatBlocks.block = .table(header: header, rows: rows) } else { expanded = true }
  }

  static func plain(header: [String], rows: [[String]]) -> String {
    ([header] + rows).map { $0.joined(separator: "\t") }.joined(separator: "\n")
  }

  private var grid: some View {
      Grid(alignment: .leading, horizontalSpacing: 0, verticalSpacing: 0) {
        GridRow {
          ForEach(header.indices, id: \.self) { column in
            cell(header[column], strong: true)
          }
        }
        ForEach(rows.indices, id: \.self) { index in
          Divider().overlay(DuskColor.ink.opacity(0.08)).gridCellUnsizedAxes(.horizontal)
          GridRow {
            ForEach(0..<header.count, id: \.self) { column in
              cell(column < rows[index].count ? rows[index][column] : "", strong: false)
            }
          }
        }
      }
      .padding(.vertical, 4)
      .padding(.horizontal, 2)
      .padding(.trailing, fullScreen ? 0 : 28)
  }

  private func cell(_ source: String, strong: Bool) -> some View {
    SwiftUI.Text(InlineMarkdown.parsed(source, keep: !live))
      .font(DuskFont.geist(14, strong ? .semibold : .regular, relativeTo: .subheadline))
      .foregroundStyle(strong ? DuskColor.ink : DuskColor.ink.opacity(0.88))
      .fixedSize(horizontal: true, vertical: false)
      .frame(maxWidth: fullScreen ? 420 : 280, alignment: .leading)
      .padding(.horizontal, 12)
      .padding(.vertical, 8)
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
        .lineSpacing(DuskFont.lineSpacing(DuskFont.proseLeading, size: DuskFont.bubbleSize))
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

/// A fenced code block: mono 12/18 on the menu colour (one step off the bubble in dark, where the composer colour is not), radius 14 with a language (8 without), a copy key always
/// visible, and long lines scrolling sideways instead of wrapping.
private struct CodeBlockView: View {
  let code: String
  let language: String?
  @State private var copied = false
  @State private var expanded = false
  @Environment(\.chatBlocks) private var chatBlocks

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
            .font(DuskFont.geistMono(12))
            .lineSpacing(18 - 12 * 1.19)
            .tracking(0)
            .foregroundStyle(DuskColor.ink)
            .fixedSize(horizontal: true, vertical: true)
            .padding(.horizontal, 14)
            .padding(.bottom, 12)
            .textSelection(.enabled)
        }
        .environment(\.layoutDirection, .leftToRight)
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
      .overlay(alignment: .trailing) {
        Button { expand() } label: {
          SwiftUI.Image(systemName: "arrow.up.left.and.arrow.down.right")
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(DuskColor.inkSecondary)
            .frame(width: 44, height: 36)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .offset(x: -36)
        .accessibilityLabel("Open code full screen")
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(DuskColor.menu, in: .rect(cornerRadius: radius))
    .fullScreenCover(isPresented: $expanded) { ChatBlockViewer(block: .code(code, language: language)) }
  }

  private func expand() {
    if let chatBlocks { chatBlocks.block = .code(code, language: language) } else { expanded = true }
  }
}

/// A code block or table a message holds, opened over the whole screen.
enum ChatBlock: Identifiable {
  case code(String, language: String?)
  case table(header: [String], rows: [[String]])

  var id: String {
    switch self {
    case .code(let code, let language): "code \(language ?? "") \(code.hashValue)"
    case .table(let header, let rows): "table \(header.hashValue) \(rows.hashValue)"
    }
  }
}

struct ChatBlockViewer: View {
  let block: ChatBlock

  var body: some View {
    switch block {
    case .code(let code, let language):
      BlockViewer(title: language ?? "Code", copy: code) {
        ScrollView([.horizontal, .vertical]) {
          SwiftUI.Text(verbatim: code)
            .font(DuskFont.geistMono(14))
            .lineSpacing(6)
            .foregroundStyle(DuskColor.ink)
            .fixedSize()
            .textSelection(.enabled)
            .padding(20)
        }
        .mask { Rectangle().ignoresSafeArea(edges: .vertical) }
        .environment(\.layoutDirection, .leftToRight)
      }
    case .table(let header, let rows):
      BlockViewer(title: "Table", copy: TableBlockView.plain(header: header, rows: rows)) {
        TableBlockView(header: header, rows: rows, fullScreen: true)
      }
    }
  }
}

/// A code block or table over the whole screen: scrolls both ways, with copy and close.
private struct BlockViewer<Content: View>: View {
  let title: String
  let copy: String
  @ViewBuilder var content: Content
  @Environment(\.dismiss) private var dismiss
  @State private var copied = false

  var body: some View {
    NavigationStack {
      content
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(DuskColor.app)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .topBarLeading) {
            Button(role: .close) { dismiss() }.accessibilityLabel("Close")
          }
          ToolbarItem(placement: .topBarTrailing) {
            Button(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc") {
              UIPasteboard.general.string = copy
              Haptics.play(.light)
              copied = true
            }
          }
        }
    }
  }
}
