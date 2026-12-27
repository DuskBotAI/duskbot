import Foundation
import Security

/// One bot as the widgets, intents and share sheet know it, saved by the app whenever its list changes.
nonisolated struct ShelfBot: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  /// The identity colour name (`green|blue|…|chrome`).
  var color: String
  var environmentId: String
  var placeLabel: String
  /// Epoch milliseconds of the bot's newest thread activity.
  var lastAt: Double
  var unread: Bool
  /// `working|waiting-on-you|idle|…`, as the place sends it.
  var activity: String?
  /// The mascot body and face colour; a list an older version saved has none, and the bot shows its initial.
  var mascot: String?
  var face: String?

  var initial: String { name.first.map { String($0).uppercased() } ?? "?" }

  /// Two words for what the bot is doing, or nil when it is idle.
  var stateWords: String? {
    switch activity {
    case "working": "Working"
    case "waiting-on-you": "Needs you"
    default: unread ? "New reply" : nil
    }
  }
}

/// What the share sheet handed the app: text and up to four pictures for one bot.
nonisolated struct ShelfShare: Codable, Sendable {
  var botId: String?
  var environmentId: String?
  var text: String
  var images: Int
  var at: Date
}

/// The bot list and the waiting share, in the Keychain group the app and its extensions share (an app group would need
/// its own capability on every App ID). Readable after the first unlock, this device only.
nonisolated enum SystemShelf {
  static let maxImages = 4
  /// a share the app never picked up within this time is dropped rather than turning up later
  static let shareKeptFor: TimeInterval = 30 * 60

  private static let service = "bot.dusk.system"
  private static var group: String? {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "DuskKeychainGroup") as? String, !group.hasPrefix("$(") else { return nil }
    return group
  }

  // MARK: bots

  /// Every saved bot, the most recently active first.
  static func bots() -> [ShelfBot] {
    guard let data = read("bots"), let bots = try? JSONDecoder().decode([ShelfBot].self, from: data) else { return [] }
    return bots.sorted { $0.lastAt > $1.lastAt }
  }

  static func bot(_ id: String) -> ShelfBot? { bots().first { $0.id == id } }

  /// Whether more than one place has bots, so a bot's place is worth naming.
  static func spansPlaces(_ bots: [ShelfBot]) -> Bool { Set(bots.map(\.environmentId)).count > 1 }

  /// What a save changed for the system. A running turn moves a bot's time and state every few seconds; Spotlight, Siri
  /// and the controls hear only of names, the widgets only of what they draw.
  struct Change: Sendable, Equatable {
    /// Bots that are new or look different by name, colour, face or place.
    var named: Set<String> = []
    /// Bots that are gone.
    var gone: Set<String> = []
    /// What the widgets draw is different.
    var widgets = false

    var names: Bool { !named.isEmpty || !gone.isEmpty }
  }

  /// Bots a widget has room for.
  static let widgetBots = 4

  static func change(from old: [ShelfBot], to new: [ShelfBot]) -> Change {
    func faces(_ bots: [ShelfBot]) -> [String: [String]] {
      let spans = spansPlaces(bots)
      return Dictionary(bots.map { ($0.id, [$0.name, $0.color, $0.mascot ?? "", $0.face ?? "", $0.environmentId, spans ? $0.placeLabel : ""]) }, uniquingKeysWith: { $1 })
    }
    func drawn(_ bots: [ShelfBot]) -> [[String]] {
      bots.sorted { $0.lastAt > $1.lastAt }.prefix(widgetBots).map { [$0.id, $0.name, $0.color, $0.mascot ?? "", $0.face ?? "", $0.environmentId, $0.stateWords ?? "", $0.unread ? "unread" : ""] }
    }
    let before = faces(old), after = faces(new)
    return Change(named: Set(after.filter { before[$0.key] != $0.value }.keys), gone: Set(before.keys).subtracting(after.keys), widgets: drawn(old) != drawn(new))
  }

  /// Replaces one place's bots, keeping the other places'.
  @discardableResult
  static func save(_ placeBots: [ShelfBot], environmentId: String) -> Change {
    let current = bots()
    let next = current.filter { $0.environmentId != environmentId } + placeBots
    guard Set(next) != Set(current) else { return Change() }
    if next.isEmpty { delete("bots") } else if let data = try? JSONEncoder().encode(next) { write(data, "bots") }
    return change(from: current, to: next)
  }

  /// Forgets a place's bots (the place was removed).
  static func forget(environmentId: String) {
    save([], environmentId: environmentId)
  }

  // MARK: share

  /// Shared pictures wait as files in the app group's container; the keychain holds only the small share record.
  private static var shareFolder: URL? {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.bot.dusk.mobile")?
      .appendingPathComponent("Share", isDirectory: true)
  }

  private static func imageFile(_ index: Int) -> URL? { shareFolder?.appendingPathComponent("image-\(index).jpg") }

  /// Replaces any share still waiting. Returns false when its pictures could not be kept.
  @discardableResult
  static func hand(text: String, images: [Data], to bot: ShelfBot?) -> Bool {
    clearShare()
    var kept = Array(images.prefix(maxImages))
    if !kept.isEmpty {
      guard let folder = shareFolder, (try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)) != nil else { return false }
      var written = 0
      for (index, image) in kept.enumerated() {
        guard let url = imageFile(index), (try? image.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil else { break }
        written += 1
      }
      kept = Array(kept.prefix(written))
    }
    let share = ShelfShare(botId: bot?.id, environmentId: bot?.environmentId, text: text, images: kept.count, at: Date())
    if let data = try? JSONEncoder().encode(share) { write(data, "share") }
    return true
  }

  /// The waiting share, once.
  static func takeShare() -> (share: ShelfShare, images: [Data])? {
    guard let data = read("share") else { return nil }
    defer { clearShare() }
    guard let share = try? JSONDecoder().decode(ShelfShare.self, from: data), Date().timeIntervalSince(share.at) < shareKeptFor else { return nil }
    let images = (0..<min(share.images, maxImages)).compactMap { imageFile($0).flatMap { try? Data(contentsOf: $0) } }
    return (share, images)
  }

  private static func clearShare() {
    delete("share")
    // pictures earlier builds kept in the keychain
    for index in 0..<maxImages { delete("share.image.\(index)") }
    if let folder = shareFolder { try? FileManager.default.removeItem(at: folder) }
  }

  // MARK: keychain

  private static func query(_ account: String) -> [CFString: Any] {
    var query: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: service,
      kSecAttrAccount: account,
      kSecUseDataProtectionKeychain: true,
    ]
    if let group { query[kSecAttrAccessGroup] = group }
    return query
  }

  private static func write(_ data: Data, _ account: String) {
    let update: [CFString: Any] = [kSecValueData: data]
    if SecItemUpdate(query(account) as CFDictionary, update as CFDictionary) == errSecItemNotFound {
      var item = query(account)
      item[kSecValueData] = data
      item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      SecItemAdd(item as CFDictionary, nil)
    }
  }

  private static func read(_ account: String) -> Data? {
    var item = query(account)
    item[kSecReturnData] = true
    item[kSecMatchLimit] = kSecMatchLimitOne
    var out: CFTypeRef?
    guard SecItemCopyMatching(item as CFDictionary, &out) == errSecSuccess else { return nil }
    return out as? Data
  }

  private static func delete(_ account: String) {
    SecItemDelete(query(account) as CFDictionary)
  }
}
