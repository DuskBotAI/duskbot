import DuskKit
import SwiftUI
import UIKit

/// A call inside the chat (protocol.md 2.14). The bar takes the composer's place; what the person says goes into the
/// transcript as their message and the bot's reply streams in above as text while it is spoken, so the call reads as
/// the chat it is. The bar holds the tape running into the bot's face, what the call is doing, and mute, speaker and
/// hang up.
struct ChatCallBar: View {
  let call: VoiceCall
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.openURL) private var openURL
  @Namespace private var glass

  private static let ease = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)

  /// A problem or a pause has no tape to show, so its words get the room.
  private var stalled: Bool {
    switch call.phase {
    case .failed, .paused: true
    default: false
    }
  }

  var body: some View {
    GlassEffectContainer(spacing: 8) {
      HStack(spacing: 8) {
        HStack(spacing: 10) {
          CallStage(tape: call.tape, bot: call.bot, live: call.isLive, size: CallMetric.barAvatar)
            .frame(width: stalled ? CallMetric.barAvatar + 4 : CallMetric.barStage, alignment: .trailing)
            .clipped()
          words
            .frame(maxWidth: .infinity, alignment: .leading)
          CallKey(symbol: call.muted ? "mic.slash.fill" : "mic.fill", label: call.muted ? "Unmute" : "Mute", on: call.muted,
                  size: DuskMetric.touch) {
            call.toggleMute()
          }
          CallKey(symbol: call.speakerOn ? "speaker.wave.2.fill" : "speaker.fill", label: "Speaker", on: call.speakerOn,
                  size: DuskMetric.touch) {
            call.toggleSpeaker()
          }
          .accessibilityAddTraits(call.speakerOn ? .isSelected : [])
        }
        .padding(.leading, 12)
        .padding(.trailing, 6)
        .frame(minHeight: CallMetric.barHeight)
        .glassEffect(.regular, in: .capsule)
        .glassEffectID("call", in: glass)
        Button {
          call.hangUp()
        } label: {
          Image(systemName: "phone.down.fill")
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(DuskColor.onFill)
            .frame(width: CallMetric.barHangUp, height: CallMetric.barHeight)
            .contentShape(.capsule)
        }
        .buttonStyle(CallPressStyle())
        .glassEffect(.regular.tint(DuskColor.danger).interactive(), in: .capsule)
        .glassEffectID("hangUp", in: glass)
        .accessibilityLabel("Hang up on \(call.name)")
      }
    }
    .padding(.horizontal, CallMetric.barSide)
    .disabled(call.phase == .ended)
    .sensoryFeedback(.start, trigger: call.connects)
    .sensoryFeedback(.stop, trigger: call.ends)
    .onChange(of: call.phase) { _, phase in
      if phase != .ended { AccessibilityNotification.Announcement(call.status).post() }
    }
    .onChange(of: call.muted) { AccessibilityNotification.Announcement(call.status).post() }
  }

  /// What the call is doing, and under it what is being heard; a problem says what happened and offers its fix.
  @ViewBuilder private var words: some View {
    switch call.phase {
    case .failed(let problem):
      let copy = CallProblem(problem, name: call.name)
      problemLine(copy.title, fix: copy.fix) { act(on: problem) }
    case .paused:
      problemLine(CallProblem.paused.title, fix: CallProblem.paused.fix) { Task { await call.retry() } }
    default:
      VStack(alignment: .leading, spacing: 1) {
        Text(call.status)
          .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink)
          .lineLimit(call.heard.isEmpty || call.phase == .thinking || call.phase == .speaking ? 2 : 1)
          .id(call.status)
          .transition(reduceMotion ? AnyTransition.opacity : AnyTransition(.blurReplace))
        if !call.heard.isEmpty, call.phase == .hearing || call.phase == .listening {
          Text(call.heard)
            .font(DuskFont.geist(13, relativeTo: .footnote))
            .foregroundStyle(DuskColor.inkSecondary)
            .lineLimit(1)
            .truncationMode(.head)
            .transition(.opacity)
        }
      }
      .animation(Self.ease, value: call.status)
      .animation(Self.ease, value: call.heard.isEmpty)
      .accessibilityElement(children: .combine)
    }
  }

  private func problemLine(_ title: String, fix: String, action: @escaping () -> Void) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title)
        .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.ink)
        .lineLimit(2)
        .fixedSize(horizontal: false, vertical: true)
      Button(action: action) {
        Text(fix)
          .padding(.vertical, 14)
          .contentShape(.rect)
          .padding(.vertical, -14)
      }
      .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
      .foregroundStyle(DuskColor.ink)
      .buttonStyle(CallPressStyle())
    }
    .dynamicTypeSize(...DynamicTypeSize.xLarge)
    .accessibilityElement(children: .contain)
  }

  private func act(on problem: VoiceCall.Problem) {
    switch problem {
    case .microphoneOff, .speechOff:
      if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
    default:
      Task { await call.retry() }
    }
  }
}

/// The tape and the avatar at its head, advanced together once per frame. The avatar bounces with the bot's voice
/// and leans in while the person talks.
private struct CallStage: View {
  let tape: CallTape
  let bot: WireBot?
  let live: Bool
  let size: CGFloat
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let botColor = CallColor.voice(bot?.color)
    TimelineView(.animation(minimumInterval: nil, paused: !live)) { timeline in
      let _ = tape.advance(to: timeline.date.timeIntervalSinceReferenceDate)
      let bob = reduceMotion ? 0 : CGFloat(tape.bob)
      let tilt = reduceMotion ? 0 : CGFloat(tape.tilt)
      HStack(spacing: CallMetric.tapeToAvatar) {
        CallTapeView(tape: tape, botColor: botColor, height: size, now: timeline.date.timeIntervalSinceReferenceDate)
        CallAvatar(bot: bot, size: size)
          .scaleEffect(x: 1 + bob * 0.05, y: 1 - bob * 0.035, anchor: .bottom)
          .rotationEffect(.degrees(-7 * tilt), anchor: .bottom)
          .offset(y: -bob * 3.2 * size / 40)
      }
    }
    .frame(height: size)
  }
}

/// The bot's face for the call: its own mascot at rest, as the chat draws it.
struct CallAvatar: View {
  let bot: WireBot?
  let size: CGFloat

  var body: some View {
    ChatAvatar(look: ChatBotLook(bot: bot), size: size)
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

/// A round call key on the bar's glass; on is a filled ink disc.
private struct CallKey: View {
  let symbol: String
  let label: String
  let on: Bool
  var size: CGFloat = CallMetric.key
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: symbol)
        .font(.system(size: size * 0.36, weight: .semibold))
        .contentTransition(.symbolEffect(.replace))
        .foregroundStyle(on ? DuskColor.app : DuskColor.ink)
        .frame(width: size, height: size)
        .background { Circle().fill(DuskColor.ink).opacity(on ? 1 : 0) }
        .contentShape(.circle)
    }
    .buttonStyle(CallPressStyle())
    .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.15), value: on)
    .accessibilityLabel(label)
  }
}

/// A call problem: what happened and its one fix.
struct CallProblem {
  var title: String
  var fix: String

  static let paused = CallProblem(title: "Call paused", fix: "Resume")

  init(title: String, fix: String) {
    self.title = title
    self.fix = fix
  }

  init(_ problem: VoiceCall.Problem, name: String) {
    switch problem {
    case .microphoneOff: self.init(title: "Microphone is off", fix: "Open Settings")
    case .noMicrophone: self.init(title: "No microphone found", fix: "Try again")
    case .microphoneFailed: self.init(title: "Microphone didn't start", fix: "Try again")
    case .speechOff: self.init(title: "Speech recognition is off", fix: "Open Settings")
    case .notConnected: self.init(title: "Can't reach \(name)", fix: "Try again")
    }
  }
}

private struct CallPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.16), value: configuration.isPressed)
  }
}

/// The call bar's sizes: as tall as the composer with its keys, the tape as wide as two avatars.
enum CallMetric {
  static let key: CGFloat = 64
  static let barHeight: CGFloat = 56
  static let barAvatar: CGFloat = 32
  static let barStage: CGFloat = 76
  static let barHangUp: CGFloat = 56
  static let barSide: CGFloat = 16
  static let tapeToAvatar: CGFloat = 8
}

enum CallColor {
  /// The bot's voice on the tape: its identity colour; silver and chrome bots use their mascot ink, so the bot never
  /// reads as the person.
  static func voice(_ color: String?) -> Color {
    switch color?.lowercased() {
    case "silver": Color(UIColor(hex: 0xA3AAB3))
    case "chrome", nil: Color(UIColor(hex: 0xB3BAC4))
    default: DuskColor.identity(color)
    }
  }
}

/// Debug launch arguments for simulator runs: `-duskVoiceCall <bot name>` opens a call with that bot at launch, and
/// `-duskVoiceSay <line>` stands in for the microphone with that line (the reply is real and spoken silently).
enum VoiceCallLaunch {
  static var botName: String? {
    #if DEBUG
    UserDefaults.standard.string(forKey: "duskVoiceCall")
    #else
    nil
    #endif
  }

  static var script: CallScript? {
    #if DEBUG
    UserDefaults.standard.string(forKey: "duskVoiceSay").map { CallScript(line: $0) }
    #else
    nil
    #endif
  }
}
