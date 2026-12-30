import Foundation
import Testing
@testable import DuskKit

@Suite struct StatusWordsTests {
  @Test(arguments: [
    ("pnpm test", StatusWords.CommandKind.tests), ("npx vitest run", .tests), ("swift test --filter X", .tests), ("app.test.ts", .tests),
    ("npm install", .install), ("pip install requests", .install), ("pnpm", .install),
    ("pnpm run lint", .check), ("tsc --noEmit", .check), ("cargo clippy", .check),
    ("pnpm build", .build), ("xcodebuild -scheme App", .build), ("make", .build),
    ("pnpm dev", .start), ("vite", .start),
    ("git status", .git), ("gh pr view", .git),
    ("ls src", .files), ("rg TODO", .files),
  ])
  func `commands read by kind`(target: String, kind: StatusWords.CommandKind) {
    #expect(StatusWords.commandKind(target) == kind)
  }

  @Test func `names that could hold a secret are never said`() {
    #expect(StatusWords.sayableName("App.swift") == "App.swift")
    #expect(StatusWords.sayableName(".env.local") == nil)
    #expect(StatusWords.sayableName("id_ed25519") == nil)
    #expect(StatusWords.sayableName("server.pem") == nil)
    #expect(StatusWords.sayableName("my-token.json") == nil)
    #expect(StatusWords.sayableName("src/App.swift") == nil)
    #expect(StatusWords.sayableName("sk_" + "live_abcdefghijklmnopqrstuvwxyz") == nil)
    #expect(StatusWords.sayableName("deadbeefdeadbeef00") == nil)
    #expect(StatusWords.sayableName(String(repeating: "a", count: 33)) == nil)
    #expect(StatusWords.sayableSite("www.IKEA.com") == "ikea.com")
    #expect(StatusWords.sayableSite("localhost") == nil)
  }

  @Test func `command words`() {
    #expect(StatusWords.commandWords("pnpm test") == "Running tests")
    #expect(StatusWords.commandWords("python3 scrape.py") == "Running python3")
    #expect(StatusWords.commandWords("curl example.com/x") == nil)
    #expect(StatusWords.commandWords("curl example.com") == "Reading example.com")
    #expect(StatusWords.commandWords("./run --token abcdefghijklmnopqrstuvwxyz0123") == nil)
  }

  @Test func `a step says what it is, a browser step says the browser once`() {
    #expect(StatusWords.stepWords(TurnProgress(activity: "edit", file: "App.swift")) == "Editing App.swift")
    #expect(StatusWords.stepWords(TurnProgress(activity: "write", file: ".env")) == nil)
    #expect(StatusWords.stepWords(TurnProgress(activity: "web")) == "Searching the web")
    #expect(StatusWords.stepWords(TurnProgress(activity: "fetch", itemId: "3", target: "news.ycombinator.com"),
                                  calls: [TurnProgress(activity: "fetch", itemId: "1"), TurnProgress(activity: "fetch", itemId: "2")]) == "Reading 3 pages")
    #expect(StatusWords.stepWords(TurnProgress(activity: "fetch", tool: "mcp__playwright__browser_navigate", itemId: "1", target: "ikea.com")) == "Opening ikea.com")
    #expect(StatusWords.stepWords(TurnProgress(activity: "tool", tool: "mcp__playwright__browser_click", itemId: "2")) == "Opening the browser")
    #expect(StatusWords.stepWords(TurnProgress(activity: "tool", tool: "mcp__playwright__browser_click", itemId: "2"),
                                  calls: [TurnProgress(activity: "tool", tool: "mcp__playwright__browser_navigate", itemId: "1")]) == nil)
  }

  @Test func `the working line prefers the bot's words, then the step, then its kind`() {
    #expect(StatusWords.line(for: nil) == nil)
    #expect(StatusWords.line(for: TurnLive(turnId: "t", ended: true)) == nil)
    #expect(StatusWords.line(for: TurnLive(turnId: "t"))?.text == "Thinking")
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .reply)) == .init(text: "Writing", mood: .replying, specific: false))
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .step(TurnProgress(activity: "command", target: "pnpm test"))))
      == .init(text: "Running tests", mood: .running, specific: true))
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .step(TurnProgress(activity: "write", file: "secret.txt"))))
      == .init(text: "Saving", mood: .writing, specific: false))
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .step(TurnProgress(activity: "write", file: "credentials.swift"))))?.text == "Writing code")
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .step(TurnProgress(activity: "tool", tool: "mcp__dusk__remember")))) == .init(text: "Remembering", mood: .thinking, specific: false))
    #expect(StatusWords.line(for: TurnLive(turnId: "t", status: .step(TurnProgress(activity: "edit")), label: "Fixing the login bug"))?.text == "Fixing the login bug")
  }
}

@Suite struct OutboxAndRoutesTests {
  func store() throws -> PlaceStore {
    PlaceStore(defaults: try #require(UserDefaults(suiteName: "duskkit-outbox-\(UUID().uuidString)")), secrets: MemorySecretStore())
  }

  @Test func `held sends survive, release once, and age out after a day`() throws {
    let places = try store()
    let outbox = Outbox(store: places, placeId: "p1")
    let message = OutgoingMessage(text: "hello", threadId: "t1", sendId: "send-000000000000001")
    outbox.hold(OutboxEntry(botId: "b1", message: message))
    outbox.hold(OutboxEntry(botId: "b1", message: message))
    #expect(Outbox(store: places, placeId: "p1").entries().count == 1)
    #expect(outbox.noteTry(message.sendId) == 1)
    #expect(outbox.entries().first?.message == message)
    outbox.release(message.sendId)
    #expect(outbox.entries().isEmpty)
    var old = OutboxEntry(botId: "b1", message: OutgoingMessage(text: "old", threadId: "t1", sendId: "send-000000000000002"), at: Date(timeIntervalSinceNow: -25 * 3600))
    old.tries = 0
    outbox.hold(old)
    #expect(outbox.entries().isEmpty)
  }

  @Test func `learned routes replace https and companions, keep the relay and the route in use`() throws {
    let key = String(repeating: "k", count: 43)
    let relay = MobileTransport.relay(base: URL(string: "https://link.dusk.bot")!, channel: "abcdefghij", token: "t", key: key)
    let oldHttps = MobileTransport.https(url: URL(string: "https://old.example.com")!)
    let lan = MobileTransport.companion(url: URL(string: "http://192.168.1.2:8800")!, net: "lan", priority: 30)
    let saved = [oldHttps, lan, relay]
    let merged = Connector.mergedRoutes(saved: saved, https: [.object(["kind": .string("https"), "url": .string("https://new.example.com")])], companion: nil, working: oldHttps)
    #expect(merged == [oldHttps, .https(url: URL(string: "https://new.example.com")!), relay, lan])
    let same = Connector.mergedRoutes(saved: [oldHttps], https: [.object(["kind": .string("https"), "url": .string("https://old.example.com")])], companion: [], working: oldHttps)
    #expect(same == nil)
    let refused = Connector.mergedRoutes(saved: [oldHttps], https: [.object(["kind": .string("https"), "url": .string("http://plain.example.com")])], companion: [], working: nil)
    #expect(refused == [])
  }

  @Test func `a place's late relay channel is walked as a route`() {
    let place = PlaceRecord(id: "p", environmentId: "e", label: "l", transport: "https", via: [.https(url: URL(string: "https://a.example.com")!)],
                            relay: RelayRoute(base: "https://link.dusk.bot", channel: "abcdefghij", agentPub: String(repeating: "a", count: 43)), scopes: [], addedAt: 0, lastUsedAt: 0)
    #expect(Connector.routes(of: place).map(\.kind) == ["https", "relay"])
    var noKey = place
    noKey.relay?.agentPub = nil
    #expect(Connector.routes(of: noKey).map(\.kind) == ["https"])
  }
}
