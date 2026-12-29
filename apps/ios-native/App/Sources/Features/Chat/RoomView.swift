import DuskKit
import OSLog
import SwiftUI

private let roomLog = Logger(subsystem: "bot.dusk.mobile", category: "room")

/// A room: several bots in one conversation. Each reply shows who wrote it; a message goes to the room and its bots
/// answer in turn. The members sheet lists who is in it.
struct RoomView: View {
  let groupId: String
  @Environment(DuskSession.self) private var session
  @State private var messages: [WireMessage] = []
  /// Every row held, the steps the room does not show included, and whether the place has older ones.
  @State private var stored = MessagesPage(messages: [], hasMore: false, activeLeafId: nil)
  @State private var position = ScrollPosition()
  @State private var older = RoomOlderRows()
  @State private var loaded = false
  @State private var failed = false
  @State private var draft = ""
  @State private var sending = false
  @State private var problem: String?
  @State private var showMembers = false
  @State private var selection: TextSelection?
  @State private var picked: [String: String] = [:]
  @State private var queued: [RoomQueuedLine] = []
  @State private var consent = ConsentHold()
  @State private var asks = AskDesk()
  @State private var steps = WaitDesk()
  @Environment(Navigator.self) private var navigator
  @State private var cardTyping = CardTyping()
  @State private var visibleHeight: CGFloat = 0
  /// How far the newest message's end is below the screen.
  @State private var fromEnd = CGFloat.infinity
  /// The app opened on this room and its rows are where they belong.
  @State private var placed = false
  @FocusState private var focused: Bool
  /// Goes up with each new text size.
  @State private var fieldSize = 0

  private var group: WireGroup? { session.home.groups.first { $0.id == groupId } }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        // measured rather than estimated: the end of a tall reply is where the scroll says it is
        VStack(alignment: .leading, spacing: 0) {
          if !loaded && !failed && messages.isEmpty {
            ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
          } else if failed && messages.isEmpty {
            Text("Couldn't load this room. Pull down to try again.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .frame(maxWidth: .infinity)
              .padding(.top, 40)
          } else if messages.isEmpty {
            Text("Say something to the room. Its bots answer in turn.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .multilineTextAlignment(.center)
              .frame(maxWidth: .infinity)
              .padding(.top, 40)
          }
          ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
            row(message, opensGroup: index == 0 || Self.sender(messages[index - 1]) != Self.sender(message))
              .id(message.id)
              .environment(\.cardRowId, message.id)
              .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { older.reading.heights[message.id] = $0 }
          }
          if group?.working == true, messages.last.map(ChatRowShape.waits) != true {
            HStack(spacing: 8) {
              WorkingDots().foregroundStyle(DuskColor.inkSecondary)
              Text(workingName.map { "\($0) is answering" } ?? "Answering")
                .font(DuskFont.geist(14, relativeTo: .footnote))
                .foregroundStyle(DuskColor.inkSecondary)
            }
            .padding(.top, DuskMetric.groupGap)
            .padding(.horizontal, DuskMetric.sideInset)
            .id("working")
          }
          Color.clear.frame(height: 8).id("end")
        }
        .padding(.top, Self.topPadding)
        .background { TextSizeWatch(onChange: textSizeChanged) }
        .background { ScrollViewReach { older.hold.view = $0 } }
      }
      .defaultScrollAnchor(.bottom)
      .scrollPosition($position)
      .onScrollPhaseChange { _, phase in
        older.finger = phase == .tracking || phase == .interacting || phase == .decelerating
        if phase == .interacting { older.readerScrolled = true }
      }
      .onScrollGeometryChange(for: ChatScrollGeometry.self) { ChatScrollGeometry($0) } action: { old, now in
        older.geometry = now
        if now.offsetY != old.offsetY { older.movedAt = CACurrentMediaTime() }
        if older.reading.resizing {
          if now.contentHeight != old.contentHeight { putLineBack() }
          return
        }
        if now.contentHeight == old.contentHeight {
          older.awayFromEnd = now.fromBottom > 4
          older.reading.keep(rows: messages.map(\.id), top: Self.topPadding, at: now)
        }
        if older.joining, now.contentHeight != old.contentHeight, old.fromBottom > 4 {
          // rows joining above a reader leave the distance to the end as it was, so nothing on screen moves; the scroll
          // view, when it is known, has moved with its new size already
          if older.hold.view == nil {
            var quiet = Transaction()
            quiet.disablesAnimations = true
            withTransaction(quiet) { position.scrollTo(y: old.offsetY + now.contentHeight - old.contentHeight + now.insetTop) }
          }
        } else if older.wantsMore {
          showOlder()
        }
      }
      .opacity(navigator.comingBack && !placed ? 0 : 1)
      .task {
        // a cold start drops the scrolls asked for in its first layout
        for _ in 0..<60 where navigator.comingBack && (messages.isEmpty || fromEnd > 4) {
          var quiet = Transaction()
          quiet.disablesAnimations = true
          withTransaction(quiet) { proxy.scrollTo("end", anchor: .bottom) }
          try? await Task.sleep(for: .milliseconds(16))
        }
        placed = true
      }
      .scrollDismissesKeyboard(.interactively)
      .refreshable { await load() }
      .environment(cardTyping)
      .onChange(of: cardTyping.rowId) { _, rowId in
        guard let rowId else { return }
        Task {
          try? await Task.sleep(for: .milliseconds(450))
          if cardTyping.rowId == rowId, cardTyping.fits(visibleHeight) { withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo(rowId, anchor: .bottom) } }
        }
      }
      .onScrollGeometryChange(for: CGFloat.self) { $0.visibleRect.height - $0.contentInsets.top - $0.contentInsets.bottom } action: { _, now in visibleHeight = now }
      .onScrollGeometryChange(for: CGFloat.self) { max(0, $0.contentSize.height - ($0.visibleRect.maxY - $0.contentInsets.bottom)) } action: { _, now in fromEnd = now }
      .onChange(of: focused) {
        if !focused, draft.isBlank { draft = "" }
        // the keyboard takes the end's room: someone reading it keeps it in view
        guard focused, fromEnd < 120 else { return }
        Task {
          try? await Task.sleep(for: .milliseconds(300))
          showEnd(proxy)
        }
      }
      .onChange(of: messages.last?.id) {
        // someone reading further up stays there, unless the news is their own message
        guard fromEnd < 120 || messages.last?.isUser == true else { return }
        showEnd(proxy)
      }
    }
    .background(DuskColor.app)
    .safeAreaInset(edge: .bottom) { composer }
    .navigationTitle(group?.name ?? "Room")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Menu {
          if group?.working == true {
            Button("Stop", systemImage: "stop.circle") { stop() }
          }
          Button("Members", systemImage: "person.2") { TopPresenter.whenSettled { showMembers = true } }
        } label: {
          Image(systemName: "ellipsis")
        }
        .accessibilityLabel("More")
      }
    }
    .sheet(isPresented: $showMembers) { RoomMembersSheet(groupId: groupId) }
    .sheet(isPresented: $consent.asking, onDismiss: { consent.answered(allowed: AIConsentStore.shared.allows(session)) }) { AIConsentSheet() }
    .onChange(of: session.phase) { if !loaded { Task { await load() } } }
    .onAppear {
      guard !loaded, let threadId = group?.threadId else { return }
      stored = MessagesPage(messages: session.chat.keptRoom(threadId: threadId), hasMore: true, activeLeafId: nil)
      messages = stored.messages.filter(Self.shows)
    }
    .onAppear { if draft.isEmpty { draft = ComposerDrafts.shared.words(inRoom: groupId) } }
    .onChange(of: draft) { ComposerDrafts.shared.keep(draft, inRoom: groupId) }
    .task(id: groupId) {
      await load()
      if let client = session.client { try? await client.readRoom(groupId: groupId) }
    }
    .task(id: "\(groupId)|\(group?.working == true)|\(group?.unread == true)") {
      // the stream says when the room works or has news; while it works, its newest messages are read every 2 s
      await load()
      while group?.working == true, !Task.isCancelled {
        try? await Task.sleep(for: .seconds(2))
        await load()
      }
    }
  }

  private var workingName: String? {
    guard let id = group?.raw["busyBotId"]?.stringValue else { return nil }
    return session.home.bot(id)?.name
  }

  private func load() async {
    guard let client = session.client, let threadId = group?.threadId, !threadId.isEmpty else {
      // the app may open on this room before its place has answered
      failed = !loaded && session.phase != .connecting
      return
    }
    do throws(DuskError) {
      let newest = try await client.messages(threadId: threadId, limit: 60)
      session.chat.keepRoom(threadId: threadId, page: newest)
      let page = await OlderRows.filling(newest, upTo: stored.messages, client: client, threadId: threadId)
      stored = page.joined(onto: stored.messages, hasMore: stored.hasMore)
      let shown = stored.messages.filter(Self.shows)
      if shown.count < Self.fullScreen, stored.hasMore { await readOlder() } else { messages = shown }
      dropLanded()
      loaded = true
      failed = false
    } catch {
      failed = true
    }
  }

  /// Messages a room needs before it fills a screen: its bots' steps can fill whole pages and are never shown.
  static let fullScreen = 8

  /// Reads the rows before the oldest one held, until some of them are messages the room shows.
  private func readOlder() async {
    guard !older.fetching, let client = session.client, let threadId = group?.threadId, stored.hasMore, let oldest = stored.messages.first else { return }
    older.fetching = true
    defer { older.fetching = false }
    let rows = await OlderRows.read(client: client, threadId: threadId, before: oldest.id, limit: 60, wanted: Self.fullScreen, draws: Self.shows)
    if rows.error != nil { older.retryAt = Date().addingTimeInterval(2) }
    while !older.still, older.hold.view == nil || !older.runsOut { try? await Task.sleep(for: .milliseconds(16)) }
    // a newest page read meanwhile can reach further back than the row these came before
    guard let index = stored.messages.firstIndex(where: { $0.id == oldest.id }) else { return }
    if !rows.messages.isEmpty { stored.messages.replaceSubrange(..<index, with: rows.messages) }
    if index == 0 || !rows.messages.isEmpty { stored.hasMore = rows.hasMore ?? stored.hasMore }
    var quiet = Transaction()
    quiet.disablesAnimations = true
    older.joining = true
    older.hold.on = older.geometry.fromBottom > 4
    withTransaction(quiet) { messages = stored.messages.filter(Self.shows) }
    await FrameSettle.wait()
    older.joining = false
    older.hold.on = false
  }

  /// The messages before the oldest one shown join ahead of a reader on the way up.
  private func showOlder() {
    guard loaded, older.readerScrolled || !older.geometry.overflows, !older.fetching, stored.hasMore, Date() >= older.retryAt else { return }
    Task {
      await readOlder()
      if older.wantsMore { showOlder() }
    }
  }

  /// Goes to the newest message, and again if its height was not known yet when the scroll was asked for.
  private func showEnd(_ proxy: ScrollViewProxy) {
    Task {
      for _ in 0..<5 {
        withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("end", anchor: .bottom) }
        try? await Task.sleep(for: .milliseconds(260))
        if fromEnd <= 4 { return }
      }
    }
  }

  private static let topPadding: CGFloat = 8

  private func putLineBack() {
    guard let view = older.hold.view else { return }
    older.reading.putBack(rows: messages.map(\.id), top: Self.topPadding, at: older.geometry, in: view)
  }

  /// Someone reading further up keeps their line, and the field is measured anew: the system leaves it as tall as the
  /// larger text was.
  private func textSizeChanged() {
    if older.awayFromEnd { older.reading.whileResizing { putLineBack() } }
    let typing = focused
    fieldSize += 1
    if typing { Task { focused = true } }
  }

  private static func shows(_ message: WireMessage) -> Bool {
    if message.kind == "text" || message.kind.isEmpty { return true }
    guard message.kind != "activity", !ChatRowFilter.isHidden(message, botId: "") else { return false }
    return ChatRowShape.of(message, botName: "", text: ChatAttachmentTags.strip(message.text ?? "")) != .none
  }

  /// Who wrote it: a bot's id, or "you".
  static func sender(_ message: WireMessage) -> String {
    message.isUser ? "you" : (message.from?["botId"]?.stringValue ?? message.from?["name"]?.stringValue ?? "bot")
  }

  @ViewBuilder private func row(_ message: WireMessage, opensGroup: Bool) -> some View {
    let text = ChatAttachmentTags.strip(message.text ?? "")
    if message.isUser {
      Text(text)
        .font(DuskFont.bubble)
        .foregroundStyle(DuskColor.app)
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .background(DuskColor.ink, in: .rect(cornerRadius: 19, style: .continuous))
        .frame(maxWidth: .infinity, alignment: .trailing)
        .padding(.leading, 56)
        .padding(.horizontal, DuskMetric.sideInset)
        .padding(.top, opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
        .textSelection(.enabled)
    } else {
      let bot = message.from?["botId"]?.stringValue.flatMap { session.home.bot($0) }
      let name = message.from?["name"]?.stringValue ?? bot?.name ?? "Bot"
      VStack(alignment: .leading, spacing: 6) {
        if opensGroup {
          HStack(spacing: 8) {
            ChatAvatar(look: bot.map { ChatBotLook(bot: $0) } ?? ChatBotLook(name: name, color: message.from?["color"]?.stringValue ?? "silver", body: nil, faceColor: nil), size: 22)
            Text(name)
              .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
              .foregroundStyle(DuskColor.inkSecondary)
          }
        }
        switch ChatRowShape.of(message, botName: name, text: text) {
        case .ask(let ask):
          AskCardView(ask: ask, name: name, desk: asks, threadId: group?.threadId, botId: ask.askerId, inRoom: true, consent: consent) { Task { await load() } }
        case .wait(let card):
          WaitCardView(card: card, name: name, desk: steps, threadId: group?.threadId, botId: card.askerId) { Task { await load() } }
        case .standIn(let standIn):
          StandInView(standIn: standIn)
        case .message, .none:
          MessageMarkdown(text: text)
            .padding(.horizontal, 14)
            .padding(.vertical, 9)
            .background(DuskColor.ink.opacity(0.05), in: .rect(cornerRadius: 19, style: .continuous))
            .contentShape(.contextMenuPreview, .rect(cornerRadius: 19, style: .continuous))
            .contextMenu {
              Button("Copy message", systemImage: "doc.on.doc") { UIPasteboard.general.string = text }
              Button("Report this reply", systemImage: "exclamationmark.bubble") {
                Task { if await !ReplyReport.send(messageId: message.id, text: text) { problem = ReplyReport.failedSentence } }
              }
            }
            .padding(.trailing, 32)
        }
      }
      .padding(.horizontal, DuskMetric.sideInset)
      .padding(.top, opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
    }
  }

  private var placeholder: String { "Message \(group?.name ?? "the room")" }

  private var composer: some View {
    VStack(alignment: .leading, spacing: 6) {
      if !queued.isEmpty {
        VStack(spacing: 6) {
          ForEach(queued) { line in queuedRow(line) }
        }
        .padding(.horizontal, 12)
      }
      if let problem {
        Label(problem, systemImage: "exclamationmark.circle")
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.danger)
          .padding(.horizontal, 20)
      }
      if !mentionChoices.isEmpty {
        mentionList
      }
      HStack(alignment: .bottom, spacing: 8) {
        TextField(placeholder, text: $draft, selection: $selection,
                  prompt: Text(placeholder).foregroundStyle(DuskColor.inkTertiary), axis: .vertical)
          .font(DuskFont.bubble)
          .lineLimit(1...6)
          .focused($focused)
          .id(fieldSize)
          .padding(.horizontal, 16)
          .padding(.vertical, 11)
          .background(DuskColor.ink.opacity(0.05), in: .rect(cornerRadius: 22, style: .continuous))
        Button {
          send()
        } label: {
          Image(systemName: "arrow.up")
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(DuskColor.app)
            .frame(width: 44, height: 44)
            .background(DuskColor.ink, in: .circle)
        }
        .buttonStyle(.plain)
        .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending)
        .opacity(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0.4 : 1)
        .accessibilityLabel(group?.working == true ? "Send when the room is done" : "Send message")
      }
      .padding(.horizontal, 12)
      .padding(.bottom, 8)
    }
    .padding(.top, 6)
    .background(DuskColor.app)
    .animation(.easeOut(duration: 0.18), value: queued)
    .animation(.easeOut(duration: 0.15), value: mentionChoices.map(\.id))
  }

  // MARK: queue

  private func queuedRow(_ line: RoomQueuedLine) -> some View {
    HStack(spacing: 10) {
      Image(systemName: "clock")
        .font(.system(size: 13, weight: .medium))
        .foregroundStyle(DuskColor.inkTertiary)
        .accessibilityHidden(true)
      Text(line.text)
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.ink)
        .lineLimit(2)
        .frame(maxWidth: .infinity, alignment: .leading)
      Button("Send now") { sendNow(line) }
        .font(DuskFont.geist(14, .medium, relativeTo: .footnote))
        .foregroundStyle(DuskColor.ink)
        .buttonStyle(.borderless)
        .frame(minHeight: 44)
      Button {
        deleteQueued(line)
      } label: {
        Image(systemName: "xmark")
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(DuskColor.inkSecondary)
          .frame(width: 44, height: 44)
      }
      .buttonStyle(.borderless)
      .accessibilityLabel("Delete waiting message")
    }
    .padding(.leading, 14)
    .background(DuskColor.ink.opacity(0.05), in: .rect(cornerRadius: 16, style: .continuous))
    .accessibilityElement(children: .contain)
    .accessibilityLabel("Waiting: \(line.text)")
  }

  private func sendNow(_ line: RoomQueuedLine) {
    guard let client = session.client, let group else { return }
    Haptics.play(.light)
    problem = nil
    Task {
      do throws(DuskError) {
        if try await client.steerRoomQueued(groupId: group.id, threadId: group.threadId, queueId: line.queueId) {
          queued.removeAll { $0.queueId == line.queueId }
          await load()
        } else {
          problem = "The room can't take it mid-answer. It goes out when the room is done."
        }
      } catch {
        problem = "Couldn't send it now. It still goes out when the room is done."
      }
    }
  }

  private func deleteQueued(_ line: RoomQueuedLine) {
    guard let client = session.client, let group else { return }
    Haptics.play(.light)
    queued.removeAll { $0.queueId == line.queueId }
    Task {
      do throws(DuskError) {
        if !(try await client.deleteRoomQueued(groupId: group.id, threadId: group.threadId, queueId: line.queueId)) {
          problem = "It had already gone to the room."
          await load()
        }
      } catch {
        queued.append(line)
        problem = "Couldn't delete it. Try again."
      }
    }
  }

  /// A queued line leaves once the room has taken it: its row carries the queue id, or its words landed after it.
  private func dropLanded() {
    queued.removeAll { line in
      messages.contains { $0.isUser && ($0.raw["queueId"]?.stringValue == line.queueId || $0.text == line.text) }
    }
  }

  // MARK: mentions

  private var members: [WireBot] {
    (group?.memberIds ?? []).compactMap { session.home.bot($0) }
  }

  private var caret: Int {
    guard let selection, case .selection(let range) = selection.indices, range.upperBound <= draft.endIndex else { return draft.count }
    return draft.distance(from: draft.startIndex, to: range.upperBound)
  }

  private var mentionQuery: RoomMentions.Query? { focused ? RoomMentions.query(in: draft, caret: caret) : nil }

  private var mentionChoices: [WireBot] {
    guard let query = mentionQuery else { return [] }
    return Array(RoomMentions.choices(members, query: query.query, name: \.name).prefix(5))
  }

  private var mentionList: some View {
    VStack(spacing: 0) {
      ForEach(mentionChoices) { bot in
        Button {
          pick(bot)
        } label: {
          HStack(spacing: 10) {
            ChatAvatar(look: ChatBotLook(bot: bot), size: 24)
            Text(bot.name)
              .font(DuskFont.geist(16, .medium))
              .foregroundStyle(DuskColor.ink)
            if !bot.title.isEmpty {
              Text(bot.title)
                .font(DuskFont.geist(14, relativeTo: .footnote))
                .foregroundStyle(DuskColor.inkSecondary)
                .lineLimit(1)
            }
            Spacer(minLength: 0)
          }
          .padding(.horizontal, 14)
          .frame(minHeight: 44)
          .contentShape(.rect)
        }
        .buttonStyle(ProfileRowPress())
      }
    }
    .padding(.vertical, 4)
    .background(DuskColor.profileRow, in: .rect(cornerRadius: 16, style: .continuous))
    .overlay { RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(DuskColor.ink.opacity(0.08), lineWidth: 1) }
    .padding(.horizontal, 12)
    .transition(.opacity)
  }

  private func pick(_ bot: WireBot) {
    guard let query = mentionQuery else { return }
    Haptics.play(.selection)
    let result = RoomMentions.insert(draft, query: query, caret: caret, name: bot.name)
    draft = result.text
    picked[bot.id] = bot.name
    let index = draft.index(draft.startIndex, offsetBy: min(result.caret, draft.count))
    selection = TextSelection(insertionPoint: index)
  }

  // MARK: send

  /// Sends the draft, after "Before you chat" when this place has no Allow yet; Not now leaves the draft as it was.
  private func send() {
    let allowed = AIConsentStore.shared.allows(session)
    if !allowed { focused = false }
    consent.run(allowed: allowed) { sendNow() }
  }

  private func sendNow() {
    let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, let client = session.client, let group else { return }
    Haptics.play(.light)
    sending = true
    problem = nil
    let kept = draft
    let mentions = RoomMentions.picks(text, picked: picked)
    draft = ""
    Task {
      defer { sending = false }
      do throws(DuskError) {
        let sent = try await client.sendToRoom(groupId: group.id, threadId: group.threadId, text: text, mentions: mentions)
        picked = [:]
        if case .queued(let queueId, _) = sent { queued.append(RoomQueuedLine(queueId: queueId, text: text)) }
        await load()
      } catch {
        draft = kept
        roomLog.error("room send failed: \(String(describing: error), privacy: .public)")
        problem = if case .http(409, _, _) = error { "The room is busy for a moment. Try again in a few seconds." } else { "That didn't send. Check your connection and try again." }
      }
    }
  }

  private func stop() {
    guard let client = session.client, let group else { return }
    Haptics.play(.medium)
    Task { try? await client.stopRoom(groupId: group.id, threadId: group.threadId) }
  }
}

/// A room's scroll as older messages join it, kept out of observation so scrolling never redraws the room.
private final class RoomOlderRows {
  var geometry = ChatScrollGeometry()
  var readerScrolled = false
  /// A finger or its fling moves the column.
  var finger = false
  var movedAt: CFTimeInterval = 0
  var fetching = false
  var joining = false
  var retryAt = Date.distantPast
  let hold = EndHold()
  let reading = ReadingLine()
  /// Whether the newest message was out of view, as of the last layout that kept its size: smaller text can bring the end
  /// into view by itself.
  var awayFromEnd = false
  /// Within a dozen screens of the oldest message, further than a hard fling goes.
  var wantsMore: Bool { geometry.above < geometry.visibleHeight * 12 }
  /// Near enough that a fling would reach it: what is read joins without waiting for the column to rest.
  var runsOut: Bool { geometry.above < geometry.visibleHeight * 5 }
  /// Nothing moves the column. A slow drag reports no phase until it ends, and an animated scroll with nowhere to go
  /// never reports its end (iOS 27.2), so the column's own moves count.
  var still: Bool { !finger && CACurrentMediaTime() - movedAt > 0.15 }
}

/// Who is in a room: rename it, and switch bots in or out. The room keeps at least one member, and the place may hold a
/// change until the room's turns end.
private struct RoomMembersSheet: View {
  let groupId: String
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var saving = false
  @State private var problem: String?
  @State private var note: String?

  private var group: WireGroup? { session.home.groups.first { $0.id == groupId } }

  var body: some View {
    NavigationStack {
      ProfileScroll {
        ProfileGroup(label: "Name") {
          TextField("Room name", text: $name)
            .font(DuskFont.geist(16, relativeTo: .body))
            .submitLabel(.done)
            .onSubmit { rename() }
            .profileRowPadding()
        }
        ProfileGroup(label: "Bots in this room", footnote: note ?? "Each bot answers in turn. Type @ and a name to ask one directly.") {
          ForEach(session.home.bots.filter { !$0.isDefaultBot || group?.memberIds.contains($0.id) == true }) { bot in
            let member = group?.memberIds.contains(bot.id) == true
            Toggle(isOn: Binding(get: { member }, set: { setMember(bot, $0) })) {
              HStack(spacing: 12) {
                ChatAvatar(look: ChatBotLook(bot: bot), size: 32)
                ProfileRowTitle(title: bot.name, hint: bot.title.isEmpty ? nil : bot.title)
              }
            }
            .tint(DuskColor.switchOn)
            .disabled(saving || (member && (group?.memberIds.count ?? 0) <= 1))
            .profileRowPadding()
          }
        }
        ProfileProblem(text: problem)
      }
      .profilePage(group.map { "\($0.name), \($0.memberIds.count) bots" } ?? "Members")
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button(role: .close) { rename(); dismiss() }.accessibilityLabel("Close")
        }
      }
      .onAppear { name = group?.name ?? "" }
    }
    .presentationDetents([.medium, .large])
  }

  private func rename() {
    let clean = RoomNames.clean(name)
    guard let client = session.client, !clean.isEmpty, clean != group?.name else { return }
    Task {
      do throws(DuskError) {
        _ = try await client.updateRoom(groupId: groupId, name: clean)
        try? await session.home.refresh()
      } catch {
        problem = "Couldn't rename the room. Try again."
      }
    }
  }

  private func setMember(_ bot: WireBot, _ on: Bool) {
    guard let client = session.client, let group else { return }
    var ids = group.memberIds
    if on { if !ids.contains(bot.id) { ids.append(bot.id) } } else { ids.removeAll { $0 == bot.id } }
    guard !ids.isEmpty else { return }
    Haptics.play(.selection)
    saving = true
    problem = nil
    Task {
      defer { saving = false }
      do throws(DuskError) {
        let answer = try await client.updateRoom(groupId: groupId, memberIds: ids)
        note = answer?.memberIds == ids ? nil : "The room changes once its bots finish answering."
        try? await session.home.refresh()
      } catch {
        if case .http(403, _, _) = error { problem = "Only the computer's owner can change who is in a room." } else { problem = "Couldn't change the room. Try again." }
      }
    }
  }
}
