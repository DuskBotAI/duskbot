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
  /// The account dusk cloud this place is, once known.
  public var cloud: PlaceCloud?

  /// The session may change place settings (`settingsWrite`).
  public var canWriteSettings: Bool { scopes.contains("admin") }
  /// Paired through a companion: no computer control, no routines (pair.ts:330-333).
  public var isCompanionPairing: Bool { transport == "companion" }

  public init(id: String, environmentId: String, label: String, transport: String, via: [MobileTransport], relay: RelayRoute? = nil, deviceId: String? = nil, scopes: [String], addedAt: EpochMillis, lastUsedAt: EpochMillis, cloud: PlaceCloud? = nil) {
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
    self.cloud = cloud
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
    defaults.removeObject(forKey: prefix + "push.\(id)")
    defaults.removeObject(forKey: prefix + "outbox.\(id)")
    defaults.removeObject(forKey: prefix + "notsent.\(id)")
    setOpenChat(nil, for: id)
    if activePlaceId == id { activePlaceId = nil }
    try secrets.delete("token.\(id)")
    try secrets.delete("relay.\(id)")
  }

  /// The phone's relay keys for a place (`relay.<id>`); nil when none were made. Throws when the Keychain is locked.
  public func relaySecrets(for id: String) throws(DuskError) -> RelaySecrets? {
    guard let data = try secrets.read("relay.\(id)") else { return nil }
    return try? JSONDecoder().decode(RelaySecrets.self, from: data)
  }

  /// The place's relay keys, made and saved the first time (before redeem, so a retry sends the same public key).
  public func relaySecretsOrNew(for id: String) throws(DuskError) -> RelaySecrets {
    if let saved = try relaySecrets(for: id) { return saved }
    let fresh = RelaySecrets.generate()
    try secrets.write("relay.\(id)", (try? JSONEncoder().encode(fresh)) ?? Data())
    return fresh
  }

  /// Replaces a saved place's routes and, when given, its relay channel.
  public func setRoutes(_ via: [MobileTransport], relay: RelayRoute? = nil, for id: String) {
    guard var record = places().first(where: { $0.id == id }) else { return }
    record.via = via
    if let relay { record.relay = relay }
    try? save(record, token: nil)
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
  /// The chat or room open on a place, so a phone that closed the app in the background comes back to it.
  public func openChat(for placeId: String) -> OpenChat? {
    defaults.data(forKey: prefix + "openChat.\(placeId)").flatMap { try? JSONDecoder().decode(OpenChat.self, from: $0) }
  }

  public func setOpenChat(_ chat: OpenChat?, for placeId: String) {
    defaults.set(chat.flatMap { try? JSONEncoder().encode($0) }, forKey: prefix + "openChat.\(placeId)")
  }

  public func local(_ name: String) -> String? { defaults.string(forKey: prefix + name) }
  public func setLocal(_ name: String, _ value: String?) { defaults.set(value, forKey: prefix + name) }
}

/// What was open: a bot's chat, or a room.
public enum OpenChat: Codable, Sendable, Hashable {
  case bot(id: String, threadId: String?)
  case room(id: String)

  /// It is still there to open.
  @MainActor public func isListed(in home: HomeStore) -> Bool {
    switch self {
    case .bot(let id, _): home.bot(id).map { !$0.hidden } ?? false
    case .room(let id): home.groups.contains { $0.id == id }
    }
  }
}
