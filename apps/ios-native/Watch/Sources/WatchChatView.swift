import DuskKit
import SwiftUI

/// The chat on the wrist, to read: the recent messages as bubbles, newest at the bottom, and a Type key under them.
struct WatchChatView: View {
  @Environment(DuskSession.self) private var session
  @Environment(WatchTalk.self) private var talk
  let botId: String

  private var bot: WireBot? { session.home.bot(botId) }
  private var name: String { bot?.name ?? "your bot" }

  private var rows: [WatchChatRow] {
    WatchChatRow.recent(session.chat.visibleMessages, limit: 40)
  }

  var body: some View {
    ScrollView {
      // not lazy: a lazy stack guesses the heights of long replies and opens scrolled past the last one
      VStack(spacing: 6) {
        if rows.isEmpty && !session.chat.isWorking {
          Text("No messages yet")
            .font(.footnote)
            .foregroundStyle(WatchColor.inkTertiary)
            .padding(.vertical, 12)
        }
        ForEach(rows) { row in
          if let pieces = row.pieces {
            WatchCardReply(pieces: pieces, fill: WatchColor.identity(bot?.color))
          } else {
            WatchBubble(row: row, fill: WatchColor.identity(bot?.color))
          }
        }
        if session.chat.isWorking {
          Text(StatusWords.line(for: session.chat.turn)?.text ?? "Thinking")
            .font(.footnote)
            .foregroundStyle(WatchColor.inkTertiary)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.leading, 4)
            .transition(.opacity)
        }
        WatchTypeKey(name: name, label: "Type")
          .padding(.top, 6)
          .id("end")
      }
      .animation(WatchMotion.state, value: rows.count)
      .animation(WatchMotion.state, value: session.chat.isWorking)
    }
    .defaultScrollAnchor(.bottom)
    .navigationTitle(name)
    .onAppear { talk.reading = true }
    .onDisappear { talk.reading = false }
  }
}

/// One drawn message: who said it and the words, attachment tags left out.
struct WatchChatRow: Identifiable, Equatable {
  let id: String
  let isUser: Bool
  let text: String
  /// The reply cut at its cards, when it holds one.
  var pieces: [CardReply.Piece]?

  static func recent(_ messages: [WireMessage], limit: Int) -> [WatchChatRow] {
    let rows = messages.compactMap { message -> WatchChatRow? in
      guard message.kind == "text", message.isUser || message.isBot else { return nil }
      let text = WatchText.readable(message.text ?? "")
      guard !text.isEmpty else { return nil }
      return WatchChatRow(id: message.id, isUser: message.isUser, text: text, pieces: CardReply.pieces(of: message))
    }
    return Array(rows.suffix(limit))
  }
}

/// Words as the wrist shows them: attachment tags and code fences gone, and data a webhook sent named by its subject
/// instead of shown as braces.
nonisolated enum WatchText {
  static func readable(_ text: String) -> String {
    let cleaned = text
      .replacing(/<attached-(?:image|file)\s[^>]*\/>/, with: "")
      .replacing(/```[a-zA-Z0-9]*\n?/, with: "")
      .trimmingCharacters(in: .whitespacesAndNewlines)
    return data(cleaned) ?? cleaned
  }

  /// One line for a list row: readable, markdown marks dropped, lines run together.
  static func line(_ text: String) -> String {
    readable(text)
      .replacing(/(?m)^\s*(?:#{1,6}\s+|[-*•]\s+|>\s?)/, with: "")
      .replacing(/\*\*|__|`/, with: "")
      .replacing(/\s+/, with: " ")
      .trimmingCharacters(in: .whitespaces)
  }

  private static let subjectKeys = ["subject", "title", "summary", "message", "text", "body", "event", "name", "type"]

  private static func data(_ text: String) -> String? {
    guard let first = text.first, first == "{" || first == "[", let bytes = text.data(using: .utf8),
          let object = try? JSONSerialization.jsonObject(with: bytes) else { return nil }
    let record = (object as? [String: Any]) ?? (object as? [Any])?.first as? [String: Any]
    if let record, let subject = subjectKeys.lazy.compactMap({ record[$0] as? String }).first(where: { !$0.isEmpty }) {
      if let from = record["from"] as? String, !from.isEmpty { return "\(from): \(subject)" }
      return subject
    }
    return "Sent some data"
  }
}

/// Yours on the right in the bot's colour, the bot's on the left on the card grey.
private struct WatchBubble: View {
  let row: WatchChatRow
  let fill: Color

  var body: some View {
    Text(WatchTalkView.markdown(row.text))
      .hiddenWhenDimmed()
      .font(.footnote)
      .foregroundStyle(row.isUser ? WatchColor.onFill : WatchColor.ink)
      .padding(.horizontal, 10)
      .padding(.vertical, 7)
      .background(row.isUser ? fill : WatchColor.card, in: .rect(cornerRadius: 14, style: .continuous))
      .frame(maxWidth: .infinity, alignment: row.isUser ? .trailing : .leading)
      .padding(row.isUser ? .leading : .trailing, 18)
  }
}

/// The system's text input (keyboard, Scribble or dictation, as the watch offers), sent to the open bot.
struct WatchTypeKey: View {
  @Environment(WatchTalk.self) private var talk
  let name: String
  let label: String

  var body: some View {
    TextFieldLink(prompt: Text("Message \(name)")) {
      Label(label, systemImage: "keyboard")
        .font(.footnote)
        .frame(maxWidth: .infinity)
    } onSubmit: { text in
      Task { await talk.send(text) }
    }
    .hushesOnTap(talk)
    .buttonStyle(.glass)
  }
}
