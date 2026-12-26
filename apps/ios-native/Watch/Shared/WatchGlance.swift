import Foundation
import Security

/// What a bot is up to, the way the wrist shows it.
nonisolated enum GlanceState: String, Codable, Sendable {
  case needsYou
  case working
  case newReply
  case idle

  /// Most urgent first.
  var rank: Int {
    switch self {
    case .needsYou: 0
    case .working: 1
    case .newReply: 2
    case .idle: 3
    }
  }

  var words: String? {
    switch self {
    case .needsYou: "Needs you"
    case .working: "Working"
    case .newReply: "New reply"
    case .idle: nil
    }
  }
}

/// One bot as the complications know it.
nonisolated struct GlanceBot: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var color: String
  var body: String?
  var faceColor: String?
  var state: GlanceState
  /// The second line the bot list shows: what it is doing, or the last thing said.
  var line: String
  /// Epoch milliseconds of its newest activity.
  var at: Double
}

/// The bots the watch app last saw, saved for the complications and the Smart Stack.
nonisolated struct Glance: Codable, Sendable, Equatable {
  var bots: [GlanceBot]
  /// The bot the person last talked to from the wrist.
  var focusId: String?
  var reachable: Bool

  /// The one bot a complication shows: one that needs you, then one at work, then the one last talked to, then the
  /// newest reply, then the most recent.
  var lead: GlanceBot? {
    let urgent = bots.filter { $0.state == .needsYou || $0.state == .working }
      .min { ($0.state.rank, -$0.at) < ($1.state.rank, -$1.at) }
    if let urgent { return urgent }
    if let focusId, let focus = bots.first(where: { $0.id == focusId }) { return focus }
    return bots.first { $0.state == .newReply } ?? bots.max { $0.at < $1.at }
  }

  var waiting: Int { bots.count { $0.state == .needsYou } }
  var working: Int { bots.count { $0.state == .working } }
  var unread: Int { bots.count { $0.state == .newReply } }

  static let empty = Glance(bots: [], focusId: nil, reachable: true)
  static let signedOut = Glance(bots: [], focusId: nil, reachable: false)
}

/// The glance in the Keychain group the watch app and its complications share (an app group would need its own
/// capability on every App ID), readable after first unlock, this device only.
nonisolated enum GlanceShelf {
  private static let service = "bot.dusk.watch"
  private static let account = "glance"
  private static var group: String? {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "DuskKeychainGroup") as? String, !group.hasPrefix("$(") else { return nil }
    return group
  }

  static func load() -> Glance? {
    var item = query
    item[kSecReturnData] = true
    item[kSecMatchLimit] = kSecMatchLimitOne
    var out: CFTypeRef?
    guard SecItemCopyMatching(item as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
    return try? JSONDecoder().decode(Glance.self, from: data)
  }

  /// Saves the glance; returns whether it changed.
  @discardableResult
  static func save(_ glance: Glance) -> Bool {
    guard glance != load(), let data = try? JSONEncoder().encode(glance) else { return false }
    let update: [CFString: Any] = [kSecValueData: data]
    if SecItemUpdate(query as CFDictionary, update as CFDictionary) == errSecItemNotFound {
      var item = query
      item[kSecValueData] = data
      item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      SecItemAdd(item as CFDictionary, nil)
    }
    return true
  }

  private static var query: [CFString: Any] {
    var query: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: service,
      kSecAttrAccount: account,
      kSecUseDataProtectionKeychain: true,
    ]
    if let group { query[kSecAttrAccessGroup] = group }
    return query
  }
}

/// The link a complication opens: talk to that bot (listening at once).
nonisolated enum WatchLinks {
  static let scheme = "duskbot"

  static func talk(_ botId: String?) -> URL {
    var parts = URLComponents()
    parts.scheme = scheme
    parts.host = "talk"
    if let botId { parts.queryItems = [URLQueryItem(name: "bot", value: botId)] }
    return parts.url ?? URL(string: "duskbot://talk")!
  }

  /// The bot a talk link names (nil: the default bot), or nil when the link is not a talk link.
  static func talkTarget(_ url: URL) -> String?? {
    guard url.scheme == scheme, url.host() == "talk" else { return nil }
    return .some(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "bot" }?.value)
  }
}
