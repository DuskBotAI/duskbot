import DuskKit
import QuartzCore
import SwiftUI

/// One spring the transcript moves on: an offset in points and its speed, pulled to zero. Every move a send, a landed
/// reply or the column makes is an offset on one of these, so a new move adds to what is in flight instead of
/// restarting it.
nonisolated struct ChatSpring: Equatable {
  /// Near critical (damping ratio 0.87): it settles in about 0.45s with no overshoot you can see.
  static let stiffness: CGFloat = 380
  static let damping: CGFloat = 34
  static let mass: CGFloat = 1

  var value: CGFloat = 0
  var velocity: CGFloat = 0

  var settled: Bool { abs(value) < 0.1 && abs(velocity) < 2 }

  /// The same spring for a move SwiftUI animates itself.
  static let animation = Animation.interpolatingSpring(mass: mass, stiffness: stiffness, damping: damping)

  /// Advances by `dt` seconds; a long frame counts as one 60Hz frame, so the heavy frame that lays out a send slows
  /// the ride for a moment instead of skipping its start.
  mutating func step(_ dt: CFTimeInterval) {
    var left = CGFloat(min(dt, 1 / 60))
    while left > 0 {
      let h = min(left, 1 / 240)
      velocity += (-Self.stiffness * value - Self.damping * velocity) / Self.mass * h
      value += velocity * h
      left -= h
    }
    if settled { self = ChatSpring() }
  }
}

/// A send as iMessage moves one: the words leave the field as they sat in it, the bubble forms round them, and they ride
/// one spring to their place while the column rises on the same spring to make room. The composer draws over the
/// transcript, so a mirror of the bubble, drawn over everything, carries the words; the transcript's own bubble shows
/// in the frame the mirror lands on it.
@MainActor @Observable
final class SendFlight {
  struct Trip: Identifiable, Equatable {
    let id = UUID()
    let text: String
    let fill: Color
    /// A message long enough to fold: the mirror folds it the same way.
    let folds: Bool
    /// The words read right to left: the bubble sits on the left and is placed by its bottom right corner.
    let rtl: Bool
    /// Where the bubble's bottom leading corner starts: round the words where they sat in the field, in global space.
    let start: CGPoint
    let at: CFTimeInterval
    /// The widest the bubble may be, so the mirror wraps its words as the bubble will.
    let maxWidth: CGFloat
    var row: String?
    /// The bubble's place in global space with the column's lift taken off, reported by the bubble once it is laid out.
    var home: CGRect?
    /// The change whose layout first placed the bubble.
    fileprivate var placedIn = 0
    /// The mirror's offset from where the row is drawn (its home plus the column's lift), eased to zero; the trip lands
    /// on the row, wherever the lift has it.
    var x = ChatSpring()
    var y = ChatSpring()
    /// How far the ride has come, 0 to 1, read from the vertical offset; the bubble grows into its place on it.
    var progress: CGFloat = 0
    /// The fill forming round the words and the ink turning white, on its own short clock from the tap.
    var bloom: CGFloat = 0
    fileprivate var span: CGFloat = 0

    func corner(lift: CGFloat) -> CGPoint {
      guard let home else { return start }
      return CGPoint(x: (rtl ? home.maxX : home.minX) + x.value, y: home.maxY + lift + y.value)
    }
  }

  /// The field's text frame in global space and the transcript's width, kept current by the composer and the chat.
  @ObservationIgnored var field: CGRect?
  @ObservationIgnored var columnWidth: CGFloat = 0
  private(set) var trips: [Trip] = [] {
    didSet { if inAir == trips.isEmpty { inAir = !trips.isEmpty } }
  }
  /// Words are in the air; changes only when the first trip leaves or the last one lands, never per frame.
  private(set) var inAir = false
  /// Rows a trip is riding to: they stay hidden, and still, until the mirror lands.
  private(set) var riders: Set<String> = []
  /// Rows that keep their place on the screen while the column's lift settles: a reply that lands above a row already
  /// at the end, and the rows below it.
  private(set) var holds: Set<String> = []
  /// How far the transcript is drawn below where it sits, after the column jumped to keep its end in view.
  private(set) var lift = ChatSpring()
  @ObservationIgnored private var ticker: DisplayTicker?
  /// Counts the transcript's changes, so a jump is told apart from the layout it came with.
  @ObservationIgnored private var change = 0

  static let maxLength = 4000
  /// The fill forms in 140ms from the tap, so the moment the transcript takes to place the row reads as the bubble forming.
  static let bloomDuration: CFTimeInterval = 0.14
  static let growFrom: CGFloat = 0.96

  func launch(text: String, fill: Color, folds: Bool, rtl: Bool) {
    guard let field, !text.isEmpty, text.count <= Self.maxLength else { return }
    let start = CGPoint(x: rtl ? field.maxX + DuskMetric.bubblePadH : field.minX - DuskMetric.bubblePadH,
                        y: field.maxY + DuskMetric.bubblePadV)
    let room = (columnWidth > 0 ? columnWidth : field.width) - 2 * DuskMetric.sideInset - DuskMetric.userBubbleRoom
    // the mirror takes the words' place in the field in the same frame the field empties
    trips.append(Trip(text: text, fill: fill, folds: folds, rtl: rtl, start: start, at: CACurrentMediaTime(),
                      maxWidth: max(80, room - 2 * DuskMetric.bubblePadH)))
    run()
  }

  /// The sent row about to be drawn takes the oldest trip still waiting for one with the same words.
  func board(_ text: String, row: String) -> Bool {
    guard let index = trips.firstIndex(where: { $0.row == nil && $0.text == text }) else { return false }
    trips[index].row = row
    riders.insert(row)
    return true
  }

  /// The transcript is about to change; the jump it causes, if any, comes with `shift`.
  func beginChange() {
    change += 1
    if !holds.isEmpty { holds = [] }
  }

  func hold(_ rows: Set<String>) {
    if holds != rows { holds = rows }
  }

  /// A send that will not ride (its reader was scrolled far up) lets its words go at once.
  func drop(_ text: String) {
    trips.removeAll { $0.row == nil && $0.text == text }
  }

  /// The riding bubble's place; the first one starts the ride from where the words left the field.
  func arrived(_ row: String, at frame: CGRect) {
    guard let index = trips.firstIndex(where: { $0.row == row }), trips[index].home != frame else { return }
    if trips[index].home == nil {
      trips[index].x.value = trips[index].start.x - (trips[index].rtl ? frame.maxX : frame.minX)
      trips[index].y.value = trips[index].start.y - frame.maxY - lift.value
      trips[index].span = abs(trips[index].y.value)
      trips[index].placedIn = change
    }
    trips[index].home = frame
    run()
  }

  /// The column jumped `distance` to keep its end in view: every row is drawn back where it was and rises on the
  /// spring, so a second send while the first is still moving adds to the move instead of cutting it. A bubble first
  /// placed by this same change was measured after the jump: its ride keeps starting where its words left the field.
  func shift(_ distance: CGFloat) {
    guard distance != 0 else { return }
    lift.value += distance
    for index in trips.indices where trips[index].home != nil && trips[index].placedIn == change {
      trips[index].y.value -= distance
      trips[index].span = max(trips[index].span, abs(trips[index].y.value))
    }
    run()
  }

  /// Lands everything at once (Reduce Motion, a thread change).
  func settle() {
    trips = []
    riders = []
    holds = []
    lift = ChatSpring()
    ticker?.stop()
    ticker = nil
  }

  private func run() {
    guard ticker == nil else { return }
    ticker = DisplayTicker { [weak self] dt, now in self?.tick(dt, now: now) ?? false }
  }

  /// One frame: returns whether anything is still moving.
  private func tick(_ dt: CFTimeInterval, now: CFTimeInterval) -> Bool {
    if lift.value != 0 || lift.velocity != 0 { lift.step(dt) }
    if lift.value == 0, !holds.isEmpty { holds = [] }
    var next = trips
    for index in next.indices {
      next[index].bloom = Self.bloomCurve.value(at: min(1, (now - next[index].at) / Self.bloomDuration))
      guard next[index].home != nil else { continue }
      next[index].x.step(dt)
      next[index].y.step(dt)
      let span = next[index].span
      next[index].progress = span > 0 ? max(0, min(1, 1 - abs(next[index].y.value) / span)) : 1
    }
    // a trip lands once it has come home; one whose row never came lets its words go
    let landed = next.filter { trip in
      if trip.home != nil { return trip.x.value == 0 && trip.y.value == 0 && trip.bloom >= 1 }
      return now - trip.at > (trip.row == nil ? 1 : 1.5)
    }
    if !landed.isEmpty {
      let gone = Set(landed.map(\.id))
      next.removeAll { gone.contains($0.id) }
      riders.subtract(landed.compactMap(\.row))
    }
    if next != trips { trips = next }
    let moving = !trips.isEmpty || lift.value != 0
    if !moving { ticker = nil }
    return moving
  }

  private static let bloomCurve = UnitCurve.easeOut
}

/// A display link that calls back every frame until the callback says it is done.
@MainActor
private final class DisplayTicker: NSObject {
  private var link: CADisplayLink?
  private var last: CFTimeInterval?
  private let onFrame: (CFTimeInterval, CFTimeInterval) -> Bool

  init(onFrame: @escaping (CFTimeInterval, CFTimeInterval) -> Bool) {
    self.onFrame = onFrame
    super.init()
    let link = CADisplayLink(target: self, selector: #selector(frame))
    link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  func stop() {
    link?.invalidate()
    link = nil
  }

  @objc private func frame(_ link: CADisplayLink) {
    let now = link.targetTimestamp
    let dt = last.map { now - $0 } ?? (link.targetTimestamp - link.timestamp)
    last = now
    if !onFrame(dt, now) { stop() }
  }
}

/// Draws the whole transcript at the column's lift in one offset, so a frame of the move redraws no row.
struct ColumnLift: ViewModifier {
  @Environment(SendFlight.self) private var flight

  func body(content: Content) -> some View {
    content.offset(y: flight.lift.value)
  }
}

/// A row a trip is riding to is held where it rests, against the column's lift, so its place can be measured without
/// the lift in it. Only a riding row reads the lift.
struct RowLift: ViewModifier {
  let row: String
  @Environment(SendFlight.self) private var flight

  func body(content: Content) -> some View {
    content.modifier(HoldAgainstLift(active: flight.riders.contains(row) || flight.holds.contains(row)))
  }
}

private struct HoldAgainstLift: ViewModifier {
  let active: Bool
  @Environment(SendFlight.self) private var flight

  func body(content: Content) -> some View {
    content.offset(y: active ? -flight.lift.value : 0)
  }
}

/// The riding bubble: hidden while the mirror carries its words, and reporting where it rests. One identity whether it
/// rides or not, so the bubble is never rebuilt on the frame the mirror lands.
struct SendFlightRide: ViewModifier {
  let row: String
  @Environment(SendFlight.self) private var flight: SendFlight?

  func body(content: Content) -> some View {
    let riding = flight?.riders.contains(row) == true
    content
      .onGeometryChange(for: CGRect?.self) { riding ? $0.frame(in: .global) : nil } action: { frame in
        if let frame { flight?.arrived(row, at: frame) }
      }
      .opacity(riding ? 0 : 1)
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

  static func wait() async {
    await withCheckedContinuation { done in after { done.resume() } }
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

/// The mirrors of the bubbles in the air, drawn over the chat and the composer they leave from, and cut at the top bar:
/// a tall bubble (a long message at a large text size) slides under the bar like the rows do.
struct SendFlightMirror: View {
  @Environment(SendFlight.self) private var flight

  var body: some View {
    GeometryReader { bars in
      let ceiling = bars.frame(in: .global).minY
      GeometryReader { proxy in
        let space = proxy.frame(in: .global)
        ZStack {
          let lift = flight.lift.value
          ForEach(flight.trips) { trip in
            let corner = trip.corner(lift: lift)
            MirrorBubble(trip: trip)
              .frame(width: space.width, height: space.height, alignment: trip.rtl ? .bottomTrailing : .bottomLeading)
              .offset(x: corner.x - (trip.rtl ? space.maxX : space.minX), y: corner.y - space.maxY)
          }
        }
        .frame(width: space.width, height: space.height)
        // every place here is measured on the screen, so the layer is laid out left to right in any language
        .environment(\.layoutDirection, .leftToRight)
        .mask(alignment: .bottom) { Rectangle().frame(height: max(0, space.maxY - ceiling)) }
      }
      .ignoresSafeArea()
    }
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }
}

private struct MirrorBubble: View {
  let trip: SendFlight.Trip
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    let words = Text(trip.text)
      .font(DuskFont.bubble)
      .lineSpacing(DuskFont.lineSpacing(DuskFont.bubbleLeading, size: DuskFont.bubbleSize))
      .fixedSize(horizontal: false, vertical: true)
    let shape = RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
    let bloom = trip.bloom
    WrapWidth(width: trip.home.map { $0.width - 2 * DuskMetric.bubblePadH } ?? trip.maxWidth) {
      ZStack(alignment: .topLeading) {
        words.foregroundStyle(DuskColor.ink).opacity(1 - bloom)
        words.foregroundStyle(DuskColor.onFill).opacity(bloom)
      }
      .environment(\.layoutDirection, trip.rtl ? .rightToLeft : .leftToRight)
    }
    .frame(maxHeight: trip.folds ? 160 : nil, alignment: .top)
    .mask {
      if trip.folds {
        LinearGradient(stops: [.init(color: .black, location: 0.6), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom)
      } else {
        Rectangle()
      }
    }
    .padding(.vertical, DuskMetric.bubblePadV)
    .padding(.horizontal, DuskMetric.bubblePadH)
    .frame(width: trip.home?.width, height: trip.home?.height, alignment: .topLeading)
    .background {
      shape.fill(trip.fill)
        .overlay { shape.fill(LinearGradient(colors: [.white.opacity(scheme == .dark ? 0.01 : 0.06), .clear], startPoint: .top, endPoint: .bottom)) }
        .opacity(bloom)
    }
    .scaleEffect(SendFlight.growFrom + (1 - SendFlight.growFrom) * trip.progress, anchor: trip.rtl ? .bottomLeading : .bottomTrailing)
  }
}

/// Lays its content out at most `width` wide and takes the content's own size, the way a bubble wraps its words.
private struct WrapWidth: Layout {
  var width: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    subviews.first?.sizeThatFits(ProposedViewSize(width: width, height: nil)) ?? .zero
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(width: width, height: nil))
  }
}
