import Foundation

/// One unsent message, in the Capacitor app's outbox shape (src/state/outbox-queue.ts), so a migrated outbox reads as is.
public struct OutboxEntry: Sendable, Hashable, Codable {
  /// `bot` (a bot's thread) or `group` (a room; held for a day, not sent or shown by this client yet).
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
/// Older than a day, refused, or back without an answer six times, a message is handed back to the person: it moves to
/// the place's not-sent list (`notsent.<placeId>`), keeps its `sendId` and stays there until a retry delivers it or
/// it is a week old. The list keeps its newest fifty.
public struct Outbox: Sendable {
  public static let maxAge: TimeInterval = 24 * 3600
  public static let maxTries = 6
  public static let notSentMaxAge: TimeInterval = 7 * 24 * 3600
  static let maxEntries = 50

  public let store: PlaceStore
  public let placeId: String

  public init(store: PlaceStore, placeId: String) {
    self.store = store
    self.placeId = placeId
  }

  private var key: String { "outbox.\(placeId)" }
  private var notSentKey: String { "notsent.\(placeId)" }

  private func read(_ key: String) -> [OutboxEntry] {
    guard let json = store.local(key), let data = json.data(using: .utf8), let list = try? JSONDecoder().decode([OutboxEntry].self, from: data) else { return [] }
    return list.filter { !$0.sendId.isEmpty && !$0.text.isEmpty }
  }

  private func write(_ list: [OutboxEntry], to key: String) {
    store.setLocal(key, list.isEmpty ? nil : (try? JSONEncoder().encode(list)).map { String(decoding: $0, as: UTF8.self) })
  }

  /// Every held message still fresh, oldest first; older ones are handed back.
  public func entries(now: Date = Date()) -> [OutboxEntry] {
    let list = read(key)
    let cutoff = EpochMillis((now.timeIntervalSince1970 - Self.maxAge) * 1000)
    let stale = list.filter { $0.at <= cutoff }
    guard !stale.isEmpty else { return list }
    let fresh = list.filter { $0.at > cutoff }
    write(fresh, to: key)
    addNotSent(stale, now: now)
    return fresh
  }

  /// The messages handed back, oldest first, until a retry delivers them or they are a week old.
  public func notSent(now: Date = Date()) -> [OutboxEntry] {
    // a held message that turned a day old is on this list before anyone reads it
    _ = entries(now: now)
    let list = read(notSentKey)
    let kept = Self.bounded(list, now: now)
    if kept.count != list.count { write(kept, to: notSentKey) }
    return kept
  }

  /// What a chat can show (`bot`), written within the week, the newest `maxEntries`.
  private static func bounded(_ list: [OutboxEntry], now: Date) -> [OutboxEntry] {
    let cutoff = EpochMillis((now.timeIntervalSince1970 - notSentMaxAge) * 1000)
    return Array(list.filter { $0.kind == "bot" && $0.at > cutoff }.suffix(maxEntries))
  }

  private func addNotSent(_ given: [OutboxEntry], now: Date = Date()) {
    var list = read(notSentKey)
    for entry in given where !list.contains(where: { $0.sendId == entry.sendId }) { list.append(entry) }
    write(Self.bounded(list, now: now), to: notSentKey)
  }

  /// Keeps a message until `release`; holding the same `sendId` again changes nothing.
  public func hold(_ entry: OutboxEntry) {
    var list = entries()
    guard !list.contains(where: { $0.sendId == entry.sendId }), !notSent().contains(where: { $0.sendId == entry.sendId }) else { return }
    list.append(entry)
    write(Array(list.suffix(Self.maxEntries)), to: key)
    addNotSent(list.dropLast(Self.maxEntries).map { $0 })
  }

  /// The place has it.
  public func release(_ sendId: String) {
    let list = read(key)
    if list.contains(where: { $0.sendId == sendId }) { write(list.filter { $0.sendId != sendId }, to: key) }
    let given = read(notSentKey)
    if given.contains(where: { $0.sendId == sendId }) { write(given.filter { $0.sendId != sendId }, to: notSentKey) }
  }

  /// Stops sending a message on its own and keeps it as not sent; `fallback` is kept when the outbox did not hold it.
  public func handBack(_ sendId: String, fallback: OutboxEntry? = nil) {
    let list = read(key)
    guard let entry = list.first(where: { $0.sendId == sendId }) ?? fallback else { return }
    write(list.filter { $0.sendId != sendId }, to: key)
    addNotSent([entry])
  }

  /// Counts one more try that got no answer; returns the tries so far.
  @discardableResult
  public func noteTry(_ sendId: String) -> Int {
    var list = read(key)
    guard let index = list.firstIndex(where: { $0.sendId == sendId }) else { return 0 }
    list[index].tries += 1
    write(list, to: key)
    return list[index].tries
  }
}
