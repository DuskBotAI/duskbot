import Foundation
import Testing
@testable import DuskKit

private func object(_ json: String) -> JSONObject {
  try! JSONDecoder().decode(JSONObject.self, from: Data(json.utf8))
}

@Suite("Settings ports")
struct SettingsPortTests {
  @Test func routinesCarryRunsNewestFirst() {
    let list = RoutineList(raw: object("""
    {"routines":[{"id":"r1","name":"Inbox","botId":"b","enabled":true,"schedule":{"type":"daily","time":"08:30"},"prompt":"p","nextRunAt":1796958000000}],
     "runs":[{"id":"x1","routineId":"r1","status":"completed","scheduledFor":1000,"finishedAt":2000,"manual":false},
             {"id":"x2","routineId":"r1","status":"failed","scheduledFor":5000,"error":"boom","manual":true},
             {"id":"x3","routineId":"other","status":"queued","scheduledFor":9000}]}
    """))
    #expect(list.routines.first?.nextRunAt == Date(timeIntervalSince1970: 1_796_958_000))
    #expect(list.runs(of: "r1").map(\.id) == ["x2", "x1"])
    #expect(list.runs(of: "r1").first?.error == "boom")
  }

  @Test func connectorCatalogDropsDuplicatesAndPlainHttpLogos() {
    let catalog = ConnectorCatalog(raw: object("""
    {"configured":true,"cards":[{"slug":"slack","label":"Slack","blurb":"Chat","logo":"http://x/l.png","categories":["Communication"]},
     {"slug":"slack","label":"Slack again"},{"slug":"github","label":"GitHub","logo":"https://x/g.png"},{"label":"no slug"}]}
    """))
    #expect(catalog.configured)
    #expect(catalog.cards.map(\.slug) == ["slack", "github"])
    #expect(catalog.cards[0].logo == nil)
    #expect(catalog.cards[1].logo?.host() == "x")
  }

  @Test func connectedServicesCountOnlyActiveAccounts() {
    let services = ConnectedService.parse(object("""
    {"services":{"gmail":{"connected":true,"accounts":[{"id":"a","status":"ACTIVE"},{"id":"b","status":"EXPIRED"}]},"slack":{"connected":false,"pending":true}}}
    """))
    #expect(services["gmail"]?.activeIds == ["a"])
    #expect(services["slack"]?.pending == true)
  }

  @Test func vaultItemsKeepBotAccess() {
    let all = VaultItem.login(object(#"{"id":"l1","site":"github.com","username":"sid","bots":"all","source":"card"}"#))
    let some = VaultItem.login(object(#"{"id":"l2","hosts":["bank.com"],"username":"","bots":["b1"],"source":"1password"}"#))
    let secret = VaultItem.secret(object(#"{"id":"s1","label":"","bots":[]}"#))
    #expect(all?.bots == nil)
    #expect(some?.title == "bank.com")
    #expect(some?.username == nil)
    #expect(some?.external == true)
    #expect(secret?.title == "Secret")
    #expect(secret?.bots == [])
  }

  @Test func serverUpdateLineFollowsTheInstall() {
    #expect(ServerUpdate(raw: object(#"{"current":"0.2.44","install":"git","available":false}"#)).line == .upToDate)
    #expect(ServerUpdate(raw: object(#"{"current":"1","install":"managed","available":true,"latest":"2"}"#)).line == .managed)
    #expect(ServerUpdate(raw: object(#"{"current":"1","install":"desktop","available":true,"latest":"2"}"#)).line == .withDesktop(newer: "2"))
    #expect(ServerUpdate(raw: object(#"{"current":"1","install":"docker","available":true,"latest":"2","compose":{"supported":true}}"#)).line == .apply("2"))
    #expect(ServerUpdate(raw: object(#"{"current":"1","install":"npm","available":true,"latest":"2","command":"npm i -g duskbot"}"#)).line == .copy("2", command: "npm i -g duskbot"))
    #expect(ServerUpdate(raw: object(#"{"current":"1","install":"git","available":true,"latest":"2","releaseUrl":"http://evil"}"#)).line == .release("2", nil))
  }

  @Test func releaseNotesKeepPhoneAndServerNewestFirst() {
    let releases = ReleaseNotes.parse(object("""
    {"v":1,"releases":[{"version":"0.2.9","items":[{"text":"Old","area":"phone"}]},
     {"version":"0.2.10","items":[{"text":"Desktop only","area":"desktop"},{"text":"Faster sync","area":"server","kind":"better"}]},
     {"version":"0.2.11","items":[{"text":"Desktop only","area":"desktop"}]}]}
    """))
    #expect(releases.map(\.version) == ["0.2.10", "0.2.9"])
    #expect(releases[0].items.map(\.kind) == ["better"])
    #expect(ReleaseNotes.compareVersions("0.2.10", "0.2.9") == 1)
    #expect(ReleaseNotes.compareVersions("1.0", "1.0.0") == 0)
  }

  @Test func planUsageReadsWindowsAndSkipsUnavailableOnes() {
    let usage = ProviderUsage.parse(object("""
    {"providers":[{"id":"claude","name":"Claude","plan":"Max","ok":true,
      "fiveHour":{"available":true,"usedPercent":42,"resetsAt":"2026-12-11T05:00:00.000Z"},
      "weekly":{"available":false,"usedPercent":null},
      "extra":[{"label":"Opus","remainingPercent":25,"resetsAt":null}]}]}
    """))
    #expect(usage.count == 1)
    #expect(usage[0].windows.map(\.label) == ["Next 5 hours", "Opus"])
    #expect(usage[0].windows[0].resetsAt != nil)
    #expect(usage[0].windows[1].usedPercent == 75)
  }

  @Test func planReadsEntitlementAndOwingCloud() {
    let session = try! JSONDecoder().decode(JSONValue.self, from: Data("""
    {"entitlement":{"plan":"pro","tier":"starter","status":"active","expiresAt":1800000000000,"version":3},
     "clouds":[{"id":"c1","name":"Home","role":"owner","status":"ready","primary":true,"managed":true,"payment":{"fixBy":1799000000000}}]}
    """.utf8))
    let plan = AccountClient.parsePlan(session)
    #expect(plan.active)
    #expect(plan.name == "Starter")
    #expect(plan.expiresAt == 1_800_000_000_000)
    #expect(plan.owing?.id == "c1")
    let free = AccountClient.parsePlan(try! JSONDecoder().decode(JSONValue.self, from: Data(#"{"entitlement":{"plan":"free","status":"inactive","expiresAt":null}}"#.utf8)))
    #expect(!free.active)
    #expect(free.name == "Free")
    #expect(free.expiresAt == nil)
  }

  @Test func handoffOnlyOpensTheServiceItself() {
    let origin = URL(string: "https://dusk.bot")!
    let good = try! JSONDecoder().decode(JSONValue.self, from: Data(#"{"v":1,"url":"https://dusk.bot/handoff#t=abc"}"#.utf8))
    let other = try! JSONDecoder().decode(JSONValue.self, from: Data(#"{"v":1,"url":"https://evil.example/handoff#t=abc"}"#.utf8))
    let plain = try! JSONDecoder().decode(JSONValue.self, from: Data(#"{"v":1,"url":"http://dusk.bot/handoff"}"#.utf8))
    #expect(AccountClient.handoffURL(good, origin: origin)?.fragment == "t=abc")
    #expect(AccountClient.handoffURL(other, origin: origin) == nil)
    #expect(AccountClient.handoffURL(plain, origin: origin) == nil)
  }
}

@Suite("Settings port requests", .serialized)
struct SettingsPortRequestTests {
  static let host = "ports.test"

  func client() throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "dusk_sess_x", session: StubProtocol.session())
  }

  @Test func feedbackSendsAtMostThreeImagesAsRawBase64() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/feedback": (201, #"{"id":"f1"}"#)])
    let image = Data([0x89, 0x50, 0x4E, 0x47])
    try await client().sendFeedback(text: "It froze", images: [image, image, image, image])
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.body?["text"]?.stringValue == "It froze")
    #expect(seen.body?["images"]?.arrayValue?.count == 3)
    #expect(seen.body?["images"]?.arrayValue?.first?.stringValue == image.base64EncodedString())
  }

  @Test func roomMessagesGoToTheRoomWithItsThread() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/groups/g1/messages": (202, #"{"ok":true}"#)])
    try await client().sendToRoom(groupId: "g1", threadId: "t1", text: "  Who owns it?  ", sendId: "send-0123456789abcdef")
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.body?["text"]?.stringValue == "Who owns it?")
    #expect(seen.body?["threadId"]?.stringValue == "t1")
    #expect(seen.body?["sendId"]?.stringValue == "send-0123456789abcdef")
  }

  @Test func advancedSwitchesPatchOnlyTheirFeatures() async throws {
    StubProtocol.reset(host: Self.host, ["PATCH /api/config": (200, #"{"features":{"advancedSteps":true,"advancedContext":true}}"#)])
    let answer = try await client().setFeatures(["advancedContext": true, "advancedSteps": true])
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.method == "PATCH")
    #expect(seen.body?["features"]?["advancedContext"]?.boolValue == true)
    #expect(answer["features"]?["advancedSteps"]?.boolValue == true)
  }

  @Test func connectorSignInPageMustBeHttps() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/connectors/gmail/authorize": (200, #"{"url":"http://broker.example/sign-in"}"#)])
    await #expect(throws: DuskError.self) { try await client().authorizeConnector("gmail") }
  }
}
