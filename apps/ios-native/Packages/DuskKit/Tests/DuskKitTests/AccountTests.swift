import Foundation
import Synchronization
import Testing
@testable import DuskKit

/// Answers requests from a table and records what was asked, for request-shape tests without a network.
final class StubProtocol: URLProtocol, @unchecked Sendable {
  struct Seen: Sendable {
    var method: String
    var url: URL
    var headers: [String: String]
    var body: JSONValue?
  }

  static let routes = Mutex<[String: (Int, String)]>([:])
  static let seen = Mutex<[Seen]>([])
  static let delays = Mutex<[String: Duration]>([:])

  /// Replaces one host's answers and forgets what it was asked; other hosts (suites running beside) are left alone.
  static func reset(host: String, _ table: [String: (Int, String)]) {
    routes.withLock { routes in
      routes = routes.filter { !$0.key.hasPrefix(host + " ") }
      for (key, value) in table { routes[host + " " + key] = value }
    }
    delays.withLock { delays in delays = delays.filter { !$0.key.hasPrefix(host + " ") } }
    seen.withLock { $0.removeAll { $0.url.host() == host } }
  }

  static func set(host: String, _ key: String, _ value: (Int, String)) {
    routes.withLock { $0[host + " " + key] = value }
  }

  /// Holds one route's answer back, so a test can act while the request is out.
  static func delay(host: String, _ key: String, _ wait: Duration) {
    delays.withLock { $0[host + " " + key] = wait }
  }

  static func seen(host: String) -> [Seen] {
    seen.withLock { $0.filter { $0.url.host() == host } }
  }

  static func session() -> URLSession {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.protocolClasses = [StubProtocol.self]
    return URLSession(configuration: configuration)
  }

  override class func canInit(with request: URLRequest) -> Bool { true }
  override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

  override func startLoading() {
    var body: Data?
    if let stream = request.httpBodyStream {
      stream.open()
      var data = Data()
      var buffer = [UInt8](repeating: 0, count: 4096)
      while stream.hasBytesAvailable {
        let read = stream.read(&buffer, maxLength: buffer.count)
        if read <= 0 { break }
        data.append(buffer, count: read)
      }
      stream.close()
      body = data
    } else {
      body = request.httpBody
    }
    let url = request.url!
    Self.seen.withLock {
      $0.append(Seen(method: request.httpMethod ?? "GET", url: url, headers: request.allHTTPHeaderFields ?? [:],
                     body: body.flatMap { try? JSONDecoder().decode(JSONValue.self, from: $0) }))
    }
    let key = "\(url.host() ?? "") \(request.httpMethod ?? "GET") \(url.path)"
    let bearer = request.value(forHTTPHeaderField: "Authorization").map { key + " " + $0 }
    let before = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "before" }?.value
    let paged = before.map { "\(key)?before=\($0)" }
    let (status, text) = Self.routes.withLock { routes in paged.flatMap { routes[$0] } ?? bearer.flatMap { routes[$0] } ?? routes[key] } ?? (404, "{\"error\":\"not_found\"}")
    if let wait = Self.delays.withLock({ $0[key] }) {
      let seconds = Double(wait.components.seconds) + Double(wait.components.attoseconds) / 1e18
      DispatchQueue.global().asyncAfter(deadline: .now() + seconds) { self.answer(url: url, status: status, text: text) }
      return
    }
    answer(url: url, status: status, text: text)
  }

  private func answer(url: URL, status: Int, text: String) {
    let stream = status == 299
    let response = HTTPURLResponse(url: url, statusCode: stream ? 200 : status, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": stream ? "text/event-stream" : "application/json"])!
    client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
    client?.urlProtocol(self, didLoad: Data(text.utf8))
    // status 299 in the table: an event stream that stays open after its first bytes
    if !stream { client?.urlProtocolDidFinishLoading(self) }
  }

  override func stopLoading() {}
}

let futureMs = Int64(Date().timeIntervalSince1970 * 1000) + 3_600_000
let token43 = String(repeating: "A", count: 43)
let grantJSON = """
{"cloudContractVersion":1,"accessToken":"omc_\(token43)","expiresAt":\(futureMs),"device":{"id":"dev1"},"account":{"id":"acc1","email":"a@b.co","name":" Sid ","avatarUrl":"https://img.example/a.png","avatar":"g:seed"}}
"""

@Suite(.serialized) struct AccountTests {
  let secrets = MemorySecretStore()
  let client: AccountClient

  init() {
    client = AccountClient(service: .preview, device: AccountDevice(name: "Sid's iPhone", appVersion: "1.6.0"), secrets: secrets, session: StubProtocol.session())
  }

  func last() throws -> StubProtocol.Seen { try #require(StubProtocol.seen(host: "preview.dusk.bot").last) }

  @Test func `email code start and verify send the documented bodies and store the grant`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", [
      "POST /api/cloud/app/sign-in/start": (200, "{\"cloudContractVersion\":1,\"attempt\":\"\(token43)\",\"expiresIn\":600,\"resendAfter\":30,\"signupOpen\":true}"),
      "POST /api/cloud/app/sign-in/verify": (200, grantJSON),
    ])
    let started = try await client.emailStart("  A@B.co ")
    #expect(started.email == "a@b.co")
    var request = try last()
    #expect(request.url.absoluteString == "https://preview.dusk.bot/api/cloud/app/sign-in/start")
    #expect(request.headers["Content-Type"] == "application/json" && request.headers["Accept"] == "application/json")
    #expect(request.headers["Authorization"] == nil)
    #expect(request.body == .object(["email": .string("a@b.co"), "deviceName": .string("Sid's iPhone"), "platform": .string("ios"), "appVersion": .string("1.6.0")]))

    let grant = try await client.emailVerify("1234-5678")
    request = try last()
    #expect(request.body == .object(["attempt": .string(token43), "code": .string("12345678")]))
    #expect(grant.token == "omc_\(token43)")
    #expect(grant.account.name == "Sid")
    #expect(grant.origin == "https://preview.dusk.bot")
    #expect(client.account?.id == "acc1")
    let stored = try #require(try secrets.read("dusk.account"))
    #expect(try JSONDecoder().decode(AccountGrant.self, from: stored) == grant)
  }

  @Test func `a wrong email code counts down, five end the attempt`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", [
      "POST /api/cloud/app/sign-in/start": (200, "{\"cloudContractVersion\":1,\"attempt\":\"\(token43)\",\"expiresIn\":600}"),
      "POST /api/cloud/app/sign-in/verify": (400, "{\"error\":\"invalid_code\"}"),
    ])
    _ = try await client.emailStart("a@b.co")
    for left in [4, 3, 2, 1] {
      await #expect(throws: AccountError.wrongCode(triesLeft: left)) { try await client.emailVerify("00000000") }
    }
    await #expect(throws: AccountError.expired) { try await client.emailVerify("00000000") }
    await #expect(throws: AccountError.expired) { try await client.emailVerify("00000000") }
  }

  @Test func `email start maps sso, rate limit and a missing route`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/start": (403, "{\"error\":\"sso\"}")])
    await #expect(throws: AccountError.sso) { try await client.emailStart("a@b.co") }
    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/start": (429, "{\"error\":\"rate_limited\"}")])
    await #expect(throws: AccountError.rateLimited) { try await client.emailStart("a@b.co") }
    StubProtocol.reset(host: "preview.dusk.bot", [:])
    await #expect(throws: AccountError.useBrowser) { try await client.emailStart("a@b.co") }
    await #expect(throws: AccountError.invalidEmail) { try await client.emailStart("not an email") }
  }

  @Test func `phone code and Apple sign-in post the documented shapes`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/phone": (200, grantJSON), "POST /api/cloud/app/sign-in/apple": (200, grantJSON)])
    _ = try await client.phoneCode("abcd-efgh")
    #expect(try last().body == .object(["code": .string("ABCDEFGH"), "deviceName": .string("Sid's iPhone"), "platform": .string("ios"), "appVersion": .string("1.6.0")]))

    let nonce = AppleNonce.make()
    #expect(nonce.hash == LinkCrypto.sha256hex(nonce.raw))
    _ = try await client.signInWithApple(AppleCredential(identityToken: "id.tok", authorizationCode: "auth", givenName: " Sid ", familyName: ""), nonce: nonce)
    let body = try #require(try last().body?.objectValue)
    #expect(body["identityToken"] == .string("id.tok"))
    #expect(body["authorizationCode"] == .string("auth"))
    #expect(body["nonce"] == .string(nonce.raw))
    #expect(body["givenName"] == .string("Sid"))
    #expect(body["familyName"] == nil)
    #expect(body["platform"] == .string("ios"))

    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/phone": (400, "{\"error\":\"used\",\"code\":\"used\"}")])
    await #expect(throws: AccountError.used) { try await client.phoneCode("ABCDEFGH") }
    await #expect(throws: AccountError.wrongCode(triesLeft: nil)) { try await client.phoneCode("ABC") }
  }

  @Test func `browser sign-in opens app start with PKCE and exchanges the code once`() async throws {
    let url = try client.webSignInURL(provider: "google")
    let items = Dictionary(uniqueKeysWithValues: (URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { ($0.name, $0.value ?? "") })
    #expect(url.absoluteString.hasPrefix("https://preview.dusk.bot/v1/auth/app/start?"))
    #expect(items["provider"] == "google" && items["code_challenge_method"] == "S256" && items["redirect_uri"] == "duskbot://auth" && items["landing"] == "page")
    let pending = try #require(try secrets.read("dusk.account.pending").flatMap { try JSONDecoder().decode(JSONObject.self, from: $0) })
    let verifier = try #require(pending["verifier"]?.stringValue)
    #expect(items["code_challenge"] == Data(SHA256Digest(verifier)).base64URLEncoded)

    StubProtocol.reset(host: "preview.dusk.bot", ["POST /v1/auth/app/token": (200, grantJSON)])
    await #expect(throws: AccountError.invalidState) { try await client.completeWebSignIn(URL(string: "duskbot://auth?code=c1&state=wrong")!) }
    let fresh = try client.webSignInURL(provider: "apple")
    let state = URLComponents(url: fresh, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "state" }?.value ?? ""
    let newVerifier = try #require(try secrets.read("dusk.account.pending").flatMap { try JSONDecoder().decode(JSONObject.self, from: $0) }?["verifier"]?.stringValue)
    let grant = try await client.completeWebSignIn(URL(string: "duskbot://auth?code=c1&state=\(state)")!)
    #expect(grant.account.email == "a@b.co")
    #expect(try last().body == .object(["code": .string("c1"), "codeVerifier": .string(newVerifier), "deviceName": .string("Sid's iPhone"), "platform": .string("ios"), "appVersion": .string("1.6.0")]))
    await #expect(throws: AccountError.invalidState) { try await client.completeWebSignIn(URL(string: "duskbot://auth?code=c1&state=\(state)")!) }
  }

  @Test func `cloud picker and cloud pairing use the bearer and wake an asleep primary cloud`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/phone": (200, grantJSON)])
    _ = try await client.phoneCode("ABCDEFGH")
    let cloudOrigin = "https://d0123456789abcdef0123.dusk.bot"
    StubProtocol.reset(host: "preview.dusk.bot", [
      "GET /api/cloud/desktop/session": (200, """
      {"expiresAt":\(futureMs),"clouds":[{"id":"c2","name":"spare","status":"ready","role":"owner","origin":"https://other.dusk.bot"},
      {"id":"c1","name":"main","status":"ready","role":"owner","primary":true,"origin":"\(cloudOrigin)","power":{"state":"asleep"}},
      {"id":"t","status":"ready","role":"owner","teamId":"x"}],"teams":[{"id":"team1","name":"Team","machine":{"state":"ready","origin":"https://team.dusk.bot"}}]}
      """),
      "GET /v1/app/computers": (200, "{\"v\":1,\"computers\":[{\"id\":\"ws_mac1\",\"name\":\"Mac\",\"kind\":\"mac\",\"presence\":\"online\",\"environmentId\":\"env1\"},{\"id\":\"bad\",\"kind\":\"mac\",\"presence\":\"online\"}]}"),
      "POST /api/cloud/desktop/pairing": (409, "{\"error\":\"not_running\"}"),
      "POST /api/cloud/desktop/wake": (200, "{\"ok\":true}"),
    ])
    let places = try await client.places()
    #expect(places.clouds.map(\.id) == ["c1", "c2"])
    #expect(places.clouds.first?.asleep == true)
    #expect(places.teams.map(\.id) == ["team1"])
    #expect(places.computers.map(\.id) == ["ws_mac1"])
    #expect(StubProtocol.seen(host: "preview.dusk.bot").allSatisfy { $0.headers["Authorization"] == "Bearer omc_\(token43)" })

    let main = try #require(places.clouds.first)
    let waking = Mutex(false)
    let pairing = Task { try await client.pairCloud(main, onWaking: { waking.withLock { $0 = true } }, poll: .milliseconds(30), tries: 40) }
    try await Task.sleep(for: .milliseconds(150))
    StubProtocol.set(host: "preview.dusk.bot", "POST /api/cloud/desktop/pairing", (200, "{\"cloudContractVersion\":1,\"origin\":\"\(cloudOrigin)\",\"code\":\"ABCD-EFGH-JKLM\",\"expiresAt\":\(Int64(Date().timeIntervalSince1970 * 1000) + 600_000)}"))
    let grant = try await pairing.value
    #expect(waking.withLock { $0 })
    #expect(grant.code == "ABCD-EFGH-JKLM" && grant.origin.absoluteString == cloudOrigin)
    let seen = StubProtocol.seen(host: "preview.dusk.bot")
    #expect(seen.contains { $0.url.path == "/api/cloud/desktop/wake" && $0.body == .object(["intent": .string("click")]) })
    #expect(seen.last { $0.url.path == "/api/cloud/desktop/pairing" }?.body == .object(["cloudId": .string("c1")]))
  }

  @Test func `computers that could not be read are a failure, not an empty account, and why a computer can't pair is told apart`() async throws {
    let host = "preview.dusk.bot", session = "GET /api/cloud/desktop/session", computers = "GET /v1/app/computers"
    StubProtocol.reset(host: host, ["POST /api/cloud/app/sign-in/phone": (200, grantJSON)])
    _ = try await client.phoneCode("ABCDEFGH")
    StubProtocol.reset(host: host, [session: (200, "{\"clouds\":[],\"teams\":[]}"), computers: (502, "{\"error\":\"down\"}")])
    await #expect(throws: AccountError.self) { try await client.places() }
    StubProtocol.set(host: host, computers, (404, "{\"error\":\"not_found\"}"))
    #expect(try await client.places().computers.isEmpty)

    StubProtocol.set(host: host, computers, (200, "{\"v\":1,\"computers\":[{\"id\":\"ws_mac1\",\"name\":\"Mac\",\"kind\":\"mac\",\"presence\":\"online\",\"environmentId\":\"env1\"}]}"))
    let mac = try #require(try await client.places().computers.first)
    for (code, wanted) in [("computer_offline", AccountError.computerOffline), ("computer_unreachable", .computerUnreachable)] {
      StubProtocol.set(host: host, "POST /v1/app/computers/ws_mac1/pair", (409, "{\"error\":\"x\",\"code\":\"\(code)\"}"))
      await #expect(throws: wanted) { try await client.pairComputer(mac) }
    }
  }

  @Test func `a grant whose origin is not the cloud's is refused`() {
    let other = AccountClient.parsePairGrant(try! JSONDecoder().decode(JSONValue.self, from: Data("{\"cloudContractVersion\":1,\"origin\":\"https://evil.example\",\"code\":\"ABCD-EFGH-JKLM\",\"expiresAt\":\(futureMs - 3_000_000)}".utf8)), origin: URL(string: "https://d1.dusk.bot"))
    #expect(other == nil)
    #expect(AccountClient.parseGrant(.object(["cloudContractVersion": .number(1), "accessToken": .string("omc_short")]), origin: "x") == nil)
  }

  @Test func `restore slides the expiry and signs out only on invalid_token`() async throws {
    StubProtocol.reset(host: "preview.dusk.bot", ["POST /api/cloud/app/sign-in/phone": (200, grantJSON)])
    _ = try await client.phoneCode("ABCDEFGH")
    StubProtocol.reset(host: "preview.dusk.bot", ["GET /api/cloud/desktop/session": (200, "{\"expiresAt\":\(futureMs + 1000),\"account\":{\"name\":\"New Name\"}}")])
    #expect(try await client.restore()?.name == "New Name")
    #expect(client.grant?.expiresAt == futureMs + 1000)
    StubProtocol.reset(host: "preview.dusk.bot", ["GET /api/cloud/desktop/session": (503, "<html>")])
    #expect(try await client.restore() != nil, "an outage keeps the session")
    StubProtocol.reset(host: "preview.dusk.bot", ["GET /api/cloud/desktop/session": (401, "{\"error\":\"invalid_token\"}")])
    #expect(try await client.restore() == nil)
    #expect(try secrets.read("dusk.account") == nil)
  }

  @Test func `email and code cleaning follows the service`() {
    #expect(AccountClient.cleanEmail("Sid@Example.COM") == "sid@example.com")
    #expect(AccountClient.cleanEmail("a@b") == nil)
    #expect(AccountClient.cleanEmail("a\u{200B}@b.co") == "a@b.co")
    #expect(AccountClient.cleanCode("1234 5678") == "12345678")
    #expect(AccountClient.cleanCode("1234567") == nil)
    #expect(AccountClient.cleanPhoneCode("abcd efgh") == "ABCDEFGH")
    #expect(AccountDevice(name: "x", appVersion: "bad version").appVersion == "0.0.0")
  }
}

import CryptoKit
func SHA256Digest(_ text: String) -> SHA256.Digest { SHA256.hash(data: Data(text.utf8)) }
