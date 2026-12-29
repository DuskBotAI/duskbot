import Foundation
import Testing
@testable import DuskKit

/// What the Capacitor app left behind, in the shapes its stores wrote (connections.ts `MobileConnectionRecord[]` in
/// `CapacitorStorage.dusk.mobile.connections.v1`, secure-storage items under `dusk.`/`omb.`).
enum CapacitorFixture {
  static let key43 = String(repeating: "k", count: 43)
  static let connections = """
  [
    {"id":"9b2f0c1e-1111-4a5b-8c9d-000000000001","environmentId":"env-vps","label":"Studio VPS","transport":"relay",
     "relay":{"base":"https://link.dusk.bot","channel":"abcdefghij","agentPub":"\(key43)"},
     "via":[{"kind":"https","url":"https://vps.example.com"},{"kind":"relay","base":"https://link.dusk.bot","channel":"abcdefghij","token":"dG9r","key":"\(key43)"}],
     "sessionRef":"token.9b2f0c1e-1111-4a5b-8c9d-000000000001","deviceId":"dev-vps",
     "capabilities":{"chat":true,"uploads":true,"computerView":true,"computerControl":true,"routines":true,"settingsWrite":true,"notifications":true,"openOnDesktop":false},
     "addedAt":1796000000000,"lastUsedAt":1796600000000},
    {"id":"9b2f0c1e-2222-4a5b-8c9d-000000000002","environmentId":"env-mac","label":"MacBook","transport":"companion","origin":"http://192.168.1.20:8800",
     "sessionRef":"token.9b2f0c1e-2222-4a5b-8c9d-000000000002",
     "capabilities":{"chat":true,"uploads":true,"computerView":true,"computerControl":false,"routines":false,"settingsWrite":false,"notifications":true,"openOnDesktop":false},
     "addedAt":1795000000000,"lastUsedAt":1795500000000},
    {"id":"9b2f0c1e-3333-4a5b-8c9d-000000000003","environmentId":"env-gone","label":"No token","transport":"https","origin":"https://gone.example.com",
     "sessionRef":"token.9b2f0c1e-3333-4a5b-8c9d-000000000003","capabilities":{},"addedAt":1,"lastUsedAt":1},
    {"id":"bad","environmentId":"x","sessionRef":"token.other","transport":"https","origin":"https://x.example.com"},
    {"id":"9b2f0c1e-4444-4a5b-8c9d-000000000004","environmentId":"env-cloud","label":"my cloud","transport":"https","origin":"https://d0123.dusk.bot",
     "sessionRef":"token.9b2f0c1e-4444-4a5b-8c9d-000000000004","capabilities":{"settingsWrite":true},"addedAt":1795000000000,"lastUsedAt":1795000000001}
  ]
  """
  static let relaySecrets = "{\"priv\":\"MC4CAQAwBQYDK2VuBCIEIHiAJ9pOJcU1ML43fgZtKhbzf2hN9_Pnl6vbJXEjMERF\",\"pub\":\"ha5kg3W3jgmglH8gGwcIkD99ncuINSosEdAtUMSstTk\",\"token\":\"RwLqjfjiBtjiWb2VP0pqQ9Iw74E5ILFWGeLFB6esoaE\"}"
  static let grant = "{\"origin\":\"https://dusk.bot\",\"token\":\"omc_\(String(repeating: "Z", count: 43))\",\"expiresAt\":4102444800000,\"account\":{\"id\":\"acc1\",\"email\":\"sid@example.com\",\"name\":\"Sid\"},\"deviceId\":\"phone1\"}"
  static let outbox = "[{\"kind\":\"bot\",\"ownerId\":\"b1\",\"threadId\":\"t1\",\"sendId\":\"send-0000000000000001\",\"text\":\"unsent hello\",\"at\":\(Int64(Date().timeIntervalSince1970 * 1000)),\"tries\":1}]"
}

@Suite struct MigrationTests {
  @Test @MainActor func `the open chat comes back only while it is still there`() throws {
    let store = PlaceStore(defaults: UserDefaults(suiteName: "duskkit-open-\(UUID().uuidString)")!, secrets: MemorySecretStore())
    let home = HomeStore()
    home.apply(BotsSnapshot(bots: [try JSONDecoder().decode(WireBot.self, from: Data(#"{"id":"b1","threadId":"t1","name":"Nova"}"#.utf8))], groups: [], sections: []))
    store.setOpenChat(.bot(id: "b1", threadId: "t2"), for: "p1")
    #expect(store.openChat(for: "p1") == .bot(id: "b1", threadId: "t2") && store.openChat(for: "p2") == nil)
    #expect(store.openChat(for: "p1")?.isListed(in: home) == true)
    #expect(!OpenChat.bot(id: "gone", threadId: nil).isListed(in: home) && !OpenChat.room(id: "gone").isListed(in: home))
    store.setOpenChat(nil, for: "p1")
    #expect(store.openChat(for: "p1") == nil)
  }

  @Test func `forgetting a place takes what the old app kept for it, and only that`() throws {
    let legacy = UserDefaults(suiteName: "duskkit-left-\(UUID().uuidString)")!
    let prefix = "CapacitorStorage.dusk.mobile."
    legacy.set(#"[{"id":"a","label":"Cloud"},{"id":"b","label":"Mac"}]"#, forKey: prefix + "connections.v1")
    legacy.set("a", forKey: prefix + "active.v1")
    for id in ["a", "b"] { legacy.set("[unsent words]", forKey: prefix + "outbox." + id) }
    CapacitorLeftovers.forget(placeId: "a", in: legacy)
    #expect(legacy.string(forKey: prefix + "outbox.a") == nil && legacy.string(forKey: prefix + "active.v1") == nil)
    #expect(legacy.string(forKey: prefix + "outbox.b") != nil)
    let left = try JSONDecoder().decode([JSONValue].self, from: Data(try #require(legacy.string(forKey: prefix + "connections.v1")).utf8))
    #expect(left.map { $0["label"]?.stringValue } == ["Mac"])
    CapacitorLeftovers.forget(placeId: "b", in: legacy)
    #expect(legacy.string(forKey: prefix + "connections.v1") == nil)
  }

  @Test func `connections parse into native records with routes, relay and scopes`() {
    let places = CapacitorMigration.places(fromConnections: CapacitorFixture.connections)
    #expect(places.map(\.id).count == 4)
    let vps = places[0]
    #expect(vps.transport == "relay")
    #expect(vps.via.map(\.kind) == ["https", "relay"])
    #expect(vps.relay == RelayRoute(base: "https://link.dusk.bot", channel: "abcdefghij", agentPub: CapacitorFixture.key43))
    #expect(vps.scopes.contains("admin"))
    #expect(vps.deviceId == "dev-vps")
    #expect(vps.lastUsedAt == 1_796_600_000_000)
    let mac = places[1]
    #expect(mac.via == [.companion(url: URL(string: "http://192.168.1.20:8800")!, net: "lan", priority: 0)])
    #expect(mac.isCompanionPairing)
    #expect(!mac.canWriteSettings)
    #expect(CapacitorMigration.places(fromConnections: "not json").isEmpty)
    #expect(CapacitorMigration.places(fromConnections: nil).isEmpty)
  }

  @Test func `first launch moves places, tokens, relay keys, sign-in, outbox and install id once`() throws {
    let suite = "duskkit-migration-\(UUID().uuidString)"
    let legacy = try #require(UserDefaults(suiteName: suite + "-legacy"))
    legacy.set(CapacitorFixture.connections, forKey: "CapacitorStorage.dusk.mobile.connections.v1")
    legacy.set("9b2f0c1e-2222-4a5b-8c9d-000000000002", forKey: "CapacitorStorage.dusk.mobile.active.v1")
    legacy.set("1f3c5e7a-9b2d-4c6e-8f00-123456789abc", forKey: "CapacitorStorage.dusk.mobile.install")
    legacy.set("https://vps.example.com", forKey: "CapacitorStorage.dusk.mobile.route.9b2f0c1e-1111-4a5b-8c9d-000000000001")
    legacy.set(CapacitorFixture.outbox, forKey: "CapacitorStorage.dusk.mobile.outbox.9b2f0c1e-1111-4a5b-8c9d-000000000001")
    legacy.set("preview", forKey: "CapacitorStorage.dusk.mobile.environment")
    let oldSecrets = MemorySecretStore([
      "dusk.token.9b2f0c1e-1111-4a5b-8c9d-000000000001": Data("dusk_sess_vps".utf8),
      "omb.token.9b2f0c1e-2222-4a5b-8c9d-000000000002": Data("omb_sess_mac".utf8),
      "dusk.token.9b2f0c1e-4444-4a5b-8c9d-000000000004": Data("dusk_sess_cloud".utf8),
      "dusk.relay.9b2f0c1e-1111-4a5b-8c9d-000000000001": Data(CapacitorFixture.relaySecrets.utf8),
      "dusk.dusk.account": Data(CapacitorFixture.grant.utf8),
    ])
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: suite)), secrets: MemorySecretStore())
    let migration = CapacitorMigration(store: store, legacyDefaults: legacy, legacySecrets: oldSecrets)
    let outcome = try migration.runIfNeeded()
    #expect(outcome == .init(places: 3, account: true, alreadyDone: false))
    #expect(Set(store.places().map(\.id)) == ["9b2f0c1e-1111-4a5b-8c9d-000000000001", "9b2f0c1e-2222-4a5b-8c9d-000000000002", "9b2f0c1e-4444-4a5b-8c9d-000000000004"])
    #expect(try store.token(for: "9b2f0c1e-2222-4a5b-8c9d-000000000002") == "omb_sess_mac")
    #expect(try store.relaySecrets(for: "9b2f0c1e-1111-4a5b-8c9d-000000000001")?.pub == "ha5kg3W3jgmglH8gGwcIkD99ncuINSosEdAtUMSstTk")
    #expect(store.activePlaceId == "9b2f0c1e-2222-4a5b-8c9d-000000000002")
    #expect(store.installId == "1f3c5e7a-9b2d-4c6e-8f00-123456789abc")
    #expect(store.lastRoute(for: "9b2f0c1e-1111-4a5b-8c9d-000000000001") == "https://vps.example.com")
    #expect(Outbox(store: store, placeId: "9b2f0c1e-1111-4a5b-8c9d-000000000001").entries().map(\.text) == ["unsent hello"])
    #expect(store.local("account.service") == "preview")
    let grant = try #require(try store.secrets.read(AccountClient.grantKey).flatMap { try? JSONDecoder().decode(AccountGrant.self, from: $0) })
    #expect(grant.account.email == "sid@example.com")

    // the account client reads the moved sign-in as its own
    let account = AccountClient(service: .production, device: AccountDevice(name: "x", appVersion: "1"), secrets: store.secrets)
    #expect(try account.cached()?.id == "acc1")

    // a second launch reads nothing again
    #expect(try migration.runIfNeeded().alreadyDone)
  }

  @Test func `an answer to "Before you chat" moves over word for word, for places that moved only`() throws {
    let suite = "duskkit-migration-consent-\(UUID().uuidString)"
    let legacy = try #require(UserDefaults(suiteName: suite + "-legacy"))
    legacy.set(CapacitorFixture.connections, forKey: "CapacitorStorage.dusk.mobile.connections.v1")
    let vps = "9b2f0c1e-1111-4a5b-8c9d-000000000001", cloud = "9b2f0c1e-4444-4a5b-8c9d-000000000004", gone = "9b2f0c1e-3333-4a5b-8c9d-000000000003"
    let yes = #"{"answer":"allowed","at":1796500000000,"providers":["Claude","ChatGPT"]}"#
    let key = "dusk.mobile.ai-consent.v1."
    legacy.set(yes, forKey: "CapacitorStorage.\(key)acc1.\(vps)")
    legacy.set(#"{"answer":"declined","at":1796500000000}"#, forKey: "CapacitorStorage.\(key)none.\(vps)")
    legacy.set(#"{"answer":"allowed","at":1796500000000}"#, forKey: "CapacitorStorage.\(key)acc1.\(cloud)")
    legacy.set(yes, forKey: "CapacitorStorage.\(key)acc1.\(gone)")
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: suite)), secrets: MemorySecretStore())
    try CapacitorMigration(store: store, legacyDefaults: legacy, legacySecrets: MemorySecretStore([
      "dusk.token.\(vps)": Data("t".utf8), "dusk.token.\(cloud)": Data("t".utf8),
    ])).runIfNeeded()
    #expect(legacy.data(forKey: "\(key)acc1.\(vps)") == Data(yes.utf8))
    #expect(legacy.data(forKey: "\(key)none.\(vps)") != nil)
    // a yes that does not say to which AIs is no yes, and a place that did not move has none
    #expect(legacy.data(forKey: "\(key)acc1.\(cloud)") == nil && legacy.data(forKey: "\(key)acc1.\(gone)") == nil)
  }

  @Test func `a locked Keychain leaves the move for the next launch`() throws {
    struct Locked: SecretStore {
      func read(_ key: String) throws(DuskError) -> Data? { throw .keychain(status: errSecInteractionNotAllowed) }
      func write(_ key: String, _ value: Data) throws(DuskError) {}
      func delete(_ key: String) throws(DuskError) {}
    }
    let suite = "duskkit-migration-locked-\(UUID().uuidString)"
    let legacy = try #require(UserDefaults(suiteName: suite + "-legacy"))
    legacy.set(CapacitorFixture.connections, forKey: "CapacitorStorage.dusk.mobile.connections.v1")
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: suite)), secrets: MemorySecretStore())
    #expect(throws: DuskError.self) { try CapacitorMigration(store: store, legacyDefaults: legacy, legacySecrets: Locked()).runIfNeeded() }
    #expect(store.local("migrated.capacitor.v1") == nil)
    let later = try CapacitorMigration(store: store, legacyDefaults: legacy, legacySecrets: MemorySecretStore(["dusk.token.9b2f0c1e-4444-4a5b-8c9d-000000000004": Data("t".utf8)])).runIfNeeded()
    #expect(later.places == 1)
  }
}

import Security
