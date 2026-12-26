import Foundation
import Testing
@testable import DuskKit

/// A message the outbox gives up on (refused, unanswered six times, a day old) stays on the phone as not sent, in its
/// own chat, across launches, with its own `sendId`, until the person retries it.
@MainActor
@Suite(.serialized) struct OutboxHandBackTests {
  let host = "outbox-hand-back.test"

  private func routes(_ extra: [String: (Int, String)] = [:]) {
    var table: [String: (Int, String)] = [
      "POST /api/bots/b1/tasks/t1": (200, """
        {"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],"activeLeafId":"u1","messages":[
          {"id":"u1","role":"user","kind":"text","text":"one","at":1}]}}
        """),
      "POST /api/bots/b1/tasks/t2": (200, #"{"bot":{"id":"b1","name":"Nova","threadId":"t2","tasks":[],"messages":[]}}"#),
    ]
    table.merge(extra) { $1 }
    StubProtocol.reset(host: host, table)
  }

  private static let refused = (400, #"{"error":"bad request"}"#)
  private static func stored(_ sendId: String, text: String = "two") -> (Int, String) {
    (200, #"{"ok":true,"threadId":"t1","message":{"id":"m-\#(sendId)","role":"user","kind":"text","text":"\#(text)","at":5,"parentId":"u1","sendId":"\#(sendId)"}}"#)
  }

  private func client() throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
  }

  private struct Place {
    let places: PlaceStore
    let cache: DiskCache

    init() throws {
      places = PlaceStore(defaults: try #require(UserDefaults(suiteName: "outbox-hand-back-\(UUID().uuidString)")), secrets: MemorySecretStore())
      cache = DiskCache(scope: "outbox-hand-back-\(UUID().uuidString)")
    }

    var outbox: Outbox { Outbox(store: places, placeId: "p1") }

    /// A fresh store over the same disk, as after a relaunch.
    @MainActor func chat(client: APIClient?) -> ChatStore {
      let chat = ChatStore(live: LiveTurnsStore())
      chat.client = client
      chat.outbox = outbox
      chat.cache = cache
      return chat
    }

    /// Held from an earlier launch.
    func hold(_ sendId: String, botId: String = "b1", threadId: String = "t1", text: String = "two", at: Date = Date(), tries: Int = 0) {
      var entry = OutboxEntry(botId: botId, message: OutgoingMessage(text: text, threadId: threadId, sendId: sendId), at: at)
      entry.tries = tries
      outbox.hold(entry)
    }

    /// Makes a held message `age` old, as when the app stayed alive that long.
    func age(_ sendId: String, by age: TimeInterval) throws {
      var list = try JSONDecoder().decode([OutboxEntry].self, from: Data(try #require(places.local("outbox.p1")).utf8))
      let index = try #require(list.firstIndex { $0.sendId == sendId })
      list[index].at = EpochMillis((Date().timeIntervalSince1970 - age) * 1000)
      places.setLocal("outbox.p1", String(decoding: try JSONEncoder().encode(list), as: UTF8.self))
    }

    /// Already on the not-sent list when the app starts.
    func keepNotSent(_ list: [OutboxEntry]) throws {
      places.setLocal("notsent.p1", String(decoding: try JSONEncoder().encode(list), as: UTF8.self))
    }

    /// The place's not-sent list as stored on disk.
    var notSentOnDisk: [String] {
      guard let json = places.local("notsent.p1"), let list = try? JSONDecoder().decode([OutboxEntry].self, from: Data(json.utf8)) else { return [] }
      return list.map(\.sendId)
    }
  }

  private func rows(_ chat: ChatStore, _ sendId: String) -> Int { chat.messages.filter { $0.sendId == sendId }.count }

  private func isNotSent(_ chat: ChatStore, _ sendId: String) -> Bool {
    if case .failed(let error) = chat.sendStates[sendId] { !error.isTransient } else { false }
  }

  private func posted(_ path: String) -> [String] {
    StubProtocol.seen(host: host).filter { $0.method == "POST" && $0.url.path == path }.compactMap {
      if case .object(let body) = $0.body, case .string(let sendId) = body["sendId"] { sendId } else { nil }
    }
  }

  /// Opens the thread in a relaunched store, then retries the not-sent row; the place must get the original `sendId`.
  private func retriesAfterRelaunch(_ place: Place, _ sendId: String) async throws {
    let relaunched = place.chat(client: try client())
    await relaunched.open(botId: "b1", threadId: "t1")
    #expect(rows(relaunched, sendId) == 1)
    #expect(isNotSent(relaunched, sendId))

    StubProtocol.set(host: host, "POST /api/bots/b1/messages", Self.stored(sendId))
    await relaunched.retry(sendId: sendId)
    #expect(posted("/api/bots/b1/messages").last == sendId)
    #expect(relaunched.sendStates[sendId] == nil)
    #expect(place.notSentOnDisk.isEmpty)
    #expect(place.outbox.entries().isEmpty)
  }

  @Test func `a message refused after a reconnect stays not sent on disk and in its chat after a relaunch`() async throws {
    routes(["POST /api/bots/b1/messages": Self.refused])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-refused-0001")
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t1")

    await chat.flushOutbox()
    #expect(isNotSent(chat, "send-refused-0001"))
    #expect(place.notSentOnDisk == ["send-refused-0001"])
    // a later reconnect does not send it on its own, and it is never listed twice
    await chat.flushOutbox()
    #expect(posted("/api/bots/b1/messages") == ["send-refused-0001"])
    #expect(place.notSentOnDisk == ["send-refused-0001"])

    try await retriesAfterRelaunch(place, "send-refused-0001")
  }

  @Test func `a message unanswered six times stays not sent instead of disappearing`() async throws {
    routes(["POST /api/bots/b1/messages": (503, #"{"error":"unavailable"}"#)])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-unanswered-01", tries: Outbox.maxTries - 1)
    let chat = place.chat(client: try client())

    await chat.flushOutbox()
    #expect(place.outbox.entries().isEmpty)
    #expect(place.notSentOnDisk == ["send-unanswered-01"])

    try await retriesAfterRelaunch(place, "send-unanswered-01")
  }

  @Test func `a day-old message is handed back, not dropped, and not sent on its own`() async throws {
    routes(["POST /api/bots/b1/messages": Self.stored("send-day-old-0001")])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-day-old-0001", at: Date(timeIntervalSinceNow: -(Outbox.maxAge + 3600)))
    let chat = place.chat(client: try client())

    await chat.flushOutbox()
    #expect(posted("/api/bots/b1/messages").isEmpty)
    #expect(place.notSentOnDisk == ["send-day-old-0001"])

    try await retriesAfterRelaunch(place, "send-day-old-0001")
  }

  @Test func `a message queued when the app quit stays queued once its chat's history loads and goes out on the next reconnect`() async throws {
    routes([
      "POST /api/bots/b1/tasks/t1": (503, #"{"error":"unavailable"}"#),
      "POST /api/bots/b1/messages": (503, #"{"error":"unavailable"}"#),
    ])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-relaunch-0001")
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t1")
    #expect(rows(chat, "send-relaunch-0001") == 1)

    routes(["POST /api/bots/b1/messages": (503, #"{"error":"unavailable"}"#)])
    await chat.flushOutbox()
    await chat.loadHistoryIfMissing()
    #expect(chat.messages.contains { $0.id == "u1" })
    #expect(rows(chat, "send-relaunch-0001") == 1)
    #expect(place.outbox.entries().map(\.sendId) == ["send-relaunch-0001"])

    let relaunched = place.chat(client: try client())
    await relaunched.open(botId: "b1", threadId: "t1")
    #expect(rows(relaunched, "send-relaunch-0001") == 1)
    StubProtocol.set(host: host, "POST /api/bots/b1/messages", Self.stored("send-relaunch-0001"))
    await relaunched.flushOutbox()
    #expect(posted("/api/bots/b1/messages").filter { $0 == "send-relaunch-0001" }.count == 2)
    #expect(relaunched.sendStates["send-relaunch-0001"] == nil)
    #expect(place.outbox.entries().isEmpty)
  }

  @Test func `of two queued messages the refused first is kept and the second is still delivered`() async throws {
    routes([
      "POST /api/bots/b1/messages": Self.refused,
      "POST /api/bots/b2/messages": (200, #"{"ok":true,"threadId":"t9","message":{"id":"m9","role":"user","kind":"text","text":"hey","at":5,"sendId":"send-second-00001"}}"#),
    ])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-first-000001", at: Date(timeIntervalSinceNow: -60))
    place.hold("send-second-00001", botId: "b2", threadId: "t9", text: "hey")
    let chat = place.chat(client: try client())

    await chat.flushOutbox()
    #expect(posted("/api/bots/b2/messages") == ["send-second-00001"])
    #expect(place.outbox.entries().isEmpty)
    #expect(place.notSentOnDisk == ["send-first-000001"])

    try await retriesAfterRelaunch(place, "send-first-000001")
  }

  @Test func `a message for a chat that is not open is kept and shows when that chat opens`() async throws {
    routes(["POST /api/bots/b1/messages": Self.refused])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-other-chat-01")
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t2")

    await chat.flushOutbox()
    #expect(chat.sendStates["send-other-chat-01"] == nil)
    #expect(place.notSentOnDisk == ["send-other-chat-01"])

    await chat.open(botId: "b1", threadId: "t1")
    #expect(rows(chat, "send-other-chat-01") == 1)
    #expect(isNotSent(chat, "send-other-chat-01"))
    StubProtocol.set(host: host, "POST /api/bots/b1/messages", Self.stored("send-other-chat-01"))
    await chat.retry(sendId: "send-other-chat-01")
    #expect(posted("/api/bots/b1/messages").last == "send-other-chat-01")
    #expect(place.notSentOnDisk.isEmpty)
  }

  @Test func `a message refused while the app is open stays not sent after a relaunch`() async throws {
    routes(["POST /api/bots/b1/messages": Self.refused])
    let place = try Place()
    defer { place.cache.remove() }
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t1")

    let sendId = try #require(await chat.send("two"))
    #expect(isNotSent(chat, sendId))
    #expect(place.notSentOnDisk == [sendId])
    #expect(place.outbox.entries().isEmpty)

    try await retriesAfterRelaunch(place, sendId)
  }

  @Test func `a not-sent message leaves its chat and the phone a week after it was written`() async throws {
    routes()
    let place = try Place()
    defer { place.cache.remove() }
    let weekOld = Date(timeIntervalSinceNow: -(Outbox.notSentMaxAge + 3600))
    place.hold("send-week-old-001", at: weekOld)
    try place.keepNotSent([OutboxEntry(botId: "b1", message: OutgoingMessage(text: "two", threadId: "t1", sendId: "send-week-old-002"), at: weekOld)])
    place.hold("send-six-days-001", text: "three", at: Date(timeIntervalSinceNow: -(Outbox.notSentMaxAge - 24 * 3600)))
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t1")

    #expect(rows(chat, "send-week-old-001") == 0)
    #expect(rows(chat, "send-week-old-002") == 0)
    #expect(isNotSent(chat, "send-six-days-001"))
    #expect(place.notSentOnDisk == ["send-six-days-001"])
  }

  @Test func `the not-sent list keeps only its newest fifty`() throws {
    let place = try Place()
    defer { place.cache.remove() }
    let sendIds = (0..<60).map { "send-many-\(1000 + $0)" }
    for sendId in sendIds { place.hold(sendId, at: Date(timeIntervalSinceNow: -(Outbox.maxAge + 3600))) }

    #expect(place.outbox.entries().isEmpty)
    #expect(place.outbox.notSent().map(\.sendId) == Array(sendIds.suffix(Outbox.maxEntries)))
    #expect(place.notSentOnDisk == Array(sendIds.suffix(Outbox.maxEntries)))
  }

  @Test func `a day-old room message is dropped, not kept where no chat shows it`() async throws {
    routes()
    let place = try Place()
    defer { place.cache.remove() }
    func room(_ sendId: String, at: Date = Date()) -> OutboxEntry {
      var entry = OutboxEntry(botId: "g1", message: OutgoingMessage(text: "hi all", threadId: "g1", sendId: sendId), at: at)
      entry.kind = "group"
      return entry
    }
    place.outbox.hold(room("send-room-day-old", at: Date(timeIntervalSinceNow: -(Outbox.maxAge + 3600))))
    place.outbox.hold(room("send-room-fresh-1"))
    try place.keepNotSent([room("send-room-kept-01")])
    let chat = place.chat(client: try client())

    await chat.flushOutbox()
    #expect(place.notSentOnDisk.isEmpty)
    #expect(place.outbox.entries().map(\.sendId) == ["send-room-fresh-1"])
  }

  @Test func `a message the open chat already holds as stored is settled, not kept as not sent`() async throws {
    routes(["POST /api/bots/b1/messages": Self.refused])
    let place = try Place()
    defer { place.cache.remove() }
    place.hold("send-stored-00001")
    let chat = place.chat(client: try client())
    chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [
      WireMessage(id: "u1", role: "user", text: "one", at: 1),
      WireMessage(id: "u2", role: "user", text: "two", at: 5, parentId: "u1", sendId: "send-stored-00001"),
    ], hasMore: false, activeLeafId: "u2"))

    await chat.flushOutbox()
    #expect(place.notSentOnDisk.isEmpty)
    #expect(place.outbox.entries().isEmpty)
    #expect(chat.sendStates["send-stored-00001"] == nil)
    #expect(rows(chat, "send-stored-00001") == 1)
  }

  @Test func `a send that failed in an app left open for a day is not sent on its own`() async throws {
    routes(["POST /api/bots/b1/messages": (503, #"{"error":"unavailable"}"#)])
    let place = try Place()
    defer { place.cache.remove() }
    let chat = place.chat(client: try client())
    await chat.open(botId: "b1", threadId: "t1")
    let sendId = try #require(await chat.send("two"))
    #expect(place.outbox.entries().map(\.sendId) == [sendId])

    try place.age(sendId, by: Outbox.maxAge + 3600)
    StubProtocol.set(host: host, "POST /api/bots/b1/messages", Self.stored(sendId))
    await chat.flushOutbox()
    #expect(posted("/api/bots/b1/messages") == [sendId])
    #expect(isNotSent(chat, sendId))
    #expect(place.notSentOnDisk == [sendId])

    try await retriesAfterRelaunch(place, sendId)
  }
}
