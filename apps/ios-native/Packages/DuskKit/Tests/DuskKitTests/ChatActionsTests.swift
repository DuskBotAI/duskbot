import Foundation
import Testing
@testable import DuskKit

@MainActor
@Suite struct ChatActionsTests {
  func session() -> DuskSession {
    let defaults = UserDefaults(suiteName: "duskkit-tests-\(UUID().uuidString)")!
    return DuskSession(store: PlaceStore(defaults: defaults, secrets: MemorySecretStore()), deviceName: "Test", appVersion: "0.1")
  }

  @Test func `only the last bot reply can be regenerated, from the question before it`() {
    let s = session()
    let rows = [
      row("u1", role: "user", text: "first"), row("b1", text: "one", parent: "u1"),
      row("u2", role: "user", text: "second", parent: "b1"), row("b2", text: "two", parent: "u2"),
    ]
    s.chat.present(botId: "b", threadId: "t1", page: MessagesPage(messages: rows, hasMore: false, activeLeafId: "b2"))
    #expect(s.chat.regenerateSource(for: rows[3])?.id == "u2")
    #expect(s.chat.regenerateSource(for: rows[1]) == nil)
    #expect(s.chat.canEdit(rows[2]))
    #expect(!s.chat.canEdit(rows[3]))
  }

  @Test func `a message with files cannot be edited`() {
    let s = session()
    let withFile = row("u1", role: "user", text: "look <attached-file path=\"/a\" name=\"a\" />")
    s.chat.present(botId: "b", threadId: "t1", page: MessagesPage(messages: [withFile], hasMore: false, activeLeafId: "u1"))
    #expect(!s.chat.canEdit(withFile))
  }

  @Test func `the person's own reaction is read from the reactions list`() {
    let s = session()
    let reacted = row("b1", extra: ["reactions": .array([
      .object(["emoji": .string("🎉"), "by": .string("bot:x")]),
      .object(["emoji": .string("👍"), "by": .string("user")]),
    ])])
    #expect(s.chat.ownReaction(reacted) == "👍")
    #expect(s.chat.ownReaction(row("b2")) == nil)
  }

  @Test func `notify frames go to the top of the inbox and read frames clear them`() {
    let s = session()
    let entry: JSONObject = ["id": .string("n1"), "at": .number(1), "read": .bool(false), "kind": .string("done"),
                             "threadId": .string("t1"), "title": .string("Nova finished"), "body": .string("done")]
    s.apply(.notify(.object(entry)))
    s.apply(.notify(.object(entry.merging(["id": .string("n2"), "threadId": .string("t2")]) { $1 })))
    #expect(s.inbox.entries.map(\.id) == ["n2", "n1"])
    #expect(s.inbox.unreadCount == 2)
    s.apply(.other(kind: "notifications.read", raw: ["threadId": .string("t1")]))
    #expect(s.inbox.unreadCount == 1)
    s.apply(.other(kind: "notifications.read", raw: ["ids": .array([.string("n2")])]))
    #expect(s.inbox.unreadCount == 0)
  }
}
