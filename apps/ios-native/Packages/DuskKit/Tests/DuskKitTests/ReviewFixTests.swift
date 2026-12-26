import Foundation
import Testing
@testable import DuskKit

@Suite struct LinkConfirmationTests {
  @Test func `a pairing link names the place, its first direct host and a riding sign-in`() throws {
    let link = "https://dusk.bot/m/pair#m=\(PairingLinkTests.encoded)&a=QWERTYUI&ae=a%40b.c"
    let confirmation = try #require(try PairingLink.parse(link).confirmation)
    #expect(confirmation.action == .pair)
    #expect(confirmation.placeName == "MacBook-Pro")
    #expect(confirmation.host == "127.0.0.1")
    #expect(confirmation.accountEmail == "a@b.c")
  }

  @Test func `a pairing link without a sign-in names no account`() throws {
    let confirmation = try #require(try PairingLink.parse("duskbot://pair?m=\(PairingLinkTests.encoded)").confirmation)
    #expect(confirmation.accountEmail == nil)
  }

  @Test func `typed, legacy and sign-in links all need a confirmation`() throws {
    let typed = try #require(try PairingLink.parse("duskbot://pair?c=ABCD-1234-EFGH").confirmation)
    #expect(typed.action == .pair && typed.code == "ABCD1234EFGH" && typed.host == "link.dusk.bot")

    let legacy = try #require(try PairingLink.parse("duskbot://pair?address=https://evil.example&code=X").confirmation)
    #expect(legacy.action == .pair && legacy.host == "evil.example")

    let server = try #require(try PairingLink.parse("https://srv.example:8443/pair#code=ABCD-1234-EFGH").confirmation)
    #expect(server.host == "srv.example")

    let signIn = try #require(try PairingLink.parse("https://dusk.bot/m/signin#c=QWERTYUI&email=me%40x.y").confirmation)
    #expect(signIn.action == .signIn && signIn.accountEmail == "me@x.y" && signIn.code == "QWERTYUI")
  }

  @Test func `store and open links pair nothing, a sign-in link without a code asks nothing`() throws {
    #expect(try PairingLink.parse("https://apps.apple.com/app/id1").confirmation == nil)
    #expect(try PairingLink.parse("duskbot://open?bot=b1").confirmation == nil)
    #expect(try PairingLink.parse("duskbot://signin?email=a%40b.c").confirmation == nil)
  }
}

@Suite struct OpenRouteTests {
  static let now: EpochMillis = 1_000
  static func place(_ id: String, env: String, host: String = "x.example") -> PlaceRecord {
    PlaceRecord(id: id, environmentId: env, label: id, transport: "https", via: [.https(url: URL(string: "https://\(host)")!)],
                scopes: ["chat"], addedAt: now, lastUsedAt: now)
  }
  static let bot = try! JSONDecoder().decode(WireBot.self, from: Data("""
    {"id":"b1","name":"Nova","threadId":"t1","tasks":[{"threadId":"t2","createdAt":1}]}
    """.utf8))

  @Test func `a place this phone does not have is dropped, never opened in the current one`() {
    let route = OpenRoute.resolve(botId: "b1", threadId: nil, environmentId: "env-other", current: Self.place("p1", env: "env1"),
                                  places: [Self.place("p1", env: "env1")], bots: [Self.bot], loaded: true)
    #expect(route == .drop)
  }

  @Test func `a saved other place is switched to first, then the chat opens on its thread`() {
    let places = [Self.place("p1", env: "env1"), Self.place("p2", env: "env2")]
    #expect(OpenRoute.resolve(botId: "b1", threadId: "t2", environmentId: "env2", current: places[0], places: places, bots: [], loaded: true) == .switchPlace("p2"))
    #expect(OpenRoute.resolve(botId: "b1", threadId: "t2", environmentId: "env2", current: places[1], places: places, bots: [], loaded: false) == .wait)
    #expect(OpenRoute.resolve(botId: "b1", threadId: "t2", environmentId: "env2", current: places[1], places: places, bots: [Self.bot], loaded: true)
            == .open(botId: "b1", threadId: "t2"))
  }

  @Test func `a deleted bot's notification opens its thread's bot, or nothing, never an empty chat`() {
    let current = Self.place("p1", env: "env1")
    #expect(OpenRoute.resolve(botId: "gone", threadId: "t2", environmentId: nil, current: current, places: [current], bots: [Self.bot], loaded: true)
            == .open(botId: "b1", threadId: "t2"))
    #expect(OpenRoute.resolve(botId: "gone", threadId: nil, environmentId: nil, current: current, places: [current], bots: [Self.bot], loaded: true) == .drop)
  }

  @Test func `a thread alone finds its bot; an unknown thread is dropped`() {
    let current = Self.place("p1", env: "env1")
    #expect(OpenRoute.resolve(botId: nil, threadId: "t2", environmentId: nil, current: current, places: [current], bots: [Self.bot], loaded: true)
            == .open(botId: "b1", threadId: "t2"))
    #expect(OpenRoute.resolve(botId: nil, threadId: "nope", environmentId: nil, current: current, places: [current], bots: [Self.bot], loaded: true) == .drop)
  }
}

@MainActor
@Suite(.serialized) struct ForgetPlaceTests {
  func session() throws -> (DuskSession, PlaceStore) {
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-forget-\(UUID().uuidString)")), secrets: MemorySecretStore())
    return (DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false), store)
  }

  @Test func `forgetting a place clears its token, outbox, cache and enrollment and reports its bots and threads`() async throws {
    let (s, store) = try session()
    let kept = OpenRouteTests.place("keep-\(UUID().uuidString)", env: "env-keep")
    let gone = OpenRouteTests.place("gone-\(UUID().uuidString)", env: "env-gone")
    try store.save(kept, token: "dusk_sess_keep")
    try store.save(gone, token: "dusk_sess_gone")
    store.setLocal("account.enrolled.\(gone.id)", "1")
    Outbox(store: store, placeId: gone.id).hold(OutboxEntry(botId: "b1", message: OutgoingMessage(text: "hi", threadId: "t1", sendId: "s1")))
    let cache = DiskCache(scope: gone.id)
    cache.saveHome(BotsSnapshot(bots: [OpenRouteTests.bot], groups: [], sections: []))
    cache.saveThread("t1", page: MessagesPage(messages: [row("m1")], hasMore: false, activeLeafId: "m1"))
    DiskCache.settle()

    var reported: [ForgottenPlace] = []
    s.onForgetPlace = { reported.append($0) }
    await s.forget(placeIds: [gone.id])
    DiskCache.settle()

    #expect(store.places().map(\.id) == [kept.id])
    #expect(try store.token(for: gone.id) == nil)
    #expect(try store.token(for: kept.id) == "dusk_sess_keep")
    #expect(Outbox(store: store, placeId: gone.id).entries().isEmpty)
    #expect(store.local("account.enrolled.\(gone.id)") == nil)
    #expect(cache.loadHome() == nil && cache.loadThread("t1") == nil)
    #expect(reported.count == 1)
    #expect(reported.first?.record.id == gone.id && reported.first?.botIds == ["b1"] && Set(reported.first?.threadIds ?? []) == ["t1", "t2"])
  }

  @Test func `signing out tells the cloud to drop this phone, and leaves nothing of it here`() async throws {
    let host = "d0signout.dusk.bot"
    StubProtocol.reset(host: host, ["DELETE /api/mobile/devices/dev-cloud": (200, "{}")])
    StubProtocol.reset(host: "mac-out.test", [:])
    let store = PlaceStore(defaults: UserDefaults(suiteName: "duskkit-out-\(UUID().uuidString)")!, secrets: MemorySecretStore())
    var cloud = OpenRouteTests.place("cloud-\(UUID().uuidString)", env: "env-c", host: host)
    cloud.deviceId = "dev-cloud"
    let mac = OpenRouteTests.place("mac-\(UUID().uuidString)", env: "env-m", host: "mac-out.test")
    try store.save(cloud, token: "t-cloud")
    try store.save(mac, token: "t-mac")
    for id in [cloud.id, mac.id] { store.setOpenChat(.room(id: "g1"), for: id) }
    let cache = DiskCache(scope: cloud.id)
    cache.saveHome(BotsSnapshot(bots: [], groups: [], sections: []))
    Outbox(store: store, placeId: cloud.id).hold(OutboxEntry(botId: "b1", message: OutgoingMessage(text: "unsent", threadId: "t1")))
    let s = DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false, network: StubProtocol.session())
    var gone: [String] = []
    s.onForgetPlace = { gone.append($0.record.id) }
    await s.signOutAccount()
    DiskCache.settle()
    #expect(StubProtocol.seen(host: host).filter { $0.method == "DELETE" }.map(\.url.path) == ["/api/mobile/devices/dev-cloud"])
    #expect(!StubProtocol.seen(host: "mac-out.test").contains { $0.method == "DELETE" })
    #expect(try store.token(for: cloud.id) == nil && store.places().map(\.id) == [mac.id])
    #expect(try store.token(for: mac.id) == "t-mac")
    #expect(store.openChat(for: cloud.id) == nil && store.openChat(for: mac.id) == .room(id: "g1"))
    #expect(cache.loadHome() == nil && Outbox(store: store, placeId: cloud.id).entries().isEmpty && gone == [cloud.id])
  }

  @Test func `sign-out forgets only the account's clouds, by their addresses`() throws {
    let (_, store) = try session()
    let cloud = OpenRouteTests.place("cloud-\(UUID().uuidString)", env: "env-c", host: "d0123.dusk.bot")
    let mac = OpenRouteTests.place("mac-\(UUID().uuidString)", env: "env-m", host: "mac.ts.net")
    try store.save(cloud, token: "t")
    try store.save(mac, token: "t")
    let account = AccountPlaces(clouds: [AccountCloud(id: "c1", name: "main", status: "running", origin: URL(string: "https://D0123.dusk.bot"),
                                                      primary: true, asleep: false, trial: false, isTeam: false)],
                                teams: [], computers: [])
    #expect(DuskSession.accountCloudPlaceIds(account, in: store.places()) == [cloud.id])
  }
}

@MainActor
@Suite struct ChatStoreForgetTests {
  @Test func `leaving a place keeps its open thread in its own cache and drops every row, send and held page`() throws {
    let live = LiveTurnsStore()
    let chat = ChatStore(live: live)
    let cache = DiskCache(scope: "chat-forget-\(UUID().uuidString)")
    chat.cache = cache
    chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [row("m1"), row("m2", parent: "m1")], hasMore: false, activeLeafId: "m2"))
    chat.forget()
    DiskCache.settle()
    #expect(chat.botId == nil && chat.threadId == nil && chat.messages.isEmpty && chat.sendStates.isEmpty && !chat.isLoading)
    #expect(cache.loadThread("t1")?.messages.map(\.id) == ["m1", "m2"])
    cache.remove()
  }

  @Test func `opening with no place to ask leaves nothing loading`() async {
    let chat = ChatStore(live: LiveTurnsStore())
    await chat.open(botId: "b1", threadId: "t1")
    #expect(!chat.isLoading)
  }
}

@Suite(.serialized) struct StreamCursorTests {
  let host = "cursor.example.com"
  func client() throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
  }
  var timing: EventStream.Timing {
    var t = EventStream.Timing()
    t.firstBackoff = .milliseconds(10)
    return t
  }

  @Test func `a fresh hello is not kept until its snapshot loaded, so a drop mid-reload replays`() async throws {
    StubProtocol.reset(host: host, ["GET /api/events": (200, "data: {\"kind\":\"hello\",\"cursor\":\"c:1\",\"resumed\":false}\n\nid: c:2\ndata: {\"kind\":\"bot.deleted\",\"botId\":\"b1\"}\n\n")])
    let stream = EventStream(client: try client(), timing: timing)
    var iterator = stream.events().makeAsyncIterator()
    var sawFrame = false
    let deadline = ContinuousClock.now + .seconds(5)
    while ContinuousClock.now < deadline, let event = await iterator.next() {
      if case .frame = event { sawFrame = true }
      if case .disconnected = event { break }
    }
    #expect(sawFrame)
    #expect(stream.cursor == nil, "neither the hello nor a frame after it is kept before the snapshot")
    stream.commitSnapshot(cursor: "c:1")
    #expect(stream.cursor == "c:1")
    #expect(StubProtocol.seen(host: host).first { $0.url.path == "/api/events" }?.headers["x-dusk-background"] == "1")
  }

  @Test func `a resumed stream keeps the newest frame id, which the next dial resumes from`() async throws {
    StubProtocol.reset(host: host, ["GET /api/events": (200, "data: {\"kind\":\"hello\",\"cursor\":\"c:1\",\"resumed\":true}\n\nid: c:7\ndata: {\"kind\":\"bot.deleted\",\"botId\":\"b1\"}\n\n")])
    let stream = EventStream(client: try client(), cursor: "c:0", timing: timing)
    var iterator = stream.events().makeAsyncIterator()
    var connects = 0
    let deadline = ContinuousClock.now + .seconds(5)
    while connects < 2, ContinuousClock.now < deadline, let event = await iterator.next() {
      if case .connected = event { connects += 1 }
    }
    let dials = StubProtocol.seen(host: host).filter { $0.url.path == "/api/events" }
    #expect(dials.first?.headers["Last-Event-ID"] == "c:0")
    #expect(dials.dropFirst().first?.headers["Last-Event-ID"] == "c:7")
  }

  @Test func `a sleeping cloud ends the stream instead of redialing it`() async throws {
    StubProtocol.reset(host: host, ["GET /api/events": (503, "{\"error\":\"asleep\"}")])
    let stream = EventStream(client: try client(), timing: timing)
    var iterator = stream.events().makeAsyncIterator()
    var events = 0
    let deadline = ContinuousClock.now + .seconds(2)
    while ContinuousClock.now < deadline, await iterator.next() != nil { events += 1 }
    #expect(events == 1)
    #expect(StubProtocol.seen(host: host).filter { $0.url.path == "/api/events" }.count == 1)
  }
}

@Suite(.serialized) struct RelayLocateTests {
  @Test func `a new relay channel asks where it lives at once`() async throws {
    let host = "relay-locate.example.com"
    StubProtocol.reset(host: host, ["GET /v1/channels/abcdefghij/node": (200, "{\"url\":\"https://\(host)\",\"nodes\":[]}")])
    let channel = try RelayChannel(base: URL(string: "https://\(host)")!, channel: "abcdefghij", token: "t", key: .init(size: .bits256),
                                   session: StubProtocol.session())
    let deadline = ContinuousClock.now + .seconds(3)
    while StubProtocol.seen(host: host).isEmpty, ContinuousClock.now < deadline { try await Task.sleep(for: .milliseconds(20)) }
    #expect(StubProtocol.seen(host: host).first?.url.path == "/v1/channels/abcdefghij/node")
    await channel.close()
  }
}

@MainActor
@Suite struct NetworkWaitTests {
  @Test func `a send that could not reach the place waits for the connection only while the live link is down`() async {
    let chat = ChatStore(live: LiveTurnsStore())
    chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [row("m1")], hasMore: false, activeLeafId: "m1"))
    #expect(!chat.waitsForNetwork(live: false))
    await chat.send("sent offline")
    #expect(chat.messages.last?.id.hasPrefix(ChatStore.localPrefix) == true)
    #expect(chat.waitsForNetwork(live: false))
    #expect(!chat.waitsForNetwork(live: true))
  }
}
