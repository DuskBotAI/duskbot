import Foundation
import Observation

/// A file to attach to a message. `id` doubles as the upload id, so retrying the same attachment never stores it twice.
public struct OutgoingAttachment: Sendable, Hashable, Identifiable {
  public var id: String
  public var data: Data
  public var mime: String
  public var name: String

  public init(id: String = UUID().uuidString, data: Data, mime: String, name: String) {
    self.id = id
    self.data = data
    self.mime = mime
    self.name = name
  }

  /// Sent as an image when the place takes it as one (png, jpeg, gif, webp up to 10 MB), else as a file.
  public var isImage: Bool {
    ["image/png", "image/jpeg", "image/gif", "image/webp"].contains(mime) && data.count <= 10 * 1024 * 1024
  }
}

/// A file already on the place (uploaded ahead, as the composer does), sent as a tag after the words.
public struct UploadedAttachment: Sendable, Hashable {
  public var path: String
  public var name: String
  public var isImage: Bool

  public init(path: String, name: String, isImage: Bool) {
    self.path = path
    self.name = name
    self.isImage = isImage
  }

  /// `<attached-image …/>` or `<attached-file …/>` (protocol.md 2.6).
  public var tag: String {
    let element = isImage ? "attached-image" : "attached-file"
    return "<\(element) path=\"\(ChatStore.attributeEscaped(path))\" name=\"\(ChatStore.attributeEscaped(name))\" />"
  }
}

/// Where an optimistic message stands.
public enum SendState: Sendable, Hashable {
  case sending
  /// Queued behind the running turn (`followUp: queue`).
  case queued(queueId: String)
  /// Not delivered; `retry(sendId:)` sends it again with the same id.
  case failed(DuskError)
}

/// The open chat: one bot thread's transcript, paged history, optimistic sends and the live streaming reply.
@MainActor
@Observable
public final class ChatStore {
  public private(set) var botId: String?
  public private(set) var threadId: String?
  /// Every loaded row of the thread, oldest first, hidden rows and local optimistic rows included.
  public private(set) var messages: [WireMessage] = []
  public private(set) var activeLeafId: String?
  /// Older pages exist on the place.
  public private(set) var hasMore = false
  public private(set) var isLoading = false
  public private(set) var isLoadingOlder = false
  /// Optimistic sends not yet confirmed, by `sendId`.
  public private(set) var sendStates: [String: SendState] = [:]
  public private(set) var error: DuskError?

  @ObservationIgnored var client: APIClient?
  /// The active place's persisted unsent messages.
  @ObservationIgnored var outbox: Outbox? {
    // a chat can be on screen from what the phone kept before its place is known
    didSet { if !messages.isEmpty { showHeld() } }
  }
  @ObservationIgnored private var flushing = false
  @ObservationIgnored let live: LiveTurnsStore
  @ObservationIgnored private var recent: [String: MessagesPage] = [:]
  @ObservationIgnored private var recentOrder: [String] = []
  @ObservationIgnored private var outgoing: [String: (botId: String, message: OutgoingMessage, attachments: [OutgoingAttachment])] = [:]
  @ObservationIgnored private var openToken = 0
  /// A confirmed send whose stored parent has not reached this phone yet (a queued send answers after a reply this
  /// phone has not received) walks through the parent its optimistic row had until the stored one arrives; walking to
  /// the missing parent would end the branch at the send and drop every row above it.
  @ObservationIgnored private var heldParents: [String: String] = [:]
  @ObservationIgnored weak var home: HomeStore?
  /// The place's cached transcripts; set by the session when it picks a place.
  @ObservationIgnored var cache: DiskCache? { didSet { home?.onCache?(cache) } }
  /// The open thread's history could not be fetched; it is fetched again when the place answers.
  @ObservationIgnored private var historyMissing = false
  /// Runs on a fetched page before its rows show (the app parses their markdown there, off the main thread).
  @ObservationIgnored public var prepare: (@Sendable ([WireMessage]) async -> Void)?

  init(live: LiveTurnsStore) {
    self.live = live
  }

  /// The rows the chat draws: the active branch, filtered like the web chat (no digests, no tool chips, …).
  public var visibleMessages: [WireMessage] {
    let bot = botId ?? ""
    if hiddenMemoBot != bot {
      hiddenMemo = [:]
      hiddenMemoBot = bot
    }
    // the filter reads each row's raw fields and runs a regex over its text; a send rebuilds the rows several times in
    // its first frames, so each row's answer is kept until that row changes
    return activeBranch(walkable(messages), leafId: activeLeafId).filter { message in
      if let known = hiddenMemo[message.id], known.message == message { return !known.hidden }
      let hidden = ChatRowFilter.isHidden(message, botId: bot)
      hiddenMemo[message.id] = (message, hidden)
      return !hidden
    }
  }
  @ObservationIgnored private var hiddenMemo: [String: (message: WireMessage, hidden: Bool)] = [:]
  @ObservationIgnored private var hiddenMemoBot = ""

  /// The running turn of the open thread, for the status line.
  public var turn: TurnLive? { threadId.flatMap { live.turns[$0] } }
  /// The reply streaming into the open thread, drawn as the newest bot bubble until its message lands.
  public var streamingReply: LiveReply? { threadId.flatMap { live.replies[$0] } }
  /// A turn is running in the open thread (the bot says busy, or a turn started and has not ended).
  public var isWorking: Bool {
    if let turn, !turn.ended, turn.turnId != nil { return true }
    guard let threadId, let bot = botId.flatMap({ home?.bot($0) }) else { return false }
    return bot.tasks.first { $0.threadId == threadId }?.busy ?? (bot.threadId == threadId && bot.busy)
  }

  /// The bot does nothing until the person answers its card: the card is the newest row, or only words the person has
  /// written since stand below it and the place still says the bot waits.
  public var waitsOnPerson: Bool {
    func speaks(_ message: WireMessage) -> Bool { ["text", "options", "secret", "signin", "connector"].contains(message.kind) }
    guard let newest = messages.last(where: speaks) else { return false }
    guard newest.isUser else { return ChatRowShape.waits(newest) }
    guard botId.flatMap({ home?.bot($0) })?.activity == "waiting-on-you" else { return false }
    return messages.last { !$0.isUser && speaks($0) }.map(ChatRowShape.waits) ?? false
  }

  /// Opens a bot's thread (its current one when nil): newest page, marked read. Joins an open of the same thread that
  /// `prefetch` started moments ago instead of asking twice.
  public func open(botId: String, threadId: String? = nil) async {
    let thread = threadId ?? home?.bot(botId)?.threadId
    if let opening, opening.botId == botId, opening.thread == thread, opening.token == openToken,
       Date().timeIntervalSince(opening.at) < Self.joinWindow {
      await opening.task.value
      return
    }
    await start(botId: botId, thread: thread).value
  }

  /// Starts opening a bot's thread before its screen is up: the rows held for it show at once (synchronously, so the
  /// screen's first frame has them) and the newest page is asked for in parallel with the push.
  public func prefetch(botId: String, threadId: String? = nil) {
    let thread = threadId ?? home?.bot(botId)?.threadId
    if let opening, opening.botId == botId, opening.thread == thread, opening.token == openToken,
       Date().timeIntervalSince(opening.at) < Self.joinWindow { return }
    _ = start(botId: botId, thread: thread)
  }

  /// How long a started open stays joinable by the screen that asked for it.
  static let joinWindow: TimeInterval = 2

  @ObservationIgnored private var opening: (botId: String, thread: String?, token: Int, at: Date, task: Task<Void, Never>)?

  private func start(botId: String, thread: String?) -> Task<Void, Never> {
    openToken += 1
    let token = openToken
    remember()
    self.botId = botId
    self.threadId = thread
    heldParents = [:]
    // a thread seen earlier shows its last rows at once while the place answers: from memory here, from the place's
    // cache as soon as the read started here finishes, which is before the screen asks for them in the usual case
    heldRead = nil
    var reading: Task<Void, Never>?
    if let thread, let held = recent[thread] {
      load(page: held)
      DuskPerf.mark("chat.held rows=\(held.messages.count)")
    } else {
      messages = []
      activeLeafId = nil
      hasMore = false
      if let thread, let cache {
        let read = HeldRead(token: token, thread: thread)
        heldRead = read
        let prepare = prepare
        let done = Task.detached(priority: .userInitiated) {
          let rows = HeldRows.read(cache, thread: thread, botId: botId)
          read.finish(rows)
          if let rows, let prepare { await prepare(Self.drawn(rows.page.messages)) }
        }
        reading = Task {
          await done.value
          self.takeHeldRows(from: read)
        }
      }
    }
    error = nil
    historyMissing = false
    let task: Task<Void, Never>
    if let client, let thread {
      isLoading = true
      task = Task { await self.fetchHistory(client: client, botId: botId, thread: thread, token: token) }
    } else {
      isLoading = false
      historyMissing = thread != nil
      if let reading {
        task = Task {
          await reading.value
          guard token == self.openToken else { return }
          self.showHeld()
        }
      } else {
        showHeld()
        task = Task {}
      }
    }
    opening = (botId, thread, token, Date(), task)
    return task
  }

  private func fetchHistory(client: APIClient, botId: String, thread: String, token: Int) async {
    isLoading = true
    defer { if token == openToken { isLoading = false } }
    do throws(DuskError) {
      let bot = try await client.openThread(botId: botId, threadId: thread)
      guard token == openToken else { return }
      let page = MessagesPage(messages: bot.messages ?? [], hasMore: bot.hasMore ?? false, activeLeafId: bot.activeLeafId)
      if let prepare { await prepare(Self.drawn(page.messages)) }
      guard token == openToken else { return }
      heldRead = nil
      home?.replace(bot)
      let local = localRows
      load(page: page.joined(onto: messages.filter { !$0.id.hasPrefix(Self.localPrefix) }, hasMore: hasMore))
      for stored in page.messages where stored.isUser { if let sendId = stored.sendId { settle(sendId) } }
      for message in local where !messages.contains(where: { $0.sendId == message.sendId }) { messages.append(message) }
      historyMissing = false
      cache?.saveThread(thread, page: page)
      showHeld()
      DuskPerf.mark("chat.fetched rows=\(page.messages.count)")
      if hasMore, visibleMessages.count < Self.fullScreen { await loadOlder(limit: 200, showing: Self.fullScreen) }
    } catch {
      guard token == openToken else { return }
      self.error = error
      historyMissing = true
      takeHeldRows()
      showHeld()
    }
  }

  /// Puts the cached rows of the thread being opened in place now: read off the main thread since the tap, or read here
  /// if that read has not finished. The screen asks while it is built, so its first frame has them.
  public func takeHeldRows() {
    if let heldRead { takeHeldRows(from: heldRead) }
  }

  @ObservationIgnored private var heldRead: HeldRead?

  private func takeHeldRows(from read: HeldRead) {
    guard read === heldRead, read.token == openToken, let botId else { return }
    heldRead = nil
    let rows: HeldRows?
    switch read.state {
    case .done(let done): rows = done
    case .reading: rows = cache.flatMap { HeldRows.read($0, thread: read.thread, botId: botId) }
    }
    guard let rows else { return }
    let local = messages.filter { $0.id.hasPrefix(Self.localPrefix) }
    load(page: rows.page)
    for message in local where !messages.contains(where: { $0.sendId == message.sendId }) { messages.append(message) }
    if hiddenMemoBot != botId {
      hiddenMemo = [:]
      hiddenMemoBot = botId
    }
    for message in rows.page.messages {
      if let hidden = rows.hidden[message.id] { hiddenMemo[message.id] = (message, hidden) }
    }
    DuskPerf.mark("chat.held rows=\(rows.page.messages.count)")
  }

  /// Fetches the open thread's history when an earlier open could not (the place answers again).
  public func loadHistoryIfMissing() async {
    guard historyMissing, !isLoading, let client, let botId, let threadId else { return }
    await fetchHistory(client: client, botId: botId, thread: threadId, token: openToken)
  }

  /// Keeps the open thread as it is now, in memory for the few threads opened last and in the place's cache, so it opens
  /// with its latest rows next time, offline included.
  public func remember() {
    guard let threadId, !messages.isEmpty else { return }
    let page = storedPage()
    recent[threadId] = page
    cache?.saveThread(threadId, page: page)
    recentOrder.removeAll { $0 == threadId }
    recentOrder.append(threadId)
    while recentOrder.count > 8 { recent[recentOrder.removeFirst()] = nil }
  }

  private func storedPage() -> MessagesPage {
    let rows = walkable(messages)
    let byId = Dictionary(rows.map { ($0.id, $0) }, uniquingKeysWith: { $1 })
    func storedAncestor(_ id: String?) -> String? {
      var cursor = id
      var seen = Set<String>()
      while let current = cursor, current.hasPrefix(Self.localPrefix), seen.insert(current).inserted { cursor = byId[current]?.parentId }
      return cursor
    }
    let stored = rows.filter { !$0.id.hasPrefix(Self.localPrefix) }.map { row in
      let parent = storedAncestor(row.parentId)
      return parent == row.raw["parentId"]?.stringValue ? row : row.with("parentId", parent.map(JSONValue.string))
    }
    return MessagesPage(messages: stored, hasMore: hasMore, activeLeafId: storedAncestor(activeLeafId))
  }

  /// Leaves the place this store was showing: its open thread is kept in that place's cache, then nothing of it stays
  /// in memory (rows, held pages, sends in flight), so nothing of one place shows or is sent in another.
  func forget() {
    remember()
    openToken += 1
    botId = nil
    threadId = nil
    messages = []
    activeLeafId = nil
    hasMore = false
    isLoading = false
    isLoadingOlder = false
    sendStates = [:]
    error = nil
    recent = [:]
    recentOrder = []
    outgoing = [:]
    historyMissing = false
  }

  /// Unsent messages of the open thread kept from an earlier launch, waiting or handed back, show as local rows until
  /// the place has them.
  private func showHeld() {
    guard let outbox, let threadId else { return }
    let held = outbox.entries().map { ($0, Self.notSentYet) } + outbox.notSent().map { ($0, Self.handedBack) }
    for (entry, failure) in held where entry.kind == "bot" && entry.threadId == threadId && entry.ownerId == botId {
      if isStored(entry.sendId) {
        settle(entry.sendId)
        continue
      }
      if !messages.contains(where: { $0.sendId == entry.sendId }) {
        let parent = activeLeafId.flatMap { leaf in messages.contains { $0.id == leaf } ? leaf : nil }
          ?? messages.last { !$0.id.hasPrefix(Self.localPrefix) }?.id
        let local = WireMessage(id: Self.localPrefix + entry.sendId, role: "user", text: entry.text, at: entry.at, parentId: parent, sendId: entry.sendId)
        messages.append(local)
        activeLeafId = local.id
      }
      if sendStates[entry.sendId] == nil { sendStates[entry.sendId] = .failed(failure) }
    }
  }

  /// Waiting in the outbox, sent again on its own when the place answers.
  static let notSentYet = DuskError.network(code: -1, description: "not sent yet")
  /// Handed back by the outbox: sent again only when the person retries it.
  static let handedBack = DuskError.http(status: 0, code: "not_sent", message: nil)

  /// An unsent message kept from earlier rather than one just written: it shows, and nothing moves for it.
  public func isHeldFromEarlier(_ message: WireMessage) -> Bool {
    guard let sendId = message.sendId, case .failed(let error) = sendStates[sendId] else { return false }
    return error == Self.notSentYet || error == Self.handedBack
  }

  /// Starts a new thread in a bot and opens it.
  public func newThread(botId: String) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let (bot, task) = try await client.newThread(botId: botId)
    home?.replace(bot)
    await open(botId: botId, threadId: task.threadId)
  }

  /// Re-reads the newest page of the open thread (after a stream restart without resume).
  public func reload() async {
    guard let client, let threadId else { return }
    let token = openToken
    do throws(DuskError) {
      var page = try await client.messages(threadId: threadId, limit: 200)
      guard token == openToken else { return }
      page = await OlderRows.filling(page, upTo: messages, client: client, threadId: threadId)
      guard token == openToken else { return }
      let local = localRows
      load(page: page.joined(onto: messages.filter { !$0.id.hasPrefix(Self.localPrefix) }, hasMore: hasMore))
      for stored in page.messages where stored.isUser { if let sendId = stored.sendId { settle(sendId) } }
      for message in local where !messages.contains(where: { $0.sendId == message.sendId }) { messages.append(message) }
      showHeld()
    } catch {
      self.error = error
    }
  }

  /// This launch's sends the place has not confirmed. One kept from an earlier launch is left out: it is placed again,
  /// after the newest row, once a page is in.
  private var localRows: [WireMessage] {
    messages.filter { $0.id.hasPrefix(Self.localPrefix) && $0.sendId.flatMap { outgoing[$0] } != nil }
  }

  /// A room's newest messages as this phone last had them, so it opens on them while the place answers.
  public func keptRoom(threadId: String) -> [WireMessage] { cache?.loadThread(threadId)?.messages ?? [] }
  public func keepRoom(threadId: String, page: MessagesPage) { cache?.saveThread(threadId, page: page) }

  /// Loads the page before the oldest loaded row, and the ones before that until `wanted` of the new rows are ones the
  /// chat draws.
  public func loadOlder(limit: Int = 50, showing wanted: Int = 0) async {
    guard let client, let threadId, hasMore, !isLoadingOlder, let oldest = messages.first(where: { !$0.id.hasPrefix(Self.localPrefix) }) else { return }
    let token = openToken
    isLoadingOlder = true
    defer { if token == openToken { isLoadingOlder = false } }
    let bot = botId ?? ""
    let older = await OlderRows.read(client: client, threadId: threadId, before: oldest.id, limit: limit, wanted: wanted) { !ChatRowFilter.isHidden($0, botId: bot) }
    guard token == openToken else { return }
    if !older.messages.isEmpty, let prepare { await prepare(Self.drawn(older.messages)) }
    guard token == openToken else { return }
    let known = Set(messages.map(\.id))
    messages.insert(contentsOf: older.messages.filter { !known.contains($0.id) }, at: 0)
    if let more = older.hasMore { hasMore = more }
    if let failure = older.error { error = failure }
  }

  /// Rows a page needs before it fills a screen: a bot's long run can fill a whole page with steps the chat hides.
  static let fullScreen = 8

  /// The newest rows of a page that carry words to parse; a long run of steps between them has none.
  static func drawn(_ messages: [WireMessage]) -> [WireMessage] {
    Array(messages.filter { $0.kind != "activity" }.suffix(30))
  }

  /// Shows a thread from a page already in hand (tests, previews, a cached transcript).
  func present(botId: String, threadId: String, page: MessagesPage) {
    openToken += 1
    self.botId = botId
    self.threadId = threadId
    load(page: page)
  }

  /// Assigns only what changed, so a fetched page equal to the held one redraws nothing.
  private func load(page: MessagesPage) {
    if messages != page.messages { messages = page.messages }
    if hasMore != page.hasMore { hasMore = page.hasMore }
    let leaf = page.activeLeafId ?? page.messages.last?.id
    if activeLeafId != leaf { activeLeafId = leaf }
  }

  // MARK: send

  public nonisolated static let localPrefix = "local-"

  /// Sends text (and attachments, uploaded first) to the open thread. The message shows at once; `sendStates` tracks
  /// it until the place confirms it. While a turn runs, pass `.queue` (tap) or `.steer` (hold).
  @discardableResult
  public func send(_ text: String, attachments: [OutgoingAttachment] = [], followUp: FollowUp? = nil, replyToId: String? = nil, voiceCall: VoiceCallRef? = nil) async -> String? {
    guard let botId, let threadId else { return nil }
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty || !attachments.isEmpty else { return nil }
    DuskPerf.mark("send.start")
    let message = OutgoingMessage(text: trimmed, threadId: threadId, replyToId: replyToId, followUp: voiceCall == nil ? followUp : nil, voiceCall: voiceCall)
    let local = WireMessage(id: Self.localPrefix + message.sendId, role: "user", text: trimmed,
                            at: EpochMillis(Date().timeIntervalSince1970 * 1000), parentId: activeLeafId, sendId: message.sendId)
    messages.append(local)
    activeLeafId = local.id
    outgoing[message.sendId] = (botId, message, attachments)
    if attachments.isEmpty { outbox?.hold(OutboxEntry(botId: botId, message: message)) }
    await deliver(sendId: message.sendId)
    return message.sendId
  }

  /// The newest row is a send from this phone the place has not taken yet, and the live link is down, so the send waits
  /// for the connection to come back.
  public func waitsForNetwork(live: Bool) -> Bool {
    guard !live, let last = messages.last, last.role == "user", last.id.hasPrefix(Self.localPrefix) else { return false }
    if let sendId = last.sendId, case .queued = sendStates[sendId] { return false }
    return true
  }

  /// Sends text with files the place already holds; the tags follow the words, blank lines between.
  @discardableResult
  public func send(_ text: String, uploaded: [UploadedAttachment], followUp: FollowUp? = nil, replyToId: String? = nil) async -> String? {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    let joined = ([words] + uploaded.map(\.tag)).filter { !$0.isEmpty }.joined(separator: "\n\n")
    return await send(joined, followUp: followUp, replyToId: replyToId)
  }

  /// Sends a failed message again with the same `sendId` (the place answers a duplicate with the same message).
  public func retry(sendId: String) async {
    if outgoing[sendId] == nil, let outbox, let held = (outbox.entries() + outbox.notSent()).first(where: { $0.sendId == sendId }), held.kind == "bot" {
      outgoing[sendId] = (held.ownerId, held.message, [])
    }
    guard outgoing[sendId] != nil else { return }
    await deliver(sendId: sendId)
  }

  var hasWaiting: Bool { outbox?.entries().isEmpty == false || !sendStates.isEmpty }

  /// Sends what is waiting (on reconnect or resume): this launch's failed sends, then the place's persisted outbox
  /// oldest first, one at a time, so a conversation gets its messages in the order they were written. What was handed
  /// back waits for the person's retry.
  func flushOutbox() async {
    // kept waiting, not handed back, while sharing with the AI is off
    guard !flushing, client?.gate.allows() ?? true else { return }
    flushing = true
    defer { flushing = false }
    let handedBack = Set(outbox?.notSent().map(\.sendId) ?? [])
    for (sendId, state) in sendStates where outgoing[sendId] != nil {
      guard case .failed(let error) = state else { continue }
      if !handedBack.contains(sendId) {
        await deliver(sendId: sendId)
      } else if error.isTransient {
        sendStates[sendId] = .failed(Self.handedBack)
      }
    }
    guard let outbox else { return }
    for entry in outbox.entries() where entry.kind == "bot" && outgoing[entry.sendId] == nil {
      guard let client else { return }
      let tries = outbox.noteTry(entry.sendId)
      do throws(DuskError) {
        let outcome = try await client.send(botId: entry.ownerId, entry.message)
        outbox.release(entry.sendId)
        switch outcome {
        case .sent(_, let stored, _): if entry.threadId == threadId { confirm(stored) }
        case .queued(_, let queueId, _): if entry.threadId == threadId { sendStates[entry.sendId] = .queued(queueId: queueId) }
        case .command: if entry.threadId == threadId { dropLocal(sendId: entry.sendId) }
        }
      } catch {
        if !error.isTransient || tries >= Outbox.maxTries {
          if entry.threadId == threadId, entry.ownerId == botId, isStored(entry.sendId) {
            settle(entry.sendId)
            continue
          }
          outbox.handBack(entry.sendId)
          if entry.threadId == threadId, entry.ownerId == botId {
            sendStates[entry.sendId] = .failed(Self.handedBack)
            outgoing[entry.sendId] = (entry.ownerId, entry.message, [])
          }
          continue
        }
        return
      }
    }
  }

  private func deliver(sendId: String) async {
    guard let entry = outgoing[sendId] else { return }
    // a retry tapped while a reconnect's flush is already sending it would post it twice
    if case .sending = sendStates[sendId] { return }
    sendStates[sendId] = .sending
    guard let client else {
      sendStates[sendId] = .failed(.network(code: -1, description: "not connected"))
      return
    }
    do throws(DuskError) {
      var message = entry.message
      if !entry.attachments.isEmpty {
        message.text = try await Self.withAttachments(message.text, entry.attachments, client: client)
        outgoing[sendId] = (entry.botId, message, [])
        outbox?.hold(OutboxEntry(botId: entry.botId, message: message))
      }
      let outcome = try await client.send(botId: entry.botId, message)
      outbox?.release(sendId)
      switch outcome {
      case .sent(_, let stored, _):
        confirm(stored)
        await loadHistoryIfMissing()
      case .queued(_, let queueId, _):
        sendStates[sendId] = .queued(queueId: queueId)
        outgoing[sendId] = nil
      case .command:
        dropLocal(sendId: sendId)
      }
    } catch {
      guard let current = outgoing[sendId] else { return }
      sendStates[sendId] = .failed(error)
      if !error.isTransient && error != .cancelled && current.attachments.isEmpty {
        outbox?.handBack(sendId, fallback: OutboxEntry(botId: current.botId, message: current.message))
      }
    }
  }

  /// Uploads attachments and appends their tags to `text` (composer-attachments.ts:576-603).
  static func withAttachments(_ text: String, _ attachments: [OutgoingAttachment], client: APIClient) async throws(DuskError) -> String {
    var parts = text.isEmpty ? [] : [text]
    for attachment in attachments {
      parts.append(try await client.upload(attachment).tag)
    }
    return parts.joined(separator: "\n\n")
  }

  /// Escapes `& " < >`, tab, CR and LF for an attribute value.
  nonisolated static func attributeEscaped(_ value: String) -> String {
    var out = ""
    for scalar in value.unicodeScalars {
      switch scalar {
      case "&": out += "&amp;"
      case "\"": out += "&quot;"
      case "<": out += "&lt;"
      case ">": out += "&gt;"
      case "\t": out += "&#9;"
      case "\r": out += "&#13;"
      case "\n": out += "&#10;"
      default: out.unicodeScalars.append(scalar)
      }
    }
    return out
  }

  /// The place stored a message: it replaces its optimistic row (matched by `sendId`).
  private func confirm(_ stored: WireMessage) {
    if let sendId = stored.sendId {
      outbox?.release(sendId)
      sendStates[sendId] = nil
      outgoing[sendId] = nil
      let localId = Self.localPrefix + sendId
      if let index = messages.firstIndex(where: { $0.id == localId }) {
        if let parent = stored.parentId, let known = messages[index].parentId, parent != known,
           !messages.contains(where: { $0.id == parent }) {
          heldParents[stored.id] = known
        }
        if messages.contains(where: { $0.id == stored.id }) { messages.remove(at: index) } else { messages[index] = stored }
        // rows sent after this one point at its optimistic id
        for child in messages.indices where messages[child].parentId == localId { messages[child].parentId = stored.id }
        for (row, parent) in heldParents where parent == localId { heldParents[row] = stored.id }
        if activeLeafId == localId { activeLeafId = newestDescendant(of: stored.id) }
        return
      }
    }
    upsert(stored)
  }

  /// The rows with each held parent standing in while the stored one is missing.
  private func walkable(_ rows: [WireMessage]) -> [WireMessage] {
    guard !heldParents.isEmpty else { return rows }
    let loaded = Set(rows.map(\.id))
    return rows.map { row in
      guard let held = heldParents[row.id], let stored = row.parentId, !loaded.contains(stored) else { return row }
      var walked = row
      walked.parentId = held
      return walked
    }
  }

  /// The newest row under `id` following the newest child at each step (a reply that landed before its question was
  /// confirmed).
  private func newestDescendant(of id: String) -> String {
    var leaf = id
    var seen: Set<String> = [id]
    while let child = messages.last(where: { $0.parentId == leaf }), seen.insert(child.id).inserted { leaf = child.id }
    return leaf
  }

  private func isStored(_ sendId: String) -> Bool {
    messages.contains { $0.sendId == sendId && !$0.id.hasPrefix(Self.localPrefix) }
  }

  /// The place already holds the message: whatever this phone still thinks of the send is over.
  private func settle(_ sendId: String) {
    outbox?.release(sendId)
    sendStates[sendId] = nil
    outgoing[sendId] = nil
  }

  private func dropLocal(sendId: String) {
    sendStates[sendId] = nil
    outgoing[sendId] = nil
    messages.removeAll { $0.id == Self.localPrefix + sendId }
    activeLeafId = messages.last?.id
  }

  private func upsert(_ message: WireMessage) {
    if let index = messages.firstIndex(where: { $0.id == message.id }) {
      messages[index] = message
      return
    }
    messages.append(message)
    if !message.isUser { queueBehind(message) }
    if activeLeafId == nil || message.parentId == activeLeafId || message.parentId == nil {
      activeLeafId = message.id
    }
  }

  /// A queued send is stored after the turn it waits behind: a bot row from that turn goes above it at once, so the
  /// reply shows the moment it lands and the send stays the same row below it.
  private func queueBehind(_ message: WireMessage) {
    guard let parent = message.parentId else { return }
    for index in messages.indices where messages[index].parentId == parent && messages[index].id.hasPrefix(Self.localPrefix) {
      guard let sendId = messages[index].sendId, case .queued = sendStates[sendId] else { continue }
      messages[index].parentId = message.id
    }
  }

  // MARK: delete from here down

  /// Whether "Delete from here down" applies to `message`: a stored text row that is not the thread's first, while no
  /// turn runs (the web's message menu rule).
  public func canTruncate(from message: WireMessage) -> Bool {
    message.kind == "text" && message.parentId != nil && !message.id.hasPrefix(Self.localPrefix) && !isWorking
  }

  /// Hides `message` and everything after it at once, then asks the place; the branch comes back if it refuses.
  public func truncate(from message: WireMessage) async throws(DuskError) {
    guard let client, let botId, let threadId else { throw .network(code: -1, description: "not connected") }
    let before = activeLeafId
    let token = openToken
    if let parent = message.parentId { activeLeafId = parent }
    do throws(DuskError) {
      let leaf = try await client.truncate(botId: botId, messageId: message.id, threadId: threadId)
      if token == openToken, let leaf { activeLeafId = leaf }
    } catch {
      if token == openToken { activeLeafId = before }
      throw error
    }
  }

  // MARK: edit, regenerate, react, pin

  /// Whether the person can edit `message`: their own stored text with no files, while no turn runs.
  public func canEdit(_ message: WireMessage) -> Bool {
    message.isUser && message.kind == "text" && !message.id.hasPrefix(Self.localPrefix) && !isWorking
      && !(message.text ?? "").contains("<attached-") && message.raw["from"] == nil
  }

  /// The person's message the last bot reply answers, when that reply can be asked again.
  public func regenerateSource(for message: WireMessage) -> WireMessage? {
    guard message.isBot, message.kind == "text", !isWorking else { return nil }
    let rows = visibleMessages
    guard rows.last(where: { $0.isBot && $0.kind == "text" })?.id == message.id,
          let index = rows.firstIndex(where: { $0.id == message.id }) else { return nil }
    return rows[..<index].last { $0.isUser && $0.kind == "text" }.flatMap { canEdit($0) ? $0 : nil }
  }

  /// Sends new words in place of `message`: they show at once as a sibling of it, and the bot answers them. Rolled back
  /// if the place refuses.
  public func edit(_ message: WireMessage, text: String) async throws(DuskError) {
    guard let client, let botId, let threadId else { throw .network(code: -1, description: "not connected") }
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty else { throw .invalidInput("empty text") }
    let sendId = UUID().uuidString
    let before = activeLeafId
    let local = WireMessage(id: Self.localPrefix + sendId, role: "user", text: words, at: EpochMillis(Date().timeIntervalSince1970 * 1000),
                            parentId: message.parentId, sendId: sendId)
    messages.append(local)
    activeLeafId = local.id
    sendStates[sendId] = .sending
    do throws(DuskError) {
      confirm(try await client.editMessage(botId: botId, messageId: message.id, text: words, threadId: threadId, sendId: sendId))
    } catch {
      sendStates[sendId] = nil
      messages.removeAll { $0.id == local.id }
      if activeLeafId == local.id { activeLeafId = before }
      throw error
    }
  }

  /// Asks the bot for `reply` again: its question goes in again with the same words.
  public func regenerate(_ reply: WireMessage) async throws(DuskError) {
    guard let source = regenerateSource(for: reply) else { throw .invalidInput("nothing to regenerate") }
    try await edit(source, text: source.text ?? "")
  }

  /// Who the person is in a message's reactions.
  public nonisolated static let ownReactor = "user"

  /// The person's reaction on `message`, if any.
  public func ownReaction(_ message: WireMessage) -> String? {
    message.reactions?.arrayValue?.first { $0.objectValue?["by"]?.stringValue == Self.ownReactor }?.objectValue?["emoji"]?.stringValue
  }

  /// Sets or clears the person's reaction: shown at once, then the place's copy of the message; rolled back on refusal.
  public func react(_ message: WireMessage, emoji: String) async throws(DuskError) {
    guard let client, let threadId else { throw .network(code: -1, description: "not connected") }
    let on = ownReaction(message) != emoji
    var list = (message.reactions?.arrayValue ?? []).filter { $0.objectValue?["by"]?.stringValue != Self.ownReactor }
    if on { list.append(.object(["emoji": .string(emoji), "by": .string(Self.ownReactor), "at": .number(Date().timeIntervalSince1970 * 1000)])) }
    let before = message
    replaceRow(message.with("reactions", list.isEmpty ? nil : .array(list)))
    do throws(DuskError) {
      replaceRow(try await client.react(threadId: threadId, messageId: message.id, emoji: emoji, on: on))
    } catch {
      replaceRow(before)
      throw error
    }
  }

  private func replaceRow(_ message: WireMessage) {
    if let index = messages.firstIndex(where: { $0.id == message.id }) { messages[index] = message }
  }

  /// The open thread's pinned message.
  public var pinnedMessageId: String? {
    guard let threadId, let bot = botId.flatMap({ home?.bot($0) }) else { return nil }
    let value = bot.tasks.first { $0.threadId == threadId }?.raw["pinnedMessageId"]?.stringValue
      ?? (bot.threadId == threadId ? bot.raw["pinnedMessageId"]?.stringValue : nil)
    return value?.isEmpty == false ? value : nil
  }

  /// Pins a message in the open thread (one per thread), or unpins with nil; shown at once, rolled back on refusal.
  public func setPinned(_ messageId: String?) async throws(DuskError) {
    guard let client, let botId, let threadId, let before = home?.bot(botId) else { throw .network(code: -1, description: "not connected") }
    let value: JSONValue = .string(messageId ?? "")
    var shown = before
    if let index = shown.tasks.firstIndex(where: { $0.threadId == threadId }) { shown.tasks[index].raw["pinnedMessageId"] = value }
    if shown.threadId == threadId { shown.raw["pinnedMessageId"] = value }
    home?.replace(shown)
    do throws(DuskError) {
      home?.replace(try await client.patchThread(botId: botId, threadId: threadId, ["pinnedMessageId": value]).bot)
    } catch {
      home?.replace(before)
      throw error
    }
  }

  // MARK: land on a message

  /// Makes sure `messageId` of the open thread is loaded and on the shown branch: the page around it is fetched when it
  /// is older than what is held. False when the place no longer has it.
  public func reveal(_ messageId: String) async -> Bool {
    guard let client, let botId, let threadId else { return false }
    let token = openToken
    if !messages.contains(where: { $0.id == messageId }) {
      do throws(DuskError) {
        let page = try await client.messages(threadId: threadId, limit: 200, around: messageId)
        guard token == openToken, page.messages.contains(where: { $0.id == messageId }) else { return false }
        let known = Set(messages.map(\.id))
        if messages.isEmpty || page.messages.contains(where: { known.contains($0.id) }) {
          let older = page.messages.prefix { !known.contains($0.id) }
          messages.insert(contentsOf: older, at: 0)
          if !older.isEmpty { hasMore = page.hasMore }
        } else {
          var tries = 0
          while !messages.contains(where: { $0.id == messageId }), hasMore, tries < 50, token == openToken {
            if isLoadingOlder { try? await Task.sleep(for: .milliseconds(100)) } else { await loadOlder(limit: 200) }
            tries += 1
          }
        }
      } catch {
        return false
      }
    }
    guard token == openToken, messages.contains(where: { $0.id == messageId }) else { return false }
    if !activeBranch(messages, leafId: activeLeafId).contains(where: { $0.id == messageId }) {
      guard let leaf = try? await client.activeBranch(botId: botId, messageId: messageId, threadId: threadId), token == openToken else { return false }
      activeLeafId = leaf
    }
    return true
  }

  // MARK: stop

  /// Stops the running turn: the streamed text stays as it was at the press, nothing more joins it.
  public func stop() async throws(DuskError) {
    guard let client, let botId, let threadId else { return }
    let said = live.replies[threadId]?.text
    let turnId = live.turns[threadId]?.turnId
    live.cut(threadId: threadId)
    try await client.interrupt(botId: botId, threadId: threadId, turnId: turnId, said: said)
  }

  // MARK: frames

  func apply(_ frame: ServerFrame) {
    switch frame {
    case .message(let thread, let message) where thread == threadId:
      if message.sendId != nil, message.isUser { confirm(message) } else { upsert(message) }
    case .messagePatch(let thread, let message) where thread == threadId:
      if messages.contains(where: { $0.id == message.id }) { upsert(message) }
    case .thread(let thread, let leaf) where thread == threadId:
      activeLeafId = leaf
    default:
      break
    }
  }
}

/// Live turn state of every thread, fed by `runtime` frames (status line and streaming bubble).
@MainActor
@Observable
public final class LiveTurnsStore {
  /// The running (or just ended) turn of each thread.
  public private(set) var turns: [String: TurnLive] = [:]
  /// The reply text streaming into each thread.
  public private(set) var replies: [String: LiveReply] = [:]

  @ObservationIgnored private var orphanTasks: [String: Task<Void, Never>] = [:]

  init() {}

  func apply(_ event: RuntimeEvent) {
    let threadId = event.threadId
    let turn = TurnLive.next(turns[threadId], event)
    if turn != turns[threadId] { turns[threadId] = turn }
    let reply = LiveReply.next(replies[threadId], event)
    if reply != replies[threadId] { replies[threadId] = reply }
    if event.type == "content.delta" || event.type == "turn.started" { orphanTasks.removeValue(forKey: threadId)?.cancel() }
    if reply?.orphanedAt != nil && orphanTasks[threadId] == nil {
      orphanTasks[threadId] = Task { [weak self] in
        try? await Task.sleep(for: LiveReply.orphanDelay)
        guard !Task.isCancelled else { return }
        self?.replies[threadId] = nil
        self?.orphanTasks[threadId] = nil
      }
    }
  }

  /// A bot's words landed in the thread: they replace what was streaming, unless Stop cut it.
  func replyLanded(threadId: String) {
    guard replies[threadId]?.cut != true else { return }
    replies[threadId] = nil
    orphanTasks.removeValue(forKey: threadId)?.cancel()
  }

  func cut(threadId: String) {
    var reply = replies[threadId] ?? LiveReply(text: "", startedAt: Date())
    reply.cut = true
    replies[threadId] = reply
  }

  /// The stream restarted without the frames it missed: no working status shown stands.
  func forgetAll() {
    turns = [:]
    for task in orphanTasks.values { task.cancel() }
    orphanTasks = [:]
    replies = replies.filter { $0.value.cut }
  }
}

/// A thread's cached rows with each row's hidden answer, worked out off the main thread.
struct HeldRows: Sendable {
  var page: MessagesPage
  var hidden: [String: Bool]

  static func read(_ cache: DiskCache, thread: String, botId: String) -> HeldRows? {
    guard let page = cache.loadThread(thread) else { return nil }
    var hidden: [String: Bool] = [:]
    for message in page.messages { hidden[message.id] = ChatRowFilter.isHidden(message, botId: botId) }
    return HeldRows(page: page, hidden: hidden)
  }
}

/// One open's read of its thread's cached rows.
final class HeldRead: Sendable {
  enum State: Sendable {
    case reading
    case done(HeldRows?)
  }

  let token: Int
  let thread: String
  private let result = Locked(State.reading)

  init(token: Int, thread: String) {
    self.token = token
    self.thread = thread
  }

  var state: State { result.value }

  func finish(_ rows: HeldRows?) {
    result.withLock { $0 = .done(rows) }
  }
}
