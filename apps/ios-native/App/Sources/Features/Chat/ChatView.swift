import DuskKit
import SwiftUI
import UIKit

/// One bot's chat (design-spec 2.8): the transcript pinned to its newest row, the streaming reply, the working line,
/// glass chrome over it and the composer in the bottom bar.
struct ChatView: View {
  let botId: String
  var onOpenProfile: (() -> Void)?
  var onOpenComputer: (() -> Void)?

  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var transcript = ChatTranscript()
  @State private var reply = ChatReplyState()
  @State private var position = ScrollPosition()
  @State private var following = true
  @State private var userScrolling = false
  @State private var showLine = false
  @State private var scroll = ChatScrollBox()
  @State private var callBotId: String?

  init(botId: String, onOpenProfile: (() -> Void)? = nil, onOpenComputer: (() -> Void)? = nil) {
    self.botId = botId
    self.onOpenProfile = onOpenProfile
    self.onOpenComputer = onOpenComputer
  }

  var body: some View {
    let look = ChatBotLook(bot: session.home.bot(botId))
    ScrollView {
      LazyVStack(spacing: 0) {
        if session.chat.hasMore && !transcript.rows.isEmpty {
          OlderRowsSentinel(loading: session.chat.isLoadingOlder) { loadOlder() }
        }
        ForEach(transcript.rows) { row in
          ChatRowView(row: row, look: look)
        }
        if showLine {
          ChatWorkingLine(look: look, seed: "\(botId)|\(session.chat.threadId ?? "")")
            .padding(.top, DuskMetric.groupGap)
            .padding(.horizontal, DuskMetric.sideInset)
            .transition(.chatLineExit)
        }
      }
      .scrollTargetLayout()
      .padding(.top, 8)
      .padding(.bottom, 16)
    }
    .scrollPosition($position)
    .defaultScrollAnchor(.bottom, for: .initialOffset)
    .defaultScrollAnchor(.top, for: .alignment)
    .defaultScrollAnchor(following ? .bottom : nil, for: .sizeChanges)
    .scrollDismissesKeyboard(.interactively)
    .scrollEdgeEffectStyle(.soft, for: [.top, .bottom])
    .onScrollPhaseChange { _, phase in
      userScrolling = phase == .tracking || phase == .interacting || phase == .decelerating
    }
    .onScrollGeometryChange(for: ChatScrollGeometry.self) { ChatScrollGeometry($0) } action: { _, now in
      scroll.geometry = now
      if now.fromBottom <= 4 {
        if !following { following = true }
      } else if userScrolling && following {
        following = false
      } else if following && !userScrolling && now.overflows {
        // rows that arrive while the column fits (the first page, a reply outgrowing the screen) are not anchored
        pinToEnd()
      }
    }
    .overlay(alignment: .bottom) {
      JumpToLatest(visible: !following && !transcript.rows.isEmpty) { jumpToLatest() }
        .padding(.bottom, 8)
    }
    .safeAreaBar(edge: .top) {
      ChatTopBar(look: look, onBack: { dismiss() }, onProfile: onOpenProfile, onComputer: onOpenComputer)
    }
    .safeAreaBar(edge: .bottom) {
      ComposerBar(store: session.chat) { callBotId = botId }
    }
    .voiceCall(botId: $callBotId)
    .background(DuskColor.app)
    .toolbar(.hidden, for: .navigationBar)
    .keepsSwipeBack()
    .environment(reply)
    .background {
      LiveTurnWatch(onReply: apply) { working in
        withAnimation(working ? nil : ChatMotion.lineExit) { showLine = working }
      }
    }
    .task(id: botId) {
      await session.chat.open(botId: botId)
      session.reportPresence()
      apply()
      if let name = VoiceCallLaunch.botName, name == session.home.bot(botId)?.name { callBotId = botId }
    }
    .onChange(of: session.chat.messages) { apply() }
    .onChange(of: session.chat.activeLeafId) { apply() }
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
      following = true
      pinToEnd()
    }
  }

  /// Puts the newest row at the bottom edge. Only while the rows overflow: with a column shorter than the screen the
  /// edge scroll lands past the end (iOS 27.2), and the rows already sit under the top bar.
  private func pinToEnd() {
    guard scroll.geometry.overflows else { return }
    var quiet = Transaction()
    quiet.disablesAnimations = true
    withTransaction(quiet) { position.scrollTo(edge: .bottom) }
  }

  /// Rebuilds the rows and commits them with the motion the change calls for: a send enters on the send curve with the
  /// column following, a new reply grows in on its spring, anything else lands without motion.
  private func apply() {
    let name = session.home.bot(botId)?.name ?? ""
    let change = transcript.rebuild(chat: session.chat, botName: name)
    if change.sent {
      following = true
      withAnimation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.send) { transcript.commit(change) }
      Haptics.play(.light)
    } else if change.replyStarted {
      withAnimation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.reply) { transcript.commit(change) }
    } else {
      var quiet = Transaction()
      quiet.disablesAnimations = true
      withTransaction(quiet) { transcript.commit(change) }
    }
    if change.landed { Haptics.play(.soft) }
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

  /// Loads the page before the oldest row; while reading back, the row that was on top stays where it was.
  private func loadOlder() {
    let anchor = transcript.rows.first?.id
    Task {
      await session.chat.loadOlder()
      apply()
      if let anchor, !following {
        var quiet = Transaction()
        quiet.disablesAnimations = true
        withTransaction(quiet) { position.scrollTo(id: anchor, anchor: .top) }
      }
    }
  }
}

/// The latest scroll geometry, kept out of observation so scrolling never redraws the screen.
final class ChatScrollBox {
  var geometry = ChatScrollGeometry()
}

/// How far the transcript sits from its end.
struct ChatScrollGeometry: Equatable {
  var fromBottom: CGFloat = 0
  var visibleHeight: CGFloat = 1
  var contentHeight: CGFloat = 0

  var overflows: Bool { contentHeight > visibleHeight + 1 }

  init() {}

  init(_ geo: ScrollGeometry) {
    // visibleRect spans the whole scroll view, bars included; the insets are the bars and the safe area
    let insets = geo.contentInsets
    visibleHeight = max(1, geo.visibleRect.height - insets.top - insets.bottom)
    contentHeight = geo.contentSize.height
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
    let working = session.chat.isWorking
    Color.clear
      .onChange(of: streaming) { onReply() }
      .onChange(of: working, initial: true) { _, now in onWorking(now) }
      .accessibilityHidden(true)
  }
}

/// Asks for older rows when the top of the loaded transcript comes into view.
private struct OlderRowsSentinel: View {
  let loading: Bool
  let load: () -> Void

  var body: some View {
    ProgressView()
      .controlSize(.small)
      .opacity(loading ? 1 : 0)
      .frame(maxWidth: .infinity)
      .frame(height: 44)
      .onAppear(perform: load)
  }
}

/// A 32pt glass disc centred 8 above the composer, shown while the transcript is not following its end.
private struct JumpToLatest: View {
  let visible: Bool
  let action: () -> Void
  @Namespace private var glass
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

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
            .glassEffect(.regular.interactive(), in: .circle)
            .glassEffectID("jump", in: glass)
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
