import Foundation
import Security

/// Reads secrets the Capacitor app wrote with `@aparajita/capacitor-secure-storage` 8.0.1, which stores through
/// KeychainSwift 21: generic-password items keyed only by `kSecAttrAccount` = the prefixed key (`dusk.token.<id>`), no
/// service, the app's default access group, not synchronizable, UTF-8 text.
public struct CapacitorKeychain: SecretStore {
  public init() {}

  private func query(_ account: String) -> [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrAccount: account]
  }

  public func read(_ key: String) throws(DuskError) -> Data? {
    var item = query(key)
    item[kSecReturnData] = true
    item[kSecMatchLimit] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(item as CFDictionary, &result)
    switch status {
    case errSecSuccess: return result as? Data
    case errSecItemNotFound: return nil
    default: throw .keychain(status: status)
    }
  }

  /// Never writes: the old items stay as they are, so going back to the old app keeps working.
  public func write(_ key: String, _ value: Data) throws(DuskError) {}

  public func delete(_ key: String) throws(DuskError) {}

  /// Deletes an old item for good, for a place this phone forgot (`dusk.` and `omb.` names alike).
  public func remove(_ key: String) {
    for name in ["dusk." + key, "omb." + key] { SecItemDelete(query(name) as CFDictionary) }
  }
}

/// What the old app kept goes with the thing it was for: a place forgotten here, an account signed out.
public enum CapacitorLeftovers {
  public static func forget(placeId: String, in defaults: UserDefaults = .standard) {
    for key in ["token", "relay"] { CapacitorKeychain().remove("\(key).\(placeId)") }
    let prefix = "CapacitorStorage.dusk.mobile."
    for key in ["outbox", "route"] { defaults.removeObject(forKey: "\(prefix)\(key).\(placeId)") }
    if defaults.string(forKey: prefix + "active.v1") == placeId { defaults.removeObject(forKey: prefix + "active.v1") }
    guard let text = defaults.string(forKey: prefix + "connections.v1"), let saved = try? JSONDecoder().decode([JSONValue].self, from: Data(text.utf8)) else { return }
    let left = saved.filter { $0["id"]?.stringValue != placeId }
    if left.isEmpty {
      defaults.removeObject(forKey: prefix + "connections.v1")
    } else if left.count < saved.count, let data = try? JSONEncoder().encode(left) {
      defaults.set(String(decoding: data, as: UTF8.self), forKey: prefix + "connections.v1")
    }
  }

  public static func forgetAccount() { CapacitorKeychain().remove("dusk.account") }
}

/// First-launch move of what the Capacitor app saved, so a person updating to the native app keeps their places, sign-in
/// and unsent messages without pairing again (protocol.md, open points). Reads `@capacitor/preferences` 8.0.1 items
/// (`UserDefaults.standard`, keys `CapacitorStorage.<key>`) and the old Keychain items; never deletes either. Runs until
/// it completes once: a locked Keychain leaves it to the next launch.
public struct CapacitorMigration: Sendable {
  public struct Outcome: Sendable, Hashable {
    /// Places moved over (with their tokens).
    public var places: Int
    /// The account sign-in moved over.
    public var account: Bool
    /// It already ran before; nothing was read.
    public var alreadyDone: Bool
  }

  nonisolated(unsafe) let legacyDefaults: UserDefaults
  let legacySecrets: any SecretStore
  let store: PlaceStore
  let prefsPrefix: String
  let markerKey: String

  /// `legacyDefaults`: where the Capacitor preferences live (the same app's standard defaults).
  /// The done mark is kept in `store`'s own preferences.
  public init(store: PlaceStore, legacyDefaults: UserDefaults = .standard, legacySecrets: any SecretStore = CapacitorKeychain(), markerKey: String = "migrated.capacitor.v1") {
    self.store = store
    self.legacyDefaults = legacyDefaults
    self.legacySecrets = legacySecrets
    self.markerKey = markerKey
    prefsPrefix = "CapacitorStorage."
  }

  private func pref(_ key: String) -> String? { legacyDefaults.string(forKey: prefsPrefix + key) }

  /// A Capacitor secret by its unprefixed key: under `dusk.`, else under the app's first name `omb.`.
  private func secret(_ key: String) throws(DuskError) -> String? {
    if let value = try legacySecrets.read("dusk." + key) { return String(decoding: value, as: UTF8.self) }
    return try legacySecrets.read("omb." + key).map { String(decoding: $0, as: UTF8.self) }
  }

  /// Moves everything once. Throws `.keychain` when the old items cannot be read yet (call again on a later launch).
  @discardableResult
  public func runIfNeeded() throws(DuskError) -> Outcome {
    if store.local(markerKey) != nil { return Outcome(places: 0, account: false, alreadyDone: true) }
    if let install = pref("dusk.mobile.install"), install.wholeMatch(of: /[A-Za-z0-9-]{8,64}/) != nil, store.local("install") == nil {
      store.setLocal("install", install)
    }
    if pref("dusk.mobile.environment") == "preview", store.local("account.service") == nil { store.setLocal("account.service", "preview") }

    let records = Self.places(fromConnections: pref("dusk.mobile.connections.v1"))
    var moved = 0
    for record in records {
      guard let token = try secret("token.\(record.id)"), !token.isEmpty else { continue }
      if let relay = try secret("relay.\(record.id)"), let data = relay.data(using: .utf8), (try? JSONDecoder().decode(RelaySecrets.self, from: data)) != nil {
        try store.secrets.write("relay.\(record.id)", data)
      }
      try store.save(record, token: token)
      if let route = pref("dusk.mobile.route.\(record.id)") { store.setLastRoute(route, for: record.id) }
      if let outbox = pref("dusk.mobile.outbox.\(record.id)"), store.local("outbox.\(record.id)") == nil { store.setLocal("outbox.\(record.id)", outbox) }
      moveConsent(placeId: record.id)
      moved += 1
    }
    if let active = pref("dusk.mobile.active.v1"), records.contains(where: { $0.id == active }), store.activePlaceId == nil {
      store.activePlaceId = active
    }

    var account = false
    if let grant = try secret("dusk.account"), let data = grant.data(using: .utf8),
       let parsed = try? JSONDecoder().decode(AccountGrant.self, from: data), parsed.isWellFormed, try store.secrets.read(AccountClient.grantKey) == nil {
      try store.secrets.write(AccountClient.grantKey, data)
      account = true
    }
    if let others = try secret("dusk.account.others"), let data = others.data(using: .utf8),
       (try? JSONDecoder().decode([AccountGrant].self, from: data)) != nil, try store.secrets.read(AccountClient.othersKey) == nil {
      try store.secrets.write(AccountClient.othersKey, data)
    }
    store.setLocal(markerKey, "1")
    return Outcome(places: moved, account: account, alreadyDone: false)
  }

  /// Every "Before you chat" answer given for a place, one per account. The question names the same recipients in both
  /// apps (the computer, the AIs by name, connected apps, the relay), and a yes keeps the AI names it was given for, so an
  /// AI added since is still asked about.
  private func moveConsent(placeId: String) {
    let start = prefsPrefix + Self.consentKey
    for key in legacyDefaults.dictionaryRepresentation().keys where key.hasPrefix(start) && key.hasSuffix(".\(placeId)") {
      let own = String(key.dropFirst(prefsPrefix.count))
      guard legacyDefaults.data(forKey: own) == nil, let text = legacyDefaults.string(forKey: key),
            let answer = try? JSONDecoder().decode(JSONObject.self, from: Data(text.utf8)), answer["at"]?.millis != nil else { continue }
      switch answer["answer"]?.stringValue {
      case "declined": break
      case "allowed": guard let names = answer["providers"]?.arrayValue, names.allSatisfy({ $0.stringValue != nil }) else { continue }
      default: continue
      }
      legacyDefaults.set(Data(text.utf8), forKey: own)
    }
  }
  static let consentKey = "dusk.mobile.ai-consent.v1."

  /// The Capacitor app's saved places (`dusk.mobile.connections.v1`, `MobileConnectionRecord[]`) as native records.
  /// Records that are not well formed are skipped, as the Capacitor store skipped them.
  public static func places(fromConnections json: String?) -> [PlaceRecord] {
    guard let json, let data = json.data(using: .utf8), let list = try? JSONDecoder().decode([JSONValue].self, from: data) else { return [] }
    return list.compactMap { value in
      guard let raw = value.objectValue else { return nil }
      return place(from: raw)
    }
  }

  static func place(from raw: JSONObject) -> PlaceRecord? {
    guard let id = raw["id"]?.stringValue, !id.isEmpty, let environmentId = raw["environmentId"]?.stringValue,
          raw["sessionRef"]?.stringValue == "token.\(id)" else { return nil }
    let transport = raw["transport"]?.stringValue.flatMap { ["https", "relay", "companion"].contains($0) ? $0 : nil } ?? "https"
    var via: [MobileTransport]
    if let saved = raw["via"]?.arrayValue {
      var seen = Set<String>()
      via = saved.compactMap { $0.objectValue.flatMap(MobileTransport.init(raw:)) }.filter { seen.insert($0.kind == "relay" ? "relay|\($0.relayChannel ?? "")" : $0.key).inserted }
    } else if let origin = raw["origin"]?.stringValue, let route = MobileTransport(raw: transport == "companion"
      ? ["kind": .string("companion"), "url": .string(origin), "net": .string("lan"), "priority": .number(0)]
      : ["kind": .string("https"), "url": .string(origin)]) {
      via = [route]
    } else {
      via = []
    }
    var relay: RelayRoute?
    if let object = raw["relay"]?.objectValue, let base = object["base"]?.stringValue, let channel = object["channel"]?.stringValue,
       channel.wholeMatch(of: /[a-z2-7]{10}/) != nil {
      relay = RelayRoute(base: base, channel: channel, agentPub: object["agentPub"]?.stringValue)
    }
    guard !via.isEmpty || relay?.agentPub != nil else { return nil }
    let admin = raw["capabilities"]?["settingsWrite"]?.boolValue == true
    let now = EpochMillis(Date().timeIntervalSince1970 * 1000)
    return PlaceRecord(
      id: id, environmentId: environmentId,
      label: raw["label"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 } ?? environmentId,
      transport: transport, via: via, relay: relay, deviceId: raw["deviceId"]?.stringValue,
      scopes: admin ? ["admin", "client"] : ["client"],
      addedAt: raw["addedAt"]?.millis ?? now, lastUsedAt: raw["lastUsedAt"]?.millis ?? now
    )
  }
}
