import DuskKit
import SwiftUI
import UIKit

/// One bot's chat (design-spec 2.8): the transcript pinned to its newest row, the streaming reply, the working line,
/// glass chrome over it and the composer in the bottom bar.
struct ChatView: View {
  let botId: String
  /// The thread a link or notification named; the bot's current thread when nil.
  var threadId: String?
  var onOpenProfile: (() -> Void)?
  var onOpenComputer: (() -> Void)?

  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.scenePhase) private var scenePhase
  @State private var transcript = ChatTranscript()
  @State private var reply = ChatReplyState()
  @State private var focus = ChatFocus()
  @State private var attach = AttachPanelModel()
  @State private var position = ScrollPosition()
  @State private var following = true
  @State private var userScrolling = false
  @State private var showLine = false
  @State private var scroll = ChatScrollBox()
  @State private var callBotId: String?
  private var presented: ChatPresentations { navigator.presentations(for: botId) }
  private var actions: ChatActions { presented.actions }
  private var consent: ConsentHold { presented.consent }
  /// The call running in this chat; its bar takes the composer's place.
  private var call: VoiceCall? {
    get { navigator.call?.botId == botId ? navigator.call : nil }
    nonmutating set { navigator.call = newValue }
  }
  /// The oldest row in the stack; rows that arrive later are always added below it.
  @State private var firstShownId: String?
  /// History above the oldest row in the stack, held or still at the place: it has its spinner's room.
  @State private var olderWaits = false
  @State private var opened = false
  @State private var readerScrolled = false
  @State private var timeReveal = TimeReveal()
  /// Where the column sat when a change went in; the first move after it becomes the lift. Kept out of observation:
  /// it is read in the scroll callback of the same frame.
  @State private var liftFrom = LiftMark()
  /// The working line's room at the end of the column: there while the line shows and while it leaves, gone once it
  /// has left, so a chat at rest ends at its last message.
  @State private var lineRoom = false
  /// The rows are taller than the screen between the bars.
  @State private var overflowing = false
  @State private var cardTyping = CardTyping()
  /// The keyboard is rising or falling.
  @State private var keyboardMoving = false
  /// What the live turn last said about the bot working.
  @State private var turnSaysWorking = false
  /// A send waits for its reply until then: the line stays even before the live link reports the turn (it may still be
  /// connecting right after launch).
  @State private var replyDueUntil = Date.distantPast
  /// A landed reply keeps the working line away until then; a turn still running after it brings the line back.
  @State private var lineAwayUntil = Date.distantPast
  /// The words of a send on their way from the composer to their bubble.
  @State private var flight = SendFlight()
  /// The thread whose read mark was already applied on open.
  @State private var restoredThread: String?
  /// The column has been laid out under the bars.
  @State private var measured = false
  /// The column is where it was left.
  @State private var placed = false
  /// Rows the first layout of a chat holds: a screenful, so the push lands at once; older ones join as the reader nears
  /// the top, a jump to a message or the read mark asks for them.
  @State private var openPage = 12
  @State private var applied = AppliedRows()
  @State private var firstPageFill = FirstPageFill()

  static let rowsPerPage = 30
  /// Rows kept ready above the window; with fewer, the place is asked for more.
  static let rowsAhead = 60
  static let bottomPadding: CGFloat = 24
  static let topPadding: CGFloat = 8
  /// Room the jump disc takes over the end of the transcript (its 32pt disc 14pt up its touch frame, 8pt over the
  /// composer, less the column's own bottom padding), so it never sits on the last message.
  static let jumpRoom: CGFloat = 40

  /// The end of a keyboard move that covers its last few points.
  static let keyboardTail: TimeInterval = 0.2

  private var jumpShown: Bool { !following && !transcript.rows.isEmpty }

  init(botId: String, threadId: String? = nil, onOpenProfile: (() -> Void)? = nil, onOpenComputer: (() -> Void)? = nil) {
    self.botId = botId
    self.threadId = threadId
    self.onOpenProfile = onOpenProfile
    self.onOpenComputer = onOpenComputer
  }

  var body: some View {
    let look = ChatBotLook(bot: session.home.bot(botId))
    ScrollView {
      let shown = transcript.rows[shownStart...]
      // the column measures every row it holds, so a streaming reply grows from exact heights instead of lazy
      // estimates that shift it; older rows join it a page at a time as the reader nears the top
      VStack(spacing: 0) {
        if olderWaits {
          OlderRowsSpinner(loading: session.chat.isLoadingOlder)
        }
        VStack(spacing: 0) {
          ForEach(shown) { row in
            ChatRowView(row: row, look: look)
              .equatable()
              .modifier(RowLift(row: row.id))
              .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { scroll.reading.heights[row.id] = $0 }
          }
        }
        .scrollTargetLayout()
        .modifier(TimeRevealShift())
        .modifier(ColumnLift())
        if transcript.rows.isEmpty && session.chat.isLoading {
          ChatSkeleton()
            .transition(.opacity)
        }
        if transcript.rows.isEmpty && !session.chat.isLoading && session.chat.error != nil {
          ChatHistoryProblem { Task { await session.chat.loadHistoryIfMissing() } }
            .transition(.opacity)
        }
        // the line's slot stays at the end whether it shows or not, as the phone web app keeps it, so the line coming
        // and going never moves a row
        if showLine || lineRoom {
          ZStack(alignment: .leading) {
            if showLine {
              ChatWorkingLine(look: look, seed: "\(botId)|\(session.chat.threadId ?? "")")
                .transition(.chatLineExit)
            }
          }
          .frame(maxWidth: .infinity, minHeight: ChatWorkingLine.height, alignment: .leading)
          .padding(.top, DuskMetric.groupGap)
          .padding(.horizontal, DuskMetric.sideInset)
          .modifier(ColumnLift())
        }
      }
      .environment(timeReveal)
      .gesture(HorizontalPan(leftward: true) { phase in
        switch phase {
        case .changed(let dx):
          let pull = max(0, -dx)
          timeReveal.pull = pull <= ChatMotion.timeReveal ? pull : ChatMotion.timeReveal + (pull - ChatMotion.timeReveal) * 0.15
        case .ended:
          withAnimation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.replyRelease) { timeReveal.pull = 0 }
        }
      })
      .padding(.top, Self.topPadding)
      .padding(.bottom, Self.bottomPadding)
      .background { ScrollViewReach { scroll.hold.view = $0 } }
    }
    .contentMargins(.bottom, jumpShown ? Self.jumpRoom : 0, for: .scrollContent)
    .readableScrollColumn()
    .animation(ChatMotion.jumpIn, value: jumpShown)
    // the app opening on this chat draws its first frame before the rows are measured: they show once in place
    .opacity(navigator.comingBack && !placed ? 0 : 1)
    .scrollPosition($position)
    .defaultScrollAnchor(.bottom, for: .initialOffset)
    .defaultScrollAnchor(.top, for: .alignment)
    .defaultScrollAnchor(endAnchor, for: .sizeChanges)
    .onScrollTargetVisibilityChange(idType: String.self, threshold: 0.5) { ids in scroll.visibleIds = ids }
    .onScrollTargetVisibilityChange(idType: String.self, threshold: 0.01) { ids in scroll.touchedIds = ids }
    .scrollDismissesKeyboard(.interactively)
    .scrollEdgeEffectStyle(.soft, for: [.top, .bottom])
    .onScrollPhaseChange { _, phase in
      userScrolling = phase == .tracking || phase == .interacting || phase == .decelerating
      scroll.atRest = phase == .idle
      if userScrolling { readerScrolled = true }
      // the iPhone Duo folding or opening builds this screen anew before the old one goes: its place is kept by then
      if phase == .idle, opened { saveReadMark(thread: session.chat.threadId) }
    }
    .onScrollGeometryChange(for: ChatScrollGeometry.self) { ChatScrollGeometry($0) } action: { old, now in
      scroll.geometry = now
      if now.offsetY != old.offsetY, !scroll.joiningAbove { scroll.moved(by: now.offsetY - old.offsetY) }
      if now.overflows != overflowing { overflowing = now.overflows }
      if !measured, now.insetTop > 0, !transcript.rows.isEmpty {
        measured = true
        if navigator.comingBack { putInPlace() }
      }
      if now.width > 0 { flight.columnWidth = now.width }
      if !following {
        if scroll.reading.resizing {
          if now.contentHeight != old.contentHeight { putLineBack() }
          return
        }
        if now.contentHeight == old.contentHeight {
          keepLine()
        } else if scroll.joiningAbove {
          // rows joining above a reader leave the distance to the end as it was, so nothing on screen moves; the scroll
          // view, when it is known, has moved with its new size already
          if scroll.view == nil {
            var quiet = Transaction()
            quiet.disablesAnimations = true
            withTransaction(quiet) { position.scrollTo(y: old.offsetY + now.contentHeight - old.contentHeight + now.insetTop) }
          }
          return
        }
      }
      if wantsOlder { showOlder() }
      // the column moved to keep a change in view: the rows are drawn back where they were, then eased up; a reader
      // brought down from far up rises the last screen of the way
      if let from = liftFrom.offsetY {
        if now.offsetY != from {
          liftFrom.offsetY = nil
          // the column moves by what it gained at its end, never more: a move larger than that is not this change's
          let grew = max(0, now.contentHeight - liftFrom.contentHeight)
          flight.shift(min(now.offsetY - from, grew, now.visibleHeight))
        }
        return
      }
      // the iPhone Duo folding builds this screen a few times over, some never laid out: those know nothing of its end
      if now.fromBottom <= 4, measured {
        if !following {
          following = true
          if let thread = session.chat.threadId { ChatReadMarks.set(nil, thread: thread) }
        }
      } else if userScrolling && following {
        following = false
      } else if following && scroll.atRest && now.overflows {
        // a slow drag reports no phase until it ends (iOS 27.2): a column that moved with its sizes as they were was
        // moved by the reader's finger
        if !keyboardMoving && now.contentHeight == old.contentHeight && now.visibleHeight == old.visibleHeight && now.overflows == old.overflows {
          if now.fromBottom > old.fromBottom { following = false }
          return
        }
        // the bottom anchor holds only a column that already overflowed: a first page, or a column the bars or the
        // text size made taller than the screen, is put at its end
        pinToEnd()
      }
    }
    .overlay {
      if attach.isOpen {
        Color.clear
          .contentShape(.rect)
          .onTapGesture(coordinateSpace: .global) { point in
            if !attach.tap(at: point) { withAnimation(ComposerMotion.panelClose) { attach.close() } }
          }
          .accessibilityHidden(true)
      }
    }
    .overlay(alignment: .bottom) {
      JumpToLatest(visible: jumpShown) { jumpToLatest() }
        .padding(.bottom, 8)
    }
    .safeAreaBar(edge: .top) { ChatTopBar(botName: look.name, lineSpeaks: showLine || turnSaysWorking) }
    .safeAreaBar(edge: .bottom) {
      ZStack {
        if let call {
          ChatCallBar(call: call)
            .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 12)))
        } else {
          ComposerBar(store: session.chat, attach: attach, onCall: startCall)
            .transition(.opacity)
        }
      }
      .animation(ChatMotion.callSwap, value: call == nil)
      .geometryGroup()
      .readableColumn()
    }
    .overlay { SendFlightMirror() }
    .onChange(of: callBotId) { _, id in
      guard let id, call == nil else { return }
      consent.run(allowed: AIConsentStore.shared.allows(session)) {
        actions.stopSpeaking()
        let next = VoiceCall(session: session, botId: id, script: VoiceCallLaunch.script)
        call = next
        Task { await next.start() }
      } declined: {
        callBotId = nil
      }
    }
    .onChange(of: call == nil) { _, ended in
      if ended {
        if navigator.callBotId == botId { navigator.callBotId = nil }
      } else {
        navigator.callBotId = botId
      }
    }
    .onChange(of: call?.phase) { _, phase in
      if phase == .ended {
        call = nil
        callBotId = nil
      }
    }
    .systemInbox(botId: botId) { DispatchQueue.main.async { startCall() } }
    .background(DuskColor.app)
    .modifier(ChatSheets(bar: ChatBar(look: look, crumb: crumb, statusQuiet: showLine || turnSaysWorking, onProfile: onOpenProfile.map(openOverKeyboard),
                                      onConversations: openOverKeyboard { presented.sheet = .conversations }, onComputer: onOpenComputer, more: moreActions(botName: look.name)),
                         focus: focus, land: land))
    .environment(focus)
    .environment(reply)
    .environment(flight)
    .environment(actions)
    .environment(consent)
    .environment(presented.asks)
    .environment(presented.steps)
    .environment(cardTyping)
    .onChange(of: cardTyping.rowId) { _, rowId in if let rowId { restCard(rowId) } }
    .background { LongTurnActivity(botId: botId) }
    .background {
      LiveTurnWatch(onReply: apply, onWorking: turnWorking)
      TextSizeWatch(onChange: keepLineWhileResizing)
    }
    .task(id: "\(botId)|\(threadId ?? "")") {
      opened = false
      await session.chat.open(botId: botId, threadId: threadId)
      session.reportPresence()
      if applied.matches(session.chat) { restoreReadMark() } else { apply() }
      opened = true
      showOlder()
      if let id = navigator.focusMessageId {
        navigator.focusMessageId = nil
        focus.request = id
      }
      if let name = VoiceCallLaunch.botName, name == session.home.bot(botId)?.name { callBotId = botId }
    }
    .onChange(of: session.chat.messages) { apply() }
    .onChange(of: session.chat.activeLeafId) { apply() }
    .onChange(of: session.isLive) { _, live in
      if live, wantsOlder { showOlder() }
    }
    .onChange(of: session.chat.threadId) { old, _ in
      saveReadMark(thread: old)
      flight.settle()
      firstShownId = nil
      openPage = 12
      firstPageFill.cancel()
      scroll.settled = false
      restoredThread = nil
      following = true
      focus.finding = false
    }
    .onChange(of: scenePhase) { _, phase in
      if phase == .background {
        saveReadMark(thread: session.chat.threadId)
        session.chat.remember()
      }
    }
    .onAppear {
      scroll.left = false
      presented.startConversation = startConversation
      showHeldRows()
    }
    .onDisappear {
      scroll.left = true
      saveReadMark(thread: session.chat.threadId)
      session.chat.remember()
      actions.stopSpeaking()
      navigator.chatDisappeared(botId)
    }
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification), perform: keyboardMoves)
  }

  /// The profile opened while the field has the keyboard: the field lets go in the same tap, so the keyboard falls while
  /// the sheet rises.
  private func openOverKeyboard(_ open: @escaping () -> Void) -> () -> Void {
    {
      UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
      open()
    }
  }

  /// The composer rides down with the keyboard and turns into the call bar as it lands: the bar's first layout is a
  /// long frame, which in the middle of the fall leaves the composer hanging over the transcript.
  private func startCall() {
    let call = openOverKeyboard { callBotId = botId }
    openOverKeyboard {
      let left = scroll.keyboardUntil - CACurrentMediaTime() - Self.keyboardTail
      guard left > 0 else { return call() }
      Task {
        try? await Task.sleep(for: .seconds(left))
        call()
      }
    }()
  }

  /// The open conversation's name beside the bot's, for a bot with two or more.
  private var crumb: String? {
    let all = BotConversation.all(of: session.home.bot(botId), current: session.chat.botId == botId ? session.chat.threadId : nil)
    guard all.count > 1 else { return nil }
    return all.first(where: \.current)?.label ?? "Main chat"
  }

  private func moreActions(botName: String) -> ChatMoreActions {
    ChatMoreActions(
      find: { withAnimation(.easeOut(duration: 0.2)) { focus.finding = true } },
      transcript: { session.chat.botId == botId ? ChatTranscriptText.markdown(session.chat, botName: botName) : nil },
      model: { presented.sheet = .model },
      newConversation: startConversation,
      botId: botId,
      stop: {
        Haptics.play(.medium)
        Task { try? await session.chat.stop() }
      }
    )
  }

  private func startConversation() {
    Task {
      do throws(DuskError) {
        try await session.chat.newThread(botId: botId)
        Haptics.play(.success)
      } catch {
        Haptics.play(.error)
        actions.problem = ChatProblem(title: "Couldn't start a new conversation", retry: startConversation)
      }
    }
  }

  /// Loads a message if it is not held yet, scrolls it to the middle of the screen and rings it for a moment.
  private func land(on messageId: String) {
    focus.request = nil
    Task {
      guard await session.chat.reveal(messageId) else {
        Haptics.play(.error)
        actions.problem = ChatProblem(title: "Couldn't open that message", sentence: "It may have been deleted. Try again in a moment.") {
          focus.request = messageId
        }
        return
      }
      apply()
      guard let index = transcript.rows.firstIndex(where: { $0.message?.id == messageId }) else { return }
      let rowId = transcript.rows[index].id
      var quiet = Transaction()
      quiet.disablesAnimations = true
      withTransaction(quiet) {
        openPage = Self.rowsPerPage
        if index < shownStart { firstShownId = transcript.rows[max(0, index - 6)].id }
      }
      following = false
      readerScrolled = true
      try? await Task.sleep(for: .milliseconds(60))
      withAnimation(reduceMotion ? nil : ChatMotion.jumpGlide) { position.scrollTo(id: rowId, anchor: .center) }
      focus.ring(messageId)
    }
  }

  /// A card being typed into rests just above the field once the keyboard is up; the newest row does so by itself.
  private func restCard(_ rowId: String) {
    // the keyboard takes about half: a newest card that fits in the rest stays at the end by itself
    guard rowId != transcript.rows.last?.id || !cardTyping.fits(scroll.geometry.visibleHeight / 2) else { return }
    following = false
    readerScrolled = true
    Task {
      // the first keyboard after a cold start can begin its move well after the field takes focus, so look twice
      for wait in [60, 600] {
        try? await Task.sleep(for: .milliseconds(wait))
        while keyboardMoving { try? await Task.sleep(for: .milliseconds(60)) }
        guard cardTyping.rowId == rowId, !userScrolling, cardTyping.fits(scroll.geometry.visibleHeight) else { return }
        position = ScrollPosition()
        withAnimation(reduceMotion ? nil : ChatSpring.animation) { position.scrollTo(id: rowId, anchor: .bottom) }
      }
    }
  }

  /// The column's bottom anchor carries a following reader's last row with the keyboard on its own curve; a jump to the
  /// end in the middle of that move is what made a short chat drop and catch up, so none is made until it ends.
  private func keyboardMoves(_ note: Notification) {
    // with a menu open over the focused field the keyboard repeats its frame change several times a second without
    // moving (iOS 27.2); answering each redraws the bar, which rebuilds the open menu under the finger
    let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect
    guard frame == nil || frame != scroll.keyboardFrame else { return }
    scroll.keyboardFrame = frame
    let duration = note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0.35
    scroll.keyboardUntil = CACurrentMediaTime() + duration + 0.1
    keyboardMoving = true
    Task {
      try? await Task.sleep(for: .seconds(duration + 0.1))
      guard CACurrentMediaTime() >= scroll.keyboardUntil else { return }
      keyboardMoving = false
      if wantsOlder, !scroll.keyboardUp { showOlder() }
      // a short chat the keyboard made too tall for the screen shows its last row once the keyboard has settled
      guard following, !userScrolling, scroll.geometry.overflows, scroll.geometry.fromBottom > 4 else { return }
      withAnimation(reduceMotion ? nil : ChatSpring.animation) { position.scrollTo(edge: .bottom) }
    }
  }

  /// A following reader's column keeps its end in view as it changes size, except a short chat while the keyboard
  /// moves: anchored to the end it would be drawn past its top and spring back at the first touch.
  private var endAnchor: UnitPoint? {
    guard following else { return nil }
    return keyboardMoving && !overflowing ? nil : .bottom
  }

  /// Puts the newest row at the bottom edge. Only while the rows overflow: with a column shorter than the screen the
  /// edge scroll lands past the end (iOS 27.2), and the rows already sit under the top bar.
  private func pinToEnd() {
    guard scroll.geometry.overflows, CACurrentMediaTime() > scroll.keyboardUntil else { return }
    var quiet = Transaction()
    quiet.disablesAnimations = true
    withTransaction(quiet) { position.scrollTo(edge: .bottom) }
    // a held chat measures its rows during the push, and a scroll asked for in that pass is dropped (it opened at the
    // top); ask once more on the next turn, still before the first frame shows
    DispatchQueue.main.async {
      guard following, !userScrolling, scroll.geometry.fromBottom > 4 else { return }
      withTransaction(quiet) { position.scrollTo(edge: .bottom) }
    }
  }

  /// Rows the store already holds for this chat (prefetched on the tap) go into the first frame of the push.
  private func showHeldRows() {
    guard session.chat.botId == botId else { return }
    session.chat.takeHeldRows()
    apply()
  }

  /// Rebuilds the rows and commits them with the motion the change calls for: a send rides in from the field with the
  /// column rising to make room, a landed reply grows in as the column rises, anything else lands without motion. A
  /// change that comes while another is still moving adds to that move.
  private func apply() {
    let name = session.home.bot(botId)?.name ?? ""
    applied.note(session.chat)
    let change = transcript.rebuild(chat: session.chat, botName: name)
    if change.sent, let sent = change.rows.last(where: { $0.isUser && $0.arrives }) {
      Haptics.play(.light)
      send(sent.id, text: sent.message?.text) { transcript.commit(change) }
    } else if change.landed && opened {
      // the reply takes the working line's place in one step, then the column rises to show it, as a send does
      let kept = Self.keptBelow(change.rows, shown: transcript.rows)
      riseColumn {
        replyTakesLine(keepRoom: !kept.isEmpty)
        flight.hold(kept)
        transcript.commit(change)
      }
    } else {
      var quiet = Transaction()
      quiet.disablesAnimations = true
      withTransaction(quiet) { transcript.commit(change) }
    }
    if !scroll.joiningOlder { showOlderRoom() }
    DuskPerf.mark("chat.apply rows=\(transcript.rows.count)")
    if change.sent { DuskPerf.mark("send.row") }
    fillFirstPageWhenStill()
    if change.landed && opened {
      Haptics.play(.soft)
      if actions.speakNextReply, let landed = transcript.rows.last(where: { !$0.isUser })?.message {
        actions.speakNextReply = false
        actions.toggleSpeech(landed, text: ChatAttachmentTags.strip(landed.text ?? ""), client: session.client, botId: session.chat.botId)
      }
    }
    restoreReadMark()
  }

  /// The reply takes the working line's place in the frame it lands: the line goes at once, never fading on under the
  /// new bubble, and comes back after a moment only if the bot is still at work. A reply landing above a queued send
  /// keeps the line's room, so the send does not move.
  private func replyTakesLine(keepRoom: Bool = false) {
    replyDueUntil = .distantPast
    lineAwayUntil = Date().addingTimeInterval(1.5)
    showLine = false
    if !keepRoom { lineRoom = false }
    Task {
      try? await Task.sleep(for: ChatMotion.lineBackAfterReply)
      if session.chat.isWorking && !session.chat.waitsOnPerson && !showLine {
        setLine(true)
      } else if !showLine && lineRoom {
        riseColumn { lineRoom = false }
      }
    }
  }

  /// Changes the end of the column in one step with nothing animating; the column keeps its end in view, and the rows
  /// are drawn back where they were and rise to their new place on the transcript's spring, so the column never jumps.
  private func riseColumn(scrollDown: Bool = false, _ change: () -> Void) {
    var quiet = Transaction()
    quiet.disablesAnimations = true
    // before the first layout the rows have no place to rise from
    guard !reduceMotion, measured, following || scrollDown else {
      if reduceMotion { flight.settle() }
      withTransaction(quiet) {
        change()
        if scrollDown { position.scrollTo(edge: .bottom) }
      }
      return
    }
    // the window keeps its oldest row, so the column grows by the new rows alone and its move is the lift
    if firstShownId == nil, transcript.rows.indices.contains(shownStart) { firstShownId = transcript.rows[shownStart].id }
    if liftFrom.offsetY == nil {
      liftFrom.offsetY = scroll.geometry.offsetY
      liftFrom.contentHeight = scroll.geometry.contentHeight
    }
    let mark = liftFrom.next()
    flight.beginChange()
    following = true
    withTransaction(quiet) {
      change()
      if scrollDown { position.scrollTo(edge: .bottom) }
    }
    // a change that did not move the column (it still fits the screen) leaves no lift to wait for
    FrameSettle.after {
      liftFrom.clear(mark)
      showEndIfLeftBelow()
    }
  }

  /// The bottom anchor holds only a column that already overflowed, so the reply that first makes a short chat taller
  /// than the room over the keyboard would stay behind it: a following reader is taken to its end.
  private func showEndIfLeftBelow() {
    guard following, !userScrolling, scroll.geometry.overflows, scroll.geometry.fromBottom > 4, CACurrentMediaTime() > scroll.keyboardUntil else { return }
    withAnimation(reduceMotion ? nil : ChatSpring.animation) { position.scrollTo(edge: .bottom) }
  }

  /// A send leaves the composer: its words ride from the field to the sent bubble while the column rises to make room,
  /// both on the transcript's spring. A reader scrolled up is brought down to it.
  private func send(_ id: String, text: String?, commit: () -> Void) {
    let near = following || scroll.geometry.fromBottom <= 20
    if let text {
      let words = ChatAttachmentTags.strip(text)
      if !near || !flight.board(words, row: id) { flight.drop(words) }
    }
    replyDueUntil = Date().addingTimeInterval(Self.replyGrace)
    riseColumn(scrollDown: !near) {
      commit()
      showLine = true
      lineRoom = true
    }
    Task {
      try? await Task.sleep(for: .seconds(Self.replyGrace))
      if Date() >= replyDueUntil, !turnSaysWorking { setLine(false) }
    }
  }

  /// A reply that lands above a row already shown (a queued send waiting below it) keeps that row where it is: the new
  /// rows from the first one above it down stay put while the rows above rise to make room.
  static func keptBelow(_ rows: [ChatRow], shown: [ChatRow]) -> Set<String> {
    let before = Set(shown.map(\.id))
    guard let last = rows.lastIndex(where: { before.contains($0.id) }),
          let first = rows[..<last].firstIndex(where: { !before.contains($0.id) }) else { return [] }
    return Set(rows[first...].map(\.id))
  }

  /// How long a send holds the working line with no turn reported, before the line goes.
  static let replyGrace: TimeInterval = 8

  private func turnWorking(_ working: Bool) {
    turnSaysWorking = working
    if working && Date() < lineAwayUntil { return }
    if !working && Date() < replyDueUntil { return }
    setLine(working)
  }

  /// The working line comes in under the last row with the column rising to make its room; on leaving it fades, then
  /// the column settles back down to the last message.
  private func setLine(_ on: Bool) {
    guard on != showLine else { return }
    if on {
      riseColumn {
        showLine = true
        lineRoom = true
      }
    } else {
      withAnimation(ChatWorkingLine.exit(reduceMotion: reduceMotion)) { showLine = false } completion: {
        if !showLine { riseColumn { lineRoom = false } }
      }
    }
  }

  /// Opens a thread left mid-way at the row the reader last had at the bottom of the screen.
  private func restoreReadMark() {
    guard let thread = session.chat.threadId, restoredThread != thread, !transcript.rows.isEmpty else { return }
    restoredThread = thread
    guard let mark = ChatReadMarks.mark(thread: thread),
          let index = transcript.rows.firstIndex(where: { $0.id == mark }), index < transcript.rows.count - 1 else { return }
    readerScrolled = true
    var quiet = Transaction()
    quiet.disablesAnimations = true
    withTransaction(quiet) {
      openPage = Self.rowsPerPage
      if index < shownStart { firstShownId = transcript.rows[max(0, index - 6)].id }
      following = false
      position.scrollTo(id: mark, anchor: .bottom)
    }
    // same as pinToEnd: during the push the first ask can be dropped
    DispatchQueue.main.async {
      guard !following, !userScrolling else { return }
      withTransaction(quiet) { position.scrollTo(id: mark, anchor: .bottom) }
    }
  }

  /// A cold start drops the scrolls asked for in its first layout, so they are asked again until the column is there.
  private func putInPlace() {
    var quiet = Transaction()
    quiet.disablesAnimations = true
    Task {
      for _ in 0..<30 where !userScrolling {
        let mark = following ? nil : session.chat.threadId.flatMap(ChatReadMarks.mark(thread:))
        if mark.map(scroll.visibleIds.contains) ?? (scroll.geometry.fromBottom <= 4 || !scroll.geometry.overflows) { break }
        withTransaction(quiet) {
          position = ScrollPosition()
          if let mark { position.scrollTo(id: mark, anchor: .bottom) } else { position.scrollTo(edge: .bottom) }
        }
        try? await Task.sleep(for: .milliseconds(16))
      }
      placed = true
    }
  }

  /// Remembers the newest row on screen for a thread left while scrolled up; leaving at the end forgets it.
  private func saveReadMark(thread: String?) {
    guard let thread, measured, !transcript.rows.isEmpty else { return }
    if following || scroll.geometry.fromBottom <= 4 {
      ChatReadMarks.set(nil, thread: thread)
      return
    }
    // inside a reply taller than the screen no row is half on it
    let ids = Set(scroll.visibleIds.isEmpty ? scroll.touchedIds : scroll.visibleIds)
    guard let last = transcript.rows.last(where: { ids.contains($0.id) }) else { return }
    // a reply that streamed in carries its live id only for this screen; the next open knows it by its message id
    ChatReadMarks.set(last.id.hasPrefix("live-") ? last.message?.id : last.id, thread: thread)
  }

  /// Glides to the newest row; from more than three screens up it starts three screens from the end.
  private func jumpToLatest() {
    following = true
    let geometry = scroll.geometry
    guard geometry.overflows else { return }
    let screens = geometry.fromBottom / max(1, geometry.visibleHeight)
    if screens > 3 && !reduceMotion {
      position.scrollTo(y: geometry.contentHeight - geometry.visibleHeight * 4)
    }
    withAnimation(reduceMotion ? nil : ChatMotion.jumpGlide) { position.scrollTo(edge: .bottom) }
  }

  private var shownStart: Int {
    let rows = transcript.rows
    if let firstShownId, let index = rows.firstIndex(where: { $0.id == firstShownId }) { return index }
    return max(0, rows.count - openPage)
  }

  /// The rows above the first screenful start to join once the chat has sat still at its end: laying one out can hold the
  /// main thread for a frame or two, so it stays clear of a tap on the field, a scroll, the keyboard and a send.
  private func fillFirstPageWhenStill() {
    firstPageFill.stillTicks = 0
    guard firstPageFill.task == nil, !scroll.settled else { return }
    firstPageFill.task = Task {
      defer { firstPageFill.task = nil }
      while firstPageFill.stillTicks < FirstPageFill.ticksToWait {
        try? await Task.sleep(for: .milliseconds(50))
        if Task.isCancelled { return }
        let still = following && !userScrolling && !keyboardMoving && scroll.atRest
        firstPageFill.stillTicks = still ? firstPageFill.stillTicks + 1 : 0
      }
      scroll.settled = true
      // a shared photo that lands in the field while the chat slides in makes the field taller, and the scroll asked for
      // then is dropped
      if scroll.geometry.fromBottom > 4 { pinToEnd() }
      DuskPerf.mark("chat.settled rows=\(transcript.rows.count - shownStart)")
      if wantsOlder { showOlder() }
    }
  }

  /// Less history is joined above the reader than they could fling through: forty screens for one on the way up, half
  /// that for one who sits at the end and may never go.
  private var wantsOlder: Bool { scroll.geometry.above < scroll.geometry.visibleHeight * (following ? 20 : 40) }

  private func showOlderRoom() {
    let waits = !transcript.rows.isEmpty && (session.chat.hasMore || shownStart > 0)
    if waits != olderWaits { olderWaits = waits }
  }

  /// Asks for history and joins what is held, ahead of a reader on the way up. What is on screen stays where it is.
  private func showOlder() {
    // the first page lands with the top in view for a moment; only a reader who scrolled up, a column that does not
    // fill the screen, or a chat that has settled asks for more
    guard measured, !scroll.left, !scroll.reading.resizing, readerScrolled || scroll.settled || (opened && !scroll.geometry.overflows),
          transcript.rows.indices.contains(shownStart) else { return }
    // what arrives waits above the window until it joins
    firstShownId = transcript.rows[shownStart].id
    readOlder()
    joinOlder()
  }

  /// Keeps `rowsAhead` rows above the window, whatever the column is doing: they are not drawn until they join.
  private func readOlder() {
    guard !scroll.readingOlder, session.chat.hasMore, shownStart < Self.rowsAhead, Date() >= scroll.olderRetryAt, let thread = session.chat.threadId else { return }
    scroll.readingOlder = true
    Task {
      let held = session.chat.messages.count
      await session.chat.loadOlder(limit: 200, showing: Self.rowsPerPage)
      scroll.readingOlder = false
      guard !scroll.left, thread == session.chat.threadId else { return }
      if session.chat.messages.count == held { scroll.olderRetryAt = Date().addingTimeInterval(2) }
      apply()
      if wantsOlder { showOlder() }
    }
  }

  /// Held rows join the column until there is plenty above the reader. Laying out a long reply holds the main thread for
  /// two or three frames, so they join one at a time, while the column rests; during a fling only when it would otherwise
  /// run out of rows.
  private func joinOlder() {
    guard !scroll.joiningOlder, olderWaits, let thread = session.chat.threadId else { return }
    scroll.joiningOlder = true
    Task {
      defer { scroll.joiningOlder = false }
      while wantsOlder || shownStart == 0 {
        // with no hold on the scroll view the column is only moved while it rests
        while !scroll.left, keyboardMoving || ((userScrolling || !scroll.still) && (scroll.view == nil || !scroll.runsOut)) {
          try? await Task.sleep(for: .milliseconds(16))
        }
        // someone typing at the end is not on the way up
        guard !scroll.left, !scroll.reading.resizing, !(following && scroll.keyboardUp), thread == session.chat.threadId, let firstShownId,
              let index = transcript.rows.firstIndex(where: { $0.id == firstShownId }) else { return }
        let done = index == 0
        if done, session.chat.hasMore || !olderWaits { return }
        var quiet = Transaction()
        quiet.disablesAnimations = true
        withTransaction(quiet) {
          scroll.joiningAbove = true
          scroll.hold.on = !following
          self.firstShownId = transcript.rows[max(0, index - 1)].id
          showOlderRoom()
        }
        await FrameSettle.wait()
        scroll.joiningAbove = false
        scroll.hold.on = false
        if done { return }
      }
    }
  }

  // MARK: keeping the reader's place

  private var columnTop: CGFloat { Self.topPadding + (olderWaits ? OlderRowsSpinner.height : 0) }

  private func keepLine() {
    scroll.reading.keep(rows: transcript.rows[shownStart...].map(\.id), top: columnTop, at: scroll.geometry)
  }

  private func putLineBack() {
    guard let view = scroll.view else { return }
    scroll.reading.putBack(rows: transcript.rows[shownStart...].map(\.id), top: columnTop, at: scroll.geometry, in: view)
  }

  /// The text size or bold text changed: every row takes a new height, over a few layout passes. A following reader's
  /// column keeps its end; anyone further up keeps the line they were on.
  private func keepLineWhileResizing() {
    guard measured, !following else { return }
    position = ScrollPosition()
    scroll.reading.whileResizing { putLineBack() }
  }
}

/// The store's rows the transcript was last built from, so an open whose fetched page matches the held one is not built
/// twice.
final class AppliedRows {
  private var messages: [WireMessage]?
  private var leafId: String?

  func note(_ chat: ChatStore) {
    messages = chat.messages
    leafId = chat.activeLeafId
  }

  func matches(_ chat: ChatStore) -> Bool {
    messages == chat.messages && leafId == chat.activeLeafId
  }
}

/// The wait for a still chat before the rest of its first page joins.
final class FirstPageFill {
  static let ticksToWait = 30
  var task: Task<Void, Never>?
  var stillTicks = 0

  func cancel() {
    task?.cancel()
    task = nil
    stillTicks = 0
  }
}

/// Where the column sat before a change, until the scroll that change causes arrives. Each change takes a mark, so the
/// clearing of an older one never drops a newer one's.
final class LiftMark {
  var offsetY: CGFloat?
  var contentHeight: CGFloat = 0
  private var mark = 0

  func next() -> Int {
    mark += 1
    return mark
  }

  func clear(_ mark: Int) {
    if mark == self.mark { offsetY = nil }
  }
}

/// The latest scroll geometry, kept out of observation so scrolling never redraws the screen.
final class ChatScrollBox {
  var geometry = ChatScrollGeometry()
  /// Row ids at least half on screen.
  var visibleIds: [String] = []
  /// Row ids with any part on screen.
  var touchedIds: [String] = []
  /// When the keyboard's current move ends.
  var keyboardUntil: CFTimeInterval = 0
  /// Where the keyboard's last move ended.
  var keyboardFrame: CGRect?
  var keyboardUp: Bool {
    guard let keyboardFrame, let window = view?.window else { return false }
    return keyboardFrame.minY < window.bounds.height
  }
  /// The chat has sat still since it opened.
  var settled = false
  /// The screen is gone.
  var left = false
  /// The system's scroll view under the column.
  let hold = EndHold()
  var view: UIScrollView? { hold.view }
  let reading = ReadingLine()
  /// Older rows are being read from the place.
  var readingOlder = false
  /// Held rows are joining the column.
  var joiningOlder = false
  /// Older rows are joining the column above the reader.
  var joiningAbove = false
  /// When a page that did not come may be asked for again.
  var olderRetryAt = Date.distantPast
  /// Nothing moves the column: no finger, no fling, no animated scroll.
  var atRest = true
  /// When the column last moved: a slow drag reports no phase until it ends, and an animated scroll with nowhere to go
  /// never reports its end (iOS 27.2).
  var movedAt: CFTimeInterval = 0
  var still: Bool { CACurrentMediaTime() - movedAt > 0.15 }
  /// Points a second toward the older rows, over the last frame or more.
  private var speed: CGFloat = 0
  private var sample: (at: CFTimeInterval, distance: CGFloat) = (0, 0)

  func moved(by distance: CGFloat) {
    let now = CACurrentMediaTime()
    if now - movedAt > 0.15 {
      sample = (now, 0)
      speed = 0
    } else {
      sample.distance -= distance
      if now - sample.at > 0.012 {
        speed = max(0, sample.distance / (now - sample.at))
        sample = (now, 0)
      }
    }
    movedAt = now
  }

  /// The oldest row is near, or this fling would reach it: the system's flings glide for half their speed.
  var runsOut: Bool { geometry.above < max(geometry.visibleHeight * 5, speed / 2 + geometry.visibleHeight) }
}

/// How far the transcript sits from its end.
struct ChatScrollGeometry: Equatable {
  var fromBottom: CGFloat = 0
  var visibleHeight: CGFloat = 1
  var contentHeight: CGFloat = 0
  var offsetY: CGFloat = 0
  var insetTop: CGFloat = 0
  var width: CGFloat = 0

  var overflows: Bool { contentHeight > visibleHeight + 1 }
  /// Within three screens of the oldest row.
  var nearTop: Bool { above < visibleHeight * 3 }
  /// How much of the column is above the screen.
  var above: CGFloat { offsetY + insetTop }
  /// The height in the column a third of the way down the screen, about where one reads.
  var lineY: CGFloat { offsetY + insetTop + visibleHeight / 3 }

  init() {}

  init(_ geo: ScrollGeometry) {
    // visibleRect spans the whole scroll view, bars included; the insets are the bars and the safe area
    let insets = geo.contentInsets
    visibleHeight = max(1, geo.visibleRect.height - insets.top - insets.bottom)
    contentHeight = geo.contentSize.height
    offsetY = geo.contentOffset.y
    insetTop = insets.top
    width = geo.containerSize.width - insets.leading - insets.trailing
    fromBottom = max(0, (geo.contentSize.height - (geo.visibleRect.maxY - insets.bottom)).rounded())
  }
}

/// Reads the live turn (which changes with every streamed word) in its own small view, so the screen hears only when a
/// reply starts or lands and when the bot starts or stops working.
private struct LiveTurnWatch: View {
  let onReply: () -> Void
  let onWorking: (Bool) -> Void
  @Environment(DuskSession.self) private var session

  var body: some View {
    let streaming = session.chat.streamingReply?.text.isEmpty == false
    // a send from this phone brings the line at once, as the phone web app does: the person is looking for the bot to
    // pick it up; offline, the line says the send is waiting for the connection
    let sending = session.phase == .connected && session.chat.sendStates.values.contains(.sending)
    // the reply is being written until it is stored, so the line holds through the whole write
    // a bot that waits on the person's answer is not at work: its card says so
    let working = ((session.chat.isWorking || streaming) && !session.chat.waitsOnPerson) || sending || session.chat.waitsForNetwork(live: session.isLive)
    Color.clear
      .onChange(of: streaming) { onReply() }
      .onChange(of: working, initial: true) { _, now in onWorking(now) }
      .accessibilityHidden(true)
  }
}

/// Hears the phone's or the app's text size, or bold text, change.
struct TextSizeWatch: View {
  let onChange: () -> Void
  @Environment(\.dynamicTypeSize) private var size
  @Environment(\.legibilityWeight) private var weight

  var body: some View {
    Color.clear
      .onChange(of: size) { onChange() }
      .onChange(of: weight) { onChange() }
      .accessibilityHidden(true)
  }
}

/// A turn that runs past 10s while dusk bot is in the background goes on the Lock Screen and in the Dynamic Island with
/// what the bot is doing, and ends there with the reply.
private struct LongTurnActivity: View {
  let botId: String
  @Environment(DuskSession.self) private var session
  @State private var shown = false

  static let after: Duration = .seconds(10)

  var body: some View {
    let working = session.chat.isWorking
    let status = working ? ChatPresence.status(session: session) ?? "Working" : nil
    Color.clear
      .task(id: working) {
        guard working else { return }
        try? await Task.sleep(for: Self.after)
        // started while the app is open: iOS only lets an app start an activity from the foreground, and the place
        // moves it by push once the app sleeps
        guard !Task.isCancelled, !shown, LiveActivityCenter.enabled, let bot = session.home.bot(botId) else { return }
        LiveActivityCenter.startTurn(bot: bot, threadId: session.chat.threadId, environmentId: session.place?.environmentId,
                                     client: session.client, status: ChatPresence.status(session: session) ?? "Working")
        shown = true
      }
      .onChange(of: status) { _, words in
        guard shown else { return }
        if let words {
          LiveActivityCenter.updateTurn(botId: botId, status: words)
        } else {
          LiveActivityCenter.endTurn(botId: botId, done: true)
          shown = false
        }
      }
      .accessibilityHidden(true)
  }
}

/// A thread whose history did not arrive: a title, one plain sentence and Try again, in place of an empty chat.
private struct ChatHistoryProblem: View {
  let retry: () -> Void

  var body: some View {
    VStack(spacing: 6) {
      Text("Couldn't load this chat")
        .font(DuskFont.title)
        .foregroundStyle(DuskColor.ink)
      Text("Your bot's computer didn't answer. Check that it's online, then try again.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
      Button(action: retry) {
        Text("Try again")
          .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink)
          .padding(.horizontal, 18)
          .frame(minHeight: DuskMetric.touch)
          .background(DuskColor.tonal, in: .capsule)
      }
      .buttonStyle(PressStyle())
      .padding(.top, 12)
    }
    .frame(maxWidth: .infinity)
    .padding(.horizontal, 32)
    .padding(.top, 96)
  }
}

/// What a chat opened for the first time shows while its history comes: three quiet bubble shapes at the bottom, one
/// on each side, breathing slowly. Reduce Motion holds them still.
private struct ChatSkeleton: View {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var dim = false

  var body: some View {
    VStack(spacing: DuskMetric.groupGap) {
      shape(width: 220, height: 64, user: false)
      shape(width: 160, height: 40, user: true)
      shape(width: 260, height: 88, user: false)
    }
    .padding(.horizontal, DuskMetric.sideInset)
    .padding(.top, DuskMetric.groupGap)
    .opacity(dim ? 0.55 : 1)
    .onAppear {
      guard !reduceMotion else { return }
      withAnimation(.easeInOut(duration: 1.2).repeatForever(autoreverses: true)) { dim = true }
    }
    .accessibilityElement()
    .accessibilityLabel("Loading messages")
  }

  private func shape(width: CGFloat, height: CGFloat, user: Bool) -> some View {
    RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
      .fill(DuskColor.botBubble)
      .frame(width: width, height: height)
      .frame(maxWidth: .infinity, alignment: user ? .trailing : .leading)
  }
}

/// Room above the oldest row while more history waits, with a spinner while it is read.
private struct OlderRowsSpinner: View {
  static let height: CGFloat = 44
  let loading: Bool

  var body: some View {
    ProgressView()
      .controlSize(.small)
      .opacity(loading ? 1 : 0)
      .frame(maxWidth: .infinity)
      .frame(height: Self.height)
  }
}

/// Keeps what is on screen in place while rows join a column above it: the offset takes the new height in the pass that
/// lays the rows out. A frame later the text would be seen to move, and a fling goes on from an offset set this way.
@MainActor final class EndHold {
  var on = false
  weak var view: UIScrollView? {
    didSet {
      guard view !== oldValue else { return }
      watch = view?.observe(\.contentSize, options: [.old, .new]) { [weak self] view, change in
        MainActor.assumeIsolated {
          guard let self, self.on, let old = change.oldValue, let new = change.newValue, new.height != old.height else { return }
          view.contentOffset.y += new.height - old.height
        }
      }
    }
  }
  private var watch: NSKeyValueObservation?
}

/// The line someone reads, kept where it is on screen while the text size changes under them.
@MainActor final class ReadingLine {
  /// Every drawn row's height, as last laid out.
  var heights: [String: CGFloat] = [:]
  /// The rows are taking a new text size.
  private(set) var resizing = false
  /// The row a third of the way down the screen, and how far into it (0 to 1).
  private var line: (row: String, part: CGFloat)?
  private var ends: Task<Void, Never>?

  func keep(rows: [String], top: CGFloat, at geometry: ChatScrollGeometry) {
    var top = top
    for row in rows {
      guard let height = heights[row] else { return }
      if top + height > geometry.lineY {
        line = (row, height > 0 ? max(0, geometry.lineY - top) / height : 0)
        return
      }
      top += height
    }
  }

  func putBack(rows: [String], top: CGFloat, at geometry: ChatScrollGeometry, in view: UIScrollView) {
    guard let line else { return }
    var top = top
    for row in rows {
      let height = heights[row] ?? 0
      if row == line.row {
        let inset = view.adjustedContentInset
        let end = max(-inset.top, view.contentSize.height + inset.bottom - view.bounds.height)
        view.contentOffset.y = min(end, max(-inset.top, top + line.part * height - (geometry.lineY - geometry.offsetY)))
        return
      }
      top += height
    }
  }

  func whileResizing(_ putBack: @escaping () -> Void) {
    guard line != nil else { return }
    resizing = true
    ends?.cancel()
    ends = Task {
      for _ in 0..<20 {
        try? await Task.sleep(for: .milliseconds(16))
        guard !Task.isCancelled else { return }
        putBack()
      }
      resizing = false
    }
  }
}

/// Hands over the `UIScrollView` a SwiftUI column scrolls in: only its own offset can move during a fling without
/// ending it.
struct ScrollViewReach: UIViewRepresentable {
  let found: (UIScrollView) -> Void

  func makeUIView(context: Context) -> Probe {
    let view = Probe()
    view.found = found
    view.isUserInteractionEnabled = false
    return view
  }

  func updateUIView(_ view: Probe, context: Context) {}

  final class Probe: UIView {
    var found: ((UIScrollView) -> Void)?

    override func didMoveToWindow() {
      super.didMoveToWindow()
      var above = superview
      while let view = above, !(view is UIScrollView) { above = view.superview }
      if window != nil, let scroll = above as? UIScrollView { found?(scroll) }
    }
  }
}

/// A 32pt glass disc centred 8 above the composer, shown while the transcript is not following its end.
private struct JumpToLatest: View {
  let visible: Bool
  let action: () -> Void
  @Namespace private var glass
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  var body: some View {
    GlassEffectContainer {
      if visible {
        Button {
          Haptics.play(.light)
          action()
        } label: {
          Image(systemName: "arrow.down")
            .font(.system(size: 16, weight: .semibold))
            .foregroundStyle(DuskColor.ink)
            .frame(width: 32, height: 32)
            .modifier(JumpSurface(glass: glass, solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency)))
            .frame(width: DuskMetric.touch, height: DuskMetric.touch)
            .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Jump to latest messages")
        .transition(.offset(y: reduceMotion ? 0 : ChatMotion.jumpRise).combined(with: .opacity))
      }
    }
    .animation(ChatMotion.jumpIn, value: visible)
  }
}

/// The jump disc's material: glass, or the composer's solid fill with a hairline when glass is reduced.
private struct JumpSurface: ViewModifier {
  var glass: Namespace.ID
  var solid: Bool

  func body(content: Content) -> some View {
    if solid {
      content
        .background(DuskColor.composer, in: .circle)
        .overlay(Circle().strokeBorder(DuskColor.edge, lineWidth: 0.5))
    } else {
      content
        .glassEffect(.regular.interactive(), in: .circle)
        .glassEffectID("jump", in: glass)
    }
  }
}

enum ChatSheet: String, Identifiable {
  case conversations, model
  var id: String { rawValue }
}

/// The chat's bar, and the message a search or a link asked to land on.
private struct ChatSheets: ViewModifier {
  let bar: ChatBar
  let focus: ChatFocus
  let land: (String) -> Void

  func body(content: Content) -> some View {
    content
      .modifier(bar)
      .onChange(of: focus.request) { _, id in if let id { land(id) } }
  }
}

/// The open chat's sheets and alerts, presented from above the narrow and wide layouts so the iPhone Duo folding or
/// opening never closes them: "Before you chat", conversations, model, editing and selecting a message, and the
/// refused-save and new-chat alerts.
struct ChatPresentationsHost: ViewModifier {
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator

  func body(content: Content) -> some View {
    let presented = navigator.openBotId.map { navigator.presentations(for: $0) }
    let actions = presented?.actions
    content
      .sheet(isPresented: Binding(get: { presented?.consent.asking == true }, set: { if !$0 { presented?.consent.asking = false } }),
             onDismiss: { presented?.consent.answered(allowed: AIConsentStore.shared.allows(session)) }) {
        AIConsentSheet()
      }
      .sheet(item: Binding(get: { presented?.sheet }, set: { presented?.sheet = $0 })) { which in
        if let presented {
          switch which {
          case .conversations:
            ConversationsSheet(botId: presented.botId, open: { navigator.openChat(presented.botId, threadId: $0) }, startNew: presented.startConversation)
          case .model:
            ChatModelSheet(botId: presented.botId)
          }
        }
      }
      .sheet(item: Binding(get: { actions?.editing }, set: { actions?.editing = $0 })) { message in
        EditMessageSheet(message: message) { text in
          let edit = { actions?.edit(message, text: text, chat: session.chat); return }
          if AIConsentStore.shared.allows(session) { edit() } else { TopPresenter.whenSettled { presented?.consent.run(allowed: false, edit) } }
        }
      }
      .sheet(item: Binding(get: { actions?.selecting }, set: { actions?.selecting = $0 })) { SelectTextSheet(text: $0.text) }
      .alert(actions?.problem?.title ?? "", isPresented: Binding(get: { actions?.problem != nil }, set: { if !$0 { actions?.problem = nil } }),
             presenting: actions?.problem) { problem in
        Button("Try again") { problem.retry() }
        Button("Cancel", role: .cancel) {}
      } message: { problem in
        Text(problem.sentence)
      }
      .alert("Couldn't start a new chat", isPresented: Binding(get: { actions?.failedBranch != nil }, set: { if !$0 { actions?.failedBranch = nil } }),
             presenting: actions?.failedBranch) { message in
        Button("Try again") {
          guard let actions, let botId = presented?.botId else { return }
          Task { await actions.continueInNewChat(from: message, chat: session.chat, botName: session.home.bot(botId)?.name ?? "") }
        }
        Button("Cancel", role: .cancel) {}
      } message: { _ in
        Text("Your bot's computer didn't answer. Check that it's online, then try again.")
      }
  }
}
