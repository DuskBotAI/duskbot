import SwiftUI

/// Composer sizes from design-spec 1.4 and 2.8.
enum ComposerMetric {
  static let height: CGFloat = 48
  static let radius: CGFloat = 24
  static let inset: CGFloat = 8
  static let disc: CGFloat = 32
  static let hitArea: CGFloat = 44
  static let fieldGap: CGFloat = 10
  static let actionGap: CGFloat = 8
  static let lineHeight: CGFloat = 24
  static let maxLines: CGFloat = 5
  static let sideAtRest: CGFloat = 30
  static let sideWithKeyboard: CGFloat = 6
  static let bottomWithKeyboard: CGFloat = 6
  static let tile: CGFloat = 56
  static let tileRadius: CGFloat = 12
  static let tileGap: CGFloat = 8
  static let removeDisc: CGFloat = 20
  static let retryDisc: CGFloat = 28
  static let stripWidth: CGFloat = 48
  static let stripHeight: CGFloat = 20
  /// Inner corners follow the pill: 24 minus the 8 it pads.
  static var innerRadius: CGFloat { radius - inset }
}

/// Composer motion. Durations marked paced run through speed B (x1.4); keyboard and glyph timings are literal.
enum ComposerMotion {
  /// Design-spec 3.1: a spring slowed by 1.4 at the same damping ratio, damped x1.08, never past critical.
  static func paced(stiffness: Double, damping: Double) -> Animation {
    let k = stiffness / 1.96
    return .interpolatingSpring(stiffness: k, damping: max(2 * k.squareRoot(), damping / 1.4 * 1.08))
  }

  /// The field growing a line and the tray opening: the settle spring, paced.
  static let grow = paced(stiffness: 380, damping: 34)
  /// Send popping out of the pill, the mic stepping aside, glyph swaps: 200ms on the out curve.
  static let pop = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.2)
  /// The pill's side margins riding the keyboard: iOS keyboard spring 555/47.
  static let keyboard = Animation.interpolatingSpring(stiffness: 555, damping: 47)
  static let pressIn = Animation.easeOut(duration: 0.14)
  static let pressOut = Animation.timingCurve(0.28, 1.4, 0.36, 1, duration: 0.2)
  /// Tiles arrive from 8 below over 0.2s, paced, on curve B.
  static let tileIn = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28)
  /// Progress rings and notices fading.
  static let fade = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.16)
  static let reduced = Animation.easeOut(duration: 0.16)
  /// + turning into x while dictating: a pop on an axis nothing waits on, spring 500/18 at mass 0.6.
  static let morph = Animation.interpolatingSpring(mass: 0.6, stiffness: 500, damping: 18)
  /// The attach panel: opens like a menu (250ms on the out curve), closes in 150ms.
  static let panelOpen = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  static let panelClose = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.15)
  /// A press on + or the voice key held this long becomes a hold.
  static let holdMs = 300
  /// Sliding left this far while holding the voice key cancels the message.
  static let talkCancel: CGFloat = 80
}

/// The press every composer control shares: scale 0.9 in 140ms, back on the release curve. Reduced motion dims instead.
struct ComposerPressStyle: ButtonStyle {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.isEnabled) private var isEnabled

  func makeBody(configuration: Configuration) -> some View {
    let pressed = configuration.isPressed && isEnabled
    configuration.label
      .contentShape(Circle().inset(by: -(ComposerMetric.hitArea - ComposerMetric.disc) / 2))
      .scaleEffect(pressed && !reduceMotion ? 0.9 : 1)
      .opacity(pressed && reduceMotion ? 0.6 : 1)
      .animation(pressed ? ComposerMotion.pressIn : ComposerMotion.pressOut, value: pressed)
  }
}
