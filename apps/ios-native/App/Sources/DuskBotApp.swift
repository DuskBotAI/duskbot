import DuskKit
import SwiftUI
import UIKit

@main
struct DuskBotApp: App {
  @UIApplicationDelegateAdaptor(PushAppDelegate.self) private var appDelegate
  @Environment(\.scenePhase) private var scenePhase
  private let session = AppModel.shared.session

  var body: some Scene {
    WindowGroup {
      RootView()
        .duskFirstRun()
        .duskPhonePrefs()
        .environment(session)
        .systemIntegrations(session)
        .task { await AppModel.shared.launch() }
        .onOpenURL { url in
          if !FirstRunFlow.shared.open(url) { Task { await AppModel.shared.open(url) } }
        }
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
          guard let url = activity.webpageURL else { return }
          if !FirstRunFlow.shared.open(url) { Task { await AppModel.shared.open(url) } }
        }
    }
    .onChange(of: scenePhase) { _, phase in
      switch phase {
      case .active:
        session.willEnterForeground()
        AppModel.shared.handOffToWatch()
      case .background: session.didEnterBackground()
      default: break
      }
    }
  }
}

/// App-wide owner of the session, reachable from the app delegate.
@Observable
final class AppModel {
  static let shared = AppModel()

  let session: DuskSession
  /// The last pairing failure, for onboarding to show.
  var pairingError: DuskError?

  private init() {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    session = DuskSession(deviceName: UIDevice.current.name, appVersion: version, accountOrigin: LaunchOptions.accountOrigin)
    session.showCachedHome(directURL: LaunchOptions.direct?.url)
    session.aiAllowed = { AIConsentStore.shared.allows(AppModel.shared.session) }
    session.needsStreamInBackground = { AppModel.shared.call?.isLive ?? false }
    if let linkService = LaunchOptions.linkService { session.linkService = linkService }
  }

  /// The voice call running now, whichever chat shows it.
  @ObservationIgnored weak var call: VoiceCall?

  @ObservationIgnored private var watchCopies: Task<Void, Never>?
  @ObservationIgnored private var launching: Task<Void, Never>?

  /// Debug launch arguments skip pairing; otherwise open the saved place. Runs once; later calls wait for that run
  /// (a notification key can launch the app before its window does).
  func launch() async {
    if let launching { return await launching.value }
    let run = Task { await start() }
    launching = run
    await run.value
  }

  private func start() async {
    DuskPerf.mark("launch.task")
    if UIApplication.shared.applicationState == .background { session.launchedInBackground() }
    WatchLink.shared.currentHandoff = { [session] in session.watchHandoff(aiAllowed: AIConsentStore.shared.allows(session)) }
    WatchLink.shared.activate()
    watchCopies = session.followWatchHandoff { WatchLink.shared.send($0) }
    if let direct = LaunchOptions.direct {
      await session.useDirect(url: direct.url, token: direct.token)
    } else {
      await session.start()
    }
    handOffToWatch()
  }

  /// Hands the active place to the paired watch, with whether sending to its AI is allowed.
  func handOffToWatch() {
    if let handoff = session.watchHandoff(aiAllowed: AIConsentStore.shared.allows(session)) { WatchLink.shared.send(handoff) }
  }

  /// A pairing QR or deep link opened the app.
  func open(_ url: URL) async {
    do throws(DuskError) {
      try await session.pair(url.absoluteString)
      pairingError = nil
      handOffToWatch()
    } catch {
      pairingError = error
    }
  }
}
