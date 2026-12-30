import Foundation
import Testing
@testable import DuskKit

/// A debug launch's place, waking a cloud and the account's computers, against stubbed answers.
@MainActor
@Suite(.serialized) struct SessionWakeTests {
  let host = "direct-wake.test"
  let authJSON = "{\"kind\":\"device\",\"scopes\":[\"chat\"],\"environmentId\":\"env1\",\"label\":\"Fixture\"}"
  let botsJSON = "{\"bots\":[],\"groups\":[],\"sections\":[]}"

  func session() -> DuskSession {
    let defaults = UserDefaults(suiteName: "duskkit-wake-\(UUID().uuidString)")!
    let s = DuskSession(store: PlaceStore(defaults: defaults, secrets: MemorySecretStore()), deviceName: "Test", appVersion: "0.1", migrate: false)
    s.directURLSession = StubProtocol.session()
    s.wakePoll = .milliseconds(20)
    s.wakeTries = 100
    return s
  }

  var url: URL { URL(string: "https://\(host)")! }

  @Test func `retry after a failed debug launch tries the same address again instead of asking to pair`() async {
    StubProtocol.reset(host: host, ["GET /api/auth/session": (503, "{\"error\":\"down\"}")])
    let s = session()
    await s.useDirect(url: url, token: "dusk_sess_test")
    guard case .unreachable = s.phase else { Issue.record("expected unreachable, got \(s.phase)"); return }

    StubProtocol.set(host: host, "GET /api/auth/session", (200, authJSON))
    StubProtocol.set(host: host, "GET /api/bots", (200, botsJSON))
    await s.retry()
    #expect(s.phase == .connected)
    #expect(s.place?.id == "direct")
    #expect(StubProtocol.seen(host: host).filter { $0.url.path == "/api/auth/session" }.count == 2)
  }

  @Test func `wakeCloud asks the place to wake, walks the connection until it answers, and a second call joins it`() async throws {
    StubProtocol.reset(host: host, ["GET /api/auth/session": (200, authJSON), "GET /api/bots": (200, botsJSON)])
    let s = session()
    await s.useDirect(url: url, token: "dusk_sess_test")
    #expect(s.phase == .connected)

    // the place stops answering, as an asleep cloud does
    StubProtocol.set(host: host, "GET /api/auth/session", (503, "{\"error\":\"asleep\"}"))
    await s.retry()
    guard case .unreachable = s.phase else { Issue.record("expected unreachable, got \(s.phase)"); return }
    #expect(s.place?.id == "direct")

    let first = Task { await s.wakeCloud() }
    try await Task.sleep(for: .milliseconds(60))
    #expect(s.wakingSince != nil)
    let second = Task { await s.wakeCloud() }
    try await Task.sleep(for: .milliseconds(60))
    StubProtocol.set(host: host, "GET /api/auth/session", (200, authJSON))
    #expect(await first.value)
    #expect(await second.value)
    #expect(s.wakingSince == nil)
    #expect(s.phase == .connected)
    // one wake request for both calls
    #expect(StubProtocol.seen(host: host).filter { $0.url.path == "/api/cloud/wake" }.count <= 1)
  }

  @Test func `wakeCloud with no place returns at once`() async {
    let s = session()
    #expect(await s.wakeCloud() == false)
    #expect(s.wakingSince == nil)
  }

  @Test func `watchPresence ends at once when signed out`() async {
    let s = session()
    await s.watchPresence(every: .milliseconds(10))
    #expect(s.account.places == nil)
  }

  @Test func `account computers carry when they were last seen`() {
    let input: JSONValue = .object(["v": .number(1), "computers": .array([
      .object(["id": .string("ws_a"), "kind": .string("mac"), "presence": .string("offline"), "lastSeenAt": .number(1796653866895)]),
      .object(["id": .string("ws_b"), "kind": .string("vps"), "presence": .string("online")]),
      .object(["id": .string("ws_c"), "kind": .string("linux"), "presence": .string("asleep"), "lastSeenAt": .string("yesterday")]),
    ])])
    let computers = AccountClient.parseComputers(input)
    #expect(computers.map(\.id) == ["ws_a", "ws_b", "ws_c"])
    #expect(computers.map(\.lastSeenAt) == [1796653866895, nil, nil])
  }

  @Test func `prefetch shows the held rows at once, fetches in parallel, and the screen's open joins it`() async throws {
    StubProtocol.reset(host: host, [
      "GET /api/auth/session": (200, authJSON),
      "GET /api/bots": (200, "{\"bots\":[{\"id\":\"b1\",\"threadId\":\"t1\",\"name\":\"Nova\"},{\"id\":\"b2\",\"threadId\":\"t2\",\"name\":\"Quill\"}]}"),
      "POST /api/bots/b1/tasks/t1": (200, "{\"bot\":{\"id\":\"b1\",\"threadId\":\"t1\",\"name\":\"Nova\",\"messages\":[{\"id\":\"m1\",\"role\":\"user\",\"kind\":\"text\",\"text\":\"hi\",\"at\":1},{\"id\":\"m2\",\"role\":\"bot\",\"kind\":\"text\",\"text\":\"hello\",\"at\":2,\"parentId\":\"m1\"}]}}"),
      "POST /api/bots/b2/tasks/t2": (200, "{\"bot\":{\"id\":\"b2\",\"threadId\":\"t2\",\"name\":\"Quill\",\"messages\":[]}}"),
    ])
    let s = session()
    await s.useDirect(url: url, token: "dusk_sess_test")
    await s.chat.open(botId: "b1")
    #expect(s.chat.messages.map(\.id) == ["m1", "m2"])
    await s.chat.open(botId: "b2")
    #expect(s.chat.messages.isEmpty)

    // back to b1: its rows are there before anything is awaited
    s.chat.prefetch(botId: "b1")
    #expect(s.chat.botId == "b1" && s.chat.messages.map(\.id) == ["m1", "m2"])
    #expect(s.chat.isLoading)
    await s.chat.open(botId: "b1")
    #expect(!s.chat.isLoading)
    #expect(StubProtocol.seen(host: host).filter { $0.url.path == "/api/bots/b1/tasks/t1" }.count == 2)
  }

  @Test func `a place switch drops the old place's list`() {
    let s = session()
    s.home.apply(BotsSnapshot(bots: [], groups: [], sections: ["Work"]))
    #expect(s.home.loaded)
    s.home.forget()
    #expect(!s.home.loaded && s.home.sections.isEmpty && s.home.previews.isEmpty)
  }
}
