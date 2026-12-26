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
  /// The message whose words are being edited.
  var editing: WireMessage?
  /// A save that was shown at once and then refused: the alert says so and offers to try again.
  var problem: ChatProblem?
  /// The message "Delete from here down" is asking about.
  var truncating: WireMessage?
  /// The words open in "Select text".
  var selecting: SelectableText?

  @ObservationIgnored private var speaker: CallSpeaker?
  @ObservationIgnored private var reading: Task<Void, Never>?
  @ObservationIgnored private var placeVoice: (client: APIClient, voice: PlaceVoice?, at: Date)?

  // MARK: report

  func report(messageId: String, text: String) {
    let again = { [weak self] () -> Void in self?.report(messageId: messageId, text: text) }
    Task {
      if await ReplyReport.send(messageId: messageId, text: text) { return }
      problem = ChatProblem(title: ReplyReport.failedTitle, sentence: ReplyReport.failedSentence, retry: again)
    }
  }

  // MARK: read aloud

  /// Reads `text` with the same voices a call uses: the place's own when it is ready, else the phone's best voice for
  /// the reply's language.
  func toggleSpeech(_ message: WireMessage, text: String, client: APIClient?, botId: String?) {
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
      speaker.speed = BotVoicePrefs.speed(botId)
      speaker.fixedLanguage = BotVoicePrefs.language(botId)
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

  // MARK: react, regenerate, pin

  func react(_ message: WireMessage, emoji: String, chat: ChatStore) {
    Task {
      do throws(DuskError) { try await chat.react(message, emoji: emoji) } catch {
        fail("Couldn't add that reaction") { [weak self] in self?.react(message, emoji: emoji, chat: chat) }
      }
    }
  }

  func regenerate(_ reply: WireMessage, chat: ChatStore) {
    Task {
      do throws(DuskError) { try await chat.regenerate(reply) } catch {
        fail("Couldn't ask for a new reply") { [weak self] in self?.regenerate(reply, chat: chat) }
      }
    }
  }

  func edit(_ message: WireMessage, text: String, chat: ChatStore) {
    Task {
      do throws(DuskError) { try await chat.edit(message, text: text) } catch {
        fail("Couldn't send your edit") { [weak self] in self?.edit(message, text: text, chat: chat) }
      }
    }
  }

  func setPinned(_ messageId: String?, chat: ChatStore) {
    Task {
      do throws(DuskError) {
        try await chat.setPinned(messageId)
        Haptics.play(.success)
      } catch {
        fail(messageId == nil ? "Couldn't unpin that message" : "Couldn't pin that message") { [weak self] in self?.setPinned(messageId, chat: chat) }
      }
    }
  }

  func truncate(from message: WireMessage, chat: ChatStore) {
    Task {
      do throws(DuskError) {
        try await chat.truncate(from: message)
        Haptics.play(.success)
      } catch {
        problem = ChatProblem(title: "Couldn't delete these messages", sentence: "The server didn't answer. Check it's online, then try again.") { [weak self] in
          self?.truncate(from: message, chat: chat)
        }
        Haptics.play(.error)
      }
    }
  }

  private func fail(_ title: String, retry: @escaping () -> Void) {
    Haptics.play(.error)
    problem = ChatProblem(title: title, retry: retry)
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


struct SelectableText: Identifiable {
  let id = UUID()
  let text: String
}

/// A refused save in the chat: a title, one plain sentence and Try again.
struct ChatProblem: Identifiable {
  let id = UUID()
  let title: String
  var sentence = "Your bot's computer didn't answer. Check that it's online, then try again."
  let retry: () -> Void
}

/// Reports a bot's reply to the dusk bot team by mail, as the App Store asks of apps that show AI replies. On a phone with
/// no mail app the report is copied and the address said instead.
enum ReplyReport {
  static let address = "hello@dusk.bot"
  static let failedTitle = "Couldn't open a mail app"
  static let failedSentence = "The report is copied. Paste it in a mail to \(address) and we'll look into it."

  /// Returns false when nothing could take the mail; the report is on the clipboard then.
  static func send(messageId: String, text: String) async -> Bool {
    let body = "This reply from one of my bots seemed harmful or wrong:\n\n\(text.prefix(1500))\n\n(Message \(messageId))\n\nWhat was wrong with it:\n"
    var mail = URLComponents()
    mail.scheme = "mailto"
    mail.path = address
    mail.queryItems = [URLQueryItem(name: "subject", value: "Report a bot reply"), URLQueryItem(name: "body", value: body)]
    if let url = mail.url, await UIApplication.shared.open(url) { return true }
    UIPasteboard.general.string = body
    return false
  }
}
