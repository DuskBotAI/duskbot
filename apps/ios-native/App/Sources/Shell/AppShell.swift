import DuskKit
import SwiftUI

/// The paired app: one column on a narrow screen (any iPhone, the iPhone Duo's outer screen), list and chat side by
/// side on a wide one (the Duo's inner screen). Width comes from the size class, never from the device or the hinge.
struct AppShell: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.horizontalSizeClass) private var sizeClass
  @State private var navigator = Navigator()
  @State private var model = HomeModel()
  @Namespace private var sheetZoom
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    Group {
      if wide {
        if #available(iOS 27.1, *) {
          SplitShell()
        } else {
          StackShell()
        }
      } else {
        StackShell()
      }
    }
    .sheet(isPresented: $navigator.showSettings) { SettingsSheet().sheetZoom("settings", in: reduceMotion ? nil : sheetZoom) }
    .sheet(isPresented: $navigator.showProfile) {
      if let botId = navigator.profileBotId { BotProfileSheet(botId: botId) }
    }
    .environment(navigator)
    .environment(model)
    .environment(\.sheetZoom, sheetZoom)
    .onChange(of: wide, initial: true) { _, wide in navigator.setSplit(wide) }
    .onAppear { model.attach(session) }
    .onChange(of: PushCenter.shared.pendingOpen, initial: true) { openPending() }
    .onChange(of: session.home.loaded) { openPending() }
    .onChange(of: session.phase) { openPending() }
  }

  /// Opens the chat a notification or an open link asked for (protocol.md 2.12 Taps): its place first, then the chat
  /// once that place's snapshot is in.
  private func openPending() {
    guard let target = PushCenter.shared.pendingOpen else { return }
    if let environmentId = target.environmentId, session.place?.environmentId != environmentId,
       let place = session.places.first(where: { $0.environmentId == environmentId }) {
      Task { await session.switchPlace(place.id) }
      return
    }
    guard session.home.loaded, session.phase == .connected else { return }
    PushCenter.shared.pendingOpen = nil
    let botId = target.botId ?? session.home.bots.first { bot in
      bot.threadId == target.threadId || bot.tasks.contains { $0.threadId == target.threadId }
    }?.id
    if let botId { navigator.openChat(botId) }
  }

  private var wide: Bool {
    guard sizeClass == .regular else { return false }
    if #available(iOS 27.1, *) { return true }
    return false
  }
}

/// One column: home, with chats and settings pushed over it. A chat zooms out of its row's swatch.
private struct StackShell: View {
  @Environment(Navigator.self) private var navigator
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Namespace private var zoom

  var body: some View {
    @Bindable var navigator = navigator
    NavigationStack(path: $navigator.path) {
      HomeView()
        .navigationDestination(for: Route.self) { route in
          switch route {
          case .chat(let botId):
            if reduceMotion {
              ChatView(botId: botId, onOpenProfile: { navigator.profileBotId = botId })
            } else {
              ChatView(botId: botId, onOpenProfile: { navigator.profileBotId = botId })
                .navigationTransition(.zoom(sourceID: botId, in: zoom))
            }
          }
        }
    }
    .environment(\.chatZoom, reduceMotion ? nil : zoom)
    .onChange(of: navigator.path) { old, new in
      if new.count < old.count { Haptics.play(.light) }
    }
  }
}

/// List and chat side by side. The arrangement keeps the seam off the fold; each side keeps its own navigation.
@available(iOS 27.1, *)
private struct SplitShell: View {
  @Environment(Navigator.self) private var navigator

  var body: some View {
    @Bindable var navigator = navigator
    ArrangementView {
      NavigationStack(path: $navigator.path) {
        HomeView()
          .navigationDestination(for: Route.self) { route in
            switch route {
            case .chat(let botId): ChatView(botId: botId, onOpenProfile: { navigator.profileBotId = botId })
            }
          }
      }
    } secondary: {
      NavigationStack {
        if let botId = navigator.selectedBotId {
          ChatView(botId: botId, onOpenProfile: { navigator.profileBotId = botId })
            .id(botId)
            .transition(.opacity)
        } else {
          ChatPlaceholder()
        }
      }
      .animation(DuskMotion.outB(0.22), value: navigator.selectedBotId)
    }
    .arrangementViewStyle(.split)
  }
}

/// The chat side before a chat is picked.
private struct ChatPlaceholder: View {
  var body: some View {
    VStack(spacing: 6) {
      Text("Pick a chat")
        .font(DuskFont.geist(18, .semibold))
        .foregroundStyle(DuskColor.ink)
      Text("It opens here, next to your list.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(DuskColor.app)
  }
}
