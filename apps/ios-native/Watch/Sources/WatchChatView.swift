import AVFAudio
import DuskKit
import SwiftUI

/// One bot on the wrist: the big mic opens system dictation, what was said is sent at once, and the reply streams in
/// large type with a button to hear it.
struct WatchChatView: View {
  @Environment(DuskSession.self) private var session
  let botId: String
  @State private var reader = WatchReader()
  @State private var lastSendId: String?
  @State private var autoSent = false

  private var chat: ChatStore { session.chat }
  private var bot: WireBot? { session.home.bot(botId) }
  private var name: String { bot?.name ?? "your bot" }
  private var isOpen: Bool { chat.botId == botId && !chat.isLoading }

  /// The person's latest message and the bot's answer to it (streaming or landed).
  private var exchange: (asked: WireMessage?, reply: String, streaming: Bool) {
    let rows = chat.visibleMessages
    let askedIndex = rows.lastIndex { $0.isUser }
    let asked = askedIndex.map { rows[$0] }
    if let live = chat.streamingReply, !live.text.isEmpty { return (asked, live.text, !live.cut) }
    let after = askedIndex.map { rows[($0 + 1)...] } ?? rows[...]
    let reply = after.last { $0.isBot && $0.kind == "text" }?.text ?? (asked == nil ? rows.last { $0.isBot && $0.kind == "text" }?.text ?? "" : "")
    return (asked, reply, false)
  }

  private var sendState: SendState? {
    lastSendId.flatMap { chat.sendStates[$0] }
  }

  var body: some View {
    let exchange = exchange
    ScrollViewReader { proxy in
      ScrollView {
        VStack(alignment: .leading, spacing: 10) {
          if let asked = exchange.asked?.text, !asked.isEmpty {
            Text(asked)
              .font(.footnote)
              .foregroundStyle(WatchColor.inkSecondary)
              .lineLimit(3)
              .frame(maxWidth: .infinity, alignment: .trailing)
              .multilineTextAlignment(.trailing)
          }
          status(exchange)
          if !exchange.reply.isEmpty {
            Text(Self.markdown(exchange.reply))
              .font(.title3)
              .foregroundStyle(WatchColor.ink)
              .frame(maxWidth: .infinity, alignment: .leading)
              .id("reply")
              .contentTransition(.opacity)
            if !exchange.streaming {
              Button {
                reader.toggle(exchange.reply)
              } label: {
                Label(reader.speaking ? "Stop" : "Read aloud", systemImage: reader.speaking ? "stop.fill" : "speaker.wave.2.fill")
              }
              .buttonStyle(.glass)
              .transition(.opacity)
            }
          }
          VStack(spacing: 6) {
            mic
            if exchange.reply.isEmpty && exchange.asked == nil {
              Text("Ask \(name)")
                .font(.footnote)
                .foregroundStyle(WatchColor.inkTertiary)
            }
          }
          .frame(maxWidth: .infinity)
          .padding(.top, exchange.reply.isEmpty && exchange.asked == nil ? 18 : 6)
          .id("mic")
        }
        .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.25), value: exchange.streaming)
      }
      .onChange(of: exchange.asked?.id) { _, _ in
        withAnimation { proxy.scrollTo("reply", anchor: .top) }
      }
    }
    .navigationTitle(name)
    .sensoryFeedback(.success, trigger: exchange.streaming == false && !exchange.reply.isEmpty ? exchange.asked?.id : nil)
    .task(id: botId) {
      if chat.botId != botId { await chat.open(botId: botId) }
      if !autoSent, let line = WatchLaunch.say {
        autoSent = true
        await send(line)
      }
    }
    .onDisappear { reader.stop() }
  }

  @ViewBuilder
  private func status(_ exchange: (asked: WireMessage?, reply: String, streaming: Bool)) -> some View {
    if case .failed = sendState {
      HStack {
        Text("Not sent").font(.footnote).foregroundStyle(WatchColor.danger)
        Spacer()
        Button("Retry") {
          if let lastSendId { Task { await chat.retry(sendId: lastSendId) } }
        }
        .buttonStyle(.glass)
        .controlSize(.small)
      }
    } else if sendState == .sending {
      Text("Sending…").font(.footnote).foregroundStyle(WatchColor.inkTertiary)
    } else if exchange.reply.isEmpty && (chat.isWorking || exchange.asked != nil) && exchange.asked?.id == chat.visibleMessages.last?.id {
      Text("Thinking").font(.footnote).foregroundStyle(WatchColor.inkTertiary)
    }
  }

  private var mic: some View {
    TextFieldLink(prompt: Text("Ask \(name)")) {
      Image(systemName: "mic.fill")
        .font(.system(size: 30, weight: .semibold))
        .foregroundStyle(WatchColor.onFill)
        .frame(width: 76, height: 76)
        .contentShape(.circle)
    } onSubmit: { text in
      Task { await send(text) }
    }
    .buttonStyle(.plain)
    .glassEffect(.regular.tint(WatchColor.identity(bot?.color)).interactive(), in: .circle)
    .handGestureShortcut(.primaryAction)
    .disabled(!isOpen)
    .accessibilityLabel("Talk to \(name)")
  }

  private func send(_ text: String) async {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { return }
    reader.stop()
    if chat.botId != botId { await chat.open(botId: botId) }
    lastSendId = await chat.send(trimmed)
  }

  static func markdown(_ text: String) -> AttributedString {
    let cleaned = text.replacing(/```[a-zA-Z0-9]*\n?/, with: "")
    return (try? AttributedString(markdown: cleaned, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(cleaned)
  }
}

/// Reads a reply aloud with the watch's own voice.
@MainActor
@Observable
final class WatchReader: NSObject, AVSpeechSynthesizerDelegate {
  private(set) var speaking = false
  @ObservationIgnored private let synthesizer = AVSpeechSynthesizer()

  override init() {
    super.init()
    synthesizer.delegate = self
  }

  func toggle(_ markdown: String) {
    if speaking { return stop() }
    let plain = String(WatchChatView.markdown(markdown).characters)
      .replacing(/(?m)^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+)/, with: "")
    let utterance = AVSpeechUtterance(string: plain)
    utterance.voice = AVSpeechSynthesisVoice(language: Locale.current.identifier(.bcp47))
    speaking = true
    synthesizer.speak(utterance)
  }

  func stop() {
    synthesizer.stopSpeaking(at: .immediate)
    speaking = false
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    Task { @MainActor in self.speaking = false }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    Task { @MainActor in self.speaking = false }
  }
}
