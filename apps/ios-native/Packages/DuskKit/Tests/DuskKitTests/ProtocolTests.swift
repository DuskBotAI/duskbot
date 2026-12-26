import CryptoKit
import Foundation
import Testing
@testable import DuskKit

func message(_ object: JSONObject) -> WireMessage {
  try! WireMessage(raw: object)
}

func row(_ id: String, role: String = "bot", kind: String = "text", text: String? = "hi", parent: String? = nil, extra: JSONObject = [:]) -> WireMessage {
  var raw: JSONObject = ["id": .string(id), "role": .string(role), "kind": .string(kind), "at": .number(1)]
  if let text { raw["text"] = .string(text) }
  if let parent { raw["parentId"] = .string(parent) }
  raw.merge(extra) { $1 }
  return message(raw)
}

@Suite struct SSEParserTests {
  func events(_ text: String) -> [SSEEvent] {
    var parser = SSEParser()
    var lines = LineSplitter()
    return Array(text.utf8).compactMap { byte in lines.feed(byte).flatMap { parser.feed($0[...]) } }
  }

  @Test func `hello without id, framed events, keepalive comment`() {
    let text = "data: {\"kind\":\"hello\",\"cursor\":\"a:2\",\"resumed\":false}\n\n: keepalive\n\nid: a:3\ndata: {\"kind\":\"ping\"}\n\n"
    let parsed = events(text)
    #expect(parsed.count == 2)
    #expect(parsed[0].id == nil)
    #expect(parsed[1].id == "a:3")
    #expect(parsed[1].data == "{\"kind\":\"ping\"}")
  }

  @Test func `multi-line data joins with newline, CRLF stripped`() {
    let parsed = events("id: 7\r\ndata: one\r\ndata:two\r\n\r\n")
    #expect(parsed == [SSEEvent(id: "7", event: nil, data: "one\ntwo")])
  }

  @Test func `blank line without data dispatches nothing`() {
    #expect(events("id: 1\n\n").isEmpty)
  }
}

@Suite struct FrameTests {
  @Test func `decodes the fixture's frames`() throws {
    let hello = try ServerFrame.decode(Data(#"{"kind":"hello","cursor":"4c18c19b:2","resumed":false}"#.utf8))
    guard case .hello(let cursor, let resumed) = hello else { Issue.record("not hello"); return }
    #expect(cursor == "4c18c19b:2" && !resumed)

    let delta = try ServerFrame.decode(Data(#"{"kind":"runtime","event":{"eventId":"e","provider":"claudeAgent","threadId":"t1","turnId":"u1","createdAt":"2026-12-07T14:40:26.038Z","type":"content.delta","streamKind":"assistant_text","delta":"Hello from t"},"seq":16}"#.utf8))
    guard case .runtime(let event) = delta else { Issue.record("not runtime"); return }
    #expect(event.type == "content.delta" && event.delta == "Hello from t" && event.threadId == "t1")

    let msg = try ServerFrame.decode(Data(#"{"kind":"message","threadId":"t1","message":{"id":"m1","at":1796654426363,"parentId":"m0","role":"bot","kind":"text","text":"Hello","turnId":"u1"},"seq":22}"#.utf8))
    guard case .message(let threadId, let m) = msg else { Issue.record("not message"); return }
    #expect(threadId == "t1" && m.text == "Hello" && m.parentId == "m0" && m.at == 1796654426363)

    let other = try ServerFrame.decode(Data(#"{"kind":"config","x":1}"#.utf8))
    guard case .other(let kind, _) = other else { Issue.record("not other"); return }
    #expect(kind == "config")
  }

  @Test func `bot frame keeps unknown fields and drops the transcript copy`() throws {
    let frame = try ServerFrame.decode(Data(#"{"kind":"bot","bot":{"id":"b1","threadId":"t1","name":"Nova","color":"teal","unread":true,"section":"Work","busy":true,"tasks":[{"threadId":"t1","title":"A","createdAt":5}],"messages":[],"approvalMode":"full"}}"#.utf8))
    guard case .bot(let bot) = frame else { Issue.record("not bot"); return }
    #expect(bot.name == "Nova" && bot.section == "Work" && bot.busy && bot.tasks.count == 1)
    #expect(bot.raw["approvalMode"]?.stringValue == "full")
    #expect(bot.raw["messages"] == nil)
  }

  @Test func `send outcomes`() throws {
    let sent = try JSONDecoder().decode(SendOutcome.self, from: Data(#"{"ok":true,"threadId":"t","message":{"id":"m","role":"user","kind":"text","text":"hi","at":1,"sendId":"s"}}"#.utf8))
    guard case .sent(_, let m, false) = sent else { Issue.record("not sent"); return }
    #expect(m.sendId == "s")
    let queued = try JSONDecoder().decode(SendOutcome.self, from: Data(#"{"ok":true,"queued":true,"queueId":"q","threadId":"t"}"#.utf8))
    #expect(queued == .queued(threadId: "t", queueId: "q", reason: nil))
  }
}

@Suite struct CleartextTests {
  @Test(arguments: [("127.0.0.1", true), ("localhost", true), ("mac.local", true), ("box.tail1.ts.net", true), ("[::1]", true),
                    ("dusk.bot", false), ("evil.local.com", false), ("a..local", false)])
  func `cleartext rule`(host: String, allowed: Bool) {
    #expect(cleartextAllowed(host: host) == allowed)
  }

  @Test func `client refuses plain http to a public host`() {
    #expect(throws: DuskError.self) { try APIClient(baseURL: URL(string: "http://dusk.bot")!, token: "x") }
    #expect(throws: Never.self) { try APIClient(baseURL: URL(string: "http://127.0.0.1:8799")!, token: "x") }
  }

  @Test func `requests carry the bearer and no Origin`() throws {
    let client = try APIClient(baseURL: URL(string: "http://127.0.0.1:1")!, token: "dusk_sess_abc")
    let request = try client.urlRequest(APIRequest("GET", "/api/bots", query: [URLQueryItem(name: "messages", value: "0")], background: true))
    #expect(request.url?.absoluteString == "http://127.0.0.1:1/api/bots?messages=0")
    #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer dusk_sess_abc")
    #expect(request.value(forHTTPHeaderField: "Origin") == nil)
    #expect(request.value(forHTTPHeaderField: "x-dusk-background") == "1")
  }
}

@Suite struct PairingLinkTests {
  static let payload: JSONObject = [
    "v": .number(2),
    "workspace": .object(["name": .string("MacBook-Pro"), "environmentId": .string("env-1"), "kind": .string("server")]),
    "grant": .object(["id": .string("g1"), "secret": .string("omb_pair_x"), "expiresAt": .number(1_000_600_000), "issuedAt": .number(1_000_000_000)]),
    "via": .array([
      .object(["kind": .string("companion"), "url": .string("http://127.0.0.1:21815"), "net": .string("lan"), "priority": .number(30)]),
      .object(["kind": .string("https"), "url": .string("https://d0123456789abcdef0123.dusk.bot")]),
      .object(["kind": .string("https"), "url": .string("https://x.example/with/path")]),
      .object(["kind": .string("companion"), "url": .string("http://example.com"), "net": .string("lan"), "priority": .number(1)]),
    ]),
  ]

  static var encoded: String { try! JSONEncoder().encode(payload).base64URLEncoded }

  @Test func `deep link and universal link parse to the same payload, bad routes dropped`() throws {
    guard case .pairing(let deep) = try PairingLink.parse("duskbot://pair?m=\(Self.encoded)") else { Issue.record("deep"); return }
    guard case .pairing(let universal) = try PairingLink.parse("https://dusk.bot/m/pair#m=\(Self.encoded)&c=ABCD1234EFGH&a=QWERTYUI&ae=a%40b.c") else { Issue.record("universal"); return }
    #expect(deep.grant == universal.grant)
    #expect(deep.via.count == 2)
    #expect(deep.via.first == .companion(url: URL(string: "http://127.0.0.1:21815")!, net: "lan", priority: 30))
    #expect(universal.signInCode == "QWERTYUI")
  }

  @Test func `typed codes, sign-in codes, store links, open links`() throws {
    #expect(try PairingLink.parse("abcd-1234-efgh") == .typedCode("ABCD1234EFGH"))
    #expect(try PairingLink.parse("QWER TYUI") == .signIn(code: "QWERTYUI", email: nil, service: nil))
    #expect(try PairingLink.parse("https://apps.apple.com/app/id1") == .storeLink)
    guard case .open(let target) = try PairingLink.parse("https://dusk.bot/m/open?bot=b1&thread=t1&view=chat") else { Issue.record("open"); return }
    #expect(target.botId == "b1" && target.threadId == "t1" && target.view == "chat")
    #expect(throws: DuskError.self) { try PairingLink.parse("hello there") }
    #expect(throws: DuskError.self) { try PairingLink.parse("duskbot://pair?m=bm90IGpzb24") }
  }

  @Test func `grant expiry is timed from first sight when issuedAt is known`() throws {
    let payload = try #require(PairingPayload(raw: Self.payload))
    let seen = Date(timeIntervalSince1970: 5_000)
    #expect(!payload.isExpired(now: seen.addingTimeInterval(599), firstSeen: seen))
    #expect(payload.isExpired(now: seen.addingTimeInterval(600), firstSeen: seen))
  }

  @Test func `typed code lookup opens the link service seal`() throws {
    let code = "ABCD-1234-EFGH"
    let (lookupId, key) = PairingLink.codeKeys(code)
    #expect(lookupId.count == 32)
    let plain = try JSONEncoder().encode(Self.payload)
    let box = try AES.GCM.seal(plain, using: key, authenticating: Data(lookupId.utf8))
    let sealed = (Data(box.nonce) + box.ciphertext + box.tag).base64URLEncoded
    let opened = try PairingLink.openLookup(sealed: sealed, code: "abcd1234efgh")
    #expect(opened.grant.id == "g1")
    #expect(throws: DuskError.self) { try PairingLink.openLookup(sealed: sealed, code: "ZZZZ1234EFGH") }
  }

  @Test func `redeem errors map like pair.ts`() {
    func final(_ e: DuskError) -> DuskError? { if case .final(let x) = Pairing.outcome(e) { return x }; return nil }
    #expect(final(.http(status: 410, code: "expired", message: nil)) == .pairing(.expired))
    #expect(final(.http(status: 403, code: "sign_in_instead", message: nil)) == .pairing(.signInInstead))
    #expect(final(.http(status: 409, code: nil, message: nil)) == .pairing(.alreadyUsed))
    #expect(final(.http(status: 503, code: nil, message: nil)) == nil)
  }
}

@Suite struct RouteTests {
  @Test func `companions first when a relay exists, last working route jumps ahead`() {
    let https = MobileTransport.https(url: URL(string: "https://a.example")!)
    let lan = MobileTransport.companion(url: URL(string: "http://10.0.0.2:7")!, net: "lan", priority: 1)
    let relay = MobileTransport.relay(base: URL(string: "https://link.dusk.bot")!, channel: "abcdefghij", token: "t", key: String(repeating: "a", count: 43))
    #expect(routeOrder([https, relay, lan], last: nil) == [lan, https, relay])
    #expect(routeOrder([https, lan], last: nil) == [https, lan])
    #expect(routeOrder([https, lan], last: lan.key) == [lan, https])
  }

  @Test func `race takes the first success and stops on a final answer`() async throws {
    let won = try await raceRoutes([1, 2, 3], headStart: { _ in .milliseconds(10) }) { n -> RouteOutcome<Int> in
      n == 1 ? .failed(.network(code: 0, description: "")) : .ok(n * 10)
    }
    #expect(won.value == 20)
    await #expect(throws: DuskError.unauthorized) {
      try await raceRoutes([1, 2], headStart: { _ in .seconds(5) }) { n -> RouteOutcome<Int> in
        n == 1 ? .final(.unauthorized) : .ok(1)
      }
    }
  }
}

@Suite(.serialized) struct SendBodyTests {
  @Test func `a spoken message carries voiceCall callId and survives the outbox`() async throws {
    let host = "send-body.test"
    StubProtocol.reset(host: host, [
      "POST /api/bots/b1/messages": (200, #"{"ok":true,"threadId":"t1","message":{"id":"m","role":"user","kind":"text","text":"hi","at":1,"sendId":"s"}}"#),
    ])
    let client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    let message = OutgoingMessage(text: "hi", threadId: "t1", sendId: "send-0123456789abcdef", voiceCall: VoiceCallRef(callId: "call-1234abcd"))
    _ = try await client.send(botId: "b1", message)
    let body = try #require(StubProtocol.seen(host: host).last?.body)
    #expect(body == .object(["text": .string("hi"), "threadId": .string("t1"), "sendId": .string("send-0123456789abcdef"),
                             "voiceCall": .object(["callId": .string("call-1234abcd")])]))

    let held = try JSONDecoder().decode(OutboxEntry.self, from: JSONEncoder().encode(OutboxEntry(botId: "b1", message: message)))
    #expect(held.message.voiceCall == VoiceCallRef(callId: "call-1234abcd"))
    let legacy = try JSONDecoder().decode(OutboxEntry.self, from: Data(#"{"kind":"bot","ownerId":"b1","threadId":"t1","sendId":"s0123456789abcdef","text":"x","at":1,"tries":0}"#.utf8))
    #expect(legacy.message.voiceCall == nil)
  }
}
