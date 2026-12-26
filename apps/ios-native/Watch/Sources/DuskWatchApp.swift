import DuskKit
import SwiftUI
import WatchKit
import WidgetKit

@main
struct DuskWatchApp: App {
  @State private var model = WatchModel()
  @Environment(\.scenePhase) private var scenePhase

  var body: some Scene {
    WindowGroup {
      WatchRootView()
        .environment(model.session)
        .environment(model.talk)
        .task { await model.launch() }
        .onOpenURL { model.open($0) }
    }
    .onChange(of: scenePhase, initial: true) { _, phase in
      model.phaseChanged(to: phase)
    }
    .backgroundTask(.appRefresh) { _ in
      await model.refreshInBackground()
    }
  }
}

/// The watch's session: it never pairs itself; it gets the phone's place over WatchConnectivity (or debug launch
/// arguments in the simulator).
@MainActor
@Observable
final class WatchModel {
  let session: DuskSession
  let talk: WatchTalk
  @ObservationIgnored private var glanceTask: Task<Void, Never>?

  init() {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    session = DuskSession(deviceName: WKInterfaceDevice.current().name, appVersion: version)
    talk = WatchTalk(session: session)
    #if DEBUG
    talk.speaker.silent = WatchLaunch.silent
    #endif
  }

  func launch() async {
    #if DEBUG
    // a debug launch's place is the only one: a handoff the phone queued earlier would replace it
    let environment = ProcessInfo.processInfo.environment
    let defaults = UserDefaults.standard
    if let address = defaults.string(forKey: "duskURL") ?? environment["DUSK_URL"], let url = URL(string: address),
       let token = defaults.string(forKey: "duskToken") ?? environment["DUSK_TOKEN"] {
      keepGlance()
      await session.useDirect(url: url, token: token)
      return
    }
    #endif
    WatchLink.shared.onHandoff = { [weak self] handoff in
      guard let self else { return }
      // the same place with a new token was paired again: the old one is about to be refused
      let token = try? self.session.store.token(for: handoff.place.id)
      let changed = self.session.place?.id != handoff.place.id || token != handoff.token
      try? handoff.save(into: self.session.store)
      self.talk.consentChanged()
      let settled = self.session.phase == .connected || self.session.phase == .connecting
      if changed || !settled { Task { await self.session.start() } }
    }
    WatchLink.shared.onForget = { [weak self] placeId in
      guard let self else { return }
      Task { await self.session.forget(placeIds: [placeId]) }
    }
    WatchLink.shared.activate()
    keepGlance()
    scheduleRefresh()
    await session.start()
  }

  func open(_ url: URL) {
    guard let target = WatchLinks.talkTarget(url) else { return }
    WatchEntry.shared.talk(to: target, session: session)
  }

  func phaseChanged(to phase: ScenePhase) {
    switch phase {
    case .background:
      if talk.isDelivering || talk.mic.heardSpeech && talk.mic.isOn { finishDelivering() }
      talk.wentAway()
      session.didEnterBackground()
      saveGlance()
      scheduleRefresh()
    case .inactive:
      talk.lostFront()
    case .active:
      session.willEnterForeground()
      Task { await talk.cameToFront() }
    @unknown default:
      break
    }
  }

  /// Words said just before the wrist went down still reach the place: asks for the few seconds that takes.
  private func finishDelivering() {
    let done = DispatchSemaphore(value: 0)
    ProcessInfo.processInfo.performExpiringActivity(withReason: "Sending what was said") { expired in
      if expired { done.signal() } else { _ = done.wait(timeout: .now() + 25) }
    }
    Task {
      repeat { try? await Task.sleep(for: .milliseconds(250)) } while talk.isDelivering
      done.signal()
    }
  }

  // MARK: glance

  /// Writes the glance whenever the bots change, and asks the complications to redraw when it did.
  private func keepGlance() {
    glanceTask?.cancel()
    let session = session
    glanceTask = Task {
      for await glance in Observations({ WatchStatus.glance(session) }) {
        // signed out: the complications must not go on showing that place's bots and words
        let gone = session.phase == .unpaired || session.phase == .refused
        guard session.home.loaded || gone else { continue }
        if GlanceShelf.save(gone ? .signedOut : glance) { WidgetCenter.shared.reloadAllTimelines() }
      }
    }
  }

  private func saveGlance() {
    guard session.home.loaded, session.phase != .unpaired, session.phase != .refused else { return }
    if GlanceShelf.save(WatchStatus.glance(session)) { WidgetCenter.shared.reloadAllTimelines() }
  }

  /// Wakes now and then while away to keep the complications current.
  private func scheduleRefresh() {
    WKApplication.shared().scheduleBackgroundRefresh(withPreferredDate: .now + 15 * 60, userInfo: nil) { _ in }
  }

  func refreshInBackground() async {
    // started in the background: nobody is looking, so the place must keep notifying the phone
    session.didEnterBackground()
    if session.phase != .connected { await session.start() }
    try? await session.home.refresh()
    saveGlance()
    scheduleRefresh()
  }
}

/// Where the app opens: the bot list, with the conversation pushed on top of it.
@MainActor
@Observable
final class WatchEntry {
  static let shared = WatchEntry()
  var path: [String] = []
  @ObservationIgnored private var openedDefault = false

  /// On launch: talk to the bot from the launch argument, else the last bot talked to, else the one that needs you,
  /// else the newest.
  func openDefault(session: DuskSession) {
    let bots = session.home.visibleBots
    guard !openedDefault, path.isEmpty, !bots.isEmpty else { return }
    openedDefault = true
    if let name = WatchLaunch.botName, let bot = bots.first(where: { $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame }) {
      path = [bot.id]
      return
    }
    if WatchLaunch.listOnly { return }
    let pick = WatchFocus.botId.flatMap { id in bots.first { $0.id == id } }
      ?? bots.first { $0.activity == "waiting-on-you" }
      ?? bots.first { $0.raw["chiefOfStaff"].isTruthy }
      ?? WatchStatus.sorted(bots, home: session.home).first
    if let pick { path = [pick.id] }
  }

  /// Back to the list; the next place connected to opens on its own default bot.
  func closeConversation() {
    path = []
    openedDefault = false
  }

  /// A complication or link: talk to that bot (nil: the default one).
  func talk(to botId: String?, session: DuskSession) {
    openedDefault = true
    if let botId {
      if path.last != botId { path = [botId] }
    } else if path.isEmpty {
      openedDefault = false
      openDefault(session: session)
    }
  }
}

/// Debug launch arguments for simulator runs: `-duskWatchBot <name>` opens that bot, `-duskWatchSay <text>` is said
/// once into the dial as if spoken, `-duskWatchList YES` opens on the list, `-duskWatchSilent YES` speaks at zero
/// volume.
enum WatchLaunch {
  static var botName: String? {
    #if DEBUG
    UserDefaults.standard.string(forKey: "duskWatchBot")
    #else
    nil
    #endif
  }

  static var listOnly: Bool {
    #if DEBUG
    UserDefaults.standard.bool(forKey: "duskWatchList")
    #else
    false
    #endif
  }

  static var silent: Bool {
    #if DEBUG
    UserDefaults.standard.bool(forKey: "duskWatchSilent")
    #else
    false
    #endif
  }

  @MainActor private static var said = false

  /// The scripted line, once per launch.
  @MainActor static func takeSay() -> String? {
    #if DEBUG
    guard !said, let line = UserDefaults.standard.string(forKey: "duskWatchSay") else { return nil }
    said = true
    return line
    #else
    nil
    #endif
  }
}
