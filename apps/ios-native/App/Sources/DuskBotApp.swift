import DuskKit
import SwiftUI
import UIKit

@main
struct DuskBotApp: App {
  @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
  @Environment(\.scenePhase) private var scenePhase
  private let session = AppModel.shared.session

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(session)
        .task { await AppModel.shared.launch() }
        .onOpenURL { url in Task { await AppModel.shared.open(url) } }
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
          guard let url = activity.webpageURL else { return }
          Task { await AppModel.shared.open(url) }
        }
    }
    .onChange(of: scenePhase) { _, phase in
      switch phase {
      case .active: session.willEnterForeground()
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
    session = DuskSession(deviceName: UIDevice.current.name, appVersion: version)
  }

  /// Debug launch arguments skip pairing; otherwise open the saved place.
  func launch() async {
    WatchLink.shared.activate()
    if let direct = LaunchOptions.direct {
      await session.useDirect(url: direct.url, token: direct.token)
    } else {
      await session.start()
    }
    if let handoff = session.watchHandoff() { WatchLink.shared.send(handoff) }
  }

  /// A pairing QR or deep link opened the app.
  func open(_ url: URL) async {
    do throws(DuskError) {
      try await session.pair(url.absoluteString)
      pairingError = nil
      if let handoff = session.watchHandoff() { WatchLink.shared.send(handoff) }
    } catch {
      pairingError = error
    }
  }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    #if DEBUG
    let environment = "sandbox"
    #else
    let environment = "production"
    #endif
    Task { try? await AppModel.shared.session.registerPush(deviceToken: deviceToken, environment: environment) }
  }
}
