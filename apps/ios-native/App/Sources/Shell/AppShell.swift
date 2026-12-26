import DuskKit
import SwiftUI
import UIKit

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
    .environment(\.chatBlocks, navigator)
    .sheet(isPresented: $navigator.showSettings) { SettingsSheet().sheetZoom("settings", in: reduceMotion ? nil : sheetZoom).perfProbe("settings") }
    .sheet(isPresented: $navigator.showPlace) { PlaceSheet().sheetZoom("place", in: reduceMotion || PlaceDebug.variant == .menu ? nil : sheetZoom) }
    .background(ProfilePresenter(botId: navigator.profileBotId, session: session, navigator: navigator))
    .fullScreenCover(item: Binding(get: { navigator.computerBotId.map(ProfileSheetItem.init) }, set: { navigator.computerBotId = $0?.id })) { item in
      if let bot = session.home.bot(item.id) {
        ComputerViewer(bot: bot) { navigator.computerBotId = nil }
      }
    }
    .modifier(ChatPresentationsHost())
    .modifier(ChatViewersHost(navigator: navigator))
    .environment(navigator)
    .environment(model)
    .environment(\.sheetZoom, sheetZoom)
    .onChange(of: wide, initial: true) { _, wide in navigator.setSplit(wide) }
    .onAppear {
      model.attach(session)
      navigator.willOpen = { [session] botId in session.chat.prefetch(botId: botId) }
      session.chat.prepare = { messages in
        await MarkdownBlocks.prewarm(messages.filter(\.isBot).map { ChatAttachmentTags.strip($0.text ?? "") })
      }
      reopen()
      DuskPerf.mark("shell.appear bots=\(session.home.bots.count)")
    }
    .task { await PerfScript.runIfAsked(session: session, navigator: navigator) }
    .confirmationDialog("End the call?", isPresented: Binding(get: { navigator.leavingCall != nil }, set: { if !$0 { navigator.leavingCall = nil } }),
                        titleVisibility: .visible) {
      Button("End call", role: .destructive) { navigator.endCallAndOpen() }
      Button("Stay in the call", role: .cancel) { navigator.leavingCall = nil }
    } message: {
      Text("Opening another chat ends the call.")
    }
    .onChange(of: session.shownPlaceId) { navigator.reset() }
    .onChange(of: navigator.openNow) { _, open in
      if let placeId = session.shownPlaceId { session.store.setOpenChat(open, for: placeId) }
    }
    .onChange(of: PushCenter.shared.pendingOpen, initial: true) { openPending() }
    .onChange(of: session.home.loaded) { openPending() }
    .onChange(of: session.phase) { openPending() }
  }

  /// Comes back to the chat that was open when the system closed the app, in place in the first frame. A notification or
  /// link that opened the app goes to its own chat instead.
  private func reopen() {
    guard navigator.openNow == nil, PushCenter.shared.pendingOpen == nil, let placeId = session.shownPlaceId,
          let kept = session.store.openChat(for: placeId), kept.isListed(in: session.home) else { return }
    navigator.comeBack {
      switch kept {
      case .bot(let id, let threadId): navigator.openChat(id, threadId: threadId)
      case .room(let id): navigator.openRoom(id)
      }
    }
  }

  /// Opens the chat a notification or an open link asked for (protocol.md 2.12 Taps): its place first, then the chat
  /// once that place's snapshot is in.
  private func openPending() {
    guard let target = PushCenter.shared.pendingOpen else { return }
    let route = OpenRoute.resolve(botId: target.botId, threadId: target.threadId, environmentId: target.environmentId, current: session.place,
                                  places: session.places, bots: session.home.bots, loaded: session.home.loaded && session.phase == .connected)
    switch route {
    case .switchPlace(let id):
      Task { await session.switchPlace(id) }
    case .wait:
      break
    case .drop:
      PushCenter.shared.pendingOpen = nil
      if let threadId = target.threadId, let room = session.home.groups.first(where: { $0.threadId == threadId }) { navigator.openRoom(room.id) }
    case .open(let botId, let threadId):
      PushCenter.shared.pendingOpen = nil
      navigator.openChat(botId, threadId: threadId)
    }
  }

  private var wide: Bool {
    guard sizeClass == .regular else { return false }
    if #available(iOS 27.1, *) { return true }
    return false
  }
}

/// One column: home, with chats and settings pushed over it. A chat slides in from the right and goes back by a swipe
/// that starts anywhere on it.
private struct StackShell: View {
  @Environment(Navigator.self) private var navigator
  @Environment(DuskSession.self) private var session

  var body: some View {
    @Bindable var navigator = navigator
    NavigationStack(path: $navigator.path) {
      HomeView()
        .perfProbe("home")
        .navigationDestination(for: Route.self) { route in
          switch route {
          case .chat(let botId, let threadId):
            ChatView(botId: botId, threadId: threadId, onOpenProfile: { navigator.profileBotId = botId }, onOpenComputer: computerOpener(botId, session: session, navigator: navigator))
              .perfProbe("chat")
          case .room(let groupId):
            RoomView(groupId: groupId)
          }
        }
    }
  }
}

/// List and chat side by side. The arrangement keeps the seam off the fold; each side keeps its own navigation.
@available(iOS 27.1, *)
private struct SplitShell: View {
  @Environment(Navigator.self) private var navigator
  @Environment(DuskSession.self) private var session

  var body: some View {
    @Bindable var navigator = navigator
    ArrangementView {
      NavigationStack(path: $navigator.path) {
        HomeView()
          .navigationDestination(for: Route.self) { route in
            switch route {
            case .chat(let botId, let threadId): ChatView(botId: botId, threadId: threadId, onOpenProfile: { navigator.profileBotId = botId }, onOpenComputer: computerOpener(botId, session: session, navigator: navigator))
            case .room(let groupId): RoomView(groupId: groupId)
            }
          }
      }
    } secondary: {
      NavigationStack {
        if let botId = navigator.selectedBotId {
          ChatView(botId: botId, threadId: navigator.selectedThreadId, onOpenProfile: { navigator.profileBotId = botId }, onOpenComputer: computerOpener(botId, session: session, navigator: navigator))
            .id(botId)
            .transition(.opacity)
        } else if let groupId = navigator.selectedRoomId {
          RoomView(groupId: groupId)
            .id(groupId)
            .transition(.opacity)
        } else {
          ChatPlaceholder()
        }
      }
      .animation(DuskMotion.outB(0.22), value: navigator.selectedBotId)
      .animation(DuskMotion.outB(0.22), value: navigator.selectedRoomId)
    }
    .arrangementViewStyle(.split)
  }
}

/// The chat's computer key opens the bot's built-in browser full screen; nil (no key) when the bot has no browser this
/// phone can show.
@MainActor
private func computerOpener(_ botId: String, session: DuskSession, navigator: Navigator) -> (() -> Void)? {
  guard session.home.bot(botId)?.opensBrowser(cloudHome: session.identity?.cloudHome == true) == true else { return nil }
  return { navigator.computerBotId = botId }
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

// MARK: speed runs

extension View {
  /// Marks when the screen this view sits on starts and ends appearing (`DUSK_PERF` builds only).
  @ViewBuilder
  func perfProbe(_ name: String) -> some View {
    #if DUSK_PERF
    background(PerfAppearProbe(name: name).frame(width: 0, height: 0).accessibilityHidden(true))
    #else
    self
    #endif
  }
}

#if DUSK_PERF
private struct PerfAppearProbe: UIViewControllerRepresentable {
  let name: String
  func makeUIViewController(context: Context) -> Probe { Probe(name: name) }
  func updateUIViewController(_ controller: Probe, context: Context) {}

  final class Probe: UIViewController {
    let name: String
    init(name: String) {
      self.name = name
      super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { nil }
    override func viewWillAppear(_ animated: Bool) { super.viewWillAppear(animated); DuskPerf.mark("\(name).willAppear") }
    override func viewDidAppear(_ animated: Bool) { super.viewDidAppear(animated); DuskPerf.mark("\(name).didAppear") }
    override func viewDidDisappear(_ animated: Bool) { super.viewDidDisappear(animated); DuskPerf.mark("\(name).didDisappear") }
  }
}
#endif

/// A scripted speed run for `DUSK_PERF` builds: `-duskPerf open,settings,send` drives the same calls the controls make,
/// five times each, and leaves timing marks for the frame probe to line up.
enum PerfScript {
  static func runIfAsked(session: DuskSession, navigator: Navigator) async {
    #if DUSK_PERF
    guard let flows = UserDefaults.standard.string(forKey: "duskPerf") else { return }
    await Runner(session: session, navigator: navigator).run(flows.split(separator: ",").map(String.init))
    #endif
  }
}

#if DUSK_PERF
@MainActor
private final class Runner {
  let session: DuskSession
  let navigator: Navigator
  var seen: [String] = []
  let runs = 5

  init(session: DuskSession, navigator: Navigator) {
    self.session = session
    self.navigator = navigator
    NotificationCenter.default.addObserver(forName: DuskPerf.markPosted, object: nil, queue: .main) { [weak self] note in
      let name = note.object as? String ?? ""
      MainActor.assumeIsolated { self?.seen.append(name) }
    }
  }

  func run(_ flows: [String]) async {
    while !(session.home.loaded && session.phase == .connected) { try? await Task.sleep(for: .milliseconds(100)) }
    try? await Task.sleep(for: .seconds(2))
    let defaults = UserDefaults.standard
    for flow in flows {
      switch flow {
      case "open":
        guard let bot = bot(defaults.string(forKey: "duskPerfBot") ?? "Quill") else { continue }
        for i in 0..<runs {
          await act("open.tap \(i)", until: "chat.didAppear") { navigator.openChat(bot.id) }
          try? await Task.sleep(for: .milliseconds(800))
          await act("back.tap \(i)", until: "home.didAppear") { navigator.path.removeLast() }
          try? await Task.sleep(for: .milliseconds(800))
        }
      case "settings":
        for i in 0..<runs {
          await act("settings.tap \(i)", until: "settings.didAppear") { navigator.openSettings() }
          try? await Task.sleep(for: .milliseconds(600))
          await act("settings.close \(i)", until: "settings.didDisappear") { navigator.showSettings = false }
          try? await Task.sleep(for: .milliseconds(600))
        }
      case "send":
        guard let bot = bot(defaults.string(forKey: "duskPerfSendBot") ?? "Fixture Starter") else { continue }
        await act("open.tap send", until: "chat.didAppear") { navigator.openChat(bot.id) }
        try? await Task.sleep(for: .seconds(1))
        for i in 0..<runs {
          await act("send.tap \(i)", until: "send.row") { Task { await session.chat.send("Speed check \(i + 1)") } }
          // the fixture streams a reply for about 4 s; the next send waits for it to land
          try? await Task.sleep(for: .milliseconds(500))
          while session.chat.isWorking { try? await Task.sleep(for: .milliseconds(100)) }
          try? await Task.sleep(for: .milliseconds(800))
        }
        await act("back.tap send", until: "home.didAppear") { navigator.path.removeLast() }
      default:
        break
      }
    }
    DuskPerf.mark("script.done")
  }

  private func bot(_ name: String) -> WireBot? { session.home.bots.first { $0.name == name } }

  private func act(_ mark: String, until done: String, _ action: () -> Void) async {
    let start = seen.count
    DuskPerf.mark(mark)
    action()
    for _ in 0..<400 {
      if seen[start...].contains(where: { $0.hasPrefix(done) }) { return }
      try? await Task.sleep(for: .milliseconds(10))
    }
    DuskPerf.mark("timeout \(mark)")
  }
}
#endif

/// Presents a bot's profile as a UIKit sheet. A SwiftUI sheet opened while the composer has the keyboard waits for the
/// keyboard to finish falling before it rises (iOS 27.2); a UIKit presentation rises while the keyboard falls.
private struct ProfilePresenter: UIViewControllerRepresentable {
  let botId: String?
  let session: DuskSession
  let navigator: Navigator

  func makeUIViewController(context: Context) -> Presenter { Presenter() }

  func updateUIViewController(_ presenter: Presenter, context: Context) {
    let navigator = navigator
    presenter.onClosed = { if navigator.profileBotId != nil { navigator.profileBotId = nil } }
    presenter.show(botId, session: session, navigator: navigator)
  }

  /// The iPhone Duo folding or opening makes SwiftUI build a new presenter while the sheet stays up, so the presenter
  /// keeps no record of its own: it finds the profile already on screen and takes it over.
  final class Presenter: UIViewController {
    var onClosed: (() -> Void)?
    private var wanted: ProfileSheetRoot?
    private weak var sheet: ProfileHost?

    func show(_ id: String?, session: DuskSession, navigator: Navigator) {
      if wanted?.botId != id {
        wanted = id.map { ProfileSheetRoot(model: ProfileModel(botId: $0, session: session), session: session, navigator: navigator) }
      }
      sync()
    }

    override func viewIsAppearing(_ animated: Bool) {
      super.viewIsAppearing(animated)
      sync()
    }

    private func sync() {
      guard let window = view.window, let root = window.rootViewController else { return }
      var chain = [root]
      while let next = chain.last?.presentedViewController { chain.append(next) }
      let shown = chain.compactMap { $0 as? ProfileHost }.filter { !$0.isBeingDismissed }
      let kept = shown.first { $0.rootView.botId == wanted?.botId }
      for host in shown where host !== kept { host.dismiss(animated: true) }
      if let kept {
        if sheet !== kept { adopt(kept) }
        return
      }
      sheet = nil
      guard let wanted, var top = chain.first else { return }
      while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
      let host = ProfileHost(rootView: wanted)
      host.view.backgroundColor = UIColor(DuskColor.profilePage)
      host.sheetPresentationController?.detents = [.large()]
      adopt(host)
      top.present(host, animated: true)
    }

    private func adopt(_ host: ProfileHost) {
      host.onGone = { [weak self, weak host] in
        guard let self, let host else { return }
        self.closed(host)
      }
      sheet = host
    }

    private func closed(_ host: ProfileHost) {
      guard sheet === host || sheet == nil else { return }
      wanted = nil
      sheet = nil
      onClosed?()
    }
  }

  /// Tells the presenter when it has gone, however it went: a swipe down, Close, or the presenter itself.
  final class ProfileHost: UIHostingController<ProfileSheetRoot> {
    var onGone: (() -> Void)?

    override func viewDidDisappear(_ animated: Bool) {
      super.viewDidDisappear(animated)
      if isBeingDismissed || presentingViewController == nil { onGone?() }
    }
  }
}

/// The profile with what a UIKit-presented sheet does not inherit from the app's views: the session, the navigator and
/// the phone's text size and appearance choices.
private struct ProfileSheetRoot: View {
  let model: ProfileModel
  let session: DuskSession
  let navigator: Navigator

  var botId: String { model.botId }

  var body: some View {
    BotProfileSheet(model: model).environment(session).environment(navigator).duskPhonePrefs()
  }
}
