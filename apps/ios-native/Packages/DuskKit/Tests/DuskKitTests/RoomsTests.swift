import Foundation
import Testing
@testable import DuskKit

@Suite("Rooms")
struct RoomsTests {
  @Test func mentionQueryFollowsTheCaret() {
    #expect(RoomMentions.query(in: "hi @no", caret: 6) == .init(start: 3, query: "no"))
    #expect(RoomMentions.query(in: "mail@x", caret: 6) == nil)
    #expect(RoomMentions.query(in: "@a b@", caret: 3) == .init(start: 0, query: "a "))
    #expect(RoomMentions.query(in: "@" + String(repeating: "x", count: 25), caret: 26) == nil)
    #expect(RoomMentions.query(in: "no at", caret: 5) == nil)
  }

  @Test func choicesFilterByNameAndCloseAfterAWholeName() {
    let names = ["Nova", "Quill", "Rivet"]
    #expect(RoomMentions.choices(names, query: "i", name: { $0 }) == ["Quill", "Rivet"])
    #expect(RoomMentions.choices(names, query: "", name: { $0 }) == names)
    #expect(RoomMentions.choices(names, query: "nova ", name: { $0 }).isEmpty)
  }

  @Test func insertReplacesTheTypedWord() {
    let query = RoomMentions.Query(start: 3, query: "no")
    let result = RoomMentions.insert("hi @no there", query: query, caret: 6, name: "Nova")
    #expect(result.text == "hi @Nova  there")
    #expect(result.caret == 9)
  }

  @Test func picksKeepOnlyNamesTheTextStillTags() {
    let picked = ["b1": "Nova", "b2": "Quill", "b3": "Rivet"]
    #expect(RoomMentions.picks("@Quill and (@nova) please", picked: picked) == ["b2", "b1"])
    #expect(RoomMentions.picks("@Novak and mail@Rivet", picked: picked).isEmpty)
    #expect(RoomMentions.picks("@Nova @Nova", picked: picked) == ["b1"])
  }

  @Test func roomNamesStayOnOneShortLine() {
    #expect(RoomNames.clean("  Launch\n  room  ") == "Launch room")
    #expect(RoomNames.clean(String(repeating: "a", count: 120)).count == 100)
  }
}

@Suite("Room requests", .serialized)
struct RoomRequestTests {
  static let host = "rooms.test"

  func client() throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
  }

  @Test func aLineCarriesItsPicksAndReportsAQueue() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/groups/g1/messages": (202, #"{"ok":true,"queued":true,"queueId":"q1","threadId":"t1"}"#)])
    let sent = try await client().sendToRoom(groupId: "g1", threadId: "t1", text: " @Nova go ", sendId: "send-0123456789abcdef", mentions: ["b1", "b1"])
    #expect(sent == .queued(queueId: "q1", threadId: "t1"))
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.body?["text"]?.stringValue == "@Nova go")
    #expect(seen.body?["mentions"]?.arrayValue?.compactMap(\.stringValue) == ["b1"])
    #expect(seen.body?["mode"]?.stringValue == "chat")
  }

  @Test func aLandedLineSendsNoEmptyPicks() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/groups/g1/messages": (202, #"{"ok":true,"threadId":"t1","message":{"id":"m1"}}"#)])
    let sent = try await client().sendToRoom(groupId: "g1", threadId: "t1", text: "hello")
    #expect(sent == .landed(threadId: "t1"))
    #expect(StubProtocol.seen(host: Self.host).last?.body?["mentions"] == nil)
  }

  @Test func sendNowAndDeleteReachTheQueue() async throws {
    StubProtocol.reset(host: Self.host, [
      "POST /api/groups/g1/queue/q1/steer": (200, #"{"ok":true,"queued":true,"threadId":"t1"}"#),
      "DELETE /api/groups/g1/queue/q1": (404, #"{"error":"gone"}"#),
    ])
    #expect(try await client().steerRoomQueued(groupId: "g1", threadId: "t1", queueId: "q1") == false)
    #expect(try await client().deleteRoomQueued(groupId: "g1", threadId: "t1", queueId: "q1") == false)
    #expect(StubProtocol.seen(host: Self.host).last?.body?["threadId"]?.stringValue == "t1")
  }

  @Test func membersAndNamePatchTheRoom() async throws {
    StubProtocol.reset(host: Self.host, ["PATCH /api/groups/g1": (200, #"{"group":{"id":"g1","threadId":"t1","name":"Launch","memberIds":["b1","b2"]}}"#)])
    let group = try await client().updateRoom(groupId: "g1", name: " Launch\n", memberIds: ["b1", "b2", "b1"])
    #expect(group?.memberIds == ["b1", "b2"])
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.body?["name"]?.stringValue == "Launch")
    #expect(seen.body?["memberIds"]?.arrayValue?.count == 2)
    await #expect(throws: DuskError.self) { try await client().updateRoom(groupId: "g1", memberIds: []) }
  }
}
