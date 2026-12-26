import DuskKit
import SwiftUI

/// One bot on the wrist, voice first: the dial listens as soon as it opens, what was said goes out on its own, the
/// reply comes in large and is said aloud, then the dial listens again until you go quiet. Quick replies sit under the
/// reply; the corners keep the whole chat and the keyboard a thumb away; a question the bot asks takes the screen.
struct WatchTalkView: View {
  @Environment(DuskSession.self) private var session
  @Environment(WatchTalk.self) private var talk
  let botId: String
  @State private var tape = DialTape()
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  /// The height between the clock and the call keys, and what the caption takes of it.
  @State private var room: CGFloat = 116
  @State private var captionHeight: CGFloat = 16

  /// The large dial gives way so the caption under it stays clear of the call keys, on a small watch or with large text.
  private var largeDial: CGFloat { min(92, max(48, room - captionHeight - 18)) }

  private var bot: WireBot? { session.home.bot(botId) }
  private var name: String { bot?.name ?? "your bot" }

  /// The dial gives the screen to the words once there is a reply or a question to read.
  private var compact: Bool {
    switch talk.phase {
    case .replying, .asking, .failed: true
    default: !talk.reply.isEmpty || !talk.said.isEmpty
    }
  }

  /// A card with its own buttons (a problem's fix, an approval, a question's answers) sits where the call keys float,
  /// so they step aside until it clears.
  private var showsCardButtons: Bool {
    switch talk.phase {
    case .failed, .asking: true
    default: false
    }
  }

  /// Keys float under the words: the call's, or an approval's.
  private var keysBelow: Bool {
    if case .asking(let ask) = talk.phase { return ask.isPermission }
    return !showsCardButtons
  }

  private var mode: DialMode {
    if talk.isListening || talk.mic.isOn { return .listening }
    if talk.isSpeaking { return .speaking }
    switch talk.phase {
    case .sending, .waiting, .hearing: return .working
    case .replying: return session.chat.isWorking ? .working : .rest
    default: return .rest
    }
  }

  private var face: WatchFace {
    switch talk.phase {
    case .listening: .listening
    case .hearing, .sending, .waiting: .thinking
    case .replying: talk.isSpeaking ? .speaking : .happy
    case .asking: talk.mic.isOn ? .listening : .rest
    case .failed: .sad
    case .idle: .rest
    }
  }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        VStack(alignment: .leading, spacing: compact ? 4 : 8) {
          head
          content
            .id("content")
          if compact {
            WatchChatLink(botId: botId, name: name)
              .padding(.top, 4)
          }
        }
        .padding(.bottom, compact ? 16 : 0)
        .scenePadding(.horizontal)
        .animation(reduceMotion ? nil : WatchMotion.settle, value: compact)
        .animation(WatchMotion.state, value: talk.phase)
      }
      .onScrollGeometryChange(for: CGFloat.self) { $0.containerSize.height } action: { _, height in room = height }
      .mask { WatchKeysFade(shown: compact && keysBelow) }
      .safeAreaInset(edge: .bottom, spacing: 0) {
        if case .asking(let ask) = talk.phase, ask.isPermission { WatchApprovalKeys(ask: ask, bot: bot) }
      }
      .onChange(of: talk.said) { _, _ in
        withAnimation(reduceMotion ? nil : WatchMotion.move) { proxy.scrollTo("top", anchor: .top) }
      }
    }
    .navigationTitle(name)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        TextFieldLink(prompt: Text("Message \(name)")) {
          Image(systemName: "keyboard")
        } onSubmit: { text in
          Task { await talk.send(text) }
        }
        .hushesOnTap(talk)
        .accessibilityLabel("Type to \(name)")
      }
      ToolbarItemGroup(placement: .bottomBar) {
        WatchCallKeys.Mute()
        Spacer()
        WatchCallKeys.End(size: compact ? 34 : 44) {
          talk.end()
          WatchEntry.shared.path = []
        }
        Spacer()
        WatchCallKeys.Speaker()
      }
    }
    .toolbar(showsCardButtons ? .hidden : .visible, for: .bottomBar)
    .task(id: botId) {
      await talk.open(botId: botId, listen: true, script: WatchLaunch.takeSay())
    }
  }

  // MARK: head

  @ViewBuilder
  private var head: some View {
    let dialSize: CGFloat = compact ? 32 : largeDial
    HStack(spacing: 10) {
      Button {
        tapDial()
      } label: {
        WatchDial(bot: bot, mode: mode, size: dialSize, level: { talk.level }, tape: tape, face: face)
          .contentShape(.circle.inset(by: compact ? -6 : 0))
      }
      .buttonStyle(DialPress())
      .handGestureShortcut(.primaryAction)
      .accessibilityLabel(dialLabel)
      if compact {
        // one tight row while there is something to read: the state, and under it what the person said
        VStack(alignment: .leading, spacing: 0) {
          Text(caption)
            .foregroundStyle(captionTint)
            .lineLimit(talk.said.isEmpty ? 2 : 1)
            .minimumScaleFactor(0.8)
            .contentTransition(.opacity)
          if !talk.said.isEmpty {
            Text(talk.said)
              .hiddenWhenDimmed()
              .foregroundStyle(WatchColor.inkSecondary)
              .lineLimit(1)
              .transition(.opacity)
          }
        }
        .font(.footnote)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .frame(maxWidth: .infinity, alignment: compact ? .leading : .center)
    .id("top")
    if !compact {
      Text(caption)
        .font(.footnote)
        .foregroundStyle(captionTint)
        .lineLimit(2)
        .multilineTextAlignment(.center)
        .contentTransition(.opacity)
        .frame(maxWidth: .infinity)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { captionHeight = $0 }
        .padding(.top, 2)
      if !talk.said.isEmpty {
        Text(talk.said)
              .hiddenWhenDimmed()
          .font(.footnote)
          .foregroundStyle(WatchColor.inkSecondary)
          .lineLimit(3)
          .multilineTextAlignment(.center)
          .frame(maxWidth: .infinity)
          .transition(.opacity)
      }
    }
  }

  private var caption: String {
    if talk.mic.isOn { return talk.mic.heardSpeech ? "Listening" : "Listening to you" }
    switch talk.phase {
    case .idle: return talk.reply.isEmpty ? "Tap to talk to \(name)" : "Tap to answer"
    case .listening: return "Listening"
    case .hearing: return "Getting your words"
    case .sending: return "Sending"
    case .waiting: return StatusWords.line(for: session.chat.turn)?.text ?? "Thinking"
    case .replying:
      if talk.isSpeaking { return "Speaking" }
      return session.chat.isWorking ? (StatusWords.line(for: session.chat.turn)?.text ?? "Working") : name
    case .asking(let ask): return ask.approval?.canAllow == false ? "Review on your phone" : talk.unclear ? (ask.approval?.needsTap == true ? "Tap your answer" : "Say yes or no") : ask.isPermission ? "Needs your OK" : "Asks you"
    case .failed(let problem): return problem.title
    }
  }

  private var captionTint: Color {
    switch talk.phase {
    case .asking: WatchColor.warning
    case .failed: WatchColor.danger
    default: WatchColor.inkTertiary
    }
  }

  private var dialLabel: String {
    if talk.mic.isOn { return "Done talking" }
    if talk.isSpeaking { return "Stop and talk" }
    return "Talk to \(name)"
  }

  private func tapDial() {
    if talk.mic.isOn {
      talk.doneTalking()
    } else {
      Task { await talk.listen() }
    }
  }

  // MARK: content

  @ViewBuilder
  private var content: some View {
    switch talk.phase {
    case .asking(let ask):
      WatchAskCard(ask: ask)
    case .failed(let problem):
      WatchProblemCard(problem: problem, name: name)
    case .listening:
      if !talk.reply.isEmpty { reply }
    case .idle:
      if !talk.reply.isEmpty {
        reply
        WatchQuickReplies(name: name)
      }
    default:
      if !talk.reply.isEmpty {
        reply
        if talk.phase == .replying && !talk.isSpeaking && !session.chat.isWorking {
          WatchQuickReplies(name: name)
        }
      }
    }
  }

  @ViewBuilder private var reply: some View {
    if let pieces = WatchCardReply.pieces(saying: talk.reply, in: session.chat.visibleMessages) {
      WatchCardReply(pieces: pieces, fill: WatchColor.identity(bot?.color), large: true)
    } else {
      words
    }
  }

  private var words: some View {
    Text(Self.markdown(talk.reply))
      .hiddenWhenDimmed()
      .font(.body.weight(.medium))
      .foregroundStyle(WatchColor.ink)
      .frame(maxWidth: .infinity, alignment: .leading)
      .contentTransition(.opacity)
  }

  static func markdown(_ text: String) -> AttributedString {
    let cleaned = text.replacing(/```[a-zA-Z0-9]*\n?/, with: "")
    return (try? AttributedString(markdown: cleaned, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(cleaned)
  }
}

/// The whole conversation, under this turn.
private struct WatchChatLink: View {
  let botId: String
  let name: String

  var body: some View {
    NavigationLink {
      WatchChatView(botId: botId)
    } label: {
      Label("Chat", systemImage: "bubble.left.and.text.bubble.right")
        .font(.footnote)
        .foregroundStyle(WatchColor.inkSecondary)
        .frame(maxWidth: .infinity)
    }
    .buttonStyle(.plain)
    .padding(.vertical, 6)
    .accessibilityLabel("Chat with \(name)")
  }
}

extension WatchCallKeys {
  /// The microphone key: off keeps the call from listening until it is turned back on.
  struct Mute: View {
    @Environment(WatchTalk.self) private var talk

    var body: some View {
      Button {
        Task { await talk.toggleMute() }
      } label: {
        Image(systemName: talk.muted ? "mic.slash.fill" : "mic.fill")
          .contentTransition(.symbolEffect(.replace))
      }
      .accessibilityLabel(talk.muted ? "Unmute" : "Mute")
    }
  }

  /// Hangs up and goes back to the bots.
  struct End: View {
    /// Smaller while there is a reply to read; the tap area stays 44.
    let size: CGFloat
    let action: () -> Void

    var body: some View {
      Button(action: action) {
        Image(systemName: "phone.down.fill")
          .font(.system(size: 17, weight: .semibold))
          .foregroundStyle(WatchColor.onFill)
          .frame(width: size, height: size)
          .background(WatchColor.danger, in: .circle)
          .contentShape(.circle.inset(by: (size - 44) / 2))
      }
      .buttonStyle(DialPress())
      .accessibilityLabel("End")
    }
  }

  /// Replies said aloud, or only shown.
  struct Speaker: View {
    @Environment(WatchTalk.self) private var talk

    var body: some View {
      Button {
        talk.speakAloud.toggle()
      } label: {
        Image(systemName: talk.speakAloud ? "speaker.wave.2.fill" : "speaker.slash.fill")
          .contentTransition(.symbolEffect(.replace))
      }
      .accessibilityLabel(talk.speakAloud ? "Mute replies" : "Say replies aloud")
    }
  }
}

/// The dial sinks under the finger: it yields to 0.96 at once and comes back on the same curve.
private struct DialPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(WatchMotion.quick, value: configuration.isPressed)
  }
}

/// Four answers a thumb can give without talking.
struct WatchQuickReplies: View {
  @Environment(WatchTalk.self) private var talk
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  let name: String
  static let replies = ["Yes", "No", "Thanks", "Not now"]

  var body: some View {
    VStack(spacing: 6) {
      Grid(horizontalSpacing: 6, verticalSpacing: 6) {
        GridRow {
          quick(Self.replies[0])
          quick(Self.replies[1])
        }
        GridRow {
          quick(Self.replies[2])
          quick(Self.replies[3])
        }
      }
    }
    .padding(.top, 6)
    .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 8)))
  }

  private func quick(_ text: String) -> some View {
    Button {
      Task { await talk.send(text) }
    } label: {
      Text(text)
        .font(.footnote)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .frame(maxWidth: .infinity)
    }
    .buttonStyle(.glass)
  }
}

/// The bot's question or approval: its words, then its answers.
struct WatchAskCard: View {
  @Environment(WatchTalk.self) private var talk
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  let ask: WatchAsk

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      if let detail = ask.detail, !detail.isEmpty {
        // the state row already says "Needs your OK" or "Asks you": a title that only repeats it makes way for the words
        if !ask.titleIsGeneric {
          Text(ask.title)
            .hiddenWhenDimmed()
            .font(.headline)
            .foregroundStyle(WatchColor.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        Text(detail)
          .hiddenWhenDimmed()
          .font(ask.titleIsGeneric ? .body.weight(.medium) : .footnote)
          .foregroundStyle(ask.titleIsGeneric ? WatchColor.ink : WatchColor.inkSecondary)
          .frame(maxWidth: .infinity, alignment: .leading)
      } else {
        Text(ask.title)
          .hiddenWhenDimmed()
          .font(.headline)
          .foregroundStyle(WatchColor.ink)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
      if !ask.isPermission {
        ForEach(ask.options, id: \.self) { option in
          Button {
            Task { await talk.answer(ask, behavior: "answer", message: option) }
          } label: {
            Text(option)
              .hiddenWhenDimmed()
              .frame(maxWidth: .infinity, alignment: .leading)
          }
          .buttonStyle(.glass)
        }
        TextFieldLink(prompt: Text("Your answer")) {
          Label("Answer", systemImage: "mic.fill")
            .frame(maxWidth: .infinity)
        } onSubmit: { text in
          Task { await talk.answer(ask, behavior: "answer", message: text) }
        }
        .hushesOnTap(talk)
        .buttonStyle(.glass)
      }
    }
    .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 8)))
  }
}

/// Deny and Allow stay in reach under the action's words, however long those are.
private struct WatchApprovalKeys: View {
  @Environment(WatchTalk.self) private var talk
  let ask: WatchAsk
  let bot: WireBot?

  var body: some View {
    HStack(spacing: 6) {
      Button { Task { await talk.answer(ask, behavior: "deny", message: nil) } } label: {
        Text(ask.approval?.buys == true ? "Cancel" : "Deny").lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity)
      }
      .buttonStyle(.glass)
      if ask.approval?.canAllow != false {
        Button { Task { await talk.answer(ask, behavior: "allow", message: nil) } } label: {
          Text(ask.approval?.buys == true ? "Confirm" : "Allow").lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity)
        }
        .buttonStyle(.glassProminent)
        .tint(WatchColor.identity(bot?.color))
      }
    }
    .controlSize(.small)
    .scenePadding(.horizontal)
    // the system keeps more room under a bar than two round keys need to clear the corners
    .padding(.bottom, -10)
  }
}

/// Words fade out fully above the keys, so none show behind or between them; at the top they run on under the clock.
private struct WatchKeysFade: View {
  let shown: Bool

  var body: some View {
    VStack(spacing: 0) {
      Rectangle()
      if shown {
        LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom)
          .frame(height: 10)
        Color.clear.frame(height: 4)
      }
    }
    .padding(.top, -80)
    .padding(.bottom, shown ? 0 : -80)
    .padding(.horizontal, -20)
  }
}

/// A title, one plain sentence and the fix.
struct WatchProblemCard: View {
  @Environment(WatchTalk.self) private var talk
  let problem: WatchProblem
  let name: String

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(problem.message)
        .font(.footnote)
        .foregroundStyle(WatchColor.inkSecondary)
      switch problem.fix {
      case .retrySend(let sendId):
        Button(problem.fixLabel) { Task { await talk.retry(sendId) } }
          .buttonStyle(.glass)
      case .resend(let words):
        Button(problem.fixLabel) { Task { await talk.send(words) } }
          .buttonStyle(.glass)
      case .hearAgain:
        Button(problem.fixLabel) { talk.hearTake() }
          .buttonStyle(.glass)
      case .answerAgain(let ask, let behavior, let message):
        Button(problem.fixLabel) { Task { await talk.answer(ask, behavior: behavior, message: message) } }
          .buttonStyle(.glass)
      case .listen:
        Button(problem.fixLabel) { Task { await talk.listen() } }
          .buttonStyle(.glass)
      case .type:
        TextFieldLink(prompt: Text("Message \(name)")) {
          Label(problem.fixLabel, systemImage: "keyboard")
            .frame(maxWidth: .infinity)
        } onSubmit: { text in
          Task { await talk.send(text) }
        }
        .buttonStyle(.glass)
      }
    }
    .padding(.top, 4)
  }
}

extension View {
  /// Opening the system's text input stops the dial's microphone first, so it never hears the dictation too.
  func hushesOnTap(_ talk: WatchTalk) -> some View {
    simultaneousGesture(TapGesture().onEnded { talk.hush() })
  }
}
