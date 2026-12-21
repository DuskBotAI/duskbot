import DuskKit
import SwiftUI

/// The working line at the end of the transcript (design-spec 2.8): the bot's own mascot acting out what it does, and
/// a few plain words that change slowly with a blur crossfade under a slow shimmer. No seconds counter. It comes as
/// the phone web app's line does: mascot and "Thinking" together from the send, the row growing from its leading edge,
/// the mascot popping in and the words rising just after.
struct ChatWorkingLine: View {
  static let height: CGFloat = 36
  /// The phone web app's line (chat.css turn-status-in, turn-mark-pop, turn-label-rise, turn-status-out), on its
  /// --dusk-ease-out.
  private static let ease = (0.22, 1.0, 0.36, 1.0)
  private static func curve(_ duration: Double) -> Animation { .timingCurve(ease.0, ease.1, ease.2, ease.3, duration: duration) }
  static let rowIn = curve(0.26)
  static let markIn = curve(0.36)
  static let wordsIn = curve(0.26).delay(0.04)
  static let rowFrom: CGFloat = 0.96
  static let markFrom: CGFloat = 0.8
  static let wordsRise: CGFloat = 3
  static func exit(reduceMotion: Bool) -> Animation { reduceMotion ? .easeOut(duration: 0.16) : curve(0.14) }
  static let networkWait = ChatPhraseClock.Phrase(text: "Waiting for connection", mood: .waiting)

  let look: ChatBotLook
  let seed: String
  @Environment(DuskSession.self) private var session
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var clock: ChatPhraseClock
  @State private var phrase: ChatPhraseClock.Phrase
  @State private var arrived = false

  init(look: ChatBotLook, seed: String) {
    self.look = look
    self.seed = seed
    let clock = ChatPhraseClock(seed: seed)
    _clock = State(initialValue: clock)
    _phrase = State(initialValue: clock.shown)
  }

  var body: some View {
    let still = arrived || reduceMotion
    let shown = session.chat.waitsForNetwork(live: session.isLive) ? Self.networkWait : phrase
    HStack(spacing: 8.5) {
      WorkingMascotView(body: look.body, color: look.ink, eyes: look.eyes, mood: shown.mood, size: 24, seed: seed)
        .scaleEffect(still ? 1 : Self.markFrom)
        .opacity(arrived ? 1 : 0)
        .animation(reduceMotion ? .easeOut(duration: 0.16) : Self.markIn, value: arrived)
      ZStack(alignment: .leading) {
        ShimmerText(text: shown.text)
          .id(shown.text)
          .transition(.chatWordSwap)
      }
      .animation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.wordSwap, value: shown.text)
      .offset(y: still ? 0 : Self.wordsRise)
      .opacity(arrived ? 1 : 0)
      .animation(reduceMotion ? .easeOut(duration: 0.16) : Self.wordsIn, value: arrived)
    }
    .frame(minHeight: Self.height)
    .padding(.leading, 8)
    .scaleEffect(still ? 1 : Self.rowFrom, anchor: .leading)
    .animation(reduceMotion ? nil : Self.rowIn, value: arrived)
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(shown.text)
    .accessibilityAddTraits(.updatesFrequently)
    .onAppear { arrived = true }
    .task(id: TurnKey(turn: session.chat.turn)) {
      while !Task.isCancelled {
        let next = clock.update(turn: session.chat.turn)
        if next != phrase { phrase = next }
        let wait = max(0.25, clock.nextChange.timeIntervalSinceNow)
        try? await Task.sleep(for: .seconds(wait))
      }
    }
  }

  /// What of the live turn changes the words: the bot's label and the kind of step.
  private struct TurnKey: Equatable {
    var label: String?
    var status: String?
    init(turn: TurnLive?) {
      label = turn?.label
      switch turn?.status {
      case .reply: status = "reply"
      case .thinking: status = "thinking"
      case .step(let p): status = "\(p.activity)|\(p.tool ?? "")|\(p.file ?? "")"
      case nil: status = nil
      }
    }
  }
}

extension AnyTransition {
  /// The old word blurs 0 to 4pt as it fades; the new one fades in from 4pt, in the same cell.
  static var chatWordSwap: AnyTransition {
    .modifier(active: WordBlur(radius: ChatMotion.wordBlur, opacity: 0), identity: WordBlur(radius: 0, opacity: 1))
  }

  /// The line leaves to 0.92 and transparent about its leading middle.
  static var chatLineExit: AnyTransition {
    .asymmetric(insertion: .identity,
                removal: .modifier(active: LineExit(scale: 0.92, opacity: 0), identity: LineExit(scale: 1, opacity: 1)))
  }
}

private struct WordBlur: ViewModifier {
  let radius: CGFloat
  let opacity: Double
  func body(content: Content) -> some View { content.blur(radius: radius).opacity(opacity) }
}

private struct LineExit: ViewModifier {
  let scale: CGFloat
  let opacity: Double
  func body(content: Content) -> some View { content.scaleEffect(scale, anchor: .leading).opacity(opacity) }
}

/// The label's shimmer: ink 40%, rising to full ink at 60% of a band twice the label wide and back by 75%, crossing
/// left to right every 2.2s in 60 steps.
private struct ShimmerText: View {
  let text: String
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let label = Text(text).font(DuskFont.geist(DuskFont.bubbleSize)).lineLimit(1).fixedSize()
    if reduceMotion {
      label.foregroundStyle(DuskColor.inkSecondary)
    } else {
      TimelineView(.periodic(from: .now, by: ChatMotion.shimmerPeriod / ChatMotion.shimmerSteps)) { context in
        let phase = context.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: ChatMotion.shimmerPeriod) / ChatMotion.shimmerPeriod
        let t = (phase * ChatMotion.shimmerSteps).rounded(.down) / ChatMotion.shimmerSteps
        let start = -2 + 3 * t
        let dim = DuskColor.ink.opacity(0.4)
        label.foregroundStyle(LinearGradient(
          stops: [.init(color: dim, location: 0), .init(color: dim, location: 0.25), .init(color: DuskColor.ink, location: 0.6),
                  .init(color: dim, location: 0.75), .init(color: dim, location: 1)],
          startPoint: UnitPoint(x: start, y: 0.5), endPoint: UnitPoint(x: start + 2, y: 0.5)))
      }
    }
  }
}
