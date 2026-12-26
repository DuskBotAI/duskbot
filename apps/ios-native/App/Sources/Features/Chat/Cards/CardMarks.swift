import DuskKit
import SwiftUI
import UIKit

/// The row of thin marks everything measured in a card stands on: faint across, in the bot's colour up to `place`. With
/// `heights` the marks draw a curve. Drawn at whatever place an animation is passing, so a spring can be caught.
struct CardMarks: View, Animatable {
  var place: Double
  var heights: [Double]?
  let color: Color
  var needle: Needle?
  var stir: CardStir
  var stirring = false

  struct Needle: Equatable {
    var top: CGFloat
    var bottom: CGFloat
    var pressed: Bool
  }

  static let width: CGFloat = 3
  @Environment(\.layoutDirection) private var direction

  var animatableData: Double {
    get { place }
    set { place = newValue }
  }

  var body: some View {
    let place = min(1, max(0, place))
    let mirrored = direction == .rightToLeft
    stir.place = place
    return TimelineView(.animation(paused: !stirring)) { timeline in
      Canvas { context, size in
        if mirrored {
          context.translateBy(x: size.width, y: 0)
          context.scaleBy(x: -1, y: 1)
        }
        let span = size.width - Self.width
        // marks sit under a headroom they rise into when stirred, and over the room the needle runs below them
        let floor = size.height - (needle == nil ? 0 : 12), full = floor - CardStir.headroom
        var marks = Path()
        for index in 0..<CardLive.marks {
          let own = heights.map { max(6, $0[index] * full) } ?? full
          let height = own * stir.scale(index, at: timeline.date.timeIntervalSinceReferenceDate)
          let x = span * CGFloat(index) / CGFloat(CardLive.marks - 1)
          marks.addRoundedRect(in: CGRect(x: x, y: floor - height, width: Self.width, height: height), cornerSize: CGSize(width: 1.5, height: 1.5))
        }
        context.fill(marks, with: .color(DuskColor.ink.opacity(0.14)))
        let reached = span * place + (needle == nil ? Self.width : 0)
        if place > 0 {
          var lit = context
          lit.clip(to: Path(CGRect(x: 0, y: -CardStir.headroom, width: reached, height: size.height + CardStir.headroom)))
          lit.fill(marks, with: .color(color))
        }
        if let needle {
          let tall = size.height - needle.top - needle.bottom
          let width = Self.width * (needle.pressed ? 1.35 : 1), height = tall * (needle.pressed ? 1.12 : 1)
          let box = CGRect(x: span * place + (Self.width - width) / 2, y: needle.top + (tall - height) / 2, width: width, height: height)
          context.fill(Path(roundedRect: box, cornerRadius: width / 2), with: .color(DuskColor.ink))
        }
      }
    }
    .accessibilityHidden(true)
  }
}

/// How high each mark stands over its own height: marks a quick finger crosses rise and drain, and a finished list's
/// rise once in a wave. Kept out of observation: only the frames of a running stir read it.
final class CardStir {
  static let headroom: CGFloat = 12
  /// How long after the last stir every mark is back at rest.
  static let settles: Duration = .milliseconds(900)
  /// Where the drawing last was, mid-spring or not.
  var place = 0.0
  private var energy = [Double](repeating: 0, count: CardLive.marks)
  private var since = [TimeInterval](repeating: 0, count: CardLive.marks)
  private var wave: TimeInterval?

  /// The marks between two places stand up by how fast the finger crossed them.
  func cross(from: Double, to: Double, speed: Double) {
    let now = Date.timeIntervalSinceReferenceDate, last = Double(CardLive.marks - 1), push = 1 - exp(-abs(speed) / 900)
    let first = Int((min(from, to) * last).rounded()), end = Int((max(from, to) * last).rounded())
    for index in max(0, first)...min(CardLive.marks - 1, max(0, end)) {
      energy[index] = max(left(index, at: now), push)
      since[index] = now
    }
  }

  func startWave() { wave = Date.timeIntervalSinceReferenceDate }

  private func left(_ index: Int, at now: TimeInterval) -> Double {
    let energy = energy[index] * exp(-max(0, now - since[index]) * 6.5)
    return energy < 0.004 ? 0 : energy
  }

  func scale(_ index: Int, at now: TimeInterval) -> CGFloat {
    var rise = left(index, at: now) * 0.4
    if let wave {
      // each mark up and back in 420ms, 12ms after the one before it
      let part = (now - wave - Double(index) * 0.012) / 0.42
      if part > 0, part < 1 { rise += 0.8 * sin(.pi * pow(part, 0.7)) }
    }
    return 1 + rise
  }
}

/// How far something is: a still row of marks, lit in whole marks only.
struct CardGauge: View {
  let ratio: Double
  let color: Color
  var tall = false
  /// Counts up each time the marks should rise in a wave.
  var waves = 0
  @State private var stir = CardStir()
  @State private var stirring = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let last = Double(CardLive.marks - 1)
    CardMarks(place: (ratio * last).rounded() / last, color: color, stir: stir, stirring: stirring)
      .frame(height: (tall ? 28 : 14) + CardStir.headroom)
      .frame(height: tall ? 28 : 14, alignment: .bottom)
      .animation(reduceMotion ? nil : DuskMotion.outB(0.3), value: ratio)
      .task(id: waves) {
        guard waves > 0, !reduceMotion else { return }
        stir.startWave()
        stirring = true
        try? await Task.sleep(for: CardStir.settles + .milliseconds(100))
        stirring = false
      }
  }
}

/// One slider: the whole strip is the handle. It follows the finger exactly, by as far as the finger goes, and only a
/// spring brings it to a tapped spot or home to its step. A drag that starts up or down stays the chat's scroll.
struct CardSlider: View {
  let slider: ChatCard.Slider
  let live: CardLive
  let color: Color
  @State private var place: Double
  @State private var pressed = false
  @State private var held: SliderDrag?
  @State private var width: CGFloat = 1
  @State private var stir = CardStir()
  @State private var stirs = 0
  @State private var stirring = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.layoutDirection) private var direction

  /// More steps than this across the width and a tick for each would be a buzz, so ticks mark this many even places.
  private static let detents = 30.0

  init(slider: ChatCard.Slider, live: CardLive, color: Color) {
    self.slider = slider
    self.live = live
    self.color = color
    _place = State(initialValue: slider.place(live.value(slider)))
  }

  var body: some View {
    let value = live.value(slider), words = slider.shown(value)
    VStack(spacing: 0) {
      CardRow(label: slider.label, value: words, reserve: [slider.shown(slider.min), slider.shown(slider.max), slider.shown(slider.start)])
      CardMarks(place: place, heights: live.curve, color: color, needle: .init(top: 6, bottom: 6, pressed: pressed), stir: stir, stirring: stirring)
        .frame(height: live.curve == nil ? 44 : 128)
        .contentShape(.rect)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = max(1, $0 - CardMarks.width) }
        // a finger resting on a slider is not a hold on the message, whose menu would also keep the chat from scrolling
        .contextMenu {}
        .gesture(CardSlideGesture(onPress: press, onDrag: drag, onRelease: release, onTap: tap))
        .animation(reduceMotion ? nil : DuskMotion.outB(0.15), value: pressed)
    }
    .padding(.bottom, -8)
    .onChange(of: value) { if held == nil { settle() } }
    .task(id: stirs) {
      guard stirs > 0 else { return }
      stirring = true
      try? await Task.sleep(for: CardStir.settles)
      if !Task.isCancelled { stirring = false }
    }
    .accessibilityElement()
    .accessibilityLabel(slider.label)
    .accessibilityValue(live.answer.map { "\(words), \($0.label) \($0.shown(live.values))" } ?? words)
    .accessibilityAdjustableAction { way in
      let step = max(slider.step, slider.snapped(slider.min + (slider.max - slider.min) / 20) - slider.min)
      live.move(slider, to: slider.snapped(value + (way == .increment ? step : -step)))
    }
  }

  private func press(_ down: Bool) {
    pressed = down
    if down { Haptics.prepare(.selection) }
  }

  private func drag(_ distance: CGFloat, _ speed: CGFloat) {
    let ahead = Double(direction == .rightToLeft ? -distance : distance)
    // a handle caught on its way home carries on from where it is
    var hold = held ?? SliderDrag(from: stir.place, distance: ahead)
    let next = hold.place(ahead, width: width)
    held = hold
    if !reduceMotion, abs(speed) > 60 {
      stir.cross(from: place, to: next, speed: speed)
      stirs += 1
    }
    var exact = Transaction()
    exact.disablesAnimations = true
    withTransaction(exact) { place = next }
    report(next)
  }

  private func release(_ distance: CGFloat?) {
    guard let hold = held else { return }
    held = nil
    if let distance { report(hold.end(Double(direction == .rightToLeft ? -distance : distance), width: width)) }
    settle()
  }

  private func tap(_ x: CGFloat) {
    let along = Double((x - CardMarks.width / 2) / width)
    report(min(1, max(0, direction == .rightToLeft ? 1 - along : along)))
    settle()
  }

  private func settle() {
    withAnimation(reduceMotion ? nil : DuskMotion.settle) { place = slider.place(live.value(slider)) }
  }

  private func report(_ place: Double) {
    let before = live.value(slider), next = slider.snapped(slider.min + place * (slider.max - slider.min))
    guard next != before else { return }
    let every = min(Self.detents, ((slider.max - slider.min) / slider.step).rounded())
    if (slider.place(next) * every).rounded() != (slider.place(before) * every).rounded() || next == slider.min || next == slider.max { Haptics.play(.selection) }
    live.move(slider, to: next)
  }
}

/// A finger on a slider: down, sideways, up, or a tap. It begins only on a mostly sideways move, before the swipe to
/// reply, the pull for times and the swipe back, which all wait for it to give up.
private struct CardSlideGesture: UIGestureRecognizerRepresentable {
  let onPress: (Bool) -> Void
  /// How far the finger is from where it came down, and how fast it goes.
  let onDrag: (CGFloat, CGFloat) -> Void
  /// Where it lifted, or nil when the drag was taken away.
  let onRelease: (CGFloat?) -> Void
  let onTap: (CGFloat) -> Void

  func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator { Coordinator(converter: converter) }

  func makeUIGestureRecognizer(context: Context) -> CardSlidePan {
    let pan = CardSlidePan()
    pan.maximumNumberOfTouches = 1
    pan.delegate = context.coordinator
    wire(pan, context.coordinator)
    return pan
  }

  func updateUIGestureRecognizer(_ pan: CardSlidePan, context: Context) { wire(pan, context.coordinator) }

  private func wire(_ pan: CardSlidePan, _ coordinator: Coordinator) {
    pan.onPress = onPress
    pan.onTap = { onTap(coordinator.converter.convert(globalPoint: $0).x) }
  }

  func handleUIGestureRecognizerAction(_ pan: CardSlidePan, context: Context) {
    switch pan.state {
    case .began, .changed: onDrag(pan.distance, pan.velocity(in: nil).x)
    case .ended: onRelease(pan.distance)
    case .cancelled, .failed: onRelease(nil)
    default: break
    }
  }

  final class Coordinator: NSObject, UIGestureRecognizerDelegate {
    let converter: CoordinateSpaceConverter

    init(converter: CoordinateSpaceConverter) { self.converter = converter }

    func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
      guard let pan = recognizer as? CardSlidePan else { return false }
      let speed = pan.velocity(in: nil)
      return abs(speed.x) > abs(speed.y)
    }

    func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
      other is ContentSidewaysPan && !(other is CardSlidePan)
    }
  }
}

final class CardSlidePan: ContentSidewaysPan {
  var onPress: (Bool) -> Void = { _ in }
  var onTap: (CGPoint) -> Void = { _ in }
  private var down: (at: CGPoint, time: TimeInterval)?
  /// The finger came down to stop a chat that was still moving, so lifting it is no tap.
  private var stopsScroll = false

  /// How far the finger is from where it came down.
  var distance: CGFloat { down.map { location(in: nil).x - $0.at.x } ?? 0 }

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
    super.touchesBegan(touches, with: event)
    guard down == nil, let touch = touches.first else { return }
    down = (touch.location(in: nil), touch.timestamp)
    stopsScroll = sequence(first: view, next: { $0?.superview }).contains { ($0 as? UIScrollView).map { $0.isDecelerating || $0.isDragging } ?? false }
    onPress(true)
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) {
    if state == .possible, !stopsScroll, let down, let touch = touches.first, touch.timestamp - down.time < 0.5 {
      let point = touch.location(in: nil)
      if hypot(point.x - down.at.x, point.y - down.at.y) < 10 { onTap(point) }
    }
    super.touchesEnded(touches, with: event)
  }

  override func reset() {
    super.reset()
    guard down != nil else { return }
    down = nil
    onPress(false)
  }
}
