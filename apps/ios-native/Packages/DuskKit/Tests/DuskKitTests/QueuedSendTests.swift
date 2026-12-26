import Foundation
import Testing
@testable import DuskKit

@MainActor
@Suite(.serialized) struct QueuedSendTests {
  let host = "queued-send.test"

  private func openChat() async throws -> ChatStore {
    StubProtocol.reset(host: host, [
      "POST /api/bots/b1/tasks/t1": (200, """
        {"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],"messages":[
          {"id":"u1","role":"user","kind":"text","text":"one","at":1},
          {"id":"r1","role":"bot","kind":"text","text":"first reply","at":2,"parentId":"u1"},
          {"id":"u2","role":"user","kind":"text","text":"two","at":3,"parentId":"r1"}]}}
        """),
      "POST /api/bots/b1/messages": (202, #"{"ok":true,"queued":true,"queueId":"q1","threadId":"t1"}"#),
    ])
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    await chat.open(botId: "b1", threadId: "t1")
    return chat
  }

  @Test func `a queued send stored under a reply this phone has not received keeps every row above it`() async throws {
    let chat = try await openChat()
    let sendId = try #require(await chat.send("three"))
    #expect(chat.visibleMessages.map(\.text) == ["one", "first reply", "two", "three"])

    // the place answers the queued send under the reply to "two", which reaches this phone a moment later
    chat.apply(.message(threadId: "t1", message: WireMessage(id: "u3", role: "user", text: "three", at: 5, parentId: "r2", sendId: sendId)))
    #expect(chat.visibleMessages.map(\.text) == ["one", "first reply", "two", "three"])

    chat.apply(.message(threadId: "t1", message: WireMessage(id: "r2", role: "bot", text: "second reply", at: 4, parentId: "u2")))
    #expect(chat.visibleMessages.map(\.text) == ["one", "first reply", "two", "second reply", "three"])
  }

  @Test func `a send made after an unconfirmed one stays on the branch once the first is confirmed`() async throws {
    let chat = try await openChat()
    let first = try #require(await chat.send("three"))
    _ = await chat.send("four")
    chat.apply(.message(threadId: "t1", message: WireMessage(id: "u3", role: "user", text: "three", at: 4, parentId: "u2", sendId: first)))
    #expect(chat.visibleMessages.map(\.text) == ["one", "first reply", "two", "three", "four"])
  }

  @Test func `the reply a queued send waits behind shows above it at once and the send keeps its row`() async throws {
    let chat = try await openChat()
    let sendId = try #require(await chat.send("three"))
    let local = ChatStore.localPrefix + sendId

    chat.apply(.message(threadId: "t1", message: WireMessage(id: "r2", role: "bot", text: "second reply", at: 4, parentId: "u2")))
    #expect(chat.visibleMessages.map(\.text) == ["one", "first reply", "two", "second reply", "three"])
    #expect(chat.visibleMessages.last?.id == local)

    // the turn's digest lands under the reply, then the place stores the send under it
    chat.apply(.message(threadId: "t1", message: WireMessage(id: "d2", role: "bot", kind: "digest", text: "[digest]", at: 5, parentId: "r2")))
    #expect(chat.visibleMessages.last?.id == local)
    chat.apply(.message(threadId: "t1", message: WireMessage(id: "u3", role: "user", text: "three", at: 6, parentId: "d2", sendId: sendId)))
    #expect(chat.visibleMessages.filter { $0.kind != "digest" }.map(\.text) == ["one", "first reply", "two", "second reply", "three"])
    #expect(chat.visibleMessages.last?.sendId == sendId)
  }

  @Test func `a bot row under the queued send's parent leaves a send that is not queued where it is`() async throws {
    StubProtocol.reset(host: host, [
      "POST /api/bots/b1/tasks/t1": (200, """
        {"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],"messages":[
          {"id":"u1","role":"user","kind":"text","text":"one","at":1}]}}
        """),
      "POST /api/bots/b1/messages": (500, #"{"error":"down"}"#),
    ])
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    await chat.open(botId: "b1", threadId: "t1")
    let sendId = try #require(await chat.send("two"))
    chat.apply(.message(threadId: "t1", message: WireMessage(id: "r1", role: "bot", text: "first reply", at: 2, parentId: "u1")))
    #expect(chat.messages.first { $0.sendId == sendId }?.parentId == "u1")
  }
}
