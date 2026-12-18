import SwiftUI

/// Chat screen motion from design-spec section 3.1, at native speed.
enum ChatMotion {
  /// A send, as Telegram moves it: the column's lift and the sent bubble's vertical ride share one 400ms curve, so they
  /// add up to one path; the bubble's x settles sooner on an out curve. The fill forms round the words in 140ms, from the tap.
  static let sendY = Animation.timingCurve(0.1992, 0.0106, 0.2792, 0.9103, duration: 0.4)
  static let sendDuration: Double = 0.4
  /// The sent bubble grows into its place over the ride, from its trailing bottom corner.
  static let sendGrowFrom: CGFloat = 0.96
  static let sendYCurve = UnitCurve.bezier(startControlPoint: UnitPoint(x: 0.1992, y: 0.0106), endControlPoint: UnitPoint(x: 0.2792, y: 0.9103))
  /// x still settles before y, so the path arcs, but it leaves the field gently instead of with Telegram's lurch.
  static let sendXCurve = UnitCurve.bezier(startControlPoint: UnitPoint(x: 0.33, y: 0.6), endControlPoint: UnitPoint(x: 0.25, y: 1))
  static let sendBloom: Double = 0.14
  /// The glide that brings a sent message to the top of the screen: the main move of a translate, 420ms on the
  /// default out curve.
  static let pinGlide = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.42)
  /// The column gliding up to show a reply (or the working line coming back), and the reply's fade in as it comes.
  static let replyGlide = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.5)
  static let replyFade = Animation.easeOut(duration: 0.4).delay(0.06)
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
  /// How far a leftward pull slides the transcript to show message times; past it the pull rubber-bands.
  static let timeReveal: CGFloat = 64
  /// The header's status line swapping its words: blur crossfade, 250ms.
  static let statusSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  /// The call bar and the composer trading places: 250ms on the out curve.
  static let callSwap = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)
  static let replyRelease = Animation.interpolatingSpring(mass: 1, stiffness: 700, damping: 50)
}
