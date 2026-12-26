import CryptoKit
import Foundation
import Testing
@testable import DuskKit

/// Every row a place can send shows something, and the steps a bot waits on the person for can be done on the phone.
@MainActor
@Suite(.serialized) struct WaitCardTests {
  static let host = "wait.test"
  static let repo = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../../../..").standardizedFileURL

  func row(_ kind: String, _ fields: String = "", role: String = "bot") throws -> WireMessage {
    try JSONDecoder().decode(WireMessage.self, from: Data(#"{"id":"m1","role":"\#(role)","kind":"\#(kind)","at":5\#(fields.isEmpty ? "" : ",")\#(fields)}"#.utf8))
  }

  func card(_ kind: String, _ fields: String) throws -> WaitCard { try #require(WaitCard(try row(kind, fields), botName: "Nova")) }

  static func secret(_ extra: String = "") -> String {
    #""secret":{"target":"customSecret","label":"Printer password","description":"d","reason":"To print the agenda","placeholder":"","helpUrl":"","requestKey":"k1"\#(extra)}"#
  }

  func source(_ path: String) throws -> String { try String(contentsOf: Self.repo.appending(path: path), encoding: .utf8) }

  // MARK: nothing is dropped

  /// Reads the server's own list, so a kind added there fails here until the phone says what it draws.
  @Test func `the phone knows every kind of row the server can send`() throws {
    let wire = try source("shared/wire.ts")
    let union = try #require(wire.firstMatch(of: /\n  kind: ("text" \| [^;]+);/))
    let kinds = Set(union.1.matches(of: /"([^"]+)"/).map { String($0.1) })
    #expect(kinds.count > 10)
    #expect(kinds == Set(ChatRowKind.allCases.map(\.rawValue)))
  }

  /// What each kind carries when it means something, with no words beside it.
  static let samples: [ChatRowKind: String] = [
    .text: #""document":{"title":"Budget"}"#,
    .options: #""card":{"title":"Pick a plan for Friday","subtitle":"","options":["A"]}"#,
    .connector: #""connector":{"slug":"gmail","label":"Gmail","description":"","status":"required","resumeKey":"r"}"#,
    .secret: WaitCardTests.secret(),
    .signin: #""signIn":{"url":"https://github.com/login","site":"github.com","place":"browser"}"#,
    .routineRun: #""routineRun":{"runId":"r","routineId":"r","routineName":"Morning brief","status":"failed"}"#,
    .goalRun: #""goalRun":{"runId":"r","goal":"Ship it","status":"needs-input"}"#,
    .call: #""call":{"callId":"c","seconds":130}"#,
    .widget: #""widget":{"v":1,"root":{"type":"Card","title":"Trip options"}}"#,
    .app: #""app":{"v":1,"title":"Mortgage calculator"}"#,
  ]
  /// Work and upkeep, which the chat never shows as rows of their own.
  static let quiet: Set<ChatRowKind> = [.activity, .screen, .digest, .compaction]

  @Test func `every kind of card draws something, even without words`() throws {
    for kind in ChatRowKind.allCases where !Self.quiet.contains(kind) {
      let message = try row(kind.rawValue, try #require(Self.samples[kind], "say what a \(kind.rawValue) row looks like"))
      #expect(!ChatRowFilter.isHidden(message, botId: "b1"), "\(kind.rawValue)")
      let shape = ChatRowShape.of(message, botName: "Nova", text: "")
      #expect(shape != .none, "\(kind.rawValue) draws nothing")
      if case .standIn(let standIn) = shape { #expect(!standIn.title.isEmpty && !standIn.sentence.isEmpty) }
    }
    guard case .standIn = ChatRowShape.of(try row("hologram"), botName: "Nova", text: "") else { Issue.record("a kind of the future draws nothing"); return }
  }

  @Test func `a card asked without a type still takes an answer`() throws {
    let card = try #require(AskCard(try row("options", #""card":{"title":"Claude reached its limit","subtitle":"","options":["Use Codex","Not now"],"requestId":"r1","quotaSwitch":{"engines":[]}}"#), botName: "Nova"))
    guard case .questions(let questions) = card.ask else { Issue.record("not a question"); return }
    #expect(card.isWaiting && questions[0].options.map(\.label) == ["Use Codex", "Not now"])
  }

  @Test func `every credential the server can ask for has a place to go`() throws {
    let list = try source("shared/credential-request.ts")
    let block = try #require(list.firstMatch(of: /export const CREDENTIAL_TARGETS = \{([\s\S]*?)\n\}/))
    let targets = Set(block.1.matches(of: /\n  (\w+): \{/).map { String($0.1) })
    #expect(targets.count > 10)
    #expect(targets == Set(WaitCard.Secret.settings.keys).union(["onePasswordToken"]))
    for (target, path) in WaitCard.Secret.settings {
      let body = path[1] == "key" && target == "anthropicApiKey" ? "\(path[0]): { \(path[1]): value, everyClaudeBot: false }" : "\(path[0]): { \(path[1]): value }"
      #expect(list.contains("case \"\(target)\":") && list.contains(body), "\(target)")
    }
  }

  // MARK: what a card says

  @Test func `a waiting step holds the chat, and leaves one line once done`() throws {
    #expect(ChatRowShape.waits(try row("secret", Self.secret())))
    let endings: [(String, String, String?)] = [
      ("secret", Self.secret(#","provided":true,"kept":"vault""#), "Saved · Printer password"),
      ("secret", Self.secret(#","provided":true,"kept":"once""#), "Used once · Printer password"),
      ("secret", Self.secret(#","dismissed":true"#), "Cancelled · Printer password"),
      ("secret", Self.secret(#","superseded":true"#), "Replaced by a newer request · Printer password"),
      ("secret", Self.secret(#","stopped":true"#), "Stopped · Printer password"),
      ("signin", #""signIn":{"site":"github.com","place":"browser","done":true}"#, "Signed in to github.com"),
      ("signin", #""signIn":{"site":"github.com","place":"browser","cancelled":true}"#, "Skipped · Sign in to github.com"),
      ("signin", #""signIn":{"site":"github.com","place":"browser","answeredInChat":true}"#, "You answered in the chat · Sign in to github.com"),
      ("signin", #""signIn":{"site":"x.com","place":"browser","check":true,"done":true}"#, "Human check on x.com cleared"),
      ("connector", #""connector":{"slug":"gmail","label":"Gmail","status":"connected","resumed":true}"#, "Connected · Gmail"),
      ("connector", #""connector":{"slug":"gmail","label":"Gmail","status":"connected"}"#, nil),
    ]
    for (kind, fields, ending) in endings { #expect(try card(kind, fields).ending == ending, "\(fields)") }
    #expect(try card("secret", Self.secret(#","provided":true,"error":"boom""#)).stuck != nil)
    #expect(ChatRowShape.of(try row("connector", #""connector":{"slug":"gmail","label":"Gmail","status":"required","dismissed":true}"#), botName: "Nova", text: "Connect Gmail") == .none)
    guard case .signIn(let browser) = try card("signin", #""signIn":{"site":"a.b","place":"browser"}"#).step,
          case .signIn(let desk) = try card("signin", #""signIn":{"site":"a.b","place":"vm"}"#).step else { Issue.record("not sign-ins"); return }
    #expect(browser.opensHere && !desk.opensHere && desk.sentence.contains("on your computer"))
  }

  // MARK: secrets

  /// A place's keys: a sealing key signed by its identity, and the private half that opens what the phone sends.
  struct Place {
    let sealing = P256.KeyAgreement.PrivateKey()
    let identity = P256.Signing.PrivateKey()
    let keyId = "abcdefghijklmnopqrstuv"

    static func xy(_ raw: Data) -> (String, String) { (Data(raw.prefix(32)).base64URLEncoded, Data(raw.suffix(32)).base64URLEncoded) }

    func offer(signedBy signer: P256.Signing.PrivateKey? = nil) throws -> String {
      let (x, y) = Self.xy(sealing.publicKey.rawRepresentation), (ix, iy) = Self.xy(identity.publicKey.rawRepresentation)
      let signed = try (signer ?? identity).signature(for: Data("openmausbot-seal-key-v1\n\(ix).\(iy)\n\(keyId)\n\(x)\n\(y)".utf8)).rawRepresentation.base64URLEncoded
      return #"{"sealKey":{"version":1,"keyId":"\#(keyId)","x":"\#(x)","y":"\#(y)","identity":"\#(ix).\#(iy)","signature":"\#(signed)"}}"#
    }

    func open(_ sealed: JSONValue?, info: String, bound: String) throws -> String {
      var recipient = try HPKE.Recipient(privateKey: sealing, ciphersuite: .P256_SHA256_AES_GCM_256, info: Data(info.utf8),
                                         encapsulatedKey: try #require(Data(base64URL: sealed?["encapsulatedKey"]?.stringValue ?? "")))
      return String(decoding: try recipient.open(try #require(Data(base64URL: sealed?["ciphertext"]?.stringValue ?? "")), authenticating: Data(bound.utf8)), as: UTF8.self)
    }
  }

  func client() throws -> APIClient { try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session()) }

  @Test func `a secret leaves only sealed for its card, and stays nowhere on the phone`() async throws {
    let place = Place(), path = "/api/bots/b1/secret-cards/m1/save"
    StubProtocol.reset(host: Self.host, ["POST \(path)": (200, try place.offer())])
    let desk = WaitDesk()
    var typed = WaitDesk.Typed()
    typed.value = "hunter2-never-seen"
    #expect(await desk.submit(try card("secret", Self.secret()), typed, client: try client(), botId: "b1", threadId: "t1"))
    let seen = StubProtocol.seen(host: Self.host)
    #expect(seen.map(\.url.path) == [path, path])
    #expect(!seen.contains { "\($0)".contains("hunter2") } && !"\(desk.states)".contains("hunter2"))
    let sent = try #require(seen.last?.body)
    #expect(sent["remember"] == .bool(true) && sent["value"] == nil)
    #expect(try place.open(sent["sealed"], info: "dusk bot card secret v1", bound: "openmausbot-card-secret-v1\n\(place.keyId)\nb1\nt1\nm1\nk1\nsave") == "hunter2-never-seen")
    // taken once: a second tap sends nothing more
    #expect(await !desk.submit(try card("secret", Self.secret()), typed, client: try client(), botId: "b1", threadId: "t1"))
    #expect(StubProtocol.seen(host: Self.host).count == 2)
  }

  @Test func `a key nobody trusted signed gets nothing`() async throws {
    let place = Place()
    StubProtocol.reset(host: Self.host, ["POST /api/bots/b1/secret-cards/m1/save": (200, try place.offer(signedBy: P256.Signing.PrivateKey()))])
    let desk = WaitDesk()
    var typed = WaitDesk.Typed()
    typed.value = "hunter2"
    #expect(await !desk.submit(try card("secret", Self.secret()), typed, client: try client(), botId: "b1", threadId: "t1"))
    #expect(desk.states["m1"] == .failed(WaitDesk.untrusted) && StubProtocol.seen(host: Self.host).count == 1)
  }

  @Test func `a mailbox whose server is unknown points to the computer, where its name can be typed`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/bots/b1/secret-cards/m1/save": (400, #"{"error":"We couldn't find your mail server. Type its name, which your mail provider's help pages list.","needsServer":true}"#)])
    let ask = try card("secret", #""secret":{"target":"customSecret","label":"Mailbox","description":"d","placeholder":"","helpUrl":"","delivery":"email","address":"me@shop.example","requestKey":"k"}"#)
    let desk = WaitDesk()
    var typed = WaitDesk.Typed()
    typed.value = "p"
    #expect(await !desk.submit(ask, typed, client: try client(), botId: "b1", threadId: "t1"))
    #expect(desk.states["m1"] == .failed(WaitDesk.mailServerUnknown))
  }

  @Test func `a provider key goes sealed into the place's settings, then the bot goes on`() async throws {
    let place = Place()
    StubProtocol.reset(host: Self.host, ["GET /api/seal-key": (200, try place.offer()), "PUT /api/config": (200, "{}"), "POST /api/bots/b1/secret-cards/m1/provided": (200, "{}")])
    var typed = WaitDesk.Typed()
    typed.value = " sk-ant-1 "
    let ask = try card("secret", #""secret":{"target":"anthropicApiKey","label":"Anthropic API key","description":"d","placeholder":"","helpUrl":"","requestKey":"k"}"#)
    #expect(await WaitDesk().submit(ask, typed, client: try client(), botId: "b1", threadId: "t1"))
    let seen = StubProtocol.seen(host: Self.host)
    #expect(seen.map(\.url.path) == ["/api/seal-key", "/api/config", "/api/bots/b1/secret-cards/m1/provided"])
    let sent = try #require(seen[1].body)
    #expect(sent["anthropic"] == .object(["everyClaudeBot": .bool(false)]) && sent["sealedPaths"] == .array([.string("anthropic.key")]))
    #expect(try place.open(sent["sealed"], info: "dusk bot sealed value v1", bound: #"["openmausbot-sealed-value-v1","\#(place.keyId)","config",["anthropic.key"]]"#) == #"{"values":{"anthropic.key":"sk-ant-1"}}"#)
  }

  // MARK: steps

  @Test func `Done, Skip and Connect go to their card's own route, and a failure can be tried again`() async throws {
    let signIn = try card("signin", #""signIn":{"site":"github.com","place":"browser"}"#), app = try card("connector", #""connector":{"slug":"gmail","label":"Gmail","status":"required"}"#)
    StubProtocol.reset(host: Self.host, ["POST /api/bots/b1/sign-in-cards/m1/done": (503, "{}"), "POST /api/bots/b1/connector-cards/m1/dismiss": (200, "{}"),
                                         "POST /api/bots/b1/connector-cards/m1/authorize": (200, #"{"url":"https://auth.example/go"}"#)])
    let desk = WaitDesk()
    await desk.take(.done, signIn, client: try client(), botId: "b1", threadId: "t1")
    #expect(desk.states["m1"] == .failed(WaitDesk.stepFailed) && !desk.isBusy("m1"))
    StubProtocol.set(host: Self.host, "POST /api/bots/b1/sign-in-cards/m1/done", (200, "{}"))
    await desk.take(.done, signIn, client: try client(), botId: "b1", threadId: "t1")
    #expect(desk.states["m1"] == .sent)

    let apps = WaitDesk()
    #expect(await apps.connect(app, alias: "work", client: try client(), botId: "b1", threadId: "t1") == URL(string: "https://auth.example/go"))
    #expect(StubProtocol.seen(host: Self.host).last?.body?["alias"] == .string("work") && !apps.isBusy("m1"))
    StubProtocol.set(host: Self.host, "POST /api/bots/b1/connector-cards/m1/authorize", (200, #"{"url":"javascript:alert(1)"}"#))
    #expect(await apps.connect(app, alias: nil, client: try client(), botId: "b1", threadId: "t1") == nil)
    await apps.take(.skip, app, client: try client(), botId: "b1", threadId: "t1")
    #expect(StubProtocol.seen(host: Self.host).last?.url.path == "/api/bots/b1/connector-cards/m1/dismiss")
  }
}
