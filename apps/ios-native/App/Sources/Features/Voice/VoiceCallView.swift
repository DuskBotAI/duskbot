import DuskKit
import SwiftUI
import UIKit

extension View {
  /// Presents a full-screen voice call with the bot whose id is in `botId`; hanging up sets it back to nil.
  func voiceCall(botId: Binding<String?>) -> some View {
    modifier(VoiceCallPresenter(botId: botId))
  }
}

private struct VoiceCallPresenter: ViewModifier {
  @Environment(DuskSession.self) private var session
  @Binding var botId: String?

  func body(content: Content) -> some View {
    content.fullScreenCover(isPresented: Binding(get: { botId != nil }, set: { if !$0 { botId = nil } })) {
      if let botId {
        VoiceCallView(call: VoiceCall(session: session, botId: botId, script: VoiceCallLaunch.script))
      }
    }
  }
}

/// The call screen: the bot's name and what the call is doing, the tape of turns running into the bot's avatar, what
/// was heard or is being said, and the glass call keys.
struct VoiceCallView: View {
  @State private var call: VoiceCall
  @State private var arrived = false
  @Environment(\.dismiss) private var dismiss
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.openURL) private var openURL

  init(call: VoiceCall) {
    _call = State(initialValue: call)
  }

  private static let ease = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.25)

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      header
        .arrival(arrived, beat: 0, reduceMotion: reduceMotion)
      Spacer(minLength: CallMetric.stageGap)
      CallStage(tape: call.tape, bot: call.bot, live: call.isLive, size: CallMetric.avatar)
        .arrival(arrived, beat: 1, reduceMotion: reduceMotion)
      words
        .padding(.top, CallMetric.wordsGap)
        .arrival(arrived, beat: 1, reduceMotion: reduceMotion)
      Spacer(minLength: CallMetric.inset)
      keys
        .arrival(arrived, beat: 2, reduceMotion: reduceMotion)
    }
    .padding(.horizontal, CallMetric.inset)
    .padding(.top, 12)
    .padding(.bottom, 8)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(DuskColor.app.ignoresSafeArea())
    .task {
      arrived = true
      await call.start()
    }
    .onDisappear { call.hangUp() }
    .sensoryFeedback(.start, trigger: call.connects)
    .sensoryFeedback(.stop, trigger: call.ends)
    .onChange(of: call.phase) { _, phase in
      if phase == .ended {
        dismiss()
      } else {
        AccessibilityNotification.Announcement(call.status).post()
      }
    }
    .onChange(of: call.muted) { AccessibilityNotification.Announcement(call.status).post() }
  }

  // MARK: parts

  private var header: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(call.name)
        .font(DuskFont.headline)
        .tracking(-0.65)
        .foregroundStyle(DuskColor.ink)
        .lineLimit(1)
      Text(call.status)
        .font(DuskFont.geist(17))
        .foregroundStyle(DuskColor.inkSecondary)
        .id(call.status)
        .transition(reduceMotion ? AnyTransition.opacity : AnyTransition(.blurReplace))
    }
    .animation(Self.ease, value: call.status)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(.isHeader)
  }

  @ViewBuilder
  private var words: some View {
    Group {
      switch call.phase {
      case .failed(let problem):
        CallProblemCard(copy: .init(problem, name: call.name)) { act(on: problem) }
      case .paused:
        CallProblemCard(copy: .paused) { Task { await call.retry() } }
      default:
        let speaking = call.phase == .speaking && !call.caption.isEmpty
        let line = speaking ? call.caption : call.heard
        Text(line)
          .font(DuskFont.bubble)
          .lineSpacing(4)
          .foregroundStyle(speaking ? DuskColor.ink : DuskColor.inkSecondary)
          .lineLimit(4)
          .truncationMode(.head)
          .id(line.isEmpty ? "empty" : (speaking ? "bot" : "you"))
          .transition(.opacity)
          .accessibilityLabel(speaking ? "\(call.name): \(line)" : line)
      }
    }
    .frame(maxWidth: .infinity, minHeight: CallMetric.wordsHeight, alignment: .topLeading)
    .animation(Self.ease, value: call.phase)
  }

  private var keys: some View {
    GlassEffectContainer(spacing: CallMetric.keyGap) {
      HStack(spacing: CallMetric.keyGap) {
        CallKey(symbol: call.muted ? "mic.slash.fill" : "mic.fill", label: call.muted ? "Unmute" : "Mute", on: call.muted) {
          call.toggleMute()
        }
        CallKey(symbol: call.speakerOn ? "speaker.wave.2.fill" : "speaker.fill", label: "Speaker", on: call.speakerOn) {
          call.toggleSpeaker()
        }
        .accessibilityAddTraits(call.speakerOn ? .isSelected : [])
        Spacer(minLength: 0)
        Button {
          call.hangUp()
        } label: {
          Image(systemName: "phone.down.fill")
            .font(.system(size: CallMetric.hangUpGlyph, weight: .semibold))
            .foregroundStyle(DuskColor.onFill)
            .frame(width: CallMetric.key * 1.5, height: CallMetric.key)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.tint(DuskColor.danger).interactive(), in: .capsule)
        .accessibilityLabel("Hang up on \(call.name)")
      }
    }
    .disabled(call.phase == .ended)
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

/// The bot's face for the call: its picture when the place has one, else its colour with its initial.
struct CallAvatar: View {
  let bot: WireBot?
  let size: CGFloat

  var body: some View {
    Circle()
      .fill(DuskColor.identity(bot?.color))
      .overlay {
        Text(String((bot?.name ?? "d").prefix(1)).uppercased())
          .font(DuskFont.geist(size * 0.42, .medium))
          .foregroundStyle(DuskColor.onFill)
      }
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

/// A round glass call key; on is a filled ink disc.
private struct CallKey: View {
  let symbol: String
  let label: String
  let on: Bool
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: symbol)
        .font(.system(size: CallMetric.keyGlyph, weight: .semibold))
        .contentTransition(.symbolEffect(.replace))
        .foregroundStyle(on ? DuskColor.app : DuskColor.ink)
        .frame(width: CallMetric.key, height: CallMetric.key)
        .contentShape(.circle)
    }
    .buttonStyle(.plain)
    .glassEffect(on ? .regular.tint(DuskColor.ink).interactive() : .regular.interactive(), in: .circle)
    .accessibilityLabel(label)
  }
}

/// A call problem: what happened, one plain sentence, one fix.
private struct CallProblemCard: View {
  struct Copy {
    var title: String
    var body: String
    var fix: String

    static let paused = Copy(title: "Call paused", body: "Another call or app took the microphone.", fix: "Resume")

    init(title: String, body: String, fix: String) {
      self.title = title
      self.body = body
      self.fix = fix
    }

    init(_ problem: VoiceCall.Problem, name: String) {
      switch problem {
      case .microphoneOff:
        self.init(title: "Microphone is off", body: "Microphone access is off for dusk bot.", fix: "Open Settings")
      case .noMicrophone:
        self.init(title: "No microphone found", body: "Connect a headset, or try again without one.", fix: "Try again")
      case .microphoneFailed:
        self.init(title: "The microphone couldn't start", body: "Another app may be using it.", fix: "Try again")
      case .speechOff:
        self.init(title: "Speech recognition is off", body: "dusk bot needs it to turn what you say into text.", fix: "Open Settings")
      case .notConnected:
        self.init(title: "Can't reach your bots", body: "Check your connection, then call \(name) again.", fix: "Try again")
      }
    }
  }

  let copy: Copy
  let fix: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(copy.title)
        .font(DuskFont.title)
        .foregroundStyle(DuskColor.ink)
      Text(copy.body)
        .font(DuskFont.rowPreview)
        .foregroundStyle(DuskColor.inkSecondary)
      Button(action: fix) {
        Text(copy.fix)
          .font(DuskFont.button)
          .foregroundStyle(DuskColor.ink)
          .padding(.horizontal, CallMetric.inset)
          .frame(minHeight: 52)
          .background(DuskColor.ink.opacity(0.05), in: .capsule)
      }
      .buttonStyle(CallPressStyle())
      .padding(.top, 14)
    }
    .accessibilityElement(children: .contain)
  }
}

private struct CallPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.16), value: configuration.isPressed)
  }
}

/// The call screen's sizes. The avatar is twice the home row's; the tape is as tall as the avatar, so the loudest
/// bar stands as tall as the bot's face.
enum CallMetric {
  static let avatar: CGFloat = DuskMetric.avatar * 2
  static let inset: CGFloat = 24
  static let stageGap: CGFloat = 32
  static let wordsGap: CGFloat = 28
  /// Four lines of 17/24 text, so the keys never move when a caption appears.
  static let wordsHeight: CGFloat = 104
  static let tapeToAvatar: CGFloat = 14
  static let key: CGFloat = 64
  static let keyGap: CGFloat = 16
  static let keyGlyph: CGFloat = 22
  static let hangUpGlyph: CGFloat = 24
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

private extension View {
  /// Arrival in beats: fade and rise 8pt over 400ms, 60ms apart; reduced motion keeps the fade.
  func arrival(_ arrived: Bool, beat: Int, reduceMotion: Bool) -> some View {
    opacity(arrived ? 1 : 0)
      .offset(y: arrived || reduceMotion ? 0 : 8)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.4).delay(Double(beat) * 0.06), value: arrived)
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
