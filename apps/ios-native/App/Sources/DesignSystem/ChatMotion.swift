import SwiftUI

/// Chat screen motion from design-spec section 3.1 (speed B already applied where the spec says paced).
enum ChatMotion {
  /// Sent bubble: opacity 0 to 1, scale 0.9 to 1, rise 16pt from its bottom trailing corner; the column follows.
  static let send = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28)
  static let sendRise: CGFloat = 16
  static let sendScale: CGFloat = 0.9
  /// The glide that brings a sent message to the top of the screen: the main move of a translate, 420ms on the
  /// default out curve.
  static let pinGlide = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.42)
  /// Reply bubble: grows from 0.94 at its top leading corner on spring 420/32 paced (k214.3 c29.3, about 635ms).
  static let reply = Animation.interpolatingSpring(mass: 1, stiffness: 214.3, damping: 29.3)
  static let replyScale: CGFloat = 0.94
  /// Working line: mascot in 476ms from 15% below, label rises 3pt over 448ms after 112ms, exit 280ms to 0.97.
  static let lineMascotIn = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.476)
  static let lineLabelIn = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.448).delay(0.112)
  static let lineExit = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28)
  /// Working line word swap: blur 0 to 4pt crossfade with a width tween, unpaced.
  static let wordSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.88)
  static let wordBlur: CGFloat = 4
  /// Shimmer sweep across the working line label: 2.2s, in 60 steps, forever.
  static let shimmerPeriod: Double = 2.2
  static let shimmerSteps: Double = 60
  /// Jump to latest: enters over 150ms from 6pt below, the scroll glides over 250ms.
  static let jumpIn = Animation.timingCurve(0.2, 0, 0, 1, duration: 0.15)
  static let jumpRise: CGFloat = 6
  static let jumpGlide = Animation.timingCurve(0.1992, 0.0106, 0.2792, 0.9103, duration: 0.25)
  /// "Sending…" shows once a send has waited this long.
  static let sendingAfter: Duration = .milliseconds(1200)
  /// Swipe to reply (swipe-reply.ts): arm points, cap, release spring k700 c50.
  static let replyArmIncoming: CGFloat = 45
  static let replyArmOutgoing: CGFloat = 60
  static let replyMax: CGFloat = 180
  /// The action row under a landed reply: fades in and settles 4pt over 250ms, 120ms after the reply lands.
  static let actionsIn = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25).delay(0.12)
  /// The header's status line swapping its words: blur crossfade, 250ms.
  static let statusSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  /// The call bar and the composer trading places: 250ms on the out curve.
  static let callSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  static let replyRelease = Animation.interpolatingSpring(mass: 1, stiffness: 700, damping: 50)
}
