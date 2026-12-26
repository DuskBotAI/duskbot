import Foundation
import Testing
@testable import DuskKit

@MainActor
struct HomeStoreTests {
  static let host = "home-store.test"

  func store(_ bots: [JSONValue]) throws -> HomeStore {
    let home = HomeStore()
    home.client = try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session()).gated(by: .open)
    home.apply(try JSONValue.object(["bots": .array(bots)]).decode(BotsSnapshot.self))
    return home
  }

  func bot(_ id: String, unread: Bool = false, messages: [JSONValue]? = nil, section: String? = nil) -> JSONValue {
    var raw: JSONObject = ["id": .string(id), "threadId": .string("t-\(id)"), "name": .string(id), "unread": .bool(unread)]
    if let messages { raw["messages"] = .array(messages) }
    if let section { raw["section"] = .string(section) }
    return .object(raw)
  }

  func message(_ id: String, role: String, text: String, at: Int) -> JSONValue {
    .object(["id": .string(id), "role": .string(role), "kind": .string("text"), "text": .string(text), "at": .number(Double(at))])
  }

  @Test func `a folder made by hand counts its unread bots`() throws {
    let home = try store([bot("a", unread: true), bot("b")])
    let folder = HomeFolder(name: "Work", bots: home.bots)
    #expect(folder.unread == 1)
    #expect(HomeFolder(name: "Work", bots: home.bots, unread: 5).unread == 5)
  }

  @Test func `home actions hit the place and update the list at once`() async throws {
    StubProtocol.reset(host: Self.host, [
      "POST /api/bots/a/read": (200, "{\"ok\":true}"),
      "DELETE /api/bots/b": (200, "{\"ok\":true}"),
      "GET /api/search": (200, """
      {"hits":[
        {"botId":"a","name":"a","threadId":"t-a","messageId":"m1","role":"bot","at":5,"snippet":"hello there","matchStart":0,"matchLength":5},
        {"groupId":"g","name":"room","threadId":"t-g","messageId":"m2","role":"user","at":4,"snippet":"hello room","matchStart":0,"matchLength":5}
      ]}
      """),
      "GET /api/bots": (200, """
      {"bots":[
        {"id":"a","threadId":"t-a","name":"a","messages":[
          {"id":"m1","role":"user","kind":"text","text":"**ship** it","at":10},
          {"id":"m2","role":"bot","kind":"text","text":"nothing new","at":11}
        ]},
        {"id":"c","threadId":"t-c","name":"c","messages":[],"tasks":[{"id":"t-c","threadId":"t-c","title":"","createdAt":7,"updatedAt":9}]}
      ]}
      """),
    ])
    let home = try store([bot("a", unread: true), bot("b"), bot("c")])

    try await home.markRead(botId: "a")
    #expect(home.bot("a")?.unread == false)
    let read = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(read.method == "POST" && read.url.path == "/api/bots/a/read")
    #expect(read.body?["threadId"]?.stringValue == "t-a")

    try await home.deleteBot(botId: "b")
    #expect(home.bot("b") == nil)
    #expect(StubProtocol.seen(host: Self.host).last?.method == "DELETE")

    #expect(try await home.search(query: "   ").isEmpty)
    let hits = try await home.search(query: " hello ")
    #expect(hits.map(\.messageId) == ["m1"])
    let search = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(search.url.query()?.contains("q=hello") == true)

    try await home.reloadPreviews()
    // the silent bot line is filtered, so the user's words are the preview
    #expect(home.previews["a"] == ChatPreview(text: "ship it", fromUser: true, at: 10))
    #expect(home.previews["c"] == ChatPreview(text: "", fromUser: false, at: 9))
    #expect(home.lastActivity(try #require(home.bot("c"))) == 9)

    home.apply(.botDeleted(botId: "a"))
    #expect(home.previews["a"] == nil)
  }

  @Test func `a refused delete keeps the row`() async throws {
    StubProtocol.reset(host: "home-store-refused.test", [:])
    let home = HomeStore()
    home.client = try APIClient(baseURL: URL(string: "https://home-store-refused.test")!, token: "t", session: StubProtocol.session()).gated(by: .open)
    home.apply(try JSONValue.object(["bots": .array([bot("a")])]).decode(BotsSnapshot.self))
    await #expect(throws: DuskError.self) { try await home.deleteBot(botId: "a") }
    #expect(home.bot("a") != nil)
  }

  @Test func `a bot made while the list is open goes on top, as the place lists it after a relaunch`() throws {
    let home = try store([bot("a"), bot("b")])
    home.apply(.bot(try bot("c").decode(WireBot.self)))
    #expect(home.bots.map(\.id) == ["c", "a", "b"])
    home.add(try bot("d").decode(WireBot.self))
    #expect(home.bots.map(\.id) == ["d", "c", "a", "b"])
    home.apply(.bot(try bot("a", unread: true).decode(WireBot.self)))
    home.add(try bot("d", unread: true).decode(WireBot.self))
    #expect(home.bots.map(\.id) == ["d", "c", "a", "b"])
  }

  @Test(arguments: [
    ("## Plan\n- [docs](https://x.y) are `ready`", "Plan docs are ready"),
    ("> quoted\n1. first   step", "quoted first step"),
    ("~~old~~ __new__", "old new"),
  ])
  func `previews read as one plain line`(input: String, expected: String) {
    #expect(HomeStore.plainLine(input) == expected)
  }
}
