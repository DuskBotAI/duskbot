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

  @ObservationIgnored private var speaker: CallSpeaker?
  @ObservationIgnored private var reading: Task<Void, Never>?
  @ObservationIgnored private var placeVoice: (client: APIClient, voice: PlaceVoice?, at: Date)?

  // MARK: read aloud

  /// Reads `text` with the same voices a call uses: the place's own when it is ready, else the phone's best voice for
  /// the reply's language.
  func toggleSpeech(_ message: WireMessage, text: String, client: APIClient?) {
    if speakingId == message.id {
      stopSpeaking()
      return
    }
    stopSpeaking()
    speakingId = message.id
    BestVoice.activateReading()
    let sentences = SpokenText.sentences(of: text)
    reading = Task {
      let speaker = CallSpeaker(place: await place(client))
      guard !Task.isCancelled, speakingId == message.id else { return }
      self.speaker = speaker
      speaker.begin()
      for sentence in sentences { speaker.enqueue(sentence) }
      speaker.close()
      await speaker.waitUntilDone()
      guard !Task.isCancelled, speakingId == message.id else { return }
      speechEnded()
    }
  }

  func stopSpeaking() {
    reading?.cancel()
    reading = nil
    speaker?.stop()
    speaker = nil
    if speakingId != nil { speechEnded() }
  }

  private func speechEnded() {
    speakingId = nil
    speaker = nil
    BestVoice.deactivateReading()
  }

  /// The place's voice, asked once a minute at most so a read starts at once.
  private func place(_ client: APIClient?) async -> PlaceVoice? {
    guard let client else { return nil }
    if let cached = placeVoice, cached.client.baseURL == client.baseURL, cached.client.token == client.token, Date().timeIntervalSince(cached.at) < 60 { return cached.voice }
    let voice = await PlaceVoice.ready(client)
    placeVoice = (client, voice, Date())
    return voice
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

