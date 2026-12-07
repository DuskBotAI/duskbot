import Foundation

/// One unsent message, in the Capacitor app's outbox shape (src/state/outbox-queue.ts), so a migrated outbox reads as is.
public struct OutboxEntry: Sendable, Hashable, Codable {
  /// `bot` (a bot's thread) or `group` (a room; kept but not sent by this client yet).
  public var kind: String
  /// The bot (or room) id.
  public var ownerId: String
  public var threadId: String
  public var sendId: String
  /// The final text, attachment tags included.
  public var text: String
  public var at: EpochMillis
  public var tries: Int
  public var replyToId: String?
  public var mode: String?
  public var mentions: [String]?
  public var voiceCall: VoiceCallRef?

  public init(botId: String, message: OutgoingMessage, at: Date = Date()) {
    kind = "bot"
    ownerId = botId
    threadId = message.threadId
    sendId = message.sendId
    text = message.text
    self.at = EpochMillis(at.timeIntervalSince1970 * 1000)
    tries = 0
    replyToId = message.replyToId
    mode = message.mode
    mentions = message.mentions.isEmpty ? nil : message.mentions
    voiceCall = message.voiceCall
  }

  /// The message to send again, with its own `sendId` (the place never stores one `sendId` twice).
  public var message: OutgoingMessage {
    OutgoingMessage(text: text, threadId: threadId, sendId: sendId, replyToId: replyToId, mode: mode, mentions: mentions ?? [], voiceCall: voiceCall)
  }
}

/// A place's unsent messages, kept across launches until the place has them (`outbox.<placeId>` in the place store).
/// Older than a day, or back without an answer six times, a message is handed back to the person instead.
public struct Outbox: Sendable {
  public static let maxAge: TimeInterval = 24 * 3600
  public static let maxTries = 6
  static let maxEntries = 50

  public let store: PlaceStore
  public let placeId: String

  public init(store: PlaceStore, placeId: String) {
    self.store = store
    self.placeId = placeId
  }

  private var key: String { "outbox.\(placeId)" }

  /// Every held message still fresh, oldest first.
  public func entries(now: Date = Date()) -> [OutboxEntry] {
    guard let json = store.local(key), let data = json.data(using: .utf8), let list = try? JSONDecoder().decode([OutboxEntry].self, from: data) else { return [] }
    let cutoff = EpochMillis((now.timeIntervalSince1970 - Self.maxAge) * 1000)
    return list.filter { $0.at > cutoff && !$0.sendId.isEmpty && !$0.text.isEmpty }
  }

  private func write(_ list: [OutboxEntry]) {
    let kept = Array(list.suffix(Self.maxEntries))
    store.setLocal(key, kept.isEmpty ? nil : (try? JSONEncoder().encode(kept)).map { String(decoding: $0, as: UTF8.self) })
  }

  /// Keeps a message until `release`; holding the same `sendId` again changes nothing.
  public func hold(_ entry: OutboxEntry) {
    var list = entries()
    guard !list.contains(where: { $0.sendId == entry.sendId }) else { return }
    list.append(entry)
    write(list)
  }

  /// The place has it (or it was given up on).
  public func release(_ sendId: String) {
    let list = entries()
    guard list.contains(where: { $0.sendId == sendId }) else { return }
    write(list.filter { $0.sendId != sendId })
  }

  /// Counts one more try that got no answer; returns the tries so far.
  @discardableResult
  public func noteTry(_ sendId: String) -> Int {
    var list = entries()
    guard let index = list.firstIndex(where: { $0.sendId == sendId }) else { return 0 }
    list[index].tries += 1
    write(list)
    return list[index].tries
  }
}
