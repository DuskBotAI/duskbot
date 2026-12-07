import AVFAudio
import DuskKit
import Observation
import SwiftUI
import UIKit

/// What the chat can do with one message beyond replying to it: say it aloud, or carry the conversation up to it into
/// a new chat with the same bot.
@MainActor
@Observable
final class ChatActions {
  /// The message being read aloud.
  private(set) var speakingId: String?
  /// A new chat is being started from a message.
  private(set) var branching = false
  /// Starting a new chat failed; the alert offers to try again from this message.
  var failedBranch: WireMessage?
  /// The person just spoke a message by holding the voice key: the reply is read aloud when it lands.
  var speakNextReply = false

  @ObservationIgnored private let voice = AVSpeechSynthesizer()
  @ObservationIgnored private var listener: SpeechListener?

  // MARK: read aloud

  func toggleSpeech(_ message: WireMessage, text: String) {
    if speakingId == message.id {
      stopSpeaking()
      return
    }
    voice.stopSpeaking(at: .immediate)
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
    try? AVAudioSession.sharedInstance().setActive(true)
    let utterance = AVSpeechUtterance(string: SpokenText.plain(text))
    utterance.voice = AVSpeechSynthesisVoice(language: Locale.current.identifier.replacingOccurrences(of: "_", with: "-"))
      ?? AVSpeechSynthesisVoice(language: "en-US")
    let listener = SpeechListener { [weak self] in self?.speechEnded() }
    self.listener = listener
    voice.delegate = listener
    speakingId = message.id
    voice.speak(utterance)
  }

  func stopSpeaking() {
    voice.stopSpeaking(at: .immediate)
    speechEnded()
  }

  private func speechEnded() {
    speakingId = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  // MARK: continue in a new chat

  /// Starts a new chat with the bot and opens it with the conversation up to `message` as its first message.
  func continueInNewChat(from message: WireMessage, chat: ChatStore, botName: String) async {
    guard !branching, let botId = chat.botId else { return }
    let context = Self.context(upTo: message, in: chat.visibleMessages, botName: botName)
    branching = true
    defer { branching = false }
    do throws(DuskError) {
      try await chat.newThread(botId: botId)
      Haptics.play(.success)
      await chat.send(context)
    } catch {
      failedBranch = message
      Haptics.play(.error)
    }
  }

  /// The last few turns up to and including `message`, newest last, as one message the bot can pick up from.
  static func context(upTo message: WireMessage, in messages: [WireMessage], botName: String) -> String {
    let end = messages.firstIndex { $0.id == message.id } ?? (messages.count - 1)
    let turns = messages[...max(0, end)].filter { $0.kind == "text" && !(ChatAttachmentTags.strip($0.text ?? "")).isEmpty }
    var lines: [String] = []
    var budget = 6000
    for turn in turns.reversed() {
      let who = turn.isUser ? "You" : (botName.isEmpty ? "Bot" : botName)
      var words = ChatAttachmentTags.strip(turn.text ?? "")
      if words.count > 1500 { words = String(words.prefix(1500)) + "…" }
      guard budget - words.count > 0 || lines.isEmpty else { break }
      budget -= words.count
      lines.insert("\(who): \(words)", at: 0)
      if lines.count == 8 { break }
    }
    return (["Let's carry on from another chat. Here is where we were:"] + lines).joined(separator: "\n\n")
  }
}

/// Hears when the synthesizer finishes or is stopped.
private final class SpeechListener: NSObject, AVSpeechSynthesizerDelegate {
  let ended: @MainActor () -> Void

  init(ended: @escaping @MainActor () -> Void) {
    self.ended = ended
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    Task { @MainActor in ended() }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    Task { @MainActor in ended() }
  }
}

/// Three quiet keys under the newest reply once it has landed: copy, read aloud, continue in a new chat. Tertiary ink,
/// no ground; they arrive 120ms after the reply settles and leave with the next send.
struct ReplyActionRow: View {
  let message: WireMessage
  let text: String
  let botName: String
  @Environment(DuskSession.self) private var session
  @Environment(ChatActions.self) private var actions
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var copied = false
  @State private var shown = false

  var body: some View {
    let speaking = actions.speakingId == message.id
    HStack(spacing: 0) {
      ActionKey(symbol: copied ? "checkmark" : "doc.on.doc", label: copied ? "Copied" : "Copy reply") {
        UIPasteboard.general.string = text
        Haptics.play(.light)
        copied = true
        Task {
          try? await Task.sleep(for: .seconds(1.6))
          copied = false
        }
      }
      ActionKey(symbol: speaking ? "stop.circle" : "speaker.wave.2", label: speaking ? "Stop reading" : "Read aloud") {
        actions.toggleSpeech(message, text: text)
      }
      ActionKey(symbol: "arrow.triangle.branch", label: "Continue in new chat") {
        Task { await actions.continueInNewChat(from: message, chat: session.chat, botName: botName) }
      }
      .disabled(actions.branching)
      Spacer(minLength: 0)
    }
    .padding(.leading, 4)
    .opacity(shown ? 1 : 0)
    .offset(y: shown || reduceMotion ? 0 : -4)
    .onAppear {
      withAnimation(ChatMotion.actionsIn) { shown = true }
    }
  }
}

/// A 44pt key holding one 15pt symbol in tertiary ink; the symbol swaps in place.
private struct ActionKey: View {
  let symbol: String
  let label: String
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: symbol)
        .font(.system(size: 15, weight: .regular))
        .contentTransition(.symbolEffect(.replace))
        .foregroundStyle(DuskColor.inkTertiary)
        .frame(width: DuskMetric.touch, height: 36)
        .contentShape(.rect)
    }
    .buttonStyle(ActionKeyPress())
    .accessibilityLabel(label)
  }
}

/// Press: scale 0.96 in 160ms; reduced motion dims instead.
private struct ActionKeyPress: ButtonStyle {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
      .opacity(configuration.isPressed && reduceMotion ? 0.6 : 1)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.16), value: configuration.isPressed)
  }
}
