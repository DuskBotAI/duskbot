import Foundation
import Testing
@testable import DuskKit

/// End to end against an isolated fixture (protocol.md section 5). Skipped unless `DUSK_FIXTURE_URL` is set; with
/// `DUSK_FIXTURE_TOKEN` the token tests use it, and the pairing test mints its own grant as the loopback owner.
enum Fixture {
  static let url = ProcessInfo.processInfo.environment["DUSK_FIXTURE_URL"].flatMap(URL.init(string:))
  static let token = ProcessInfo.processInfo.environment["DUSK_FIXTURE_TOKEN"]
  static var enabled: Bool { url != nil && token != nil }
}

@Suite(.serialized, .enabled(if: Fixture.enabled, "set DUSK_FIXTURE_URL and DUSK_FIXTURE_TOKEN"))
struct FixtureIntegrationTests {
  let client: APIClient

  init() throws {
    client = try APIClient(baseURL: Fixture.url!, token: Fixture.token!).gated(by: .open)
  }

  @Test func `lists bots, sends a message and receives the streamed reply`() async throws {
    let session = try await client.authSession()
    #expect(session.kind == "session")
    let snapshot = try await client.bots(messages: 50)
    let bot = try #require(snapshot.bots.first)
    #expect(!bot.threadId.isEmpty)

    let stream = EventStream(client: client, cursor: snapshot.cursor).events()
    var iterator = stream.makeAsyncIterator()
    guard case .connected = await iterator.next() else { Issue.record("no hello"); return }

    let sendId = UUID().uuidString
    let outcome = try await client.send(botId: bot.id, OutgoingMessage(text: "hi from DuskKit", threadId: bot.threadId, sendId: sendId))
    guard case .sent(_, let stored, _) = outcome else { Issue.record("not sent: \(outcome)"); return }
    #expect(stored.sendId == sendId)

    // same sendId again: same stored message, no duplicate
    let again = try await client.send(botId: bot.id, OutgoingMessage(text: "hi from DuskKit", threadId: bot.threadId, sendId: sendId))
    guard case .sent(_, let storedAgain, _) = again else { Issue.record("retry not sent"); return }
    #expect(storedAgain.id == stored.id)

    var deltas = 0, streamed = "", reply: WireMessage?, completed = false
    let deadline = ContinuousClock.now + .seconds(30)
    while ContinuousClock.now < deadline, reply == nil || !completed, let event = await iterator.next() {
      guard case .frame(let frame) = event else { continue }
      switch frame {
      case .runtime(let e) where e.threadId == bot.threadId && e.type == "content.delta" && e.streamKind == "assistant_text":
        deltas += 1
        streamed += e.delta ?? ""
      case .runtime(let e) where e.threadId == bot.threadId && e.type == "turn.completed":
        completed = true
      case .message(let threadId, let m) where threadId == bot.threadId && m.isBot && m.kind == "text":
        reply = m
      default: break
      }
    }
    let text = try #require(reply?.text)
    #expect(deltas > 1)
    #expect(streamed == text)
    #expect(completed)

    let page = try await client.messages(threadId: bot.threadId, limit: 5)
    #expect(page.messages.contains { $0.id == reply?.id })
  }

  @MainActor
  @Test func `session pairs from a fresh grant, opens the chat and streams a reply into the store`() async throws {
    // mint a grant as the loopback owner (no bearer, no Origin), with the fixture as a companion route
    let owner = try APIClient(baseURL: Fixture.url!, token: nil)
    let minted: JSONObject = try await owner.decode(.json("POST", "/api/mobile/pairing", [
      "companion": .array([.object(["url": .string(Fixture.url!.absoluteString), "kind": .string("lan"), "priority": .number(30)])]),
    ]))
    let link = try #require(minted["link"]?.stringValue)

    let defaults = try #require(UserDefaults(suiteName: "duskkit-fixture-\(UUID().uuidString)"))
    let session = DuskSession(store: PlaceStore(defaults: defaults, secrets: MemorySecretStore()), deviceName: "DuskKit Test", appVersion: "0.1")
    session.aiAllowed = { true }
    try await session.pair(link)
    #expect(session.phase == .connected)
    #expect(session.place?.transport == "companion")
    #expect(session.home.visibleBots.isEmpty == false)

    // a retry of the same grant is idempotent (same attemptId): same device back
    let payload: PairingPayload
    guard case .pairing(let parsed) = try PairingLink.parse(link) else { Issue.record("not a pairing link"); return }
    payload = parsed
    let again = try await Pairing(store: session.store, device: session.device).redeem(payload)
    #expect(again.deviceId == session.place?.deviceId)

    let bot = try #require(session.home.visibleBots.first)
    await session.chat.open(botId: bot.id)
    #expect(session.chat.error == nil)
    try await waitUntil { session.isLive }

    let before = session.chat.visibleMessages.count
    var sawStreaming = false
    await session.chat.send("hello from the store test")
    #expect(session.chat.sendStates.isEmpty, "send confirmed")
    try await waitUntil(seconds: 30) {
      if session.chat.streamingReply?.text.isEmpty == false { sawStreaming = true }
      return session.chat.visibleMessages.count >= before + 2 && session.chat.turn?.ended == true
    }
    let last = try #require(session.chat.visibleMessages.last)
    #expect(last.isBot && last.kind == "text")
    #expect(sawStreaming)
    #expect(session.chat.streamingReply == nil)
    #expect(!session.chat.visibleMessages.contains { $0.kind == "digest" })

    await session.models.load()
    #expect(session.models.known.value != nil && !session.models.known.failed)
    await session.settings.load()
    #expect(session.settings.error == nil)
    #expect(!session.settings.prefs.isEmpty)
  }
}

@MainActor
func waitUntil(seconds: Double = 10, _ condition: @MainActor () -> Bool) async throws {
  let deadline = ContinuousClock.now + .seconds(seconds)
  while !condition() {
    if ContinuousClock.now > deadline { throw DuskError.network(code: -1001, description: "condition not met in \(seconds)s") }
    try await Task.sleep(for: .milliseconds(20))
  }
}
