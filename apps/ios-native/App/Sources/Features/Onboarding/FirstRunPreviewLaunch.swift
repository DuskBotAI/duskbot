#if DEBUG
import DuskKit
import Foundation

/// Debug-only launch arguments that open first run on one step, for simulator screenshots:
/// `-firstRunStep signIn|picker|code|paste`, `-firstRunLink <pairing link>` (opens Confirm),
/// `-firstRunProblem expired|unknown|network|…`, `-firstRunCameraDenied YES`.
@MainActor
enum FirstRunPreviewLaunch {
  private static var applied = false

  static func apply(_ flow: FirstRunFlow) async {
    guard !applied else { return }
    applied = true
    let defaults = UserDefaults.standard
    if let link = defaults.string(forKey: "firstRunLink"), let url = URL(string: link) {
      flow.open(url)
    }
    switch defaults.string(forKey: "firstRunStep") {
    case "signIn": flow.push(.signIn)
    case "picker": flow.push(.picker)
    case "code": flow.push(.code)
    case "paste": flow.push(.paste)
    default: break
    }
    if defaults.bool(forKey: "firstRunCameraDenied") { flow.cameraDenied = true }
    let kinds: [String: FirstRunFlow.Kind] = [
      "expired": .expired, "unknown": .unknown, "store-qr": .storeQR, "used": .used, "sign-in": .signIn, "limited": .limited,
      "unreachable": .unreachable, "network": .network, "mismatch": .mismatch, "refused": .refused,
      "relay-unavailable": .relayUnavailable, "invalid": .invalid, "unsupported": .unsupported, "account-offline": .accountOffline,
    ]
    if let name = defaults.string(forKey: "firstRunProblem"), let kind = kinds[name] {
      flow.problem = FirstRunFlow.problem(kind, name: "MacBook-Pro")
    }
  }
}
#endif
