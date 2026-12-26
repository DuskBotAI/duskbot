import Foundation
import Testing
@testable import DuskKit

@MainActor
@Suite struct ConsentHoldTests {
  @Test func `with consent a send goes at once and nothing asks`() {
    let hold = ConsentHold()
    var sent: [String] = []
    hold.run(allowed: true) { sent.append("hi") }
    #expect(sent == ["hi"])
    #expect(!hold.asking)
    #expect(!hold.isHolding)
  }

  @Test func `without consent the send is held and asks, Allow sends it once`() {
    let hold = ConsentHold()
    var sent: [String] = []
    hold.run(allowed: false) { sent.append("first") }
    hold.run(allowed: false) { sent.append("second") }
    #expect(sent.isEmpty)
    #expect(hold.asking)
    hold.answered(allowed: true)
    #expect(sent == ["first", "second"])
    #expect(!hold.asking)
    hold.answered(allowed: true)
    #expect(sent == ["first", "second"])
  }

  @Test func `Not now drops the held send and runs its decline`() {
    let hold = ConsentHold()
    var sent = 0
    var declined = 0
    hold.run(allowed: false, { sent += 1 }, declined: { declined += 1 })
    hold.answered(allowed: false)
    #expect(sent == 0)
    #expect(declined == 1)
    #expect(!hold.isHolding)
    hold.run(allowed: false, { sent += 1 }, declined: { declined += 1 })
    hold.answered(allowed: true)
    #expect(sent == 1)
    #expect(declined == 1)
  }
}

@Suite struct SpokenSwapTests {
  /// Says the stream as it grows, then the saved reply, the way the watch and a phone call follow a turn.
  private func say(stream: [String], saved: String) -> [String] {
    var follower = SpokenText.Follower()
    var said: [String] = []
    for text in stream { said += follower.next(text, final: false) }
    said += follower.next(saved, final: true)
    return said
  }

  @Test func `the saved reply picks up after what the stream already said`() {
    let said = say(stream: ["Thanks for the go ahead. ", "Thanks for the go ahead. The folder is set, and"],
                   saved: "Thanks for the go ahead. The folder is set, and the trip files are in it now.")
    #expect(said == ["Thanks for the go ahead.", "The folder is set, and the trip files are in it now."])
  }

  @Test func `a saved reply with different spacing and markup never says a fragment`() {
    let said = say(stream: ["Thanks for the go ahead.  The folder\n is set. Then"],
                   saved: "**Thanks** for the go ahead. The folder is set. Then the trip files are in it now.")
    #expect(said == ["Thanks for the go ahead.", "The folder", "is set.", "Then the trip files are in it now."])
    #expect(!said.contains("it now."))
    #expect(said.last == "Then the trip files are in it now.")
  }

  @Test func `a saved reply shorter than the stream says nothing more`() {
    let said = say(stream: ["One. Two. Three. "], saved: "One. Two.")
    #expect(said == ["One.", "Two.", "Three."])
  }

  @Test func `a saved reply that differs inside what was said resumes at the next sentence`() {
    let said = say(stream: ["The files are on the desk. "], saved: "The files are in the folder now. Anything else?")
    #expect(said == ["The files are on the desk.", "Anything else?"])
  }

  @Test func `a turn with several replies says each in full, in order, once`() {
    var turn = SpokenText.Turn()
    var said: [String] = []
    said += turn.next(landed: [], live: "Done. Here is what")
    said += turn.next(landed: [("a", "Done. Here is what changed.")], live: "Done. Here is what changed.")
    said += turn.next(landed: [("a", "Done. Here is what changed.")], live: "Good catch, that is")
    said += turn.next(landed: [("a", "Done. Here is what changed."), ("b", "Good catch, that is a real bug. The files are in it now.")], live: nil)
    said += turn.next(landed: [("a", "Done. Here is what changed."), ("b", "Good catch, that is a real bug. The files are in it now.")], live: nil)
    #expect(said == ["Done.", "Here is what changed.", "Good catch, that is a real bug.", "The files are in it now."])
  }

  @Test func `offsets line up across spacing`() {
    #expect(SpokenText.offset(after: "A b.", in: "A b. C") == 4)
    #expect(SpokenText.offset(after: "A  b. ", in: "A b. C") == 4)
    #expect(SpokenText.offset(after: "A x. ", in: "A b. C d.") == 4)
  }
}

@Suite struct WatchConsentHandoffTests {
  private let place = PlaceRecord(id: "p1", environmentId: "e1", label: "Mac", transport: "https", via: [.https(url: URL(string: "https://a.example.com")!)],
                                  scopes: [], addedAt: 0, lastUsedAt: 0)

  @Test func `the watch keeps the phone's consent per place`() throws {
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-consent-\(UUID().uuidString)")), secrets: MemorySecretStore())
    let allowed = try #require(WatchHandoff(context: WatchHandoff(place: place, token: "t", lastRoute: nil, aiAllowed: true).context))
    try allowed.save(into: store)
    #expect(WatchHandoff.aiAllowed(placeId: "p1", in: store))
    try WatchHandoff(place: place, token: "t", lastRoute: nil, aiAllowed: false).save(into: store)
    #expect(!WatchHandoff.aiAllowed(placeId: "p1", in: store))
  }

  @Test func `consent is off until the phone says yes and never carries over to another place`() throws {
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-consent-\(UUID().uuidString)")), secrets: MemorySecretStore())
    #expect(!WatchHandoff.aiAllowed(placeId: "p1", in: store))
    try WatchHandoff(place: place, token: "t", lastRoute: nil, aiAllowed: true).save(into: store)
    #expect(!WatchHandoff.aiAllowed(placeId: "p2", in: store))
    var other = place
    other.id = "p2"
    try WatchHandoff(place: other, token: "t2", lastRoute: nil, aiAllowed: false).save(into: store)
    #expect(store.activePlaceId == "p2")
    #expect(!WatchHandoff.aiAllowed(placeId: "p2", in: store))
  }

  @Test func `a handoff from a phone that never said counts as not allowed`() throws {
    let store = PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-consent-\(UUID().uuidString)")), secrets: MemorySecretStore())
    let json = #"{"place":\#(String(decoding: try JSONEncoder().encode(place), as: UTF8.self)),"token":"t"}"#
    let handoff = try #require(WatchHandoff(context: ["dusk.handoff.v1": Data(json.utf8)]))
    #expect(handoff.aiAllowed == nil)
    try handoff.save(into: store)
    #expect(!WatchHandoff.aiAllowed(placeId: "p1", in: store))
  }
}

@MainActor
@Suite(.serialized) struct SendSettledByHistoryTests {
  let host = "settle.example.com"

  @Test func `a send that failed but reached the place stops showing as failed once the thread reloads`() async throws {
    StubProtocol.reset(host: host, ["POST /api/bots/b1/messages": (503, #"{"error":"unavailable"}"#),
                                    "POST /api/bots/b1/tasks/t1": (200, #"{"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],"messages":[]}}"#)])
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    await chat.open(botId: "b1", threadId: "t1")
    let id = try #require(await chat.send("Network check", voiceCall: nil))
    guard case .failed = chat.sendStates[id] else { Issue.record("expected the send to fail first"); return }
    StubProtocol.set(host: host, "POST /api/bots/b1/tasks/t1", (200, """
      {"bot":{"id":"b1","name":"Nova","threadId":"t1","tasks":[],"messages":[{"id":"m1","role":"user","kind":"text","text":"Network check","at":1,"sendId":"\(id)"}]}}
      """))
    // what a reconnect does: the open thread is fetched again (after another chat, so it is not joined to the first open)
    StubProtocol.set(host: host, "POST /api/bots/b1/tasks/t2", (200, #"{"bot":{"id":"b1","name":"Nova","threadId":"t2","tasks":[],"messages":[]}}"#))
    await chat.open(botId: "b1", threadId: "t2")
    await chat.open(botId: "b1", threadId: "t1")
    #expect(chat.sendStates[id] == nil)
    #expect(chat.messages.filter { $0.sendId == id }.map(\.id) == ["m1"])
  }
}
