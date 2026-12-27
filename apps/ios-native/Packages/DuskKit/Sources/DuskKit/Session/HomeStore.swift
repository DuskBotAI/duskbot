import Foundation
import Observation

/// One folder of the home list (a desktop sidebar section).
public struct HomeFolder: Sendable, Hashable, Identifiable {
  public var name: String
  public var bots: [WireBot]
  public var unread: Int
  public var id: String { name }

  public init(name: String, bots: [WireBot], unread: Int? = nil) {
    self.name = name
    self.bots = bots
    self.unread = unread ?? bots.filter(\.unread).count
  }
}

/// The last thing said in a chat, for its home row.
public struct ChatPreview: Codable, Sendable, Equatable {
  /// One plain line: markdown marks, list markers and link targets removed, whitespace collapsed. Empty when the chat
  /// has threads but no visible words.
  public var text: String
  public var fromUser: Bool
  public var at: EpochMillis

  public init(text: String, fromUser: Bool, at: EpochMillis) {
    self.text = text
    self.fromUser = fromUser
    self.at = at
  }
}

/// The home list: bots and rooms grouped by folder, in the workspace's order, kept live by stream frames
/// (protocol.md 2.2).
@MainActor
@Observable
public final class HomeStore {
  /// Every bot the place lists, in the workspace order (`bots.order`), hidden ones included.
  public private(set) var bots: [WireBot] = []
  public private(set) var groups: [WireGroup] = []
  /// Folder names in the workspace's own order.
  public private(set) var sections: [String] = []
  /// The folder order shared with the desktop sidebar (synced pref), as folder names.
  public private(set) var folderOrder: [String] = []
  /// Follow-ups queued behind running turns, by thread id.
  public private(set) var queued: [String: [QueuedFollowUp]] = [:]
  /// The snapshot arrived at least once.
  public private(set) var loaded = false
  /// Row previews by bot id, from `reloadPreviews()`.
  public private(set) var previews: [String: ChatPreview] = [:]

  @ObservationIgnored var client: APIClient?
  /// Runs when the session picks a place, with that place's cache.
  @ObservationIgnored var onCache: ((DiskCache?) -> Void)?
  @ObservationIgnored private var savedSimpleOrder: [String] = []

  static let simpleOrderPref = "duskbot.sidebarSectionOrder.simple.v1"

  init() {}

  /// Bots the list shows (not hidden).
  public var visibleBots: [WireBot] { bots.filter { !$0.hidden } }

  /// Folders in the shared order (by name for any it does not name), each with its bots in list order.
  public var folders: [HomeFolder] {
    var byName: [String: [WireBot]] = [:]
    for bot in visibleBots {
      guard let name = bot.section?.trimmingCharacters(in: .whitespaces), !name.isEmpty else { continue }
      byName[name, default: []].append(bot)
    }
    let order = folderOrder.isEmpty ? sections : folderOrder
    func rank(_ name: String) -> Int { order.firstIndex(of: name) ?? order.count }
    return byName.map { HomeFolder(name: $0.key, bots: $0.value) }
      .sorted { a, b in
        rank(a.name) != rank(b.name) ? rank(a.name) < rank(b.name) : a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
      }
  }

  /// Bots in no folder, in list order.
  public var looseBots: [WireBot] {
    visibleBots.filter { ($0.section?.trimmingCharacters(in: .whitespaces) ?? "").isEmpty }
  }

  /// A bot by id.
  public func bot(_ id: String) -> WireBot? { bots.first { $0.id == id } }

  /// When the chat last moved: its preview's time, else its newest thread's.
  public func lastActivity(_ bot: WireBot) -> EpochMillis {
    previews[bot.id]?.at ?? bot.tasks.compactMap { $0.updatedAt ?? $0.createdAt }.max() ?? 0
  }

  // MARK: previews

  /// The list snapshot carries no messages, so row previews come from a second read with a few rows per chat.
  public func reloadPreviews() async throws(DuskError) {
    let next = Self.previews(from: try await requireClient().bots(messages: 6).bots)
    if next != previews { previews = next }
    onPreviews?(next)
  }

  /// Hears each fresh set of previews (the session keeps them in the disk cache).
  @ObservationIgnored var onPreviews: (([String: ChatPreview]) -> Void)?

  /// Previews kept from an earlier launch, shown until the place answers.
  func usePreviews(_ cached: [String: ChatPreview]) {
    if previews.isEmpty { previews = cached }
  }

  /// The last visible message with words per bot, or the newest thread's time when there is none.
  static func previews(from bots: [WireBot]) -> [String: ChatPreview] {
    var out: [String: ChatPreview] = [:]
    for bot in bots {
      let visible = ChatRowFilter.visible(bot.messages ?? [], botId: bot.id)
      if let last = visible.last(where: { !($0.text ?? "").isEmpty }) {
        out[bot.id] = ChatPreview(text: plainLine(last.text ?? ""), fromUser: last.isUser, at: last.at)
      } else if let at = bot.tasks.compactMap({ $0.updatedAt ?? $0.createdAt }).max() {
        out[bot.id] = ChatPreview(text: "", fromUser: false, at: at)
      }
    }
    return out
  }

  /// Markdown reduced to one plain line.
  public static func plainLine(_ text: String) -> String {
    var line = text
    for mark in ["**", "__", "`", "~~"] { line = line.replacingOccurrences(of: mark, with: "") }
    line = line.replacing(/(?m)^\s{0,3}(#{1,6}\s+|[-*+]\s+|>\s?|\d+\.\s+)/, with: "")
    line = line.replacing(/\[([^\]]*)\]\([^)]*\)/) { String($0.output.1) }
    return line.split(whereSeparator: \.isWhitespace).joined(separator: " ")
  }

  // MARK: snapshot and frames

  /// Drops the list of a place the app left, so another place's chats never show under its name.
  func forget() {
    bots = []
    groups = []
    sections = []
    queued = [:]
    previews = [:]
    loaded = false
    recomputeFolderOrder()
    onCache?(nil)
  }

  func apply(_ snapshot: BotsSnapshot) {
    bots = snapshot.bots
    groups = snapshot.groups
    sections = snapshot.sections
    queued = snapshot.botQueuedMessages
    loaded = true
    recomputeFolderOrder()
  }

  func applyPrefs(_ prefs: [String: SyncedPref]) {
    guard let pref = prefs[Self.simpleOrderPref] else { return }
    savedSimpleOrder = Self.ids(from: pref.value)
    recomputeFolderOrder()
  }

  /// The pref value is a JSON array, sometimes sent as a JSON string holding one.
  static func ids(from value: JSONValue?) -> [String] {
    switch value {
    case .array(let items): return items.compactMap(\.stringValue)
    case .string(let text):
      return (try? JSONDecoder().decode([String].self, from: Data(text.utf8))) ?? []
    default: return []
    }
  }

  private func recomputeFolderOrder() {
    let saved = savedSimpleOrder.compactMap { $0.hasPrefix("section:") ? String($0.dropFirst("section:".count)) : nil }
    let present = Set(sections).union(bots.compactMap(\.section))
    folderOrder = saved.filter(present.contains) + sections.filter { !saved.contains($0) }
  }

  /// Applies a home-relevant frame; returns true when it was one.
  @discardableResult
  func apply(_ frame: ServerFrame) -> Bool {
    switch frame {
    case .bot(let bot):
      upsert(bot)
      recomputeFolderOrder()
    case .botDeleted(let botId):
      bots.removeAll { $0.id == botId }
      previews[botId] = nil
    case .botsOrder(let botIds):
      let rank = Dictionary(botIds.enumerated().map { ($1, $0) }, uniquingKeysWith: { first, _ in first })
      bots = bots.enumerated().sorted { a, b in
        (rank[a.element.id] ?? botIds.count + a.offset) < (rank[b.element.id] ?? botIds.count + b.offset)
      }.map(\.element)
    case .sections(let names):
      sections = names
      recomputeFolderOrder()
    case .group(let group):
      if let index = groups.firstIndex(where: { $0.id == group.id }) { groups[index] = group } else { groups.append(group) }
    case .groupDeleted(let groupId):
      groups.removeAll { $0.id == groupId }
    case .botQueued(let queues):
      queued = queues
    default:
      return false
    }
    return true
  }

  func replace(_ bot: WireBot) {
    if let index = bots.firstIndex(where: { $0.id == bot.id }) { bots[index] = bot }
  }

  /// Takes a bot's newer copy, or puts a new bot first, where the place lists a bot it just made.
  private func upsert(_ bot: WireBot) {
    if let index = bots.firstIndex(where: { $0.id == bot.id }) { bots[index] = bot } else { bots.insert(bot, at: 0) }
  }

  // MARK: actions

  /// Moves a chat into a folder, or out of folders with nil (`PATCH /api/bots/:id {section}`).
  public func move(botId: String, toFolder folder: String?) async throws(DuskError) {
    let name = folder?.trimmingCharacters(in: .whitespaces) ?? ""
    guard name.count <= 60 else { throw .invalidInput("folder name over 60 characters") }
    replace(try await requireClient().patchBot(botId: botId, ["section": name.isEmpty ? .null : .string(name)]))
  }

  /// Saves any of a bot's settings (`PATCH /api/bots/:id`), showing them here at once and taking the place's answer;
  /// rolled back if the place refuses.
  public func patch(botId: String, _ fields: JSONObject) async throws(DuskError) {
    let before = bot(botId)
    if var shown = before {
      for (key, value) in fields { shown.raw[key] = value }
      if let name = fields["name"]?.stringValue { shown.name = name }
      if let title = fields["title"]?.stringValue { shown.title = title }
      if let description = fields["description"]?.stringValue { shown.description = description }
      if let color = fields["color"]?.stringValue { shown.color = color }
      if let chief = fields["chiefOfStaff"]?.boolValue { shown.chiefOfStaff = chief }
      replace(shown)
    }
    do throws(DuskError) {
      replace(try await requireClient().patchBot(botId: botId, fields))
    } catch {
      if let before { replace(before) }
      throw error
    }
  }

  /// Changes one of a bot's conversations (`title`, `archivedAt`, `pinned`, …), shown at once and rolled back if the
  /// place refuses.
  public func patchThread(botId: String, threadId: String, _ fields: JSONObject) async throws(DuskError) {
    let before = bot(botId)
    if var shown = before, let index = shown.tasks.firstIndex(where: { $0.threadId == threadId }) {
      for (key, value) in fields { shown.tasks[index].raw[key] = value }
      if let title = fields["title"]?.stringValue { shown.tasks[index].title = title }
      if let archived = fields["archivedAt"] { shown.tasks[index].archivedAt = archived.millis }
      replace(shown)
    }
    do throws(DuskError) {
      replace(try await requireClient().patchThread(botId: botId, threadId: threadId, fields).bot)
    } catch {
      if let before { replace(before) }
      throw error
    }
  }

  /// Deletes one of a bot's conversations: it leaves the list at once and comes back if the place refuses.
  public func deleteThread(botId: String, threadId: String) async throws(DuskError) {
    let before = bot(botId)
    if var shown = before {
      shown.tasks.removeAll { $0.threadId == threadId }
      replace(shown)
    }
    do throws(DuskError) {
      replace(try await requireClient().deleteThread(botId: botId, threadId: threadId))
    } catch {
      if let before { replace(before) }
      throw error
    }
  }

  /// Adds a bot the place just made, or takes its newer copy.
  public func add(_ made: WireBot) {
    upsert(made)
  }

  /// A new bot set up like this one, added to the list at once.
  public func duplicate(botId: String) async throws(DuskError) -> WireBot {
    guard let source = bot(botId) else { throw .invalidInput("unknown bot") }
    let client = try requireClient()
    var create: JSONObject = ["name": .string("\(source.name) copy"), "color": .string(source.color)]
    if let body = source.raw["mascotBody"], !body.isNull { create["mascotBody"] = body }
    let made = try await client.createBot(create)
    var profile: JSONObject = ["name": .string("\(source.name) copy"), "title": .string(source.title), "description": .string(source.description)]
    for key in ["color", "mascotBody", "mascotFaceColor", "voice", "fallback", "notifications", "modelSelection", "computer", "cloudBackend",
                "autoStartVps", "vpsAlias", "avatarUrl", "avatarCrop", "avatarZoom", "avatarFocusX", "avatarFocusY"] {
      if let value = source.raw[key] { profile[key] = value }
    }
    if let soul = try? await client.soul(botId: botId), !soul.isEmpty { profile["soul"] = .string(soul) }
    let copy = (try? await client.patchBot(botId: made.id, profile, copied: true)) ?? made
    upsert(copy)
    return copy
  }

  /// Pins or unpins a chat.
  public func setPinned(botId: String, _ pinned: Bool) async throws(DuskError) {
    replace(try await requireClient().patchBot(botId: botId, ["pinned": .bool(pinned)]))
  }

  /// Marks a chat unread.
  public func markUnread(botId: String) async throws(DuskError) {
    replace(try await requireClient().patchBot(botId: botId, ["unread": .bool(true)]))
  }

  /// Marks a chat's current thread read and clears its dot here at once.
  public func markRead(botId: String) async throws(DuskError) {
    guard let bot = bot(botId) else { throw .invalidInput("unknown bot") }
    try await requireClient().markRead(botId: botId, threadId: bot.threadId)
    guard var now = self.bot(botId) else { return }
    now.unread = false
    now.raw["unread"] = .bool(false)
    replace(now)
  }

  /// Deletes a bot and takes its row away at once (the stream's `bot.deleted` frame follows).
  public func deleteBot(botId: String) async throws(DuskError) {
    try await requireClient().deleteBot(botId: botId)
    bots.removeAll { $0.id == botId }
    previews[botId] = nil
  }

  /// Messages on the place matching `query`, from bot chats only; empty for a blank query.
  public func search(query: String) async throws(DuskError) -> [SearchHit] {
    let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !q.isEmpty else { return [] }
    return try await requireClient().search(q).filter { $0.botId != nil }
  }

  /// Puts the chats in this order (all bot ids, distinct). Applied here at once; rolled back if the place refuses.
  public func reorder(botIds: [String]) async throws(DuskError) {
    let before = bots
    apply(.botsOrder(botIds: botIds))
    do throws(DuskError) {
      try await requireClient().reorderBots(botIds)
    } catch {
      bots = before
      throw error
    }
  }

  /// Puts the folders in this order, shared with the desktop sidebar (`duskbot.sidebarSectionOrder.simple.v1`). The
  /// desktop's built-in sections keep their places (pinned first; bots, rooms and bot threads last).
  public func reorderFolders(_ names: [String]) async throws(DuskError) {
    let first = ["builtin:pinned"], last = ["builtin:bots", "builtin:channels", "builtin:bot-chats"]
    let named = names.map { "section:\($0)" }
    let others = savedSimpleOrder.filter { !first.contains($0) && !last.contains($0) && !named.contains($0) }
    let ids = first + named + others + last
    let before = savedSimpleOrder
    savedSimpleOrder = ids
    recomputeFolderOrder()
    let json = (try? JSONEncoder().encode(ids)).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
    do throws(DuskError) {
      try await requireClient().putSyncedPref(name: Self.simpleOrderPref, value: .string(json))
    } catch {
      savedSimpleOrder = before
      recomputeFolderOrder()
      throw error
    }
  }

  /// Re-reads the list (pull to refresh).
  public func refresh() async throws(DuskError) {
    apply(try await requireClient().bots(messages: 0))
  }

  private func requireClient() throws(DuskError) -> APIClient {
    guard let client else { throw .network(code: -1, description: "not connected") }
    return client
  }
}
