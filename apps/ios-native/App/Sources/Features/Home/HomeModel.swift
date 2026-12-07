import DuskKit
import Foundation
import SwiftUI

/// What the home list draws, in order.
struct HomeLayout {
  /// The default bot first, then every pinned bot.
  var tiles: [WireBot]
  /// Folders without the bots shown as tiles; a folder left empty is dropped.
  var folders: [FolderSection]
  /// Bots in no folder, without the tiles.
  var loose: [WireBot]

  var isEmpty: Bool { tiles.isEmpty && folders.isEmpty && loose.isEmpty }
}

/// One folder as home lists it.
struct FolderSection: Identifiable {
  var name: String
  var bots: [WireBot]
  var unread: Int { bots.filter(\.unread).count }
  var id: String { name }
}

/// The last thing said in a chat, for its row.
struct ChatPreview: Equatable {
  var text: String
  var at: EpochMillis
}

/// A failed home action, with the way to try it again.
struct HomeActionError: Identifiable {
  let id = UUID()
  var title: String
  var message: String
  var retry: (() async -> Void)?
}

/// Home state the stores do not hold: row previews, collapsed folders, reorder mode, search, and the actions DuskKit
/// has no call for yet (delete a bot, mark read).
@Observable
final class HomeModel {
  private(set) var previews: [String: ChatPreview] = [:]
  private(set) var collapsed: Set<String>
  var reordering = false
  var actionError: HomeActionError?
  let search = HomeSearch()

  @ObservationIgnored private(set) weak var session: DuskSession?
  @ObservationIgnored private var previewTask: Task<Void, Never>?

  static let collapsedKey = "dusk.mobile.home.collapsedFolders"

  init() {
    let stored = UserDefaults.standard.string(forKey: Self.collapsedKey).flatMap { try? JSONDecoder().decode([String].self, from: Data($0.utf8)) }
    collapsed = Set(stored ?? [])
  }

  func attach(_ session: DuskSession) {
    self.session = session
    search.session = session
  }

  // MARK: layout

  func layout(_ home: HomeStore) -> HomeLayout {
    let visible = home.visibleBots
    let primary = visible.first(where: \.isDefaultBot)
    let tiles = (primary.map { [$0] } ?? []) + visible.filter { $0.pinned && $0.id != primary?.id }
    let tileIds = Set(tiles.map(\.id))
    let folders = home.folders.compactMap { folder -> FolderSection? in
      let bots = folder.bots.filter { !tileIds.contains($0.id) }
      guard !bots.isEmpty else { return nil }
      return FolderSection(name: folder.name, bots: bots)
    }
    return HomeLayout(tiles: tiles, folders: folders, loose: home.looseBots.filter { !tileIds.contains($0.id) })
  }

  /// Every folder a chat can move to, in the shared order.
  func folderNames(_ home: HomeStore) -> [String] {
    var names = home.folderOrder
    for folder in home.folders where !names.contains(folder.name) { names.append(folder.name) }
    return names
  }

  // MARK: collapsed folders

  func isCollapsed(_ folder: String) -> Bool { !reordering && collapsed.contains(folder) }

  func toggle(_ folder: String) {
    if collapsed.contains(folder) { collapsed.remove(folder) } else { collapsed.insert(folder) }
    let json = (try? JSONEncoder().encode(collapsed.sorted())).map { String(decoding: $0, as: UTF8.self) }
    UserDefaults.standard.set(json, forKey: Self.collapsedKey)
  }

  // MARK: previews

  /// The list snapshot carries no messages, so the row lines come from a second read with a few rows per chat.
  func reloadPreviews() async {
    guard let client = session?.client else { return }
    guard let snapshot = try? await client.bots(messages: 6) else { return }
    var next: [String: ChatPreview] = [:]
    for bot in snapshot.bots {
      let visible = ChatRowFilter.visible(bot.messages ?? [], botId: bot.id)
      if let last = visible.last(where: { !($0.text ?? "").isEmpty }) {
        next[bot.id] = ChatPreview(text: Self.plain(last.text ?? "", fromUser: last.isUser), at: last.at)
      } else if let at = bot.tasks.compactMap({ $0.updatedAt ?? $0.createdAt }).max() {
        next[bot.id] = ChatPreview(text: "", at: at)
      }
    }
    if next != previews { previews = next }
  }

  /// Re-reads previews shortly after the list changes, once.
  func schedulePreviews() {
    previewTask?.cancel()
    previewTask = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(700))
      guard !Task.isCancelled else { return }
      await self?.reloadPreviews()
    }
  }

  /// Markdown reduced to one plain line.
  static func plain(_ text: String, fromUser: Bool) -> String {
    var line = text
    for mark in ["**", "__", "`", "~~"] { line = line.replacingOccurrences(of: mark, with: "") }
    line = line.replacing(/(?m)^\s{0,3}(#{1,6}\s+|[-*+]\s+|>\s?|\d+\.\s+)/, with: "")
    line = line.replacing(/\[([^\]]*)\]\([^)]*\)/) { String($0.output.1) }
    line = line.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    return fromUser ? "You: \(line)" : line
  }

  /// The second line of a row: what the bot is doing while busy, else the last thing said.
  func previewLine(_ bot: WireBot, live: LiveTurnsStore) -> String {
    if bot.activity == "waiting-on-you" { return "Needs you" }
    if bot.raw["waitingForTeammates"].isTruthy { return "Waiting on a teammate…" }
    if bot.busy { return DuskKit.StatusWords.line(for: live.turns[bot.threadId])?.text ?? "Working" }
    let text = previews[bot.id]?.text ?? ""
    return text.isEmpty ? "No messages yet" : text
  }

  func lastAt(_ bot: WireBot) -> EpochMillis {
    previews[bot.id]?.at ?? bot.tasks.compactMap { $0.updatedAt ?? $0.createdAt }.max() ?? 0
  }

  // MARK: actions

  func refresh() async {
    guard let session else { return }
    Haptics.play(.selection)
    let started = Date()
    do throws(DuskError) {
      try await session.home.refresh()
      await reloadPreviews()
    } catch {
      Haptics.play(.error)
      actionError = HomeActionError(title: "Your chats didn't load", message: "Your computer didn't answer this time. It keeps trying by itself, or you can try again now.") { [weak self] in
        await self?.refresh()
      }
    }
    // the spinner stays at least 450ms so a fast answer still reads as a refresh
    let left = 0.45 - Date().timeIntervalSince(started)
    if left > 0 { try? await Task.sleep(for: .seconds(left)) }
  }

  func setPinned(_ bot: WireBot, _ pinned: Bool) {
    perform(failure: pinned ? "Couldn't pin \(bot.name)" : "Couldn't unpin \(bot.name)") { session in
      try await session.home.setPinned(botId: bot.id, pinned)
    }
  }

  func setRead(_ bot: WireBot, _ read: Bool) {
    perform(failure: read ? "Couldn't mark \(bot.name) as read" : "Couldn't mark \(bot.name) as unread") { session in
      if read {
        guard let client = session.client else { throw DuskError.network(code: -1, description: "not connected") }
        try await client.markRead(botId: bot.id, threadId: bot.threadId)
      } else {
        try await session.home.markUnread(botId: bot.id)
      }
    }
  }

  func move(_ bot: WireBot, to folder: String?) {
    Haptics.play(.selection)
    perform(failure: "Couldn't move \(bot.name)") { session in
      try await session.home.move(botId: bot.id, toFolder: folder)
    }
  }

  /// `DELETE /api/bots/:id`; the stream's `bot.deleted` frame takes the row away.
  func delete(_ bot: WireBot) {
    perform(failure: "Couldn't delete \(bot.name)") { session in
      guard let client = session.client else { throw DuskError.network(code: -1, description: "not connected") }
      _ = try await client.data(APIRequest("DELETE", "/api/bots/\(bot.id)"))
      Haptics.play(.success)
    }
  }

  /// Puts `moved` (the bots of one folder, or the loose bots, in their new order) back into the full chat order.
  func reorder(_ moved: [WireBot]) {
    guard let session else { return }
    let ids = Set(moved.map(\.id))
    var queue = moved.map(\.id)[...]
    let order = session.home.bots.map { bot in ids.contains(bot.id) ? queue.popFirst() ?? bot.id : bot.id }
    perform(failure: "Couldn't save the new order") { session in
      try await session.home.reorder(botIds: order)
    }
  }

  func reorderFolders(_ names: [String]) {
    perform(failure: "Couldn't save the folder order") { session in
      try await session.home.reorderFolders(names)
    }
  }

  private func perform(failure title: String, _ action: @escaping (DuskSession) async throws -> Void) {
    guard let session else { return }
    Task {
      do {
        try await action(session)
      } catch {
        Haptics.play(.error)
        let message = (error as? DuskError)?.userMessage ?? "Your computer didn't answer. Check it's online, then try again."
        actionError = HomeActionError(title: title, message: message) { [weak self] in
          self?.perform(failure: title, action)
        }
      }
    }
  }
}

extension WireBot {
  /// The place's default bot: always the first tile, never unpinned or deleted.
  var isDefaultBot: Bool { raw["defaultBot"].isTruthy }
  var initial: String { name.trimmingCharacters(in: .whitespaces).first.map { String($0).uppercased() } ?? "?" }
}
