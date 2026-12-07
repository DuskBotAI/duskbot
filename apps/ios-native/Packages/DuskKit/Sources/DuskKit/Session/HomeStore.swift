import Foundation
import Observation

/// One folder of the home list (a desktop sidebar section).
public struct HomeFolder: Sendable, Hashable, Identifiable {
  public var name: String
  public var bots: [WireBot]
  public var unread: Int
  public var id: String { name }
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

  @ObservationIgnored var client: APIClient?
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
    return byName.map { HomeFolder(name: $0.key, bots: $0.value, unread: $0.value.filter(\.unread).count) }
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

  // MARK: snapshot and frames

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
      if let index = bots.firstIndex(where: { $0.id == bot.id }) { bots[index] = bot } else { bots.append(bot) }
      recomputeFolderOrder()
    case .botDeleted(let botId):
      bots.removeAll { $0.id == botId }
    case .botsOrder(let botIds):
      let rank = Dictionary(uniqueKeysWithValues: botIds.enumerated().map { ($1, $0) })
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

  // MARK: actions

  /// Moves a chat into a folder, or out of folders with nil (`PATCH /api/bots/:id {section}`).
  public func move(botId: String, toFolder folder: String?) async throws(DuskError) {
    let name = folder?.trimmingCharacters(in: .whitespaces) ?? ""
    guard name.count <= 60 else { throw .invalidInput("folder name over 60 characters") }
    replace(try await requireClient().patchBot(botId: botId, ["section": name.isEmpty ? .null : .string(name)]))
  }

  /// Pins or unpins a chat.
  public func setPinned(botId: String, _ pinned: Bool) async throws(DuskError) {
    replace(try await requireClient().patchBot(botId: botId, ["pinned": .bool(pinned)]))
  }

  /// Marks a chat unread.
  public func markUnread(botId: String) async throws(DuskError) {
    replace(try await requireClient().patchBot(botId: botId, ["unread": .bool(true)]))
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
