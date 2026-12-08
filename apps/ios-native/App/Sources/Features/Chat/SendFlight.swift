import DuskKit
import SwiftUI

/// A send that leaves the composer (the method Telegram ships): the column jumps to where the sent row ends, pinned at
/// the top, and its rows are drawn back down by a lift that eases to zero; the sent bubble starts where its words sat
/// in the field and rides the same vertical curve home, with x settling sooner on its own curve. Everything after the
/// jump is a render offset, so nothing is laid out again while it moves. The composer sits over the transcript, so a
/// mirror of the bubble is drawn over the composer's own area while the bubble is still under it.
@MainActor @Observable
final class SendFlight {
  struct Trip: Equatable {
    let text: String
    let fill: Color
    /// Where the first glyph sat in the field, in global space.
    let from: CGPoint
    let at = Date()
  }

  /// The field's text origin and the composer's top edge in global space, kept current by the composer.
  @ObservationIgnored var fieldOrigin: CGPoint?
  @ObservationIgnored var composerTop: CGFloat = .infinity
  /// The trip in the air, drawn by the bubble and its mirror from the same progress.
  private(set) var riding: Trip?
  @ObservationIgnored private var boarded = false
  /// The transcript row riding in; only that bubble is moved.
  private(set) var rider: String?
  /// The bubble's resting frame in global space, reported by the bubble once it is laid out.
  var home: CGRect?
  /// The trip's clock, 0 to 1 over its 300ms in linear time; the curves and the bloom are read from it, so one change a
  /// frame moves the bubble, its mirror and its fill together.
  var t: CGFloat = 1
  /// The fill forming round the words and the ink turning white. It starts at the tap, on its own clock, so the moment
  /// the transcript takes to place the row reads as the bubble forming rather than as a pause.
  var bloom: CGFloat = 1

  static let maxLength = 600

  func launch(text: String, fill: Color) {
    guard let fieldOrigin, !text.isEmpty, text.count <= Self.maxLength else { return }
    // the mirror takes the words' place in the field in the same frame the field empties
    let trip = Trip(text: text, fill: fill, from: fieldOrigin)
    riding = trip
    home = nil
    t = 0
    bloom = 0
    DispatchQueue.main.async { [weak self] in
      withAnimation(.easeOut(duration: ChatMotion.sendBloom)) { self?.bloom = 1 }
    }
    // a send that never reaches the transcript lets its words go
    Task { [weak self] in
      try? await Task.sleep(for: .seconds(1))
      if let self, self.riding?.at == trip.at, !self.boarded { self.riding = nil }
    }
  }

  /// The sent row about to be drawn takes the trip, once.
  func board(_ text: String, row: String) -> Bool {
    guard let trip = riding, !boarded, trip.text == text else { return false }
    boarded = true
    rider = row
    return true
  }

  /// Starts the ride in the caller's transaction, beside the column's lift, so the two run on one clock.
  func go() {
    guard riding != nil else { return }
    withAnimation(.linear(duration: ChatMotion.sendDuration)) { t = 1 } completion: { [weak self] in
      self?.riding = nil
      self?.home = nil
      self?.boarded = false
      self?.rider = nil
    }
  }

  /// Where the trip's clock puts x and y.
  static func progress(_ t: CGFloat) -> (x: CGFloat, y: CGFloat) {
    let clamped = min(1, max(0, t))
    return (CGFloat(ChatMotion.sendXCurve.value(at: clamped)), CGFloat(ChatMotion.sendYCurve.value(at: clamped)))
  }

}

/// Moves the sent bubble from the field to its place on the flight's progress and reports where it rests.
struct SendFlightRide: ViewModifier {
  let row: String?
  @Environment(SendFlight.self) private var flight: SendFlight?

  func body(content: Content) -> some View {
    if let flight, let trip = flight.riding, let row, flight.rider == row {
      content
        .modifier(SendFlightOffset(from: trip.from, t: flight.t, composerTop: flight.composerTop))
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { if flight.home != $0 { flight.home = $0 } }
    } else {
      content
    }
  }
}

private struct SendFlightOffset: ViewModifier, Animatable {
  let from: CGPoint
  var t: CGFloat
  let composerTop: CGFloat

  var animatableData: CGFloat {
    get { t }
    set { t = newValue }
  }

  func body(content: Content) -> some View {
    let start = SendFlight.bubbleOrigin(for: from)
    let (x, y) = SendFlight.progress(t)
    let grow = ChatMotion.sendGrowFrom + (1 - ChatMotion.sendGrowFrom) * y
    return content.visualEffect { [start, x, y, grow, composerTop] effect, proxy in
      // the frame is where the bubble rests: the lift is not drawn on the riding row
      let frame = proxy.frame(in: .global)
      let top = start.y + (frame.minY - start.y) * y
      return effect
        .scaleEffect(grow, anchor: .bottomTrailing)
        .offset(x: (start.x - frame.minX) * (1 - x), y: (start.y - frame.minY) * (1 - y))
        .opacity(SendFlight.clear(top: top, height: frame.height, composerTop: composerTop) ? 1 : 0)
    }
  }
}

/// Runs work once the screen draws at its own pace again: after a frame that came on time, or after four frames at
/// most.
@MainActor
final class FrameSettle: NSObject {
  private var link: CADisplayLink?
  private var frames = 0
  private var previous: CFTimeInterval?
  private var work: (() -> Void)?
  private static var running: [FrameSettle] = []

  static func after(_ work: @escaping () -> Void) {
    let settle = FrameSettle()
    settle.work = work
    running.append(settle)
    let link = CADisplayLink(target: settle, selector: #selector(tick))
    link.add(to: .main, forMode: .common)
    settle.link = link
  }

  @objc private func tick(_ link: CADisplayLink) {
    frames += 1
    let interval = link.targetTimestamp - link.timestamp
    let took = previous.map { link.timestamp - $0 } ?? .infinity
    previous = link.timestamp
    guard frames >= 4 || took <= interval * 1.5 else { return }
    link.invalidate()
    self.link = nil
    work?()
    work = nil
    Self.running.removeAll { $0 === self }
  }
}

extension SendFlight {
  /// The bubble has left the composer: the mirror drawn over the composer hands it to the bubble in the transcript in
  /// this frame, so the two are never seen together (one through the composer's glass).
  nonisolated static func clear(top: CGFloat, height: CGFloat, composerTop: CGFloat) -> Bool {
    top + height <= composerTop
  }

  static func bubbleOrigin(for textOrigin: CGPoint) -> CGPoint {
    CGPoint(x: textOrigin.x - DuskMetric.bubblePadH, y: textOrigin.y - DuskMetric.bubblePadV)
  }
}

/// The bubble's mirror over the composer: the same frame on the same progress, drawn above the composer until the
/// bubble has cleared it, so the words are seen forming in the field and leaving it whole.
struct SendFlightMirror: View {
  @Environment(SendFlight.self) private var flight

  var body: some View {
    GeometryReader { proxy in
      let space = proxy.frame(in: .global).origin
      if let trip = flight.riding {
        let start = SendFlight.bubbleOrigin(for: trip.from)
        MirrorBubble(text: trip.text, fill: trip.fill, size: flight.home?.size, start: start,
                     home: flight.home?.origin ?? start, t: flight.t, bloom: flight.bloom, composerTop: flight.composerTop)
          .offset(x: -space.x, y: -space.y)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
    .ignoresSafeArea()
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }
}

private struct MirrorBubble: View, Animatable {
  let text: String
  let fill: Color
  let size: CGSize?
  let start: CGPoint
  let home: CGPoint
  var t: CGFloat
  var bloom: CGFloat
  let composerTop: CGFloat
  @Environment(\.colorScheme) private var scheme

  var animatableData: AnimatablePair<CGFloat, CGFloat> {
    get { AnimatablePair(t, bloom) }
    set {
      t = newValue.first
      bloom = newValue.second
    }
  }

  var body: some View {
    let (x, y) = SendFlight.progress(t)
    let words = Text(text)
      .font(DuskFont.bubble)
      .lineSpacing(DuskFont.lineSpacing(DuskFont.bubbleLeading, size: DuskFont.bubbleSize))
    let shape = RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
    ZStack(alignment: .topLeading) {
      words.foregroundStyle(DuskColor.ink).opacity(1 - bloom)
      words.foregroundStyle(DuskColor.onFill).opacity(bloom)
    }
    .fixedSize(horizontal: size == nil, vertical: true)
    .padding(.vertical, DuskMetric.bubblePadV)
    .padding(.horizontal, DuskMetric.bubblePadH)
    .frame(width: size?.width, height: size?.height, alignment: .topLeading)
    .background {
      shape.fill(fill)
        .overlay { shape.fill(LinearGradient(colors: [.white.opacity(scheme == .dark ? 0.01 : 0.06), .clear], startPoint: .top, endPoint: .bottom)) }
        .opacity(bloom)
    }
    .scaleEffect(ChatMotion.sendGrowFrom + (1 - ChatMotion.sendGrowFrom) * y, anchor: .bottomTrailing)
    .offset(x: start.x + (home.x - start.x) * x, y: start.y + (home.y - start.y) * y)
    .opacity(size.map { SendFlight.clear(top: start.y + (home.y - start.y) * y, height: $0.height, composerTop: composerTop) } == true ? 0 : 1)
  }
}
