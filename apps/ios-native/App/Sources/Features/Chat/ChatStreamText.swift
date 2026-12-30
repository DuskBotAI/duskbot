import DuskKit
import SwiftUI

/// One paragraph of a bot's words as a single `Text`: bold, italic, links and code spans from its inline markdown, code
/// in Geist Mono on a faint ground. While the reply streams, each run of new words fades in from nothing over 180ms;
/// runs that land within 40ms of each other fade as one. Nothing moves: the words are laid out at full size the moment
/// they arrive, only their ink comes up. Reduce Motion shows them at once.
struct InlineParagraph: View {
  let source: String
  var live = false
  @State private var log = ChunkLog()
  @State private var settledStamp = -1
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let attributed = Self.styled(source, live: live)
    Group {
      if live && !reduceMotion {
        let now = Date.timeIntervalSinceReferenceDate
        let stamp = log.note(attributed.characters.count, now: now)
        TimelineView(.animation(paused: settledStamp == stamp)) { timeline in
          log.text(attributed, now: timeline.date.timeIntervalSinceReferenceDate)
            .textRenderer(ChunkFade(now: timeline.date.timeIntervalSinceReferenceDate))
        }
        .task(id: stamp) {
          try? await Task.sleep(for: .milliseconds(Int(ChunkLog.fade * 1000) + 60))
          if !Task.isCancelled { settledStamp = stamp }
        }
      } else {
        Text(attributed)
      }
    }
    .font(DuskFont.bubble)
    .lineSpacing(DuskFont.lineSpacing(DuskFont.proseLeading, size: DuskFont.bubbleSize))
    .tint(DuskColor.accentText)
    .fixedSize(horizontal: false, vertical: true)
  }

  /// Inline markdown with the chat's own weights: strong on the semibold face, code spans in Geist Mono. Kept per text,
  /// except a streaming paragraph's, whose text changes with every run.
  static func styled(_ source: String, live: Bool = false) -> AttributedString {
    if let hit = styledTexts[source] { return hit }
    var text = InlineMarkdown.parsed(source, keep: !live)
    for run in text.runs {
      guard let intent = run.inlinePresentationIntent else { continue }
      if intent.contains(.code) {
        text[run.range].font = DuskFont.geistMono(13, relativeTo: .body)
        text[run.range].backgroundColor = DuskColor.ink.opacity(0.06)
      } else if intent.contains(.stronglyEmphasized) {
        text[run.range].font = DuskFont.geist(DuskFont.bubbleSize, .semibold)
      }
    }
    if !live { styledTexts[source] = text }
    return text
  }

  private static var styledTexts = RecentValues<AttributedString>(limit: 600)
}

/// When each run of a streaming paragraph arrived, by its end in characters.
final class ChunkLog {
  /// How long a run takes to come up.
  nonisolated static let fade: TimeInterval = 0.18
  /// Runs closer together than this fade as one.
  static let group: TimeInterval = 0.04

  private var runs: [(end: Int, at: TimeInterval)] = []
  /// Everything before this has finished fading and draws plain.
  private var solidEnd = 0
  private var serial = 0

  /// Records the paragraph's length now and returns a stamp that changes whenever a new run starts.
  func note(_ count: Int, now: TimeInterval) -> Int {
    if count < (runs.last?.end ?? solidEnd) {
      // the markdown folded (a closing ** turned two marks into bold): keep the runs inside the new length
      runs.removeAll { $0.end > count }
      solidEnd = min(solidEnd, count)
    }
    let lastEnd = runs.last?.end ?? solidEnd
    guard count > lastEnd else { return serial }
    if let last = runs.last, now - last.at < Self.group {
      runs[runs.count - 1].end = count
    } else {
      runs.append((count, now))
      serial += 1
    }
    while let first = runs.first, now - first.at > Self.fade {
      solidEnd = first.end
      runs.removeFirst()
    }
    return serial
  }

  /// The paragraph with each still-fading run marked with its arrival.
  func text(_ attributed: AttributedString, now: TimeInterval) -> Text {
    let count = attributed.characters.count
    var start = min(solidEnd, count)
    var out = Text(slice(attributed, 0, start))
    for run in runs {
      let end = min(run.end, count)
      guard end > start else { continue }
      out = Text("\(out)\(Text(slice(attributed, start, end)).customAttribute(ChunkArrival(at: run.at)))")
      start = end
    }
    if start < count { out = Text("\(out)\(Text(slice(attributed, start, count)))") }
    return out
  }

  private func slice(_ text: AttributedString, _ from: Int, _ to: Int) -> AttributedString {
    let lower = text.characters.index(text.startIndex, offsetBy: from)
    let upper = text.characters.index(text.startIndex, offsetBy: to)
    return AttributedString(text[lower..<upper])
  }
}

nonisolated struct ChunkArrival: TextAttribute {
  var at: TimeInterval
}

/// Draws each run at the opacity its age gives it, on a cubic ease out.
nonisolated struct ChunkFade: TextRenderer {
  var now: TimeInterval

  func draw(layout: Text.Layout, in context: inout GraphicsContext) {
    for line in layout {
      for run in line {
        guard let at = run[ChunkArrival.self]?.at else {
          context.draw(run)
          continue
        }
        let progress = min(1, max(0, (now - at) / ChunkLog.fade))
        let eased = 1 - pow(1 - progress, 3)
        var faded = context
        faded.opacity = eased
        faded.draw(run)
      }
    }
  }
}

/// A block that starts while the reply streams (a list, a code block, a table) fades in over 180ms.
struct BlockArrival: ViewModifier {
  let fades: Bool
  @State private var shown = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    content
      .opacity(fades && !shown && !reduceMotion ? 0 : 1)
      .onAppear {
        guard fades, !shown else { return }
        withAnimation(.easeOut(duration: ChunkLog.fade)) { shown = true }
      }
  }
}
