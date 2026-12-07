import DuskKit
import Foundation
import Observation

/// One drawn row of the transcript.
struct ChatRow: Identifiable, Equatable {
  enum Content: Equatable {
    case message(WireMessage)
    /// The reply streaming in; the row reads its words from the live store so only it redraws per word.
    case live
    case notice(ChatNotice)
  }

  /// Stable across an optimistic send being confirmed (keyed by `sendId`) and a streamed reply landing (the landed
  /// message keeps the live row's id), so neither swap rebuilds the row.
  let id: String
  var content: Content
  var isUser: Bool
  /// First row of a run from one side: 16 above it, 4 inside a run.
  var opensGroup: Bool
  /// A row this phone just sent, which enters as a sent bubble.
  var arrives: Bool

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

/// Builds the rows from the chat store: the active branch filtered like the web chat, grouped into runs, with the
/// streaming reply as its own row. Rebuilt only when the stored rows or the live row's presence change, never per word.
@MainActor
@Observable
final class ChatTranscript {
  /// What one rebuild found, so the screen can pick the motion it commits with.
  struct Change {
    var rows: [ChatRow]
    /// This phone just sent a message: it enters as a sent bubble and the column follows.
    var sent: Bool
    /// A reply started streaming: its bubble grows in.
    var replyStarted: Bool
    /// A streamed reply landed as a stored message.
    var landed: Bool
  }

  private(set) var rows: [ChatRow] = []

  @ObservationIgnored private var known: Set<String> = []
  @ObservationIgnored private var arrived: Set<String> = []
  @ObservationIgnored private var liveId: String?
  @ObservationIgnored private var liveSerial = 0
  @ObservationIgnored private var aliases: [String: String] = [:]
  @ObservationIgnored private var threadId: String?

  func rebuild(chat: ChatStore, botName: String) -> Change {
    if chat.threadId != threadId {
      threadId = chat.threadId
      known = []
      arrived = []
      aliases = [:]
      liveId = nil
    }
    let messages = chat.visibleMessages
    let hasLive = chat.streamingReply?.text.isEmpty == false

    var landed = false
    var replyStarted = false
    if let live = liveId, !hasLive {
      // the reply landed: the newest bot text row not seen before keeps the live row's id
      if let message = messages.last(where: { $0.isBot && $0.kind == "text" && !known.contains(rowId($0)) }) {
        aliases[message.id] = live
        landed = true
      }
      liveId = nil
    }
    if hasLive && liveId == nil {
      liveSerial += 1
      liveId = "live-\(liveSerial)"
      replyStarted = true
    }

    var next: [ChatRow] = []
    var lastIsUser: Bool?
    var lastAt: EpochMillis = 0
    var sent = false
    for message in messages {
      guard let content = Self.content(message, botName: botName) else { continue }
      let id = rowId(message)
      let isUser = message.isUser
      var isNotice = false
      if case .notice = content { isNotice = true }
      let opens = isNotice || lastIsUser != isUser || message.at - lastAt > 15 * 60 * 1000
      if isUser && message.id.hasPrefix("local-") && !known.contains(id) {
        sent = true
        arrived.insert(id)
      }
      next.append(ChatRow(id: id, content: content, isUser: isUser, opensGroup: opens, arrives: arrived.contains(id)))
      lastIsUser = isNotice ? nil : isUser
      lastAt = message.at
    }
    if let liveId {
      next.append(ChatRow(id: liveId, content: .live, isUser: false, opensGroup: lastIsUser != false, arrives: false))
    }
    known.formUnion(next.map(\.id))
    return Change(rows: next, sent: sent, replyStarted: replyStarted, landed: landed)
  }

  func commit(_ change: Change) {
    if change.rows != rows { rows = change.rows }
  }

  private func rowId(_ message: WireMessage) -> String {
    if let alias = aliases[message.id] { return alias }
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
    if text.isEmpty && message.attachments.isEmpty && ChatAttachmentTags.names(message.text ?? "").isEmpty { return nil }
    return .message(message)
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
