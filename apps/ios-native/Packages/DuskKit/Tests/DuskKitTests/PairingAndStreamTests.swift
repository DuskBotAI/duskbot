import Foundation
import Testing
@testable import DuskKit

@Suite(.serialized) struct PairingAndStreamTests {
  @Test func `a typed code is looked up on the configured link service, never the production one`() async throws {
    StubProtocol.reset(host: "link.fixture.test", [:])
    await #expect(throws: DuskError.pairing(.unknownCode)) {
      _ = try await PairingLink.lookup(code: "K7QF2M9XPL4D", linkService: URL(string: "https://link.fixture.test")!, session: StubProtocol.session())
    }
    #expect(StubProtocol.seen(host: "link.fixture.test").contains { $0.url.path.hasPrefix("/v1/lookups/") })
    #expect(StubProtocol.seen(host: "link.dusk.bot").isEmpty)
  }

  @Test func `legacy and cloud pairing post /api/pair, read the session and adopt the device`() async throws {
    StubProtocol.reset(host: "d0123.dusk.bot", [
      "POST /api/pair": (200, "{\"token\":\"dusk_sess_legacy\",\"device\":{\"id\":\"d1\",\"name\":\"Sid's iPhone\"},\"serverName\":\"my cloud\"}"),
      "GET /api/auth/session": (200, "{\"kind\":\"session\",\"id\":\"s1\",\"scopes\":[\"admin\",\"client\"],\"environmentId\":\"env-cloud\"}"),
      "GET /api/mobile/device": (404, "{\"error\":\"not paired\",\"code\":\"not_paired\"}"),
      "POST /api/mobile/device": (200, "{\"ok\":true}"),
    ])
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-legacy-\(UUID().uuidString)")), secrets: MemorySecretStore())
    let device = DeviceDescription(name: "Sid's iPhone", app: "1.0", install: store.installId)
    let pairing = Pairing(store: store, device: device, session: StubProtocol.session())
    let record = try await pairing.pairLegacy(origin: URL(string: "https://d0123.dusk.bot")!, code: "ABCD-EFGH-JKLM", name: "main")
    let seen = StubProtocol.seen(host: "d0123.dusk.bot")
    let pair = try #require(seen.first { $0.url.path == "/api/pair" })
    let body = try #require(pair.body?.objectValue)
    #expect(body["code"] == .string("ABCDEFGHJKLM"))
    #expect(body["deviceName"] == .string("Sid's iPhone"))
    #expect(body["pairRequestId"]?.stringValue?.isEmpty == false)
    #expect(pair.headers["Authorization"] == nil && pair.headers["Origin"] == nil)
    #expect(seen.first { $0.url.path == "/api/auth/session" }?.headers["Authorization"] == "Bearer dusk_sess_legacy")
    #expect(seen.first { $0.url.path == "/api/mobile/device" && $0.method == "POST" }?.body?["install"] == .string(store.installId))
    #expect(record.label == "main" && record.environmentId == "env-cloud" && record.transport == "https" && record.canWriteSettings)
    #expect(try store.token(for: record.id) == "dusk_sess_legacy")
    #expect(store.activePlaceId == record.id)

    // retrying the same code reuses its pairRequestId
    _ = try await pairing.pairLegacy(origin: URL(string: "https://d0123.dusk.bot")!, code: "ABCDEFGHJKLM", name: "main")
    let ids = StubProtocol.seen(host: "d0123.dusk.bot").filter { $0.url.path == "/api/pair" }.compactMap { $0.body?["pairRequestId"]?.stringValue }
    #expect(ids.count == 2 && ids[0] == ids[1])
    #expect(store.places().count == 1, "the same cloud paired again replaces its record")

    StubProtocol.reset(host: "d0123.dusk.bot", ["POST /api/pair": (410, "{\"error\":\"expired\"}")])
    await #expect(throws: DuskError.pairing(.expired)) { try await pairing.pairLegacy(origin: URL(string: "https://d0123.dusk.bot")!, code: "ABCDEFGHJKLM") }
    await #expect(throws: DuskError.pairing(.malformed)) { try await pairing.pairLegacy(origin: URL(string: "https://d0123.dusk.bot")!, code: "short") }
  }

  @Test func `a quiet stream asks the place at 18 s and redials at once when it answers`() async throws {
    StubProtocol.reset(host: "place.example.com", [
      "GET /api/events": (299, "data: {\"kind\":\"hello\",\"cursor\":\"c:1\",\"resumed\":false}\n\n"),
      "GET /api/health": (200, "{\"ok\":true}"),
    ])
    let client = try APIClient(baseURL: URL(string: "https://place.example.com")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    var timing = EventStream.Timing()
    timing.pingOverdue = .seconds(1)
    timing.firstBackoff = .milliseconds(10)
    var iterator = EventStream(client: client, timing: timing).events().makeAsyncIterator()
    var connects = 0, drops: [DuskError] = []
    let deadline = ContinuousClock.now + .seconds(8)
    while connects < 2, ContinuousClock.now < deadline, let event = await iterator.next() {
      switch event {
      case .connected: connects += 1
      case .disconnected(let error): drops.append(error)
      case .frame: break
      }
    }
    #expect(connects == 2)
    #expect(drops.first == .network(code: -1001, description: "stream quiet while the place answers"))
    let seen = StubProtocol.seen(host: "place.example.com")
    let probe = try #require(seen.first { $0.url.path == "/api/health" })
    #expect(probe.headers["x-dusk-background"] == "1")
    // a resumed:false hello is kept only once its snapshot loaded, which nothing here does: the redial replays
    #expect(seen.filter { $0.url.path == "/api/events" }.last?.headers["Last-Event-ID"] == nil)
  }
}
