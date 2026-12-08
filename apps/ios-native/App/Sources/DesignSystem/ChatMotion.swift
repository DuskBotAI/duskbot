import SwiftUI

/// Chat screen motion from design-spec section 3.1, at native speed.
enum ChatMotion {
  /// Sent bubble: opacity 0 to 1, scale 0.9 to 1, rise 16pt from its bottom trailing corner; the column follows.
  static let send = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28)
  static let sendRise: CGFloat = 16
  static let sendScale: CGFloat = 0.9
  /// The words' trip from the composer into their bubble: a 500ms spring with no bounce. The fill blooms over its first
  /// 120ms.
  static let sendFlight = Spring(duration: 0.5, bounce: 0)
  /// A bubble that has not come into view this long after the send is not flown to; the words fade out in place.
  static let sendFlightWait: TimeInterval = 0.6
  static let sendFlightFade: TimeInterval = 0.2
  static let sendFlightBloom: Double = 0.12
  /// The glide that brings a sent message to the top of the screen: the main move of a translate, 420ms on the
  /// default out curve.
  static let pinGlide = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.42)
  /// A landed reply takes the working line's place: a 12pt rise at full opacity, 240ms (desktop use-arrival-flow rowEnter).
  static let reply = Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.24)
  static let replyRise: CGFloat = 12
  /// The line's words come 1.8 to 2.6s after the send; the mascot shows alone until then (desktop STATUS_QUIET_MS).
  static let lineQuiet: ClosedRange<Double> = 1.8...2.6
  /// After a reply lands the line stays away this long; a turn still working then brings it back (LINE_BACK_AFTER_REPLY_MS).
  static let lineBackAfterReply: Duration = .milliseconds(1500)
  /// Working line: mascot in 340ms from 15% below, label rises 3pt over 320ms after 80ms, exit 200ms to 0.97.
  static let lineMascotIn = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.34)
  static let lineLabelIn = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.32).delay(0.08)
  static let lineExit = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.2)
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
  /// The header's status line swapping its words: blur crossfade, 250ms.
  static let statusSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  /// The call bar and the composer trading places: 250ms on the out curve.
  static let callSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  static let replyRelease = Animation.interpolatingSpring(mass: 1, stiffness: 700, damping: 50)
}
