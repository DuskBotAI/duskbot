import Foundation
import Testing
@testable import DuskKit

/// A saved place that is a dusk cloud whose plan ended: matched to its cloud on the account that owns it, by the cloud it
/// remembers first and its address second, so it reads as paused rather than unreachable.
@MainActor
@Suite(.serialized) struct PausedCloudTests {
  static let accountHost = "acct-paused.test"
  static let cloudHost = "cloud-paused.test"
  static let owner = AccountProfile(id: "acc_owner", email: "owner@example.com")
  static let inUse = AccountProfile(id: "acc_in_use", email: "other@example.com")
  static let ownerToken = "omc_" + String(repeating: "a", count: 43)
  static let inUseToken = "omc_" + String(repeating: "b", count: 43)
  static let deleteAfter: EpochMillis = 1_767_225_600_000

  static func cloud(_ id: String = "c1", status: String, host: String? = nil, fixBy: EpochMillis? = nil, trial: Bool = false, deleteAfter: EpochMillis? = nil) -> AccountCloud {
    AccountCloud(id: id, name: "My Cloud", status: status, origin: host.map { URL(string: "https://\($0)")! }, primary: true, asleep: false,
                 paymentFixBy: fixBy, trial: trial, deleteAfter: deleteAfter, isTeam: false)
  }

  static func record(host: String = cloudHost, cloud: PlaceCloud? = nil) -> PlaceRecord {
    PlaceRecord(id: "place-\(UUID().uuidString)", environmentId: "env-cloud", label: "My Cloud", transport: "https",
                via: [.https(url: URL(string: "https://\(host)")!)], scopes: ["chat"], addedAt: 1, lastUsedAt: 1, cloud: cloud)
  }

  static func places(_ clouds: [AccountCloud]) -> AccountPlaces { AccountPlaces(clouds: clouds, teams: [], computers: []) }

  // MARK: what the account says

  @Test func `an ended cloud with no address is found by the cloud the place remembers, on the account that owns it`() throws {
    let record = Self.record(cloud: PlaceCloud(id: "c1", accountId: Self.owner.id))
    let accounts = [Self.inUse.id: Self.places([]), Self.owner.id: Self.places([Self.cloud(status: "ended", deleteAfter: Self.deleteAfter)])]
    let found = try #require(PausedCloud.cloud(of: record, in: accounts))
    #expect(found.ref == PlaceCloud(id: "c1", accountId: Self.owner.id))
    #expect(PausedCloud(found.cloud) == PausedCloud(kind: .ended, keptUntil: Date(timeIntervalSince1970: 1_767_225_600)))
  }

  @Test func `a place that remembers nothing is found by its address on any signed-in account, which it then remembers`() throws {
    let record = Self.record(host: "D0123.dusk.bot")
    let accounts = [Self.inUse.id: Self.places([Self.cloud("other", status: "ready", host: "elsewhere.dusk.bot")]),
                    Self.owner.id: Self.places([Self.cloud(status: "ended", host: "d0123.dusk.bot", deleteAfter: Self.deleteAfter)])]
    let found = try #require(PausedCloud.cloud(of: record, in: accounts))
    #expect(found.ref == PlaceCloud(id: "c1", accountId: Self.owner.id))
    #expect(PausedCloud(found.cloud)?.kind == .ended)
  }

  @Test func `the remembered cloud wins over another cloud at the same address`() throws {
    let record = Self.record(cloud: PlaceCloud(id: "c1", accountId: Self.owner.id))
    let accounts = [Self.inUse.id: Self.places([Self.cloud("c9", status: "ready", host: Self.cloudHost)]),
                    Self.owner.id: Self.places([Self.cloud(status: "ended")])]
    #expect(PausedCloud.cloud(of: record, in: accounts)?.ref == PlaceCloud(id: "c1", accountId: Self.owner.id))
  }

  @Test func `a failed card and an unpaid trial are paused until their fix-by day; a running cloud is not paused`() {
    #expect(PausedCloud(Self.cloud(status: "payment_problem", fixBy: 1_000)) == PausedCloud(kind: .payment, keptUntil: Date(timeIntervalSince1970: 1)))
    #expect(PausedCloud(Self.cloud(status: "payment_problem", fixBy: 1_000, trial: true))?.kind == .trial)
    #expect(PausedCloud(Self.cloud(status: "ended"))?.keptUntil == nil)
    #expect(PausedCloud(Self.cloud(status: "ready", host: Self.cloudHost)) == nil)
    #expect(PausedCloud(Self.cloud(status: "stopped", host: Self.cloudHost)) == nil)
  }

  @Test func `the account list's ended entry keeps no address and its delete day`() throws {
    let raw = try JSONDecoder().decode(JSONValue.self, from: Data("""
      [{"id":"c1","name":"My Cloud","role":"owner","teamId":null,"managed":true,"status":"ended","origin":null,"deleteAfter":1767225600000,"primary":true}]
      """.utf8))
    let cloud = try #require(AccountClient.parseOwnClouds(raw).first)
    #expect(cloud.origin == nil && cloud.deleteAfter == Self.deleteAfter)
    #expect(PausedCloud(cloud)?.kind == .ended)
  }

  // MARK: the session, two accounts signed in, the place owned by the one not in use

  func session(place: PlaceRecord) throws -> (DuskSession, PlaceStore) {
    let secrets = MemorySecretStore()
    let origin = "https://\(Self.accountHost)"
    let grant = { (account: AccountProfile, token: String) in
      AccountGrant(origin: origin, token: token, expiresAt: EpochMillis(Date().timeIntervalSince1970 * 1000) + 86_400_000, account: account, deviceId: "dev_1")
    }
    try secrets.write(AccountClient.grantKey, JSONEncoder().encode(grant(Self.inUse, Self.inUseToken)))
    try secrets.write(AccountClient.othersKey, JSONEncoder().encode([grant(Self.owner, Self.ownerToken)]))
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-paused-\(UUID().uuidString)")), secrets: secrets)
    try store.save(place, token: "dusk_sess_cloud")
    let s = DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false, accountOrigin: URL(string: origin), network: StubProtocol.session())
    return (s, store)
  }

  func accountSays(_ token: String, _ clouds: String) {
    StubProtocol.set(host: Self.accountHost, "GET /api/cloud/desktop/session Bearer \(token)", (200, "{\"clouds\":\(clouds),\"teams\":[]}"))
  }

  static let ended = """
    [{"id":"c1","name":"My Cloud","role":"owner","teamId":null,"managed":true,"status":"ended","origin":null,"deleteAfter":1767225600000,"primary":true}]
    """
  static let ready = """
    [{"id":"c1","name":"My Cloud","role":"owner","teamId":null,"managed":true,"status":"ready","origin":"https://\(cloudHost)","primary":true}]
    """

  @Test func `an ended cloud of another signed-in account reads as paused, not unreachable`() async throws {
    StubProtocol.reset(host: Self.accountHost, [:])
    StubProtocol.reset(host: Self.cloudHost, ["GET /api/auth/session": (503, "{\"error\":\"down\"}")])
    accountSays(Self.inUseToken, "[]")
    accountSays(Self.ownerToken, Self.ended)
    let (s, _) = try session(place: Self.record(cloud: PlaceCloud(id: "c1", accountId: Self.owner.id)))
    await s.account.restore()
    #expect(s.account.profile?.id == Self.inUse.id)

    await s.start()
    guard case .unreachable = s.phase else { Issue.record("expected unreachable, got \(s.phase)"); return }
    #expect(s.paused == PausedCloud(kind: .ended, keptUntil: Date(timeIntervalSince1970: 1_767_225_600)))
    #expect(!s.checkingPaused)
    // the owner's list was read with the owner's own sign-in
    #expect(StubProtocol.seen(host: Self.accountHost).contains { $0.headers["Authorization"] == "Bearer \(Self.ownerToken)" })
  }

  @Test func `a place learns its cloud while the account still gives the address, and is paused once it doesn't`() async throws {
    StubProtocol.reset(host: Self.accountHost, [:])
    StubProtocol.reset(host: Self.cloudHost, ["GET /api/auth/session": (503, "{\"error\":\"down\"}")])
    accountSays(Self.inUseToken, "[]")
    accountSays(Self.ownerToken, Self.ready)
    let place = Self.record()
    let (s, store) = try session(place: place)
    await s.account.restore()

    await s.refreshPausedClouds()
    #expect(store.places().first { $0.id == place.id }?.cloud == PlaceCloud(id: "c1", accountId: Self.owner.id))
    #expect(s.pausedPlaces.isEmpty)

    accountSays(Self.ownerToken, Self.ended)
    await s.start()
    #expect(s.paused?.kind == .ended)
    #expect(s.pausedPlaces[place.id]?.kind == .ended)
  }

  @Test func `a cloud bought back opens on the next try and is no longer paused`() async throws {
    StubProtocol.reset(host: Self.accountHost, [:])
    StubProtocol.reset(host: Self.cloudHost, ["GET /api/auth/session": (503, "{\"error\":\"down\"}")])
    accountSays(Self.inUseToken, "[]")
    accountSays(Self.ownerToken, Self.ended)
    let (s, _) = try session(place: Self.record(cloud: PlaceCloud(id: "c1", accountId: Self.owner.id)))
    await s.account.restore()
    await s.start()
    #expect(s.paused != nil)

    accountSays(Self.ownerToken, Self.ready)
    StubProtocol.set(host: Self.cloudHost, "GET /api/auth/session", (200, "{\"kind\":\"device\",\"scopes\":[\"chat\"],\"environmentId\":\"env-cloud\",\"label\":\"My Cloud\"}"))
    StubProtocol.set(host: Self.cloudHost, "GET /api/bots", (200, "{\"bots\":[],\"groups\":[],\"sections\":[]}"))
    await s.retry()
    #expect(s.phase == .connected)
    #expect(s.paused == nil)
  }

  @Test func `an account that can't be reached keeps the paused word it gave last`() async throws {
    StubProtocol.reset(host: Self.accountHost, [:])
    StubProtocol.reset(host: Self.cloudHost, ["GET /api/auth/session": (503, "{\"error\":\"down\"}")])
    accountSays(Self.inUseToken, "[]")
    accountSays(Self.ownerToken, Self.ended)
    let (s, _) = try session(place: Self.record(cloud: PlaceCloud(id: "c1", accountId: Self.owner.id)))
    await s.account.restore()
    await s.start()
    #expect(s.paused != nil)

    StubProtocol.set(host: Self.accountHost, "GET /api/cloud/desktop/session Bearer \(Self.ownerToken)", (503, "{\"error\":\"down\"}"))
    await s.retry()
    #expect(s.paused?.kind == .ended)
  }
}
