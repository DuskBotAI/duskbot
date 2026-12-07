import Foundation

/// The relay channel a place keeps for this phone after redeem.
public struct RelayRoute: Sendable, Hashable, Codable {
  public var base: String
  public var channel: String
  public var agentPub: String?
}

/// One paired place, as the phone remembers it (`MobileConnectionRecord`, mobile-link.ts:301-324). The session token is
/// not in here; it lives in the secret store under `token.<id>`.
public struct PlaceRecord: Sendable, Hashable, Codable, Identifiable {
  public var id: String
  public var environmentId: String
  public var label: String
  /// The route kind that redeemed: `https`, `companion` or `relay`.
  public var transport: String
  /// Every route, in try order.
  public var via: [MobileTransport]
  public var relay: RelayRoute?
  public var deviceId: String?
  public var scopes: [String]
  public var addedAt: EpochMillis
  public var lastUsedAt: EpochMillis

  /// The session may change place settings (`settingsWrite`).
  public var canWriteSettings: Bool { scopes.contains("admin") }
  /// Paired through a companion: no computer control, no routines (pair.ts:330-333).
  public var isCompanionPairing: Bool { transport == "companion" }

  public init(id: String, environmentId: String, label: String, transport: String, via: [MobileTransport], relay: RelayRoute? = nil, deviceId: String? = nil, scopes: [String], addedAt: EpochMillis, lastUsedAt: EpochMillis) {
    self.id = id
    self.environmentId = environmentId
    self.label = label
    self.transport = transport
    self.via = via
    self.relay = relay
    self.deviceId = deviceId
    self.scopes = scopes
    self.addedAt = addedAt
    self.lastUsedAt = lastUsedAt
  }
}

/// Saved places and their secrets. Plain preferences in `UserDefaults`, tokens in a `SecretStore`.
public final class PlaceStore: Sendable {
  nonisolated(unsafe) private let defaults: UserDefaults
  public let secrets: any SecretStore
  private let prefix: String

  /// `defaults` is used from any thread (UserDefaults is thread-safe; it is not marked Sendable in the SDK).
  public init(defaults: UserDefaults = .standard, secrets: any SecretStore = KeychainStore(), prefix: String = "dusk.native.") {
    self.defaults = defaults
    self.secrets = secrets
    self.prefix = prefix
  }

  private var placesKey: String { prefix + "places.v1" }

  /// Every saved place, most recently used first.
  public func places() -> [PlaceRecord] {
    guard let data = defaults.data(forKey: placesKey), let list = try? JSONDecoder().decode([PlaceRecord].self, from: data) else { return [] }
    return list.sorted { $0.lastUsedAt > $1.lastUsedAt }
  }

  /// Saves (or replaces by id) a place and its token. The token is written first, so a saved record always has one.
  public func save(_ record: PlaceRecord, token: String?) throws(DuskError) {
    if let token { try secrets.writeString("token.\(record.id)", token) }
    var list = places().filter { $0.id != record.id }
    list.append(record)
    defaults.set(try? JSONEncoder().encode(list), forKey: placesKey)
  }

  /// Forgets a place: its record, token, last route and active mark.
  public func remove(_ id: String) throws(DuskError) {
    let list = places().filter { $0.id != id }
    defaults.set(try? JSONEncoder().encode(list), forKey: placesKey)
    defaults.removeObject(forKey: prefix + "route.\(id)")
    if activePlaceId == id { activePlaceId = nil }
    try secrets.delete("token.\(id)")
  }

  /// The session token of a place. Throws when the Keychain is locked; nil only when there really is none.
  public func token(for id: String) throws(DuskError) -> String? {
    try secrets.readString("token.\(id)")
  }

  /// The place the app opens on.
  public var activePlaceId: String? {
    get { defaults.string(forKey: prefix + "active.v1") }
    set { defaults.set(newValue, forKey: prefix + "active.v1") }
  }

  /// The route key that worked last for a place.
  public func lastRoute(for id: String) -> String? { defaults.string(forKey: prefix + "route.\(id)") }
  public func setLastRoute(_ key: String, for id: String) { defaults.set(key, forKey: prefix + "route.\(id)") }

  /// One UUID per install (`dusk.mobile.install`).
  public var installId: String {
    let key = prefix + "install"
    if let id = defaults.string(forKey: key) { return id }
    let id = UUID().uuidString.lowercased()
    defaults.set(id, forKey: key)
    return id
  }

  /// The redeem `attemptId` of a grant, created once and reused on every retry.
  public func attemptId(forGrant grantId: String) -> String {
    let key = prefix + "attempt.\(grantId)"
    if let id = defaults.string(forKey: key) { return id }
    let id = UUID().uuidString.lowercased()
    defaults.set(id, forKey: key)
    return id
  }

  /// When this phone first saw a grant, recorded on first call (pair.ts:18-26).
  public func firstSeen(grant grantId: String, now: Date = Date()) -> Date {
    let key = prefix + "grantSeen.\(grantId)"
    let stored = defaults.double(forKey: key)
    if stored > 0 { return Date(timeIntervalSince1970: stored) }
    defaults.set(now.timeIntervalSince1970, forKey: key)
    return now
  }

  /// A synced value kept on the phone only (collapsed folders, last push registration JSON, …).
  public func local(_ name: String) -> String? { defaults.string(forKey: prefix + name) }
  public func setLocal(_ name: String, _ value: String?) { defaults.set(value, forKey: prefix + name) }
}
