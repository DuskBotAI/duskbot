import Foundation
import Testing
@testable import DuskKit

@MainActor @Observable final class AllowSwitch { var on = false }

/// Nothing of the person's reaches an AI before "Before you chat" was answered Allow, from any way in.
@MainActor
@Suite(.serialized) struct AIGateTests {
  static let host = "gate.test"

  func client(_ gate: AIGate) throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session()).gated(by: gate)
  }

  /// Each way a person's words, voice or files leave the phone, as the call every screen and extension ends in.
  static let waysOut: [(name: String, call: @Sendable (APIClient) async throws -> Void)] = [
    // chat, voice call, "Continue in new chat", share sheet, Siri and Shortcuts, widget and control, notification Reply, outbox, watch
    ("message", { _ = try await $0.send(botId: "b1", OutgoingMessage(text: "hi", threadId: "t1")) }),
    // Edit message and Regenerate response
    ("edit", { _ = try await $0.editMessage(botId: "b1", messageId: "m1", text: "hi", threadId: "t1", sendId: UUID().uuidString) }),
    ("room", { _ = try await $0.sendToRoom(groupId: "g1", threadId: "t1", text: "hi", mentions: []) }),
    ("answer to a question", { try await $0.respond(threadId: "t1", requestId: "r1", behavior: "answer", message: "hi") }),
    ("edited mail", { try await $0.respond(threadId: "t1", requestId: "r1", behavior: "allow", edits: ["body": .string("hi")]) }),
    ("photo", { _ = try await $0.uploadImage(Data([1]), mime: "image/png") }),
    ("file", { _ = try await $0.uploadFile(Data([1]), name: "a.txt", mime: "text/plain") }),
    ("watch voice", { _ = try await $0.data(APIRequest("POST", "/api/voice/local/transcribe", body: Data([1]))) }),
    ("run a routine", { try await $0.runRoutine(id: "r1") }),
    ("a note in a bot's memory", { _ = try await $0.saveMemory(botId: "b1", path: "MEMORY.md", text: "- likes tea", expectedHash: nil) }),
    ("a skill", { try await $0.addSkill(botId: "b1", source: "github.com/a/b") }),
    ("a bot's instructions", { _ = try await $0.patchBot(botId: "b1", ["soul": .string("be brief")]) }),
    ("watch voice, voice service", { _ = try await $0.data(APIRequest("POST", "/api/tts/transcribe", body: Data([1]))) }),
  ]

  @Test func `without Allow every way out is refused on the phone, and with it every one goes`() async throws {
    let shut = try client(.closed), open = try client(.open)
    for way in Self.waysOut {
      StubProtocol.reset(host: Self.host, [:])
      await #expect(throws: DuskError.consentNeeded, "\(way.name)") { try await way.call(shut) }
      #expect(StubProtocol.seen(host: Self.host).isEmpty, "\(way.name) left the phone")
      _ = try? await way.call(open)
      #expect(!StubProtocol.seen(host: Self.host).isEmpty, "\(way.name) was held back though allowed")
    }
  }

  @Test func `a client nobody gave a gate refuses, and a plain allow or deny carries no words`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (200, "{}")])
    let bare = try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session())
    await #expect(throws: DuskError.consentNeeded) { try await bare.send(botId: "b1", OutgoingMessage(text: "hi", threadId: "t1")) }
    try await bare.respond(threadId: "t1", requestId: "r1", behavior: "deny")
    #expect(StubProtocol.seen(host: Self.host).count == 1)
  }

  @Test func `taking a note away, copying a bot and its other settings need no Allow`() async throws {
    let shut = try client(.closed)
    StubProtocol.reset(host: Self.host, [:])
    _ = try? await shut.saveMemory(botId: "b1", path: "MEMORY.md", text: "", expectedHash: nil, removing: true)
    _ = try? await shut.patchBot(botId: "b1", ["soul": .string("kept")], copied: true)
    _ = try? await shut.patchBot(botId: "b1", ["pinned": .bool(true)])
    #expect(StubProtocol.seen(host: Self.host).count == 3)
  }

  @Test func `a session asks the app each time, and unsent messages wait while sharing is off`() async throws {
    StubProtocol.reset(host: Self.host, [
      "GET /api/auth/session": (200, "{\"kind\":\"device\",\"scopes\":[\"chat\"],\"environmentId\":\"env1\"}"),
      "GET /api/bots": (200, "{\"bots\":[{\"id\":\"b1\",\"threadId\":\"t1\",\"name\":\"Nova\"}],\"groups\":[],\"sections\":[]}"),
    ])
    let store = PlaceStore(defaults: UserDefaults(suiteName: "duskkit-gate-\(UUID().uuidString)")!, secrets: MemorySecretStore())
    try store.save(PlaceRecord(id: "p1", environmentId: "env1", label: "Mac", transport: "https", via: [.https(url: URL(string: "https://\(Self.host)")!)],
                               scopes: [], addedAt: 1, lastUsedAt: 1), token: "t")
    let held = Outbox(store: store, placeId: "p1")
    held.hold(OutboxEntry(botId: "b1", message: OutgoingMessage(text: "written earlier", threadId: "t1")))
    let session = DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false, network: StubProtocol.session())
    await session.start()
    #expect(session.phase == .connected)
    func sent() -> Int { StubProtocol.seen(host: Self.host).filter { $0.url.path == "/api/bots/b1/messages" }.count }

    await session.chat.flushOutbox()
    #expect(sent() == 0)
    #expect(held.entries().map(\.text) == ["written earlier"] && held.notSent().isEmpty)
    session.aiAllowed = { true }
    await session.chat.flushOutbox()
    #expect(sent() == 1)
    session.aiAllowed = { false }
    await session.chat.open(botId: "b1", threadId: "t1")
    let id = try #require(await session.chat.send("after turning it off"))
    #expect(sent() == 1)
    #expect(session.chat.sendStates[id] == .failed(.consentNeeded))
  }

  /// A session on two saved places, both answering, with a message held for the first from an earlier launch.
  func twoPlaces() throws -> (DuskSession, PlaceStore, Outbox) {
    let ok: [String: (Int, String)] = ["GET /api/auth/session": (200, "{\"kind\":\"device\",\"scopes\":[\"chat\"],\"environmentId\":\"env1\"}"),
                                       "GET /api/bots": (200, "{\"bots\":[],\"groups\":[],\"sections\":[]}"),
                                       "GET /api/events": (299, "data: {\"kind\":\"hello\",\"cursor\":\"c1\",\"resumed\":true}\n\n")]
    let store = PlaceStore(defaults: UserDefaults(suiteName: "duskkit-gate-\(UUID().uuidString)")!, secrets: MemorySecretStore())
    for (id, host) in [("p2", "gate-two.test"), ("p1", Self.host)] {
      StubProtocol.reset(host: host, ok)
      try store.save(PlaceRecord(id: id, environmentId: id, label: id, transport: "https", via: [.https(url: URL(string: "https://\(host)")!)], scopes: [],
                                 addedAt: 1, lastUsedAt: id == "p1" ? 2 : 1), token: "token-\(id)")
    }
    let held = Outbox(store: store, placeId: "p1")
    held.hold(OutboxEntry(botId: "b1", message: OutgoingMessage(text: "written earlier", threadId: "t1")))
    return (DuskSession(store: store, deviceName: "Test", appVersion: "0.1", migrate: false, network: StubProtocol.session()), store, held)
  }

  func settles(_ done: () -> Bool) async -> Bool {
    for _ in 0..<200 {
      if done() { return true }
      try? await Task.sleep(for: .milliseconds(20))
    }
    return false
  }

  @Test(arguments: [false, true]) func `a reconnect sends nothing held without Allow, on the phone and by the watch's rule`(watch: Bool) async throws {
    let (session, store, held) = try twoPlaces()
    let place = try #require(store.places().first { $0.id == "p1" })
    var allowed = false
    func allow(_ on: Bool) throws {
      if watch { try WatchHandoff(place: place, token: "token-p1", lastRoute: nil, aiAllowed: on).save(into: store) } else { allowed = on }
    }
    try allow(false)
    if watch { session.goByHandoff() } else { session.aiAllowed = { allowed } }
    func sent() -> Int { StubProtocol.seen(host: Self.host).filter { $0.url.path == "/api/bots/b1/messages" }.count }

    await session.start()
    #expect(await settles { session.isLive })
    session.networkChanged()
    try await Task.sleep(for: .milliseconds(200))
    #expect(sent() == 0 && held.entries().count == 1)
    try allow(true)
    session.networkChanged()
    #expect(await settles { sent() == 1 })
  }

  @Test func `the watch hears of a place switch, a consent change and what is left after a place goes, and of nothing else`() async throws {
    let (session, _, _) = try twoPlaces()
    let answers = AllowSwitch()
    session.aiAllowed = { answers.on }
    var copies: [WatchHandoff] = []
    let following = session.followWatchHandoff { copies.append($0) }
    defer { following.cancel() }
    await session.start()
    #expect(await settles { copies.last?.place.id == "p1" && copies.last?.aiAllowed == false })
    answers.on = true
    #expect(await settles { copies.last?.aiAllowed == true })
    await session.switchPlace("p2")
    #expect(await settles { copies.last?.place.id == "p2" && copies.last?.token == "token-p2" })
    answers.on = false
    #expect(await settles { copies.last?.aiAllowed == false })
    await session.forget(placeIds: ["p2"])
    #expect(await settles { copies.last?.place.id == "p1" })
    let count = copies.count
    await session.retry()
    try await Task.sleep(for: .milliseconds(200))
    #expect(copies.count <= count + 1, "a reconnect on the same place, at most a learned route, is no news")
  }

  /// Writes that carry nothing the person says to an AI: settings, the chat order (`PUT /api/bots/order`), the phone's own
  /// registration, reading marks, and hurrying what is already on the place, and a secret, sealed for the place and never shown to an AI.
  static let quiet: Set<String> = [
    "PATCH /api/bots/:id", "PATCH /api/bots/:id/skills/:x", "PATCH /api/bots/:id/tasks/:x", "PATCH /api/config", "PATCH /api/groups/:id", "PATCH /api/routines/:id",
    "POST /api/bots", "POST /api/bots/:id/always-allow", "POST /api/bots/:id/active-branch", "POST /api/bots/:id/browser/action", "POST /api/bots/:id/computer/control", "POST /api/bots/:id/computer/join",
    "POST /api/bots/:id/interrupt", "POST /api/bots/:id/messages/:id/truncate", "POST /api/bots/:id/queue/:x", "POST /api/bots/:id/read", "POST /api/bots/:id/tasks",
    "POST /api/bots/:id/tasks/:x", "POST /api/bots/:id/secret-cards/:x/save",
    // a waiting card's Done, Skip and Continue (WaitDesk.take)
    "POST /api/bots/:id/\\(route)/:x/\\(verb)", "POST /api/bots/:id/connector-cards/:x/authorize", "POST /api/logins/1password", "POST /api/bots/:id/tasks/delete", "POST /api/cloud/wake", "POST /api/connectors/:x/authorize", "POST /api/dashboard/link", "POST /api/feedback",
    "POST /api/groups/:id/interrupt", "POST /api/groups/:id/queue/:x/steer", "POST /api/groups/:id/read", "POST /api/mobile/device", "POST /api/mobile/push/test",
    "POST /api/mobile/redeem", "POST /api/mobile/relay", "POST /api/notifications/:x/read", "POST /api/notifications/read-all", "POST /api/pair",
    "POST /api/threads/:id/messages/:id/file", "POST /api/threads/:id/messages/:id/reactions", "POST /api/tts/prepare", "POST /api/tts/speak", "POST /api/updates/apply",
    "POST /api/voice/local/speak",
    "PUT /api/bots/:id", "PUT /api/config", "PUT /api/mobile/activity", "PUT /api/mobile/presence", "PUT /api/mobile/push", "PUT /api/settings-sync/ui",
  ]

  /// Reads the app's own source: a write added later must be put on one side or the other here before this passes.
  @Test func `every write in the source is either guarded or known to carry nothing for an AI`() throws {
    let kit = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    let app = kit.deletingLastPathComponent().deletingLastPathComponent()
    var found: Set<String> = []
    for root in [kit.appending(path: "Sources")] + ["App/Sources", "Intents", "Widgets", "ShareExtension", "NotificationService", "Watch"].map({ app.appending(path: $0) }) {
      let files = try #require(FileManager.default.enumerator(at: root, includingPropertiesForKeys: nil))
      for case let file as URL in files where file.pathExtension == "swift" && !file.path().contains("/Account/") {
        let source = try String(contentsOf: file, encoding: .utf8)
          .replacing(/\\\(try pathId\([^()]*\)\)/, with: "ID")
        #expect(!(root != kit.appending(path: "Sources") && source.contains("APIClient(baseURL")), "\(file.lastPathComponent) makes a client of its own, past the gate")
        for match in source.matches(of: /"(POST|PUT|PATCH)", "(\/api\/[^"?]*)"/) { found.insert(Self.shape(String(match.1), String(match.2))) }
        // a path worked out on its own line just above its request
        for match in source.matches(of: /let path = "(\/api\/[^"?]*)"[^\n]*\n(?:[^\n]*\n){0,3}?[^\n]*"(POST|PUT|PATCH)"[^\n]*\bpath\b/) { found.insert(Self.shape(String(match.2), String(match.1))) }
      }
    }
    #expect(found.isSuperset(of: AIGate.routes), "guarded but not found in the source: \(AIGate.routes.subtracting(found).sorted())")
    let unknown = found.subtracting(AIGate.routes).subtracting([AIGate.answerRoute]).subtracting(Self.quiet)
    #expect(unknown.isEmpty, "say whether these carry the person's words to an AI: \(unknown.sorted())")
  }

  static func shape(_ method: String, _ path: String) -> String {
    AIGate.route(method, path).split(separator: "/", omittingEmptySubsequences: false).map { $0.contains("ID") ? ":x" : $0 }.joined(separator: "/")
  }
}
