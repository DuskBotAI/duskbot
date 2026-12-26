import DuskKit
import SwiftUI

/// Who held the floor for one tick of the dial.
enum DialVoice: UInt8 {
  case none
  case person
  case bot
}

/// The phone call's tape bent into a watch's minute track: a write head walks round the dial once every few seconds
/// and paints the tick under it with whoever is talking (the person in ink, the bot in its colour), so the dial shows
/// the conversation taking turns. While the bot works, a short lit run of ticks circles. Read once per frame.
@MainActor
final class DialTape {
  struct Tick {
    var level: Float = 0
    var voice: DialVoice = .none
    var at: TimeInterval = -.infinity
  }

  static let count = 60
  static let step: TimeInterval = 0.07

  private(set) var ticks = Array(repeating: Tick(), count: DialTape.count)
  private(set) var head = 0
  private(set) var level: Float = 0
  /// 0 to 1, the bounce the mascot takes from the bot's voice, and its lean while the person talks.
  private(set) var bob: Float = 0
  private(set) var lean: Float = 0
  private var last: TimeInterval?
  private var since: TimeInterval = 0

  func advance(to now: TimeInterval, raw: Float, voice: DialVoice) {
    let dt = min(0.064, last.map { now - $0 } ?? 0.016)
    last = now
    level = WatchVoiceActivity.follow(level, min(1, raw), dt)
    bob = Self.ease(bob, voice == .bot ? level : 0, dt, 0.045)
    lean = Self.ease(lean, voice == .person && level > 0.25 ? 1 : 0, dt, 0.16)
    since += dt
    while since >= Self.step {
      since -= Self.step
      head = (head + 1) % Self.count
      ticks[head] = Tick(level: level, voice: level > 0.03 ? voice : .none, at: now)
    }
    if level > ticks[head].level { ticks[head].level = level }
  }

  static func ease(_ current: Float, _ target: Float, _ dt: TimeInterval, _ seconds: TimeInterval) -> Float {
    current + (target - current) * Float(1 - exp(-max(0, dt) / seconds))
  }
}

/// What the dial is showing.
enum DialMode: Equatable {
  case rest
  case listening
  /// The bot is working: a lit run circles.
  case working
  case speaking
}

/// The bot's face in its dial. `size` is the dial's diameter; the dial is drawn, never scaled, so its ticks stay crisp
/// when it shrinks into the corner.
struct WatchDial: View {
  let bot: WireBot?
  let mode: DialMode
  let size: CGFloat
  let level: () -> Float
  let tape: DialTape
  var face: WatchFace = .rest
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.isLuminanceReduced) private var dimmed

  var body: some View {
    let live = mode != .rest && !dimmed
    // the working run moves one tick at a time, so it needs no more frames than ticks
    TimelineView(.animation(minimumInterval: mode == .working ? DialTape.step : 1.0 / 30, paused: !live)) { timeline in
      let now = timeline.date.timeIntervalSinceReferenceDate
      let voice: DialVoice = switch mode {
      case .listening: .person
      case .speaking: .bot
      default: .none
      }
      let _ = live ? tape.advance(to: now, raw: level(), voice: voice) : ()
      let bob = reduceMotion ? 0 : CGFloat(tape.bob)
      let lean = reduceMotion ? 0 : CGFloat(tape.lean)
      ZStack {
        Canvas { context, canvas in
          draw(in: &context, size: canvas, now: now)
        }
        WatchMascot(body: bot?.raw["mascotBody"]?.stringValue, color: bot?.color, faceColor: bot?.raw["mascotFaceColor"]?.stringValue,
                    face: face, size: size * 0.42, gaze: mode == .working ? (1, -1) : (0, 0))
          .scaleEffect(x: 1 + bob * 0.06, y: 1 - bob * 0.04, anchor: .bottom)
          .rotationEffect(.degrees(-6 * lean), anchor: .bottom)
          .offset(y: -bob * 2.5 * size / 100)
      }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }

  private func draw(in context: inout GraphicsContext, size canvas: CGSize, now: TimeInterval) {
    let center = CGPoint(x: canvas.width / 2, y: canvas.height / 2)
    let radius = canvas.width / 2
    let small = size < 70
    let width: CGFloat = small ? 1.5 : 2
    let rest: CGFloat = small ? 3 : 5
    let reach: CGFloat = small ? 4 : 9
    let botColor = WatchColor.mascot(bot?.color)
    let count = DialTape.count
    for index in 0..<count {
      let tick = tape.ticks[index]
      let angle = Double(index) / Double(count) * 2 * .pi - .pi / 2
      var length = rest
      var color = WatchColor.ink.opacity(0.22)
      switch mode {
      case .rest:
        break
      case .working:
        // reduced motion: the lit run stands still at the top
        let lead = reduceMotion ? 4 : Double(tape.head)
        let behind = (lead - Double(index) + Double(count)).truncatingRemainder(dividingBy: Double(count))
        if behind < 9 {
          let strength = 1 - behind / 9
          length = rest + reach * 0.35 * CGFloat(strength)
          color = botColor.opacity(0.25 + 0.75 * strength)
        }
      case .listening, .speaking:
        let age = now - tick.at
        let fade = max(0, 1 - age / (DialTape.step * Double(count)))
        if tick.voice != .none, fade > 0 {
          length = rest + reach * CGFloat(tick.level) * CGFloat(0.4 + 0.6 * fade)
          let ink = tick.voice == .bot ? botColor : WatchColor.ink
          color = ink.opacity(0.3 + 0.7 * fade)
        }
        if index == tape.head { color = (mode == .speaking ? botColor : WatchColor.ink) }
      }
      let outer = radius - 1
      let inner = outer - length
      var path = Path()
      path.move(to: CGPoint(x: center.x + cos(angle) * inner, y: center.y + sin(angle) * inner))
      path.addLine(to: CGPoint(x: center.x + cos(angle) * outer, y: center.y + sin(angle) * outer))
      context.stroke(path, with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round))
    }
  }
}
