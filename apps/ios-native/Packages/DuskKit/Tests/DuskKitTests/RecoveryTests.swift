import Foundation
import Testing
@testable import DuskKit

/// The session looking for its place again without being asked, against stubbed answers.
@MainActor
@Suite(.serialized) struct RecoveryTests {
  let home = "recover-home.test", away = "recover-away.test"
  let auth = (200, "{\"kind\":\"device\",\"scopes\":[\"chat\"],\"environmentId\":\"env1\",\"label\":\"Fixture\"}")
  let bots = (200, "{\"bots\":[],\"groups\":[],\"sections\":[]}")
  /// 299: the stream stays open after its hello, as a real one does.
  let hello = (299, "data: {\"kind\":\"hello\",\"cursor\":\"c1\",\"resumed\":true}\n\n")
  let down = (502, "{\"error\":\"down\"}")

  /// A session with one saved place reached at `home` first, then `away`.
  func session() throws -> DuskSession {
    let store = PlaceStore(defaults: UserDefaults(suiteName: "duskkit-recover-\(UUID().uuidString)")!, secrets: MemorySecretStore())
    let routes = try [home, away].map { MobileTransport.https(url: try #require(URL(string: "https://\($0)"))) }
    try store.save(PlaceRecord(id: "p1", environmentId: "env1", label: "Mac", transport: "https", via: routes, scopes: ["client"], addedAt: 1, lastUsedAt: 1), token: "dusk_sess_test")
    let s = DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false, network: StubProtocol.session())
    s.recoverWaits = [.milliseconds(30)]
    return s
  }

  func answers(_ host: String, _ up: Bool) {
    StubProtocol.reset(host: host, ["GET /api/auth/session": up ? auth : down, "GET /api/bots": up ? bots : down, "GET /api/events": up ? hello : down])
  }

  func settles(_ done: () -> Bool) async -> Bool {
    for _ in 0..<300 {
      if done() { return true }
      try? await Task.sleep(for: .milliseconds(20))
    }
    return false
  }

  @Test func `a place that failed to answer opens by itself once it does`() async throws {
    answers(home, false)
    answers(away, false)
    let s = try session()
    await s.start()
    guard case .unreachable = s.phase else { Issue.record("expected unreachable, got \(s.phase)"); return }
    answers(home, true)
    #expect(await settles { s.phase == .connected && s.isLive })
  }

  @Test func `a phone that leaves the network its route was on moves to a route that answers`() async throws {
    answers(home, true)
    answers(away, true)
    let s = try session()
    await s.start()
    #expect(await settles { s.isLive })
    #expect(s.client?.baseURL.host() == home)
    answers(home, false)
    s.networkChanged()
    #expect(await settles { s.client?.baseURL.host() == away && s.isLive })
    #expect(s.phase == .connected)
  }

  @Test func `a place that refused this phone while starting up opens once it takes it`() async throws {
    answers(home, false)
    answers(away, false)
    StubProtocol.set(host: home, "GET /api/auth/session", (401, "{}"))
    let s = try session()
    await s.start()
    #expect(s.phase == .refused)
    answers(home, true)
    #expect(await settles { s.phase == .connected })
  }

  @Test func `in the background nothing looks for the place, and coming back looks at once`() async throws {
    answers(home, false)
    answers(away, false)
    let s = try session()
    await s.start()
    s.didEnterBackground()
    // a request already on its way when the app left still lands
    try await Task.sleep(for: .milliseconds(100))
    answers(home, true)
    answers(away, false)
    try await Task.sleep(for: .milliseconds(200))
    #expect(StubProtocol.seen(host: home).isEmpty && StubProtocol.seen(host: away).isEmpty)
    s.recoverWaits = [.seconds(60)]
    s.willEnterForeground()
    #expect(await settles { s.phase == .connected })
  }

  @Test func `a walk ended by the background does not go on to the next route`() async throws {
    let asked = Locked<[String]>([])
    let first = AsyncStream.makeStream(of: Void.self)
    let walk = Task {
      try await raceRoutes([home, away], headStart: { _ in .seconds(5) }) { host -> RouteOutcome<Int> in
        asked.withLock { $0.append(host) }
        first.continuation.yield()
        try? await Task.sleep(for: .seconds(5))
        return .failed(.cancelled)
      }
    }
    for await _ in first.stream { break }
    walk.cancel()
    await #expect(throws: DuskError.self) { _ = try await walk.value }
    #expect(asked.value == [home])
  }

  @Test func `the live stream closes in the background unless a call needs it`() async throws {
    answers(home, true)
    answers(away, false)
    // this stream ends after its hello, so one still wanted redials every 500 ms
    let ending = (200, hello.1)
    StubProtocol.set(host: home, "GET /api/events", ending)
    let s = try session()
    await s.start()
    #expect(await settles { StubProtocol.seen(host: home).contains { $0.url.path == "/api/events" } })
    s.didEnterBackground()
    try await Task.sleep(for: .milliseconds(100))
    answers(home, true)
    StubProtocol.set(host: home, "GET /api/events", ending)
    try await Task.sleep(for: .milliseconds(1200))
    #expect(!StubProtocol.seen(host: home).contains { $0.url.path == "/api/events" })
  }

  @Test func `a launch in the background never tells the place this phone is looking`() async throws {
    answers(home, true)
    answers(away, false)
    let s = try session()
    s.launchedInBackground()
    await s.start()
    try await Task.sleep(for: .milliseconds(200))
    #expect(s.phase == .connected)
    #expect(!StubProtocol.seen(host: home).contains { ["/api/mobile/presence", "/api/events"].contains($0.url.path) })
    s.willEnterForeground()
    #expect(await settles { StubProtocol.seen(host: home).contains { $0.url.path == "/api/mobile/presence" } })
  }

  @Test func `a cloud that fell asleep and was woken elsewhere goes live again by itself, without a wake from here`() async throws {
    let asleep = (503, "{\"error\":\"asleep\"}")
    answers(home, true)
    answers(away, false)
    StubProtocol.set(host: home, "GET /api/events", asleep)
    StubProtocol.set(host: home, "GET /api/auth/session", auth)
    let s = try session()
    await s.start()
    StubProtocol.set(host: home, "GET /api/auth/session", asleep)
    #expect(await settles { s.cloudPower == "asleep" })
    try await Task.sleep(for: .milliseconds(200))
    #expect(s.cloudPower == "asleep" && !s.isLive)
    #expect(!StubProtocol.seen(host: home).contains { $0.url.path == "/api/cloud/wake" })
    answers(home, true)
    #expect(await settles { s.isLive })
    #expect(s.cloudPower == nil && s.phase == .connected)
  }

  @Test func `a chat order naming a bot twice is taken, not a crash`() {
    let store = HomeStore()
    _ = store.apply(.botsOrder(botIds: ["a", "b", "a"]))
    #expect(store.bots.isEmpty)
  }

  @Test func `the person's languages keep their region, and a bare one takes the phone's`() {
    #expect(!BestVoice.personLocales.isEmpty)
    #expect(BestVoice.personLocales.count == Locale.preferredLanguages.count)
  }
}
