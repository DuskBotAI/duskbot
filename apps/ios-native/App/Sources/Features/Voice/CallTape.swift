import SwiftUI

/// Who held the floor for one slice of the call.
enum CallVoice: UInt8 {
  case none
  case person
  case bot
}

/// The call's history as a strip of level bars: a new bar every `step`, painted by who was talking, so the screen shows
/// the conversation taking turns. Read once per display frame; nothing here is observed by SwiftUI.
@MainActor
final class CallTape {
  struct Bar {
    var level: Float
    var voice: CallVoice
  }

  static let step: TimeInterval = 0.072
  static let capacity = 72

  /// Raw level (0 to 1) and who it belongs to, sampled each frame.
  var source: () -> (level: Float, voice: CallVoice) = { (0, .none) }

  private(set) var bars: [Bar] = Array(repeating: Bar(level: 0, voice: .none), count: CallTape.capacity)
  /// How far the newest bar has travelled into its step, 0 to 1.
  private(set) var fraction: Double = 0
  /// Envelope-followed level of whoever talks now.
  private(set) var level: Float = 0
  /// 0 = the person, 1 = the bot, eased.
  private(set) var botMix: Float = 0
  /// The avatar's motion inputs: a bounce on the bot's loudness and a lean while the person talks.
  private(set) var bob: Float = 0
  private(set) var tilt: Float = 0

  private var last: TimeInterval?
  private var sinceStep: TimeInterval = 0
  private var voice: CallVoice = .none

  /// Advances to `now` (seconds).
  func advance(to now: TimeInterval) {
    let dt = min(0.064, last.map { now - $0 } ?? 0.016)
    last = now
    let (raw, who) = source()
    level = Self.follow(level, min(1, raw), dt)
    voice = level > 0.03 ? who : .none
    if who != .none { botMix = Self.ease(botMix, who == .bot ? 1 : 0, dt, 0.11) }
    bob = Self.ease(bob, who == .bot ? level : 0, dt, 0.045)
    tilt = Self.ease(tilt, who == .person && level > 0.3 ? 1 : 0, dt, 0.16)
    sinceStep += dt
    while sinceStep >= Self.step {
      sinceStep -= Self.step
      bars.removeFirst()
      bars.append(Bar(level: level, voice: voice))
    }
    bars[bars.count - 1] = Bar(level: max(bars[bars.count - 1].level, level), voice: voice == .none ? bars[bars.count - 1].voice : voice)
    fraction = sinceStep / Self.step
  }

  /// Hang up: every bar settles back to a dot.
  func flatten() {
    bars = bars.map { Bar(level: 0, voice: $0.voice) }
    level = 0
    bob = 0
    tilt = 0
  }

  /// An envelope follower: 40 ms attack, 180 ms release, the same at any frame rate.
  static func follow(_ current: Float, _ target: Float, _ dt: TimeInterval) -> Float {
    let tau = target > current ? 0.04 : 0.18
    return current + (target - current) * Float(1 - exp(-max(0, dt) / tau))
  }

  static func ease(_ current: Float, _ target: Float, _ dt: TimeInterval, _ seconds: TimeInterval) -> Float {
    current + (target - current) * Float(1 - exp(-max(0, dt) / seconds))
  }
}

/// The tape drawn: bars travel left into the avatar at the right end, older ones fading out at the left edge. Silence
/// is a row of dots that breathe. The caller advances the tape each frame and passes the frame time.
struct CallTapeView: View {
  let tape: CallTape
  let botColor: Color
  let height: CGFloat
  let now: TimeInterval
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  static let bar: CGFloat = 4
  static let gap: CGFloat = 4

  var body: some View {
    Canvas { context, size in
      draw(in: &context, size: size, now: now)
    }
    .frame(height: height)
    .mask {
      LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.28)], startPoint: .leading, endPoint: .trailing)
    }
    .accessibilityHidden(true)
  }

  private func draw(in context: inout GraphicsContext, size: CGSize, now: TimeInterval) {
    let pitch = Self.bar + Self.gap
    let ink = DuskColor.ink
    let idle = DuskColor.ink.opacity(0.32)
    let bot = botColor
    let travel = reduceMotion ? 0 : CGFloat(tape.fraction) * pitch
    let count = tape.bars.count
    for index in 0..<count {
      let bar = tape.bars[count - 1 - index]
      let x = size.width - Self.bar - CGFloat(index) * pitch - travel
      if x < -Self.bar { break }
      let breath = reduceMotion ? 0 : 1.6 * (0.5 + 0.5 * sin(now / 3.2 * .pi * 2 - Double(index) * 0.32))
      let rest = Self.bar + CGFloat(bar.level < 0.03 ? breath : 0)
      let h = max(rest, Self.bar + CGFloat(bar.level) * (size.height - Self.bar))
      let rect = CGRect(x: x, y: (size.height - h) / 2, width: Self.bar, height: h)
      let shading: GraphicsContext.Shading
      switch bar.voice {
      case .bot where bar.level >= 0.03: shading = .color(bot)
      case .person where bar.level >= 0.03: shading = .color(ink)
      default: shading = .color(idle)
      }
      context.fill(Path(roundedRect: rect, cornerRadius: Self.bar / 2), with: shading)
    }
  }
}
