import SwiftUI

/// Chat screen motion from design-spec section 3.1, at native speed.
enum ChatMotion {
  /// A landed reply fades in as the column rises to show it.
  static let replyFade = Animation.easeOut(duration: 0.4).delay(0.06)
  /// After a reply lands the line stays away this long; a turn still working then brings it back (LINE_BACK_AFTER_REPLY_MS).
  static let lineBackAfterReply: Duration = .milliseconds(1500)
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
  /// How far a leftward pull slides the transcript to show message times; past it the pull rubber-bands.
  static let timeReveal: CGFloat = 64
  /// The header's status line swapping its words: blur crossfade, 250ms.
  static let statusSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  /// The call bar and the composer trading places: 250ms on the out curve.
  static let callSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  static let replyRelease = Animation.interpolatingSpring(mass: 1, stiffness: 700, damping: 50)
}
