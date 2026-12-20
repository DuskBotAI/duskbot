import Foundation

/// Debug-only overrides for simulator tests: `-duskURL <url> -duskToken <token>` launch arguments, or the
/// `DUSK_URL` / `DUSK_TOKEN` environment variables, connect straight to a place without pairing.
enum LaunchOptions {
  static var direct: (url: URL, token: String)? {
    #if DEBUG || DUSK_PERF
    let environment = ProcessInfo.processInfo.environment
    let defaults = UserDefaults.standard
    guard let address = defaults.string(forKey: "duskURL") ?? environment["DUSK_URL"], let url = URL(string: address),
          let token = defaults.string(forKey: "duskToken") ?? environment["DUSK_TOKEN"], !token.isEmpty else { return nil }
    return (url, token)
    #else
    return nil
    #endif
  }

  /// Where pairing codes are looked up: `-duskLinkURL <url>`, else the `-duskURL` test server, so a debug run never
  /// sends codes to the production link service.
  static var linkService: URL? {
    #if DEBUG || DUSK_PERF
    if let address = UserDefaults.standard.string(forKey: "duskLinkURL"), let url = URL(string: address) { return url }
    return direct?.url
    #else
    return nil
    #endif
  }

  /// `-duskAccountOrigin http://127.0.0.1:PORT`: a local account service in place of dusk.bot.
  static var accountOrigin: URL? {
    #if DEBUG
    guard let address = UserDefaults.standard.string(forKey: "duskAccountOrigin"), let url = URL(string: address), url.host() == "127.0.0.1" else { return nil }
    return url
    #else
    return nil
    #endif
  }
}
