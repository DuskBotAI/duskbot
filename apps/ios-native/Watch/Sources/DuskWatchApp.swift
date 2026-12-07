import DuskKit
import SwiftUI
import WatchKit

@main
struct DuskWatchApp: App {
  @State private var model = WatchModel()

  var body: some Scene {
    WindowGroup {
      WatchRootView()
        .environment(model.session)
        .task { await model.launch() }
    }
  }
}

/// The watch's session: it never pairs itself; it gets the phone's place over WatchConnectivity (or debug launch
/// arguments in the simulator).
@Observable
final class WatchModel {
  let session: DuskSession

  init() {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    session = DuskSession(deviceName: WKInterfaceDevice.current().name, appVersion: version)
  }

  func launch() async {
    WatchLink.shared.onHandoff = { [session] handoff in
      try? handoff.save(into: session.store)
      Task { await session.start() }
    }
    WatchLink.shared.activate()
    #if DEBUG
    let environment = ProcessInfo.processInfo.environment
    let defaults = UserDefaults.standard
    if let address = defaults.string(forKey: "duskURL") ?? environment["DUSK_URL"], let url = URL(string: address),
       let token = defaults.string(forKey: "duskToken") ?? environment["DUSK_TOKEN"] {
      await session.useDirect(url: url, token: token)
      return
    }
    #endif
    await session.start()
  }
}
