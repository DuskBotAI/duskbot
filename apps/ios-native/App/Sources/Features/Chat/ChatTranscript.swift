import DuskKit
import Foundation
import Observation

/// One drawn row of the transcript.
struct ChatRow: Identifiable, Equatable {
  enum Content: Equatable {
    case message(WireMessage)
    case notice(ChatNotice)
    /// A permission or question, waiting or answered.
    case ask(AskCard)
    case wait(WaitCard)
    /// A row this app has no drawing for: what it is and where to see it.
    case standIn(StandIn)
  }

  /// Stable across an optimistic send being confirmed (keyed by `sendId`), so the swap never rebuilds the row.
  let id: String
  var content: Content
  var isUser: Bool
  /// First row of a run from one side: 16 above it, 4 inside a run.
  var opensGroup: Bool
  /// A row this phone just sent, which enters as a sent bubble.
  var arrives: Bool
  /// A reply that landed while the chat was open: it grows in whole, like the desktop app, never word by word.
  var lands = false

  var message: WireMessage? {
    if case .message(let message) = content { return message }
    return nil
  }
}

/// A status row the chat draws instead of a bubble.
enum ChatNotice: Equatable {
  case stopped
  case failed(title: String, sentence: String)
  case info(String)
}

/// Builds the rows from the chat store: the active branch filtered like the web chat, grouped into runs. A reply shows
/// once it is stored, whole; while it is written the working line stands in for it.
@MainActor
@Observable
final class ChatTranscript {
  /// What one rebuild found, so the screen can pick the motion it commits with.
  struct Change {
    var rows: [ChatRow]
    /// This phone just sent a message: it enters as a sent bubble and the column follows.
    var sent: Bool
    /// A reply landed while the chat was open: its bubble grows in.
    var landed: Bool
  }

  private(set) var rows: [ChatRow] = []

  @ObservationIgnored private var known: Set<String> = []
  @ObservationIgnored private var arrived: Set<String> = []
  @ObservationIgnored private var landing: Set<String> = []
  @ObservationIgnored private var newestAt: EpochMillis = 0
  @ObservationIgnored private var threadId: String?

  func rebuild(chat: ChatStore, botName: String) -> Change {
    if chat.threadId != threadId {
      threadId = chat.threadId
      known = []
      arrived = []
      landing = []
      newestAt = 0
    }
    let messages = chat.visibleMessages
    // the first build of a chat draws what it holds; after it only rows newer than everything seen can land, so an
    // older page loading in never grows in
    let settled = !known.isEmpty
    let seenUpTo = newestAt
    var landed = false

    var next: [ChatRow] = []
    var lastIsUser: Bool?
    var lastAt: EpochMillis = 0
    var sent = false
    for message in messages {
      guard let content = Self.content(message, botName: botName) else { continue }
      let id = Self.rowId(message)
      let isUser = message.isUser
      var isNotice = false
      if case .notice = content { isNotice = true }
      let opens = isNotice || lastIsUser != isUser || message.at - lastAt > 15 * 60 * 1000
      if isUser && message.id.hasPrefix("local-") && !known.contains(id) && !chat.isHeldFromEarlier(message) {
        sent = true
        arrived.insert(id)
      }
      if settled, !isUser, ["text", "options", "secret", "signin", "connector"].contains(message.kind), !known.contains(id), message.at >= seenUpTo {
        landing.insert(id)
        landed = true
      }
      next.append(ChatRow(id: id, content: content, isUser: isUser, opensGroup: opens, arrives: arrived.contains(id),
                          lands: landing.contains(id)))
      lastIsUser = isNotice ? nil : isUser
      lastAt = message.at
    }
    known.formUnion(next.map(\.id))
    newestAt = max(newestAt, messages.last?.at ?? 0)
    return Change(rows: next, sent: sent, landed: landed)
  }

  func commit(_ change: Change) {
    if change.rows != rows { rows = change.rows }
  }

  static func rowId(_ message: WireMessage) -> String {
    if let sendId = message.sendId, message.isUser { return "send-\(sendId)" }
    return message.id
  }

  /// What a stored row draws as, or nil when it has nothing to show on the phone yet.
  static func content(_ message: WireMessage, botName: String) -> ChatRow.Content? {
    if message.kind == "activity", let name = message.tool?.name {
      if name.hasPrefix("stopped:") { return .notice(.stopped) }
      if name.hasPrefix("error:") {
        return .notice(.failed(title: "\(botName.isEmpty ? "Bot" : botName) couldn't respond", sentence: "Your bot couldn't finish this reply. Try again."))
      }
      let label = message.tool?.label ?? message.tool?.summary ?? String(name.drop(while: { $0 != ":" }).dropFirst()).trimmingCharacters(in: .whitespaces)
      return label.isEmpty ? nil : .notice(.info(label))
    }
    let text = ChatAttachmentTags.strip(message.text ?? "")
    switch ChatRowShape.of(message, botName: botName, text: text) {
    case .ask(let ask): return .ask(ask)
    case .wait(let card): return .wait(card)
    case .standIn(let standIn): return .standIn(standIn)
    case .message: return .message(message)
    case .none: return ChatAttachmentTags.names(message.text ?? "").isEmpty ? nil : .message(message)
    }
  }
}

/// The `<attached-image … />` and `<attached-file … />` tags a send appends to its text: drawn as tiles, not words.
nonisolated enum ChatAttachmentTags {
  static func strip(_ text: String) -> String {
    text.replacing(/<attached-(?:image|file)\s[^>]*\/>/, with: "").trimmingCharacters(in: .whitespacesAndNewlines)
  }

  /// One attached file: its shown name, whether it is a picture, and the place's path for it.
  struct File: Equatable {
    var name: String
    var isImage: Bool
    var path: String

    var basename: String { (path as NSString).lastPathComponent }
  }

  /// The files a bot's reply carries as attachments (pictures, files, audio), in order.
  static func attached(_ message: WireMessage) -> [File] {
    message.attachments.map { File(name: $0.name ?? $0.basename, isImage: $0.kind == "image", path: $0.path) }
  }

  /// The files a message's text attaches, in order.
  static func names(_ text: String) -> [File] {
    text.matches(of: /<attached-(image|file)\s[^>]*\/>/).map { match in
      let tag = String(match.0)
      return File(name: unescape(attribute("name", in: tag) ?? ""), isImage: match.1 == "image",
                  path: unescape(attribute("path", in: tag) ?? ""))
    }
  }

  private static func attribute(_ key: String, in tag: String) -> String? {
    guard let start = tag.range(of: " \(key)=\"")?.upperBound, let end = tag[start...].firstIndex(of: "\"") else { return nil }
    return String(tag[start..<end])
  }

  private static func unescape(_ value: String) -> String {
    value.replacingOccurrences(of: "&quot;", with: "\"").replacingOccurrences(of: "&lt;", with: "<")
      .replacingOccurrences(of: "&gt;", with: ">").replacingOccurrences(of: "&#9;", with: "\t")
      .replacingOccurrences(of: "&#13;", with: "\r").replacingOccurrences(of: "&#10;", with: "\n")
      .replacingOccurrences(of: "&amp;", with: "&")
  }
}
