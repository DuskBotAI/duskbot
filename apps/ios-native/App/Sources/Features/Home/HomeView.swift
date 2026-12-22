import DuskKit
import SwiftUI

/// Screens pushed from home.
enum Route: Hashable {
  /// A bot's chat, on the thread a link or notification named (its current one when nil).
  case chat(botId: String, threadId: String? = nil)
  /// A room of several bots.
  case room(groupId: String)

  var botId: String? {
    switch self {
    case .chat(let botId, _): botId
    case .room: nil
    }
  }
}

/// Home: pinned bots as big mascots, then each folder, then the loose chats, with no headings of its own. The account sits
/// top left; the open place, Search and New chat top right. Search opens its field at the bottom.
struct HomeView: View {
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(HomeModel.self) private var model
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.sheetZoom) private var sheetZoom
  @Environment(\.dynamicTypeSize) private var dynamicTypeSize
  @State private var moveTarget: WireBot?
  @State private var deleteTarget: WireBot?
  @State private var showNewChat = false
  @State private var showNewBot = false
  @State private var arrived = false

  var body: some View {
    let layout = model.layout(session.home)
    List {
      if !chatBeside {
        ConnectionProblemCard().homeRow()
      }
      if model.search.isActive {
        HomeSearchResults()
      } else if model.reordering {
        reorderContent(layout)
      } else if session.home.loaded && layout.isEmpty {
        emptyState
      } else {
        content(layout)
      }
    }
    .transaction(value: model.search.isActive) { $0.animation = nil }
    .listStyle(.plain)
    .scrollContentBackground(.hidden)
    .scrollDismissesKeyboard(.interactively)
    .readableScrollColumn()
    .environment(\.editMode, .constant(model.reordering ? .active : .inactive))
    .environment(\.defaultMinListRowHeight, 0)
    .background(DuskColor.app)
    .opacity(arrived || reduceMotion ? 1 : 0)
    .offset(y: arrived || reduceMotion ? 0 : 6)
    .refreshable { await model.refresh() }
    .safeAreaBar(edge: .bottom) {
      if !model.reordering && model.search.isActive {
        HomeBottomBar(search: model.search)
      }
    }
    .navigationTitle("Chats")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar { toolbar }
    .restoresNavigationBar()
    .animation(DuskMotion.contentMove, value: rowSignature(layout))
    .sheet(item: $moveTarget) { bot in MoveToSheet(bot: bot) }
    .sheet(isPresented: $showNewChat) { NewChatSheet { navigator.openChat($0) }.sheetZoom("newChat", in: reduceMotion ? nil : sheetZoom) }
    .sheet(isPresented: $showNewBot) { CreateBotSheet { navigator.openChat($0) }.sheetZoom("newChat", in: reduceMotion ? nil : sheetZoom) }
    .confirmationDialog(
      deleteTarget.map { "Delete \($0.name)?" } ?? "",
      isPresented: Binding(get: { deleteTarget != nil }, set: { if !$0 { deleteTarget = nil } }),
      titleVisibility: .visible,
      presenting: deleteTarget
    ) { bot in
      Button("Delete \(bot.name)", role: .destructive) { model.delete(bot) }
    } message: { bot in
      Text("This permanently removes \(bot.name), its conversations, files, memory and automations. This cannot be undone.")
    }
    .alert(
      model.actionError?.title ?? "",
      isPresented: Binding(get: { model.actionError != nil }, set: { if !$0 { model.actionError = nil } }),
      presenting: model.actionError
    ) { error in
      if let retry = error.retry { Button("Try again") { Task { await retry() } } }
      Button("OK", role: .cancel) {}
    } message: { error in
      Text(error.message)
    }
    .task(id: session.home.loaded) {
      guard session.home.loaded else { return }
      withAnimation(DuskMotion.listArrive) { arrived = true }
      await model.reloadPreviews()
    }
    .onChange(of: previewKey) { model.schedulePreviews() }
    .task(id: model.search.trimmed) {
      guard model.search.isActive else { return }
      if !model.search.trimmed.isEmpty { try? await Task.sleep(for: .milliseconds(180)) }
      guard !Task.isCancelled else { return }
      await model.search.loadMessages()
    }
  }

  /// A chat is open beside the list, so the connection speaks there, next to what the person is doing, and only there.
  private var chatBeside: Bool { navigator.isSplit && navigator.selectedBotId != nil }

  // MARK: list

  @ViewBuilder
  private func content(_ layout: HomeLayout) -> some View {
    if !layout.tiles.isEmpty {
      if dynamicTypeSize.isAccessibilitySize {
        ForEach(layout.tiles) { bot in row(bot) }
      } else {
        tiles(layout.tiles).homeRow()
      }
    }
    ForEach(layout.folders) { folder in
      let collapsed = model.isCollapsed(folder.name)
      FolderHeader(folder: folder, collapsed: collapsed) {
        Haptics.play(.selection)
        withAnimation(reduceMotion ? nil : DuskMotion.folderToggle) { model.toggle(folder.name) }
      }
      .homeRow()
      if !collapsed {
        ForEach(folder.bots) { bot in row(bot) }
      }
    }
    if !layout.loose.isEmpty {
      ForEach(layout.loose) { bot in row(bot) }
    } else if !layout.tiles.isEmpty && layout.folders.isEmpty && session.home.groups.isEmpty {
      onlyPinnedCard
    }
    if !session.home.groups.isEmpty {
      HomeHeading(title: "Rooms").homeRow()
      ForEach(session.home.groups.sorted { Self.roomActivity($0) > Self.roomActivity($1) }) { group in
        Button { navigator.openRoom(group.id) } label: {
          RoomRow(group: group, bots: session.home.bots, selected: navigator.isSplit && navigator.selectedRoomId == group.id)
        }
          .buttonStyle(RowPressStyle())
          .homeRow()
      }
    }
    Color.clear.frame(height: 12).homeRow()
  }

  private func tiles(_ bots: [WireBot]) -> some View {
    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8, alignment: .top), count: 3), spacing: 16) {
      ForEach(bots) { bot in
        Button { navigator.openChat(bot.id) } label: { PinnedTile(bot: bot) }
          .buttonStyle(PressStyle())
          .contextMenu { menu(bot) } preview: { MenuPreview(bot: bot, session: session, model: model) }
      }
    }
    .padding(.horizontal, 4)
    .padding(.top, 16)
    .padding(.bottom, 12)
  }

  private func row(_ bot: WireBot) -> some View {
    Button { navigator.openChat(bot.id) } label: {
      LiveHomeRow(bot: bot, selected: navigator.isSplit && navigator.selectedBotId == bot.id)
    }
    .buttonStyle(RowPressStyle())
    .homeRow()
    .swipeActions(edge: .leading, allowsFullSwipe: true) {
      if !bot.isDefaultBot {
        Button {
          model.setPinned(bot, !bot.pinned)
        } label: {
          Label(bot.pinned ? "Unpin" : "Pin", systemImage: bot.pinned ? "pin.slash" : "pin")
        }
        .tint(DuskColor.userBubbleNeutral)
      }
    }
    .swipeActions(edge: .trailing, allowsFullSwipe: false) {
      if !bot.isDefaultBot {
        Button(role: .destructive) { deleteTarget = bot } label: { Label("Delete", systemImage: "trash") }
          .tint(DuskColor.danger)
      }
      Button { moveTarget = bot } label: { Label("Move to", systemImage: "folder") }
        .tint(Color(.systemGray))
    }
    .contextMenu { menu(bot) } preview: { MenuPreview(bot: bot, session: session, model: model) }
  }

  @ViewBuilder
  private func menu(_ bot: WireBot) -> some View {
    if !bot.isDefaultBot {
      Button(bot.pinned ? "Unpin" : "Pin", systemImage: bot.pinned ? "pin.slash" : "pin") { model.setPinned(bot, !bot.pinned) }
    }
    Button("Move to", systemImage: "folder") { moveTarget = bot }
    Button(bot.unread ? "Mark as read" : "Mark as unread", systemImage: bot.unread ? "checkmark.message" : "message.badge") {
      model.setRead(bot, bot.unread)
    }
    Button("Profile", systemImage: "person.crop.circle") { navigator.profileBotId = bot.id }
    if let link = Self.desktopLink(bot) {
      ShareLink(item: link, subject: Text(bot.name), message: Text(bot.name)) {
        Label("Open on desktop", systemImage: "desktopcomputer")
      }
    }
    Button("Reorder chats", systemImage: "arrow.up.arrow.down") {
      model.search.close()
      withAnimation(DuskMotion.contentMove) { model.reordering = true }
    }
    if !bot.isDefaultBot {
      Section {
        Button("Delete", systemImage: "trash", role: .destructive) { deleteTarget = bot }
      }
    }
  }

  static func roomActivity(_ group: WireGroup) -> Double {
    group.messages?.last.map { Double($0.at) } ?? group.raw["createdAt"]?.doubleValue ?? 0
  }

  /// The chat's link the desktop app opens (`duskbot://thread/<thread>?bot=<bot>`), to send to a computer.
  static func desktopLink(_ bot: WireBot) -> URL? {
    guard !bot.threadId.isEmpty else { return nil }
    var components = URLComponents()
    components.scheme = "duskbot"
    components.host = "thread"
    components.path = "/" + bot.threadId
    components.queryItems = [URLQueryItem(name: "bot", value: bot.id)]
    return components.url
  }

  // MARK: reorder

  @ViewBuilder
  private func reorderContent(_ layout: HomeLayout) -> some View {
    Text("Drag the handles to put folders and chats in the order you want. Your computer's sidebar follows.")
      .font(DuskFont.geist(15, relativeTo: .subheadline))
      .foregroundStyle(DuskColor.inkSecondary)
      .padding(.horizontal, 12)
      .padding(.vertical, 8)
      .homeRow()
    if layout.folders.count > 1 {
      Section {
        HomeHeading(title: "Folders").homeRow()
        ForEach(layout.folders) { folder in
          Label(folder.name, systemImage: "folder")
            .font(DuskFont.geist(17))
            .foregroundStyle(DuskColor.ink)
            .frame(minHeight: 52)
            .reorderRow()
        }
        .onMove { from, to in
          var names = layout.folders.map(\.name)
          names.move(fromOffsets: from, toOffset: to)
          Haptics.play(.selection)
          model.reorderFolders(names)
        }
      }
    }
    ForEach(layout.folders) { folder in
      reorderSection(folder.name, bots: folder.bots)
    }
    if !layout.loose.isEmpty { reorderSection("Chats", bots: layout.loose) }
  }

  private func reorderSection(_ title: String, bots: [WireBot]) -> some View {
    Section {
      HomeHeading(title: title).homeRow()
      ForEach(bots) { bot in
        HStack(spacing: 14) {
          BotSwatch(bot: bot, size: 36)
          Text(bot.name).font(DuskFont.geist(17)).foregroundStyle(DuskColor.ink)
        }
        .frame(minHeight: 52)
        .reorderRow()
      }
      .onMove { from, to in
        var moved = bots
        moved.move(fromOffsets: from, toOffset: to)
        Haptics.play(.selection)
        model.reorder(moved)
      }
    }
  }

  // MARK: states

  private var emptyState: some View {
    VStack(spacing: 8) {
      Text("No bots yet")
        .font(DuskFont.geist(18, .semibold))
        .foregroundStyle(DuskColor.ink)
      Text("Make your first bot and hand it something to do.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
      Button("Create a bot") { showNewBot = true }
        .font(DuskFont.geist(15, .semibold))
        .foregroundStyle(DuskColor.ink)
        .padding(.horizontal, 16)
        .frame(minHeight: DuskMetric.touch)
        .background(DuskColor.tonal, in: .capsule)
        .buttonStyle(PressStyle())
        .padding(.top, 8)
    }
    .frame(maxWidth: 300)
    .frame(maxWidth: .infinity)
    .padding(.top, 120)
    .homeRow()
  }

  private var onlyPinnedCard: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("Your other chats land here")
        .font(DuskFont.geist(17, .semibold))
        .foregroundStyle(DuskColor.ink)
      Text("Make a bot for a job, like inbox, research or a project, and its chat shows up in this list.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
    }
    .padding(16)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(DuskColor.tonal, in: .rect(cornerRadius: 20))
    .padding(.top, 8)
    .homeRow()
  }

  // MARK: chrome

  @ToolbarContentBuilder
  private var toolbar: some ToolbarContent { homeItems }

  @ToolbarContentBuilder
  private var homeItems: some ToolbarContent {
    if let sheetZoom {
      ToolbarItem(placement: .topBarLeading) { settingsButton }
        .matchedTransitionSource(id: "settings", in: sheetZoom)
    } else {
      ToolbarItem(placement: .topBarLeading) { settingsButton }
    }
    ToolbarItem(placement: .principal) { Color.clear.frame(width: 1, height: 1) }
    if model.reordering {
      ToolbarItem(placement: .topBarTrailing) {
        Button("Done") {
          withAnimation(DuskMotion.contentMove) { model.reordering = false }
        }
        .fontWeight(.semibold)
      }
    } else {
      if PlaceDebug.variant == .menu {
        ToolbarItem(placement: .topBarTrailing) { PlaceButton() }
      } else if let sheetZoom {
        ToolbarItem(placement: .topBarTrailing) { PlaceButton() }
          .sharedBackgroundVisibility(.hidden)
          .matchedTransitionSource(id: "place", in: sheetZoom)
      } else {
        ToolbarItem(placement: .topBarTrailing) { PlaceButton() }
          .sharedBackgroundVisibility(.hidden)
      }
      ToolbarSpacer(.fixed, placement: .topBarTrailing)
      if !model.search.isActive {
        ToolbarItem(placement: .topBarTrailing) { searchButton }
      }
      if let sheetZoom {
        ToolbarItem(placement: .topBarTrailing) { newChatButton }
          .matchedTransitionSource(id: "newChat", in: sheetZoom)
      } else {
        ToolbarItem(placement: .topBarTrailing) { newChatButton }
      }
    }
  }

  private var settingsButton: some View {
    Button { navigator.openSettings() } label: {
      HomeAccountFace(account: session.account, fallback: session.place?.label)
    }
    .accessibilityLabel("You and settings")
  }

  private var searchButton: some View {
    Button {
      withAnimation(reduceMotion ? .easeOut(duration: 0.16) : DuskMotion.morph) { model.search.open() }
    } label: {
      Label("Search", systemImage: "magnifyingglass")
    }
  }

  private var newChatButton: some View {
    Menu {
      Button("New chat", systemImage: "bubble.left") { showNewChat = true }
      Button("New bot", systemImage: "plus.circle") { showNewBot = true }
    } label: {
      Label("New", systemImage: "plus")
    }
    .menuIndicator(.hidden)
  }

  // MARK: change keys

  /// Changes when rows come, go or move, so the list animates those changes.
  private func rowSignature(_ layout: HomeLayout) -> [String] {
    layout.tiles.map(\.id) + layout.folders.flatMap { [$0.name] + ($0.bots.map(\.id)) } + layout.loose.map(\.id) + model.collapsed.sorted()
  }

  /// Changes when a chat may have a new last line.
  private var previewKey: String {
    session.home.bots.map { "\($0.id):\($0.busy):\($0.unread):\($0.tasks.first?.updatedAt ?? 0)" }.joined(separator: "|")
  }
}

/// The signed-in person's face for the toolbar: the head or photo they picked, else a person glyph.
private struct HomeAccountFace: View {
  let account: AccountStore
  let fallback: String?

  var body: some View {
    let profile = account.profile
    if account.isSignedIn {
      let initials = AccountAvatar.initials(name: profile?.name, email: account.email, fallback: fallback)
      AccountAvatar(initials: initials, size: 32, account: profile)
        .frame(width: 32, height: 32)
    } else {
      Image(systemName: "person")
    }
  }
}

/// A row whose last line follows the bot's live turn. The live turn is read here, not in Home's body, so a streaming
/// reply redraws this row alone.
private struct LiveHomeRow: View {
  let bot: WireBot
  let selected: Bool
  @Environment(DuskSession.self) private var session
  @Environment(HomeModel.self) private var model

  var body: some View {
    HomeRow(bot: bot, preview: model.previewLine(bot, live: session.live), at: session.home.lastActivity(bot), selected: selected)
  }
}

/// The card shown above the menu when a row or tile is held.
private struct MenuPreview: View {
  let bot: WireBot
  /// Passed in: a context menu preview is hosted outside the list and does not inherit its environment.
  let session: DuskSession
  let model: HomeModel

  var body: some View {
    let preview = model.previewLine(bot, live: session.live)
    HStack(alignment: .top, spacing: 14) {
      BotSwatch(bot: bot, working: bot.busy)
      VStack(alignment: .leading, spacing: 4) {
        Text(bot.name)
          .font(DuskFont.geist(17, .semibold))
          .foregroundStyle(DuskColor.ink)
        Text(preview)
          .font(DuskFont.rowPreview)
          .foregroundStyle(DuskColor.inkSecondary)
          .lineLimit(4)
      }
      Spacer(minLength: 0)
    }
    .padding(16)
    .frame(width: 300)
    .background(DuskColor.composer)
  }
}

extension View {
  /// A row in reorder mode: on the app ground like every home row, with its drag handle.
  func reorderRow() -> some View {
    listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 12))
      .listRowSeparator(.hidden)
      .listRowBackground(Color.clear)
  }

  /// A home list row: no separator, no ground, the list's 8pt side inset (rows pad 12 more inside).
  func homeRow() -> some View {
    listRowInsets(EdgeInsets(top: 0, leading: 8, bottom: 0, trailing: 8))
      .listRowSeparator(.hidden)
      .listRowBackground(Color.clear)
  }
}
