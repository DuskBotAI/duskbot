import Foundation
import Testing
@testable import DuskKit

/// The relay end to end against a local link service and link agent in front of an isolated fixture
/// (Scripts/relay-fixture.ts). Skipped unless `DUSK_RELAY_HARNESS` is set to the fixture harness it printed.
enum RelayFixture {
  static let harness = ProcessInfo.processInfo.environment["DUSK_RELAY_HARNESS"].flatMap(URL.init(string:))
  static var enabled: Bool { harness != nil }

  /// A fresh pairing grant minted as the loopback owner; with no https or companion address the relay is its only route.
  static func pairingLink() async throws -> String {
    let owner = try APIClient(baseURL: harness!, token: nil)
    let minted: JSONObject = try await owner.decode(.json("POST", "/api/mobile/pairing", [:]))
    return try #require(minted["link"]?.stringValue)
  }
}

@Suite(.serialized, .enabled(if: RelayFixture.enabled, "set DUSK_RELAY_HARNESS (Scripts/relay-fixture.ts)"))
struct RelayIntegrationTests {
  @Test func `pairs over the grant's relay channel, connects over the device channel, streams a reply`() async throws {
    let link = try await RelayFixture.pairingLink()
    guard case .pairing(let payload) = try PairingLink.parse(link) else { Issue.record("not a pairing link"); return }
    #expect(payload.via.map(\.kind) == ["relay"])

    let defaults = try #require(UserDefaults(suiteName: "duskkit-relay-\(UUID().uuidString)"))
    let store = PlaceStore(defaults: defaults, secrets: MemorySecretStore())
    let device = DeviceDescription(name: "Relay iPhone", app: "0.1", install: store.installId)
    let record = try await Pairing(store: store, device: device).redeem(payload)
    #expect(record.transport == "relay")
    #expect(record.relay?.agentPub != nil, "redeem opened the phone's own device channel")
    #expect(try store.relaySecrets(for: record.id) != nil)

    // the same grant again on the same attempt: same device back, through the relay
    let again = try await Pairing(store: store, device: device).redeem(payload)
    #expect(again.deviceId == record.deviceId)

    let connection = try await Connector(store: store).connect(record)
    #expect(connection.route.kind == "relay")
    #expect(connection.client.isRelay)
    #expect(connection.session?.kind == "session")
    let client = connection.client
    defer { Task { await client.close() } }

    let snapshot = try await client.bots(messages: 10)
    let bot = try #require(snapshot.bots.first { $0.name == "Relay Probe" } ?? snapshot.bots.first)

    let stream = EventStream(client: client, cursor: snapshot.cursor).events()
    var iterator = stream.makeAsyncIterator()
    guard case .connected = await iterator.next() else { Issue.record("no hello over the relay"); return }

    let sendId = UUID().uuidString
    let outcome = try await client.send(botId: bot.id, OutgoingMessage(text: "hi over the relay", threadId: bot.threadId, sendId: sendId))
    guard case .sent(_, let stored, _) = outcome else { Issue.record("not sent: \(outcome)"); return }
    #expect(stored.sendId == sendId)

    var reply: WireMessage?, completed = false, deltas = 0
    let deadline = ContinuousClock.now + .seconds(40)
    while ContinuousClock.now < deadline, reply == nil || !completed, let event = await iterator.next() {
      guard case .frame(let frame) = event else { continue }
      switch frame {
      case .runtime(let e) where e.threadId == bot.threadId && e.type == "content.delta": deltas += 1
      case .runtime(let e) where e.threadId == bot.threadId && e.type == "turn.completed": completed = true
      case .message(let threadId, let m) where threadId == bot.threadId && m.isBot && m.kind == "text": reply = m
      default: break
      }
    }
    #expect(reply?.text?.isEmpty == false)
    #expect(completed)
    #expect(deltas > 0)

    // a binary upload goes through in sealed body chunks
    let png = Data(base64Encoded: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")!
    let uploaded = try await client.uploadImage(png, mime: "image/png")
    #expect(uploaded.path.isEmpty == false)

    let learned = await Connector(store: store).learnRoutes(connection)
    #expect(learned == nil || learned?.relay?.agentPub != nil)
  }

  @MainActor
  @Test func `the session pairs and chats over the relay alone`() async throws {
    let link = try await RelayFixture.pairingLink()
    let defaults = try #require(UserDefaults(suiteName: "duskkit-relay-session-\(UUID().uuidString)"))
    let session = DuskSession(store: PlaceStore(defaults: defaults, secrets: MemorySecretStore()), deviceName: "Relay Session", appVersion: "0.1", migrate: false)
    session.aiAllowed = { true }
    try await session.pair(link)
    #expect(session.phase == .connected)
    #expect(session.client?.isRelay == true)
    let bot = try #require(session.home.visibleBots.first)
    await session.chat.open(botId: bot.id)
    #expect(session.chat.error == nil)
    try await waitUntil(seconds: 20) { session.isLive }
    let before = session.chat.visibleMessages.count
    await session.chat.send("hello through the relay store")
    #expect(session.chat.sendStates.isEmpty)
    try await waitUntil(seconds: 40) { session.chat.visibleMessages.count >= before + 2 && session.chat.turn?.ended == true }
    #expect(session.chat.visibleMessages.last?.isBot == true)

    // the relay route is the one remembered, and a fresh start connects over it again
    // (one process holds one reader per channel: the first session's relay is closed as an app relaunch would)
    await session.client?.close()
    let restarted = DuskSession(store: session.store, deviceName: "Relay Session", appVersion: "0.1", migrate: false)
    restarted.aiAllowed = { true }
    await restarted.start()
    #expect(restarted.phase == .connected, "\(restarted.phase)")
    #expect(restarted.client?.isRelay == true)
    await session.forgetPlace()
  }
}
