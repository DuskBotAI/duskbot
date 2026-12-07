import CryptoKit
import DuskKit
import Foundation
import Observation
import UIKit

/// The phone's dusk bot account: sign-in, the clouds and computers it lists, sign out and delete (protocol.md 1.7).
/// DuskKit has no account client yet, so this one lives app-side.
@MainActor
@Observable
final class AccountStore {
  static let shared = AccountStore()

  private(set) var grant: AccountGrant?
  /// Other accounts still signed in on this phone (up to 5).
  private(set) var others: [AccountGrant] = []
  private(set) var clouds: [AccountCloud] = []
  private(set) var computers: [AccountComputer] = []
  private(set) var listing: ListState = .idle
  /// Sign-in providers the service has switched on; nil until asked.
  private(set) var providers: Set<String>?

  enum ListState: Equatable { case idle, loading, loaded, failed }

  @ObservationIgnored private let secrets = KeychainStore()
  @ObservationIgnored private var attempt: EmailAttempt?

  var isSignedIn: Bool { grant != nil }
  var email: String? { grant?.account.email }

  /// `https://dusk.bot`, or preview when a tester chose it (`dusk.mobile.environment`). Debug builds take
  /// `-duskAccountOrigin <url>` so sign-in can run against a local stand-in.
  var origin: URL {
    #if DEBUG
    if let override = UserDefaults.standard.string(forKey: "duskAccountOrigin"), let url = URL(string: override) { return url }
    #endif
    return URL(string: UserDefaults.standard.string(forKey: "dusk.mobile.environment") == "preview" ? "https://preview.dusk.bot" : "https://dusk.bot")!
  }

  var isPreview: Bool { UserDefaults.standard.string(forKey: "dusk.mobile.environment") == "preview" }

  private init() {
    grant = (try? secrets.read("dusk.account")).flatMap { $0 }.flatMap { try? JSONDecoder().decode(AccountGrant.self, from: $0) }
    others = (try? secrets.read("dusk.account.others")).flatMap { $0 }.flatMap { try? JSONDecoder().decode([AccountGrant].self, from: $0) } ?? []
    if grant?.isUsable == false { grant = nil }
  }

  // MARK: requests

  private var device: JSONObject {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    let valid = version.wholeMatch(of: /[0-9A-Za-z][0-9A-Za-z.+-]{0,39}/) != nil
    return ["deviceName": .string(String(UIDevice.current.name.prefix(100))), "platform": .string("ios"), "appVersion": .string(valid ? version : "0.0.0")]
  }

  private func client(_ token: String? = nil) throws(DuskError) -> APIClient {
    try APIClient(baseURL: origin, token: token ?? grant?.token)
  }

  private func post(_ path: String, _ body: JSONObject, token: String? = nil) async throws(DuskError) -> JSONObject {
    var request = APIRequest.json("POST", path, body)
    request.timeout = 20
    return try await client(token).decode(JSONObject.self, request)
  }

  private func get(_ path: String) async throws(DuskError) -> JSONObject {
    var request = APIRequest("GET", path)
    request.timeout = 20
    return try await client().decode(JSONObject.self, request)
  }

  /// The server's reason: `{code}` on `/v1`, `{error: code}` on `/api/cloud`.
  private static func reason(_ error: DuskError) -> String? {
    if case .http(_, let code, let message) = error { return code ?? message }
    return nil
  }

  // MARK: email code

  func emailStart(_ address: String) async throws(AccountFailure) -> EmailAttempt {
    guard let email = Self.cleanEmail(address) else { throw .invalidEmail }
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await post("/api/cloud/app/sign-in/start", device.merging(["email": .string(email)]) { $1 })
    } catch {
      let status = error.status, reason = Self.reason(error)
      if status == 403 && reason == "sso" { throw .sso }
      if status == 429 { throw .rateLimited }
      if [404, 405, 501].contains(status ?? 0) { throw .browser }
      if status == 400 && ["invalid_request", "invalid_email", "email_undeliverable"].contains(reason ?? "") { throw .invalidEmail }
      throw .failed
    }
    guard answer["cloudContractVersion"]?.intValue == 1, let id = answer["attempt"]?.stringValue,
          id.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
          let expiresIn = answer["expiresIn"]?.intValue, (60...3600).contains(expiresIn) else { throw .failed }
    let resend = answer["resendAfter"]?.intValue.flatMap { (0...600).contains($0) ? $0 : nil } ?? 30
    let next = EmailAttempt(id: id, email: email, expiresAt: Date().addingTimeInterval(Double(expiresIn)),
                            resendAt: Date().addingTimeInterval(Double(resend)), signupOpen: answer["signupOpen"]?.boolValue != false)
    attempt = next
    return next
  }

  func emailVerify(_ code: String) async throws(AccountFailure) {
    guard var pending = attempt, Date() < pending.expiresAt else {
      attempt = nil
      throw .expired
    }
    let digits = code.filter(\.isNumber)
    guard digits.count == 8 else { throw .wrongCode(triesLeft: 5 - pending.wrong) }
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await post("/api/cloud/app/sign-in/verify", ["attempt": .string(pending.id), "code": .string(digits)])
    } catch {
      let status = error.status, reason = Self.reason(error)
      if status == 400 && reason == "invalid_code" {
        pending.wrong += 1
        if pending.wrong < 5 {
          attempt = pending
          throw .wrongCode(triesLeft: 5 - pending.wrong)
        }
        attempt = nil
        throw .expired
      }
      attempt = nil
      if status == 410 { throw .expired }
      if status == 403 {
        switch reason {
        case "sso": throw .sso
        case "two_factor": throw .twoFactor
        case "signup_closed": throw .signupClosed
        case "device_limit": throw .deviceLimit
        default: break
        }
      }
      if status == 429 { throw .rateLimited }
      if [404, 405, 501].contains(status ?? 0) { throw .browser }
      throw .failed
    }
    attempt = nil
    try adopt(answer)
  }

  func cancelEmail() { attempt = nil }

  /// An 8-letter code a signed-in desktop showed, typed or carried by its QR.
  func phoneCode(_ code: String) async throws(AccountFailure) {
    let letters = code.uppercased().filter(\.isLetter)
    guard letters.count == 8 else { throw .wrongCode(triesLeft: 0) }
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await post("/api/cloud/app/sign-in/phone", device.merging(["code": .string(letters)]) { $1 })
    } catch {
      if error.status == 429 { throw .rateLimited }
      switch Self.reason(error) {
      case "expired", "used": throw .expired
      default: throw .failed
      }
    }
    try adopt(answer)
  }

  // MARK: Apple and browser

  /// `POST /api/cloud/app/sign-in/apple` with what the system sheet gave back.
  func appleSignIn(identityToken: String, authorizationCode: String, rawNonce: String, givenName: String?, familyName: String?) async throws(AccountFailure) {
    var body = device
    body["identityToken"] = .string(identityToken)
    body["authorizationCode"] = .string(authorizationCode)
    body["nonce"] = .string(rawNonce)
    if let given = givenName?.trimmingCharacters(in: .whitespaces), !given.isEmpty { body["givenName"] = .string(String(given.prefix(80))) }
    if let family = familyName?.trimmingCharacters(in: .whitespaces), !family.isEmpty { body["familyName"] = .string(String(family.prefix(80))) }
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await post("/api/cloud/app/sign-in/apple", body)
    } catch {
      if case .network = error { throw .apple("offline") }
      switch Self.reason(error) {
      case "signup_closed": throw .apple("signup-closed")
      case "identity_taken": throw .apple("taken")
      case "provider_unavailable": throw .apple("unavailable")
      case "rate_limited": throw .apple("rate-limited")
      default: throw error.status == 429 ? .apple("rate-limited") : .apple("failed")
      }
    }
    try adopt(answer)
  }

  /// `GET /v1/auth/providers`; nil when the service can't be asked.
  func loadProviders() async {
    guard let answer = try? await get("/v1/auth/providers"), answer["v"]?.intValue == 1, let list = answer["providers"]?.arrayValue else { return }
    providers = Set(list.compactMap { item -> String? in
      guard let object = item.objectValue, object["enabled"]?.boolValue == true else { return nil }
      return object["id"]?.stringValue
    })
  }

  /// Redeems the one-time code a browser sign-in came back with (`POST /v1/auth/app/token`).
  func redeemBrowserCode(_ code: String, verifier: String) async throws(AccountFailure) {
    var body = device
    body["code"] = .string(code)
    body["codeVerifier"] = .string(verifier)
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await post("/v1/auth/app/token", body)
    } catch {
      throw .oauth("oauth_failed")
    }
    try adopt(answer)
  }

  /// Keeps a valid AppGrant as the account in use; the one it replaces stays signed in beside it.
  private func adopt(_ answer: JSONObject) throws(AccountFailure) {
    guard let token = answer["accessToken"]?.stringValue, let expiresAt = answer["expiresAt"]?.doubleValue,
          let deviceId = answer["device"]?["id"]?.stringValue,
          let account = answer["account"]?.objectValue, let id = account["id"]?.stringValue, let email = account["email"]?.stringValue else {
      throw .failed
    }
    let next = AccountGrant(origin: origin.absoluteString, token: token, expiresAt: Int64(expiresAt), deviceId: deviceId,
                            account: AccountIdentity(id: id, email: email, name: account["name"]?.stringValue,
                                                     avatarUrl: account["avatarUrl"]?.stringValue, avatar: account["avatar"]?.stringValue))
    guard next.isUsable else { throw .failed }
    if let current = grant, current.account.id != next.account.id {
      others = Array(([current] + others.filter { $0.account.id != next.account.id && $0.account.id != current.account.id }).prefix(5))
    } else {
      others.removeAll { $0.account.id == next.account.id }
    }
    grant = next
    do throws(DuskError) {
      try save()
    } catch {
      throw .storage
    }
    clouds = []
    computers = []
    listing = .idle
  }

  private func save() throws(DuskError) {
    if let grant, let data = try? JSONEncoder().encode(grant) { try secrets.write("dusk.account", data) } else { try secrets.delete("dusk.account") }
    if let data = try? JSONEncoder().encode(others) { try secrets.write("dusk.account.others", data) }
  }

  // MARK: clouds and computers

  /// Reads the account's clouds (`GET /api/cloud/desktop/session`) and computers (`GET /v1/app/computers`).
  func loadPlaces() async {
    guard grant != nil else { return }
    listing = .loading
    async let sessionAnswer = try? get("/api/cloud/desktop/session")
    async let computersAnswer = try? get("/v1/app/computers")
    let (session, machines) = await (sessionAnswer, computersAnswer)
    guard let session else {
      listing = .failed
      return
    }
    if let expires = session["expiresAt"]?.doubleValue, var current = grant, Int64(expires) > current.expiresAt {
      current.expiresAt = Int64(expires)
      grant = current
      try? save()
    }
    clouds = Self.parseClouds(session)
    computers = machines.map(Self.parseComputers) ?? []
    listing = .loaded
  }

  static func parseClouds(_ session: JSONObject) -> [AccountCloud] {
    var own: [AccountCloud] = []
    for entry in (session["clouds"]?.arrayValue ?? []).prefix(20) {
      guard let object = entry.objectValue, let id = object["id"]?.stringValue, object["role"]?.stringValue == "owner",
            object["teamId"]?.stringValue == nil, object["managed"]?.boolValue != false, let status = object["status"]?.stringValue else { continue }
      let power = object["power"]?["state"]?.stringValue
      let name = object["name"]?.stringValue?.trimmingCharacters(in: .whitespaces)
      own.append(AccountCloud(id: id, name: name.flatMap { $0.isEmpty ? nil : String($0.prefix(40)) } ?? "my cloud", status: status,
                              origin: object["origin"]?.stringValue.flatMap(URL.init(string:)), primary: object["primary"]?.boolValue == true,
                              asleep: status == "ready" && (power == "asleep" || power == "waking")))
    }
    own.sort { $0.primary && !$1.primary }
    var teams: [AccountCloud] = []
    for entry in (session["teams"]?.arrayValue ?? []).prefix(20) {
      guard let object = entry.objectValue, let id = object["id"]?.stringValue, let machine = object["machine"]?.objectValue,
            let status = machine["state"]?.stringValue else { continue }
      let power = machine["power"]?["state"]?.stringValue
      let name = object["name"]?.stringValue?.trimmingCharacters(in: .whitespaces)
      teams.append(AccountCloud(id: id, name: name.flatMap { $0.isEmpty ? nil : String($0.prefix(40)) } ?? "team cloud", status: status,
                                origin: machine["origin"]?.stringValue.flatMap(URL.init(string:)), primary: false,
                                asleep: status == "ready" && (power == "asleep" || power == "waking"), teamId: id))
    }
    return own + teams
  }

  static func parseComputers(_ answer: JSONObject) -> [AccountComputer] {
    guard answer["v"]?.intValue == 1 else { return [] }
    return (answer["computers"]?.arrayValue ?? []).prefix(50).compactMap { entry in
      guard let object = entry.objectValue, let id = object["id"]?.stringValue, let kind = object["kind"]?.stringValue,
            ["vps", "mac", "linux", "windows"].contains(kind), let presence = object["presence"]?.stringValue,
            ["online", "asleep", "offline"].contains(presence) else { return nil }
      let name = object["name"]?.stringValue?.trimmingCharacters(in: .whitespaces)
      return AccountComputer(id: id, name: name.flatMap { $0.isEmpty ? nil : String($0.prefix(60)) } ?? (kind == "vps" ? "server" : "computer"),
                             kind: kind, presence: presence, environmentId: object["environmentId"]?.stringValue)
    }
  }

  /// A pairing grant for a dusk cloud (`POST /api/cloud/desktop/pairing`), waking the primary cloud when it sleeps.
  func pairingCode(for cloud: AccountCloud) async throws(DuskError) -> (origin: URL, code: String) {
    let path = cloud.teamId.map { "/api/cloud/desktop/teams/\($0)/pairing" } ?? "/api/cloud/desktop/pairing"
    let body: JSONObject = cloud.teamId == nil ? ["cloudId": .string(cloud.id)] : [:]
    var tries = 0
    while true {
      do throws(DuskError) {
        let answer = try await post(path, body)
        guard let origin = answer["origin"]?.stringValue.flatMap(URL.init(string:)), origin.scheme == "https",
              let code = answer["code"]?.stringValue else { throw DuskError.decoding("pairing grant") }
        return (origin, code)
      } catch {
        guard error.status == 409, Self.reason(error) == "not_running", tries < 40 else { throw error }
        if tries == 0, cloud.primary { _ = try? await post("/api/cloud/desktop/wake", ["intent": .string("click")]) }
        tries += 1
        try? await Task.sleep(for: .seconds(3))
      }
    }
  }

  /// A v2 phone link for a computer on the account (`POST /v1/app/computers/:id/pair`).
  func pairingLink(for computer: AccountComputer) async throws(DuskError) -> String {
    let answer = try await post("/v1/app/computers/\(computer.id)/pair", [:])
    guard answer["v"]?.intValue == 1, let link = answer["link"]?.stringValue, link.hasPrefix("duskbot://pair?m=") else {
      throw .decoding("computer pair link")
    }
    return link
  }

  // MARK: leaving

  /// Signs the account in use out; the next one still signed in takes over.
  func signOut() async {
    let ending = grant
    grant = others.first
    others = Array(others.dropFirst())
    try? save()
    clouds = []
    computers = []
    listing = .idle
    if let token = ending?.token, let client = try? client(token) {
      var request = APIRequest.json("DELETE", "/api/cloud/desktop/session", [:])
      request.timeout = 10
      _ = try? await client.data(request)
    }
  }

  /// Makes another signed-in account the one in use.
  func switchTo(_ other: AccountGrant) {
    guard let current = grant, other != current else { return }
    others = [current] + others.filter { $0 != other }
    grant = other
    try? save()
    clouds = []
    computers = []
    listing = .idle
  }

  /// `POST /v1/app/delete-account {email}`; signs this account out here when it goes.
  func deleteAccount() async throws(DuskError) {
    guard let email else { return }
    _ = try await post("/v1/app/delete-account", ["email": .string(email)])
    await signOut()
  }

  // MARK: helpers

  /// An address the account service would take, lower-cased.
  static func cleanEmail(_ value: String) -> String? {
    let email = value.precomposedStringWithCompatibilityMapping.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.count <= 254, let at = email.lastIndex(of: "@") else { return nil }
    let local = email[..<at], domain = email[email.index(after: at)...]
    let labels = domain.split(separator: ".", omittingEmptySubsequences: false)
    guard !local.isEmpty, local.count <= 64, labels.count >= 2,
          local.wholeMatch(of: /[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*/) != nil,
          labels.allSatisfy({ $0.wholeMatch(of: /[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?/) != nil }),
          let tld = labels.last, tld.wholeMatch(of: /[a-z]{2,63}|xn--[a-z0-9-]{1,59}/) != nil else { return nil }
    return email
  }

  /// A random base64url string of `bytes` bytes.
  static func randomToken(_ bytes: Int = 32) -> String {
    var data = Data(count: bytes)
    _ = data.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, bytes, $0.baseAddress!) }
    return data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
  }

  static func sha256(_ text: String) -> Data { Data(SHA256.hash(data: Data(text.utf8))) }
}
