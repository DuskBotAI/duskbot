import Foundation
import Testing
@testable import DuskKit

/// A chat whose history is mostly steps: the place counts every stored row in a page, the chat draws only a few.
@MainActor
@Suite(.serialized) struct LongHistoryTests {
  let host = "long-history.test"

  /// Rows `range` of one long thread: row 0 is the person's ask, every hundredth row a reply, the rest steps.
  private func page(_ range: Range<Int>, more: Bool) -> String {
    let rows = range.map { i in
      let parent = i == 0 ? "null" : "\"m\(i - 1)\""
      if i == 0 { return #"{"id":"m0","role":"user","kind":"text","text":"go","at":0,"parentId":null}"# }
      if i % 100 == 99 { return #"{"id":"m\#(i)","role":"bot","kind":"text","text":"reply \#(i)","at":\#(i),"parentId":\#(parent)}"# }
      let name = i % 7 == 0 ? "Same call repeated 5× (tool: read), it may be stuck" : "read: file \(i)"
      return #"{"id":"m\#(i)","role":"bot","kind":"activity","at":\#(i),"parentId":\#(parent),"tool":{"name":"\#(name)","ok":\#(i % 7 != 0)}}"#
    }
    return #""messages":[\#(rows.joined(separator: ","))],"hasMore":\#(more),"activeLeafId":"m\#(range.upperBound - 1)""#
  }

  private func chat(newest: Range<Int>, older: [Range<Int>]) throws -> ChatStore {
    let messages = "GET /api/threads/t1/messages"
    var table: [String: (Int, String)] = [
      "POST /api/bots/b1/tasks/t1": (200, #"{"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],\#(page(newest, more: true))}}"#),
      messages: (200, "{\(page(newest, more: true))}"),
    ]
    for range in older { table["\(messages)?before=m\(range.upperBound)"] = (200, "{\(page(range, more: range.lowerBound > 0))}") }
    StubProtocol.reset(host: host, table)
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    return chat
  }

  private func texts(_ chat: ChatStore) -> [String] { chat.visibleMessages.compactMap(\.text) }

  @Test func `a newest page that is all steps is read back until the chat has a screenful`() async throws {
    let chat = try chat(newest: 1100..<1190, older: [900..<1100, 700..<900, 500..<700, 300..<500, 100..<300, 0..<100])
    await chat.open(botId: "b1", threadId: "t1")
    #expect(texts(chat) == stride(from: 399, through: 1099, by: 100).map { "reply \($0)" })
    #expect(chat.hasMore)
    #expect(!chat.isLoadingOlder)
  }

  @Test func `one ask for older rows goes past pages that show nothing`() async throws {
    let chat = try chat(newest: 1100..<1190, older: [900..<1100, 700..<900, 500..<700, 300..<500, 100..<300, 0..<100])
    await chat.open(botId: "b1", threadId: "t1")
    await chat.loadOlder(showing: 4)
    #expect(texts(chat).first == "go")
    #expect(!chat.hasMore)
    #expect(chat.messages.map(\.id) == (0..<1190).map { "m\($0)" })
  }

  @Test func `five hundred rows in a row that show nothing are read past, on opening and on the way up`() async throws {
    let pages = [600..<650, 550..<600, 500..<550, 450..<500, 400..<450, 350..<400, 300..<350, 250..<300, 200..<250, 150..<200, 100..<150, 50..<100, 0..<50]
    let messages = "GET /api/threads/t1/messages"
    /// Rows 0 to 49 are talk, everything after them steps.
    func page(_ range: Range<Int>) -> String {
      let rows = range.map { i in
        let parent = i == 0 ? "null" : "\"m\(i - 1)\""
        return i < 50 ? #"{"id":"m\#(i)","role":"bot","kind":"text","text":"reply \#(i)","at":\#(i),"parentId":\#(parent)}"#
          : #"{"id":"m\#(i)","role":"bot","kind":"activity","at":\#(i),"parentId":\#(parent),"tool":{"name":"read: \#(i)","ok":true}}"#
      }
      return #""messages":[\#(rows.joined(separator: ","))],"hasMore":\#(range.lowerBound > 0),"activeLeafId":"m649""#
    }
    var table = ["POST /api/bots/b1/tasks/t1": (200, #"{"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],\#(page(pages[0]))}}"#)]
    for range in pages.dropFirst() { table["\(messages)?before=m\(range.upperBound)"] = (200, "{\(page(range))}") }
    StubProtocol.reset(host: host, table)
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    await chat.open(botId: "b1", threadId: "t1")
    #expect(texts(chat).count == 50 && texts(chat).first == "reply 0")
    #expect(StubProtocol.seen(host: host).filter { $0.method == "GET" }.count == 12)
  }

  @Test func `pages that came before a failure are kept, and the rest is asked for again`() async throws {
    let chat = try chat(newest: 1100..<1190, older: [900..<1100])
    StubProtocol.set(host: host, "GET /api/threads/t1/messages?before=m900", (503, #"{"error":"unavailable"}"#))
    await chat.open(botId: "b1", threadId: "t1")
    #expect(texts(chat) == ["reply 999", "reply 1099"])
    #expect(chat.hasMore)
    #expect(chat.error != nil)
  }

  @Test func `reading the newest page again keeps the older rows someone is reading`() async throws {
    let chat = try chat(newest: 1100..<1190, older: [900..<1100, 700..<900, 500..<700, 300..<500, 100..<300, 0..<100])
    await chat.open(botId: "b1", threadId: "t1")
    let oldest = chat.messages.first?.id
    await chat.reload()
    #expect(chat.messages.first?.id == oldest)
    #expect(chat.messages.count == 890)
  }

  @Test func `more than a page written while the phone was away joins on to what it held`() async throws {
    let chat = try chat(newest: 1100..<1190, older: [900..<1100, 700..<900, 500..<700, 300..<500, 100..<300, 0..<100])
    await chat.open(botId: "b1", threadId: "t1")
    let oldest = chat.messages.first?.id
    let messages = "GET /api/threads/t1/messages"
    StubProtocol.set(host: host, messages, (200, "{\(page(1500..<1700, more: true))}"))
    StubProtocol.set(host: host, "\(messages)?before=m1500", (200, "{\(page(1300..<1500, more: true))}"))
    StubProtocol.set(host: host, "\(messages)?before=m1300", (200, "{\(page(1150..<1300, more: true))}"))
    await chat.reload()
    #expect(chat.messages.first?.id == oldest)
    #expect(chat.messages.map(\.id) == (300..<1700).map { "m\($0)" })
  }
}
