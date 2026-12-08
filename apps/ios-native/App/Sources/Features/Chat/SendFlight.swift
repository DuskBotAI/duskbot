import DuskKit
import SwiftUI

/// A sent message's words leaving the composer: they lift out of the field where they were typed, the bubble forms
/// around them, and they ride into the bubble's place in the transcript, which stays hidden until they land.
@MainActor @Observable
final class SendFlight {
  struct Trip: Equatable {
    let id = UUID()
    let text: String
    let fill: Color
    /// Where the first glyph sat in the field, in global space.
    let from: CGPoint
    var landed = false
  }

  /// The field's text origin in global space, kept current by the composer.
  @ObservationIgnored var fieldOrigin: CGPoint?
  private(set) var trip: Trip?
  /// The bubble's live frame in global space, read every frame by the flight; kept out of observation so the rows
  /// that report it are not redrawn while the column glides.
  @ObservationIgnored private(set) var target: CGRect?

  static let maxLength = 600

  func launch(text: String, fill: Color) {
    guard let fieldOrigin, !text.isEmpty, text.count <= Self.maxLength else { return }
    let trip = Trip(text: text, fill: fill, from: fieldOrigin)
    target = nil
    self.trip = trip
    // a send whose bubble never settles in reach (a failure, a closed chat) shows its bubble anyway
    Task { [weak self] in
      try? await Task.sleep(for: .seconds(2.5))
      if self?.trip?.id == trip.id { self?.land() }
    }
  }

  /// The bubble this trip is flying to, while it is still in the air.
  func carries(_ text: String) -> Bool {
    guard let trip, !trip.landed else { return false }
    return trip.text == text
  }

  func arrive(at frame: CGRect) {
    guard trip?.landed == false else { return }
    target = frame
  }

  func land() {
    var quiet = Transaction()
    quiet.disablesAnimations = true
    withTransaction(quiet) { trip?.landed = true }
    Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(50))
      self?.trip = nil
    }
  }
}

/// Drawn over the whole chat, bars included, so the words can leave the composer's glass.
struct SendFlightLayer: View {
  @Environment(SendFlight.self) private var flight

  var body: some View {
    // the outer reader stops at the navigation bar: the words pass under it, as the bubble does
    GeometryReader { bar in
      let barBottom = bar.frame(in: .global).minY
      GeometryReader { proxy in
        let space = proxy.frame(in: .global).origin
        if let trip = flight.trip, !trip.landed {
          SendFlightWords(trip: trip, space: space, width: proxy.size.width)
            .mask(alignment: .top) {
              VStack(spacing: 0) {
                LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom).frame(height: 16)
                Rectangle()
              }
              .padding(.top, max(0, barBottom - space.y))
            }
        }
      }
      .ignoresSafeArea()
    }
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }
}

private struct SendFlightWords: View {
  let trip: SendFlight.Trip
  let space: CGPoint
  let width: CGFloat
  @Environment(SendFlight.self) private var flight
  @State private var chase = FlightBody()

  var body: some View {
    let maxText = width - 2 * DuskMetric.sideInset - DuskMetric.userBubbleRoom - 2 * DuskMetric.bubblePadH
    let start = CGPoint(x: trip.from.x - DuskMetric.bubblePadH - space.x, y: trip.from.y - DuskMetric.bubblePadV - space.y)
    TimelineView(.animation) { context in
      // a user bubble ends at the column's trailing inset; a frame anywhere else is a layout pass still settling
      // and one still under the composer is not on screen yet
      let target = flight.target.flatMap {
        abs($0.maxX - space.x - (width - DuskMetric.sideInset)) < 2 && $0.maxY <= trip.from.y
          ? CGPoint(x: $0.minX - space.x, y: $0.minY - space.y) : nil
      }
      let state = chase.step(at: context.date, start: start, target: target)
      FlightBubble(text: trip.text, fill: trip.fill, maxText: maxText, bloom: state.bloom, at: state.at)
        .opacity(state.opacity)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .onChange(of: state.settled) { _, settled in if settled { flight.land() } }
    }
  }
}

/// The words' position over the trip: one eased progress from where they sat to the bubble's live place, read every
/// frame, so the place can keep moving while the column glides and the words still arrive on time.
@MainActor
private final class FlightBody {
  private var launched: Date?
  private var chaseStart: Date?
  private var lastTarget: CGPoint?

  struct State {
    var at: CGPoint
    var bloom: CGFloat
    var opacity: Double = 1
    var settled = false
  }

  func step(at date: Date, start: CGPoint, target seen: CGPoint?) -> State {
    // once under way, a frame without a place keeps heading for the last one
    let target = seen ?? (chaseStart == nil ? nil : lastTarget)
    lastTarget = target
    let launched = self.launched ?? date
    self.launched = launched
    guard let target, chaseStart != nil || date.timeIntervalSince(launched) < ChatMotion.sendFlightWait else {
      // the bubble never came into view (a send queued below the fold): the words fade where they are
      let waited = date.timeIntervalSince(launched) - ChatMotion.sendFlightWait
      guard waited > 0, chaseStart == nil else { return State(at: start, bloom: 0) }
      let left = max(0, 1 - waited / ChatMotion.sendFlightFade)
      return State(at: start, bloom: 0, opacity: left, settled: left == 0)
    }
    let began = chaseStart ?? date
    chaseStart = began
    let elapsed = date.timeIntervalSince(began)
    let p = CGFloat(ChatMotion.sendFlight.value(target: 1.0, time: elapsed))
    let bloom = min(1, CGFloat(elapsed / ChatMotion.sendFlightBloom))
    let settled = p > 0.998 || elapsed >= ChatMotion.sendFlight.settlingDuration
    let at = settled ? target : CGPoint(x: start.x + (target.x - start.x) * p, y: start.y + (target.y - start.y) * p)
    return State(at: at, bloom: bloom, settled: settled)
  }
}

/// The words in ink on nothing at first, as they sat in the field; the fill blooms in around them as they set off,
/// while the ink turns to the bubble's white.
private struct FlightBubble: View {
  let text: String
  let fill: Color
  let maxText: CGFloat
  let bloom: CGFloat
  let at: CGPoint
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    let words = Text(text)
      .font(DuskFont.bubble)
      .lineSpacing(DuskFont.lineSpacing(DuskFont.bubbleLeading, size: DuskFont.bubbleSize))
    let shape = RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
    // the fill leads and the ink turns white only once it is mostly there, so the words never sit pale on pale
    let fillShown = min(1, bloom * 1.6)
    let white = max(0, min(1, (bloom - 0.4) / 0.6))
    ZStack(alignment: .topLeading) {
      words.foregroundStyle(DuskColor.ink).opacity(1 - white)
      words.foregroundStyle(DuskColor.onFill).opacity(white)
    }
    .fixedSize(horizontal: false, vertical: true)
    .padding(.vertical, DuskMetric.bubblePadV)
    .padding(.horizontal, DuskMetric.bubblePadH)
    .background {
      shape.fill(fill)
        .overlay { shape.fill(LinearGradient(colors: [.white.opacity(scheme == .dark ? 0.01 : 0.06), .clear], startPoint: .top, endPoint: .bottom)) }
        .opacity(fillShown)
        .scaleEffect(0.94 + 0.06 * fillShown, anchor: .leading)
    }
    .frame(width: maxText + 2 * DuskMetric.bubblePadH, alignment: .leading)
    .offset(x: at.x, y: at.y)
  }
}
