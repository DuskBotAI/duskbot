import CryptoKit
import Foundation
import Synchronization

/// The dusk account (protocol.md 1.7; src/mobile/account/account-client.ts): sign-in by email code, desktop phone code,
/// Sign in with Apple or browser (Google, Apple), the account's clouds and computers, and cloud pairing grants. The
/// session (`omc_…`) lives in the secret store as `dusk.account`, up to five other signed-in accounts as
/// `dusk.account.others`, a browser sign-in in progress as `dusk.account.pending`.
public final class AccountClient: Sendable {
  public let service: AccountService
  public let origin: URL
  public let device: AccountDevice
  let secrets: any SecretStore
  let session: URLSession
  private let state = Mutex(State())

  static let grantKey = "dusk.account"
  static let othersKey = "dusk.account.others"
  static let pendingKey = "dusk.account.pending"
  static let maxOthers = 5
  static let emailTries = 5

  private struct State {
    var grant: AccountGrant?
    var others: [AccountGrant] = []
    var attempt: (id: String, email: String, expiresAt: Date, wrong: Int)?
    var generation = 0
  }

  public init(service: AccountService = .production, device: AccountDevice, secrets: any SecretStore = KeychainStore(), session: URLSession = .dusk, origin: URL? = nil) {
    self.service = service
    self.origin = origin ?? service.origin
    self.device = device
    self.secrets = secrets
    self.session = session
  }

  private var originText: String { origin.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/")) }

  /// The account in use, as last read.
  public var account: AccountProfile? { state.withLock { $0.grant?.account } }
  /// The session in use (token included), as last read.
  public var grant: AccountGrant? { state.withLock { $0.grant } }

  /// Every account signed in on this phone, the one in use first.
  public var accounts: [AccountProfile] {
    state.withLock { state in
      let current = state.grant.map { [$0.account] } ?? []
      return current + state.others.filter { $0.isUsable(on: origin) && $0.account.id != state.grant?.account.id }.map(\.account)
    }
  }

  // MARK: requests

  struct Failure: Error {
    var status: Int
    var code: String?
    /// The answer was not the service's own JSON (a captive portal, a proxy page, too large).
    var opaque: Bool
  }

  /// One account service call: JSON in and out, the bearer when given, 20 s, no redirects, no cookies, ≤ 64 KB answer.
  func request(_ path: String, method: String = "GET", body: JSONObject? = nil, token: String? = nil) async throws -> JSONValue {
    var request = URLRequest(url: URL(string: originText + path)!, timeoutInterval: 20)
    request.httpMethod = method
    request.httpShouldHandleCookies = false
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
    if let body { request.httpBody = try JSONEncoder().encode(body) }
    let (data, response) = try await session.data(for: request, delegate: NoRedirects.shared)
    guard let http = response as? HTTPURLResponse else { throw Failure(status: 0, code: nil, opaque: true) }
    guard data.count <= 65_536, let value = try? JSONDecoder().decode(JSONValue.self, from: data) else {
      throw Failure(status: http.statusCode, code: nil, opaque: true)
    }
    guard (200..<300).contains(http.statusCode) else {
      // the /v1 routes answer { error: text, code }; the /api/cloud routes { error: code }
      throw Failure(status: http.statusCode, code: value["code"]?.stringValue ?? value["error"]?.stringValue, opaque: false)
    }
    return value
  }

  // MARK: stored sessions

  private func readGrant() throws(DuskError) -> AccountGrant? {
    guard let data = try secrets.read(Self.grantKey) else { return nil }
    guard let grant = try? JSONDecoder().decode(AccountGrant.self, from: data), grant.isWellFormed else { return nil }
    return grant
  }

  private func readOthers() throws(DuskError) -> [AccountGrant] {
    guard let data = try secrets.read(Self.othersKey), let list = try? JSONDecoder().decode([AccountGrant].self, from: data) else { return [] }
    return Array(list.filter(\.isWellFormed).prefix(Self.maxOthers))
  }

  private func writeOthers(_ list: [AccountGrant]) throws(DuskError) {
    let kept = Array(list.prefix(Self.maxOthers))
    state.withLock { $0.others = kept }
    if kept.isEmpty { try secrets.delete(Self.othersKey) } else { try secrets.write(Self.othersKey, (try? JSONEncoder().encode(kept)) ?? Data()) }
  }

  /// `next` becomes the account in use; the one it replaces stays signed in beside it unless it is the same account.
  private func take(_ next: AccountGrant?) async throws(DuskError) {
    let before = state.withLock { $0.grant }
    let kept = try readOthers().filter { $0.account.id != next?.account.id && $0.account.id != before?.account.id }
    let keepBefore = before.flatMap { before in next.flatMap { $0.account.id != before.account.id ? [before] : nil } } ?? []
    if let next { try secrets.write(Self.grantKey, (try? JSONEncoder().encode(next)) ?? Data()) } else { try secrets.delete(Self.grantKey) }
    try writeOthers(keepBefore + kept)
    state.withLock { $0.grant = next }
    if let before, let next, before.account.id == next.account.id, before.token != next.token { await endSession(before.token) }
  }

  private func endSession(_ token: String) async {
    _ = try? await request("/api/cloud/desktop/session", method: "DELETE", body: [:], token: token)
  }

  /// With no account in use, the next one still signed in on the phone takes over.
  private func promote() async throws(DuskError) -> AccountGrant? {
    state.withLock { $0.grant = nil }
    guard let next = try readOthers().first(where: { $0.isUsable(on: origin) }) else { return nil }
    try await take(next)
    return next
  }

  /// The saved sign-in as the Keychain has it, at once and without the network. Throws when the Keychain is locked.
  @discardableResult
  public func cached() throws(DuskError) -> AccountProfile? {
    let saved = try readGrant()
    let others = try readOthers()
    return state.withLock { state in
      state.others = others
      if let saved, saved.isUsable(on: origin) { state.grant = saved }
      return state.grant?.account
    }
  }

  /// Checks the saved session with the service (`GET /api/cloud/desktop/session`): takes a later expiry and the current
  /// name and face; only `401 invalid_token` signs the phone out (and the next account takes over). An outage keeps a
  /// session that has not run out.
  @discardableResult
  public func restore() async throws(DuskError) -> AccountProfile? {
    let stamp = state.withLock { $0.generation }
    let others = try readOthers()
    state.withLock { $0.others = others }
    guard let saved = try readGrant(), saved.origin == originText else {
      return try await promote()?.account
    }
    do {
      let session = try await request("/api/cloud/desktop/session", token: saved.token)
      guard state.withLock({ $0.generation }) == stamp else { return account }
      var renewed = saved
      if let expires = session["expiresAt"]?.doubleValue.map(EpochMillis.init), expires > saved.expiresAt { renewed.expiresAt = expires }
      if let profile = AccountProfile(raw: session["account"]?.objectValue, keeping: saved.account) { renewed.account = profile }
      state.withLock { $0.grant = renewed }
      if renewed != saved { try? secrets.write(Self.grantKey, (try? JSONEncoder().encode(renewed)) ?? Data()) }
    } catch let failure as Failure where failure.status == 401 && failure.code == "invalid_token" {
      try secrets.delete(Self.grantKey)
      return try await promote()?.account
    } catch {
      state.withLock { $0.grant = saved.isUsable(on: origin) ? saved : nil }
    }
    return account
  }

  /// Takes a sign-in answer (`AppGrant`): accepted only with an `omc_` token, a future expiry, a device and an account.
  @discardableResult
  func adopt(_ value: JSONValue, stamp: Int) async throws(AccountError) -> AccountGrant {
    guard let grant = Self.parseGrant(value, origin: originText) else { throw .failed("malformed grant") }
    guard state.withLock({ $0.generation }) == stamp else { throw .canceled }
    do throws(DuskError) {
      try await take(grant)
    } catch {
      throw .failed("keychain \(error)")
    }
    state.withLock { $0.attempt = nil }
    return grant
  }

  /// An `AppGrant` answer as a stored grant; nil unless every field is in shape (account-client.ts:279-287).
  public static func parseGrant(_ value: JSONValue, origin: String, now: Date = Date()) -> AccountGrant? {
    guard value["cloudContractVersion"]?.intValue == 1, let token = value["accessToken"]?.stringValue, token.wholeMatch(of: /omc_[A-Za-z0-9_-]{43}/) != nil,
          let expires = value["expiresAt"]?.doubleValue, expires > now.timeIntervalSince1970 * 1000, expires.rounded() == expires,
          let deviceId = value["device"]?["id"]?.stringValue, !deviceId.isEmpty,
          let account = AccountProfile(raw: value["account"]?.objectValue) else { return nil }
    return AccountGrant(origin: origin, token: token, expiresAt: EpochMillis(expires), account: account, deviceId: deviceId)
  }

  private func beginSignIn() -> Int {
    state.withLock { state in
      state.generation += 1
      return state.generation
    }
  }

  private static func mapped(_ error: any Error) -> AccountError {
    if let error = error as? AccountError { return error }
    guard let failure = error as? Failure else { return .offline }
    return .failed("account \(failure.status) \(failure.code ?? "")")
  }

  private static func said(_ error: any Error, _ status: Int, _ code: String? = nil) -> Bool {
    guard let failure = error as? Failure, !failure.opaque, failure.status == status else { return false }
    return code == nil || failure.code == code
  }

  /// The email route does not exist here (an older or single sign-on service): browser sign-in is the way in.
  private static func noEmailRoute(_ error: any Error) -> Bool {
    guard let failure = error as? Failure, [404, 405, 501].contains(failure.status) else { return false }
    return failure.opaque || failure.code == nil || failure.code == "unsupported" || failure.code == "not_found"
  }

  // MARK: email code

  /// Sends an 8-digit code to `email` (`POST /api/cloud/app/sign-in/start`).
  public func emailStart(_ email: String) async throws(AccountError) -> EmailSignIn {
    guard let address = Self.cleanEmail(email) else { throw .invalidEmail }
    let stamp = state.withLock { state in
      if state.attempt?.email != address { state.attempt = nil }
      return state.generation
    }
    do {
      var body = device.json
      body["email"] = .string(address)
      let answer = try await request("/api/cloud/app/sign-in/start", method: "POST", body: body)
      guard answer["cloudContractVersion"]?.intValue == 1, let attempt = answer["attempt"]?.stringValue, attempt.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
            let expiresIn = answer["expiresIn"]?.intValue, (60...3600).contains(expiresIn), state.withLock({ $0.generation }) == stamp else {
        throw AccountError.failed("malformed start")
      }
      let resendAfter = answer["resendAfter"]?.intValue.flatMap { (0...600).contains($0) ? $0 : nil } ?? 30
      let now = Date()
      state.withLock { $0.attempt = (attempt, address, now.addingTimeInterval(TimeInterval(expiresIn)), 0) }
      return EmailSignIn(email: address, expiresAt: now.addingTimeInterval(TimeInterval(expiresIn)), resendAt: now.addingTimeInterval(TimeInterval(resendAfter)),
                         signupOpen: answer["signupOpen"]?.boolValue != false)
    } catch {
      if Self.said(error, 403, "sso") { throw .sso }
      if Self.said(error, 429) { throw .rateLimited }
      if Self.noEmailRoute(error) { throw .useBrowser }
      if Self.said(error, 400, "invalid_request") || Self.said(error, 400, "invalid_email") || Self.said(error, 400, "email_undeliverable") { throw .invalidEmail }
      throw Self.mapped(error)
    }
  }

  /// Checks the emailed code (`POST /api/cloud/app/sign-in/verify`); five wrong tries end the attempt.
  public func emailVerify(_ code: String) async throws(AccountError) -> AccountGrant {
    guard let pending = state.withLock({ $0.attempt }), Date() < pending.expiresAt else {
      state.withLock { $0.attempt = nil }
      throw .expired
    }
    guard let digits = Self.cleanCode(code) else { throw .wrongCode(triesLeft: Self.emailTries - pending.wrong) }
    let stamp = state.withLock { $0.generation }
    let value: JSONValue
    do {
      value = try await request("/api/cloud/app/sign-in/verify", method: "POST", body: ["attempt": .string(pending.id), "code": .string(digits)])
    } catch {
      if Self.said(error, 400, "invalid_code") {
        let left: Int? = state.withLock { state in
          guard state.attempt?.id == pending.id else { return nil }
          state.attempt?.wrong += 1
          let wrong = state.attempt?.wrong ?? Self.emailTries
          if wrong >= Self.emailTries { state.attempt = nil }
          return Self.emailTries - wrong
        }
        if let left, left > 0 { throw .wrongCode(triesLeft: left) }
        throw .expired
      }
      state.withLock { if $0.attempt?.id == pending.id { $0.attempt = nil } }
      if Self.said(error, 410) { throw .expired }
      if Self.said(error, 403, "sso") { throw .sso }
      if Self.said(error, 403, "two_factor") { throw .twoFactor }
      if Self.said(error, 403, "signup_closed") { throw .signupClosed }
      if Self.said(error, 403, "device_limit") { throw .deviceLimit }
      if Self.said(error, 429) { throw .rateLimited }
      if Self.noEmailRoute(error) { throw .useBrowser }
      throw Self.mapped(error)
    }
    return try await adopt(value, stamp: stamp)
  }

  /// Forgets the email attempt in progress.
  public func cancelEmail() {
    state.withLock { $0.attempt = nil }
  }

  // MARK: phone code, Apple, browser

  /// Redeems an 8-letter code a signed-in desktop showed (typed, or in its pairing QR's `a=`).
  public func phoneCode(_ code: String) async throws(AccountError) -> AccountGrant {
    guard let typed = Self.cleanPhoneCode(code) else { throw .wrongCode(triesLeft: nil) }
    let stamp = beginSignIn()
    let value: JSONValue
    do {
      var body = device.json
      body["code"] = .string(typed)
      value = try await request("/api/cloud/app/sign-in/phone", method: "POST", body: body)
    } catch {
      guard let failure = error as? Failure else { throw .offline }
      switch failure.code {
      case "invalid_code": throw .wrongCode(triesLeft: nil)
      case "expired": throw .expired
      case "used": throw .used
      default: throw failure.status == 429 ? .rateLimited : Self.mapped(error)
      }
    }
    return try await adopt(value, stamp: stamp)
  }

  /// Exchanges a native Sign in with Apple credential (`POST /api/cloud/app/sign-in/apple`). Ask Apple with
  /// `nonce.hash`; the service gets `nonce.raw`.
  public func signInWithApple(_ credential: AppleCredential, nonce: AppleNonce) async throws(AccountError) -> AccountGrant {
    let stamp = beginSignIn()
    var body = device.json
    body["identityToken"] = .string(credential.identityToken)
    body["authorizationCode"] = .string(credential.authorizationCode)
    body["nonce"] = .string(nonce.raw)
    let clean = { (value: String?) in value?.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80).description }
    if let given = clean(credential.givenName), !given.isEmpty { body["givenName"] = .string(given) }
    if let family = clean(credential.familyName), !family.isEmpty { body["familyName"] = .string(family) }
    let value: JSONValue
    do {
      value = try await request("/api/cloud/app/sign-in/apple", method: "POST", body: body)
    } catch {
      guard let failure = error as? Failure else { throw .offline }
      switch failure.code {
      case "signup_closed": throw .signupClosed
      case "identity_taken": throw .identityTaken
      case "provider_unavailable": throw .providerUnavailable
      case "rate_limited": throw .rateLimited
      default: throw Self.mapped(error)
      }
    }
    return try await adopt(value, stamp: stamp)
  }

  /// The browser sign-in providers the service has on (`GET /v1/auth/providers`); nil when it cannot be asked.
  public func providers() async -> [String]? {
    guard let answer = try? await request("/v1/auth/providers"), answer["v"]?.intValue == 1, let list = answer["providers"]?.arrayValue else { return nil }
    let on = Set(list.compactMap { $0["enabled"]?.boolValue == true ? $0["id"]?.stringValue : nil })
    return ["google", "apple"].filter(on.contains)
  }

  /// The redirect a browser sign-in returns to (`ASWebAuthenticationSession` callback scheme `duskbot`).
  public static let authRedirect = "duskbot://auth"

  /// Starts a browser sign-in with PKCE: saves the verifier and state, and returns the URL to open in
  /// `ASWebAuthenticationSession` (callback scheme `duskbot`). Finish with `completeWebSignIn(_:)`.
  public func webSignInURL(provider: String) throws(AccountError) -> URL {
    guard ["google", "apple"].contains(provider) else { throw .providerUnavailable }
    let verifier = LinkCrypto.randomBytes(32).base64URLEncoded
    let stateValue = LinkCrypto.randomBytes(24).base64URLEncoded
    let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).base64URLEncoded
    let pending: JSONObject = ["verifier": .string(verifier), "state": .string(stateValue), "provider": .string(provider),
                               "at": .number(Double(EpochMillis(Date().timeIntervalSince1970 * 1000))), "origin": .string(originText)]
    do throws(DuskError) {
      try secrets.write(Self.pendingKey, (try? JSONEncoder().encode(pending)) ?? Data())
    } catch {
      throw .failed("keychain \(error)")
    }
    var components = URLComponents(string: originText + "/v1/auth/app/start")!
    components.queryItems = [
      URLQueryItem(name: "provider", value: provider), URLQueryItem(name: "code_challenge", value: challenge),
      URLQueryItem(name: "code_challenge_method", value: "S256"), URLQueryItem(name: "state", value: stateValue),
      URLQueryItem(name: "redirect_uri", value: Self.authRedirect), URLQueryItem(name: "landing", value: "page"),
    ]
    return components.url!
  }

  /// Whether a link is a browser sign-in's return (`duskbot://auth?…`).
  public static func isAuthCallback(_ url: URL) -> Bool {
    url.scheme == "duskbot" && url.host() == "auth" && (url.path.isEmpty || url.path == "/") && url.fragment == nil && url.user == nil
  }

  /// Finishes a browser sign-in from its `duskbot://auth?code=&state=` return (`POST /v1/auth/app/token`). The saved
  /// attempt is used once, whatever happens.
  public func completeWebSignIn(_ url: URL) async throws(AccountError) -> AccountGrant {
    guard Self.isAuthCallback(url) else { throw .invalidState }
    let stamp = beginSignIn()
    let saved = (try? secrets.read(Self.pendingKey)) ?? nil
    try? secrets.delete(Self.pendingKey)
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    let now = Double(EpochMillis(Date().timeIntervalSince1970 * 1000))
    guard let saved, let pending = try? JSONDecoder().decode(JSONObject.self, from: saved), pending["origin"]?.stringValue == originText,
          let expected = pending["state"]?.stringValue, value("state") == expected,
          let verifier = pending["verifier"]?.stringValue, verifier.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
          let at = pending["at"]?.doubleValue, at <= now, now - at < 15 * 60_000 else { throw .invalidState }
    if let error = value("error") {
      if ["signup_closed"].contains(error) { throw .signupClosed }
      if error == "identity_taken" { throw .identityTaken }
      if error == "provider_unavailable" { throw .providerUnavailable }
      throw .oauth(["oauth_denied", "oauth_failed", "oauth_expired"].contains(error) ? error : "oauth_failed")
    }
    guard let code = value("code"), !code.isEmpty else { throw .failed("no code") }
    var body = device.json
    body["code"] = .string(code)
    body["codeVerifier"] = .string(verifier)
    let answer: JSONValue
    do {
      answer = try await request("/v1/auth/app/token", method: "POST", body: body)
    } catch {
      throw Self.mapped(error)
    }
    return try await adopt(answer, stamp: stamp)
  }

  // MARK: session upkeep

  /// Another signed-in account becomes the one in use; the one before stays signed in.
  public func switchAccount(_ id: String) async throws(AccountError) -> AccountProfile {
    if let current = account, current.id == id { return current }
    let others: [AccountGrant]
    do throws(DuskError) { others = try readOthers() } catch { throw .failed("keychain \(error)") }
    guard let target = others.first(where: { $0.account.id == id }), target.isUsable(on: origin) else { throw .signedOut }
    _ = beginSignIn()
    do throws(DuskError) { try await take(target) } catch { throw .failed("keychain \(error)") }
    return target.account
  }

  /// Signs the account in use out (`DELETE /api/cloud/desktop/session`); returns the next account, now in use.
  @discardableResult
  public func signOut() async -> AccountProfile? {
    _ = beginSignIn()
    let token = state.withLock { state in
      defer { state.grant = nil; state.attempt = nil }
      return state.grant?.token
    }
    try? secrets.delete(Self.grantKey)
    try? secrets.delete(Self.pendingKey)
    let next = try? await promote()
    if let token { await endSession(token) }
    return next?.account
  }

  /// Deletes the account for good (`POST /v1/app/delete-account {email}`, App Store guideline 5.1.1(v)), then signs out.
  public func deleteAccount() async throws(AccountError) {
    guard let signedIn = grant else { throw .signedOut }
    do {
      _ = try await request("/v1/app/delete-account", method: "POST", body: ["email": .string(signedIn.account.email)], token: signedIn.token)
    } catch {
      // already gone (deleted or signed out elsewhere): the phone forgets it the same way
      guard Self.said(error, 401) else { throw Self.mapped(error) }
    }
    _ = beginSignIn()
    state.withLock { $0.grant = nil; $0.attempt = nil }
    try? secrets.delete(Self.grantKey)
    try? secrets.delete(Self.pendingKey)
    _ = try? await promote()
  }

  /// Sets the account's avatar (`POST /v1/app/avatar`); nil clears it.
  public func setAvatar(_ choice: String?) async throws(AccountError) {
    guard let signedIn = grant else { throw .signedOut }
    do {
      let answer = try await request("/v1/app/avatar", method: "POST", body: ["avatar": choice.map(JSONValue.string) ?? .null], token: signedIn.token)
      guard answer["avatar"]?.stringValue == choice else { throw AccountError.failed("avatar not saved") }
      var next = signedIn
      next.account.avatar = choice
      state.withLock { $0.grant = next }
      try? secrets.write(Self.grantKey, (try? JSONEncoder().encode(next)) ?? Data())
    } catch {
      if Self.said(error, 401, "invalid_token") {
        try? secrets.delete(Self.grantKey)
        _ = try? await promote()
        throw .signedOut
      }
      throw Self.mapped(error)
    }
  }

  private func token(for accountId: String?) -> String? {
    state.withLock { state in
      guard let accountId, accountId != state.grant?.account.id else { return state.grant?.token }
      return state.others.first { $0.account.id == accountId && $0.isUsable(on: origin) }?.token
    }
  }

  // MARK: places and pairing

  /// The account's clouds, its teams' clouds and its computers (a service without the computers list has none).
  public func places(accountId: String? = nil) async throws(AccountError) -> AccountPlaces {
    guard let token = token(for: accountId) else { throw .signedOut }
    async let sessionRead = try request("/api/cloud/desktop/session", token: token)
    async let computersRead = request("/v1/app/computers", token: token)
    do {
      let session = try await sessionRead
      let clouds = Self.parseOwnClouds(session["clouds"]), teams = Self.parseTeamClouds(session["teams"])
      let computers: JSONValue?
      do {
        computers = try await computersRead
      } catch {
        // an account whose computers could not be read is not an empty one: with nothing else to show, say it failed
        guard Self.said(error, 404) || !clouds.isEmpty || !teams.isEmpty else { throw error }
        computers = nil
      }
      return AccountPlaces(clouds: clouds, teams: teams, computers: Self.parseComputers(computers))
    } catch {
      if Self.said(error, 401) { throw .signedOut }
      throw Self.mapped(error)
    }
  }

  /// A pairing code for one of the account's clouds (`POST /api/cloud/desktop/pairing {cloudId}`, or the team route).
  /// An asleep primary cloud is woken and asked again every 3 s, up to 40 times (cloud-pair.ts); `onWaking` runs once
  /// when that starts.
  public func pairCloud(_ cloud: AccountCloud, accountId: String? = nil, onWaking: (@Sendable () -> Void)? = nil, poll: Duration = .seconds(3), tries: Int = 40) async throws(AccountError) -> CloudPairGrant {
    do {
      return try await cloudGrant(cloud, accountId: accountId)
    } catch {
      guard error == .asleep, cloud.primary, !cloud.isTeam else { throw error }
    }
    onWaking?()
    guard await wakeCloud(accountId: accountId) else { throw .asleep }
    for _ in 0..<tries {
      try? await Task.sleep(for: poll)
      if Task.isCancelled { throw .canceled }
      do {
        return try await cloudGrant(cloud, accountId: accountId)
      } catch {
        guard error == .asleep else { throw error }
      }
    }
    throw .asleep
  }

  private func cloudGrant(_ cloud: AccountCloud, accountId: String?) async throws(AccountError) -> CloudPairGrant {
    guard let token = token(for: accountId) else { throw .signedOut }
    let path = cloud.isTeam ? "/api/cloud/desktop/teams/\(cloud.id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? cloud.id)/pairing" : "/api/cloud/desktop/pairing"
    let body: JSONObject = cloud.isTeam ? [:] : ["cloudId": .string(cloud.id)]
    do {
      let answer = try await request(path, method: "POST", body: body, token: token)
      guard let grant = Self.parsePairGrant(answer, origin: cloud.origin) else { throw AccountError.failed("malformed pairing grant") }
      return grant
    } catch {
      if let failure = error as? Failure, !failure.opaque {
        if failure.status == 401 { throw .signedOut }
        if failure.status == 409 && failure.code == "not_running" { throw .asleep }
        if failure.status == 409 || failure.status == 404 { throw .unavailable }
      }
      throw Self.mapped(error)
    }
  }

  /// Wakes the account's primary cloud (`POST /api/cloud/desktop/wake {intent:"click"}`).
  public func wakeCloud(accountId: String? = nil) async -> Bool {
    guard let token = token(for: accountId) else { return false }
    return (try? await request("/api/cloud/desktop/wake", method: "POST", body: ["intent": .string("click")], token: token)) != nil
  }

  /// A one-time pairing link (`duskbot://pair?m=…`) from one of the account's computers while it is online
  /// (`POST /v1/app/computers/<id>/pair`); redeem it with `DuskSession.pair(_:)`.
  public func pairComputer(_ computer: AccountComputer, accountId: String? = nil) async throws(AccountError) -> String {
    guard let token = token(for: accountId) else { throw .signedOut }
    do {
      let answer = try await request("/v1/app/computers/\(computer.id)/pair", method: "POST", body: [:], token: token)
      guard let link = Self.parseComputerPair(answer) else { throw AccountError.failed("malformed computer pairing") }
      return link
    } catch {
      if let failure = error as? Failure, !failure.opaque {
        if failure.status == 401 { throw .signedOut }
        if failure.status == 429 { throw .rateLimited }
        if failure.status == 409 && failure.code == "computer_offline" { throw .computerOffline }
        if failure.status == 409 && failure.code == "computer_unreachable" { throw .computerUnreachable }
        if failure.status == 409 { throw .failed("computer pair \(failure.code ?? "refused")") }
        if failure.status == 404 { throw .unavailable }
      }
      throw Self.mapped(error)
    }
  }

  /// TURN and STUN servers for the direct path, minted for this sign-in; none when signed out or off.
  public func screenIce() async -> [IceServer] {
    guard let token = token(for: nil), let answer = try? await request("/v1/app/screen-ice", method: "POST", body: [:], token: token),
          answer["v"]?.intValue == 1 else { return [] }
    return Self.parseIce(answer["iceServers"])
  }

  /// A one-time enrollment grant for the place this phone just linked (`POST /v1/app/enroll-grant`), to hand the place at
  /// `POST /api/dashboard/link {url: dashboardUrl, enrollToken}`. Nil when signed out or refused.
  public func enrollGrant() async -> (enrollToken: String, dashboardUrl: String)? {
    guard let token = token(for: nil), let answer = try? await request("/v1/app/enroll-grant", method: "POST", body: [:], token: token),
          let enroll = answer["enrollToken"]?.stringValue, enroll.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
          let dashboard = answer["dashboardUrl"]?.stringValue, let url = URL(string: dashboard), url.user == nil,
          "\(url.scheme ?? "")://\(url.host() ?? "")\(url.port.map { ":\($0)" } ?? "")" == originText else { return nil }
    return (enroll, dashboard)
  }

  // MARK: plan, website and computers

  /// The account's plan as the service gives it to apps (`GET /api/cloud/desktop/session`: entitlement and clouds).
  public func plan() async throws(AccountError) -> AccountPlan {
    guard let token = token(for: nil) else { throw .signedOut }
    do {
      return Self.parsePlan(try await request("/api/cloud/desktop/session", token: token))
    } catch {
      if Self.said(error, 401) { throw .signedOut }
      throw Self.mapped(error)
    }
  }

  /// A one-time link that opens the website signed in to this account on `page` (`POST /v1/app/web-handoff`): only an
  /// https page of the service itself.
  public func webHandoff(_ page: AccountWebPage) async throws(AccountError) -> URL {
    guard let token = token(for: nil) else { throw .signedOut }
    do {
      let answer = try await request("/v1/app/web-handoff", method: "POST", body: ["next": .string(page.rawValue)], token: token)
      guard let url = Self.handoffURL(answer, origin: origin) else { throw AccountError.failed("bad handoff") }
      return url
    } catch {
      if Self.said(error, 401) { throw .signedOut }
      throw Self.mapped(error)
    }
  }

  /// Renames one of the account's computers (`PATCH /v1/app/computers/:id {name}`).
  public func renameComputer(_ id: String, name: String) async throws(AccountError) -> AccountComputer {
    guard let token = token(for: nil) else { throw .signedOut }
    let name = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60))
    guard !name.isEmpty, id.wholeMatch(of: /ws_[A-Za-z0-9_-]{1,64}/) != nil else { throw .failed("invalid name") }
    do {
      let answer = try await request("/v1/app/computers/\(id)", method: "PATCH", body: ["name": .string(name)], token: token)
      guard let computer = Self.parseComputers(.object(["v": .number(1), "computers": .array([answer["computer"] ?? .null])])).first else {
        throw AccountError.failed("bad computer")
      }
      return computer
    } catch {
      if Self.said(error, 401) { throw .signedOut }
      throw Self.mapped(error)
    }
  }

  static func handoffURL(_ answer: JSONValue, origin: URL) -> URL? {
    guard answer["v"]?.intValue == 1, let text = answer["url"]?.stringValue, let url = URL(string: text), url.scheme == origin.scheme,
          url.scheme == "https" || origin.host() == "127.0.0.1", url.host() == origin.host(), url.port == origin.port, url.user == nil else { return nil }
    return url
  }

  public static func parsePlan(_ session: JSONValue) -> AccountPlan {
    let entitlement = session["entitlement"]
    let active = entitlement?["status"]?.stringValue == "active"
    let clouds = parseOwnClouds(session["clouds"])
    let tier = entitlement?["tier"]?.stringValue ?? session["clouds"]?.arrayValue?.first?["tier"]?.stringValue
    let expires = entitlement?["expiresAt"]?.doubleValue.flatMap { $0 > 0 ? EpochMillis($0) : nil }
    return AccountPlan(active: active, tier: active ? tier.flatMap { $0 == "free" || $0 == "custom" ? nil : $0 } : nil, expiresAt: active ? expires : nil, clouds: clouds)
  }

  // MARK: parsing (account-client.ts)

  private static func isCloudId(_ id: String) -> Bool { id.wholeMatch(of: /[A-Za-z0-9][A-Za-z0-9_-]{0,63}/) != nil }

  static func httpsOrigin(_ value: JSONValue?) -> URL? {
    guard let text = value?.stringValue, let url = URL(string: text), url.scheme == "https", let host = url.host(), url.user == nil,
          text == "https://\(host)\(url.port.map { ":\($0)" } ?? "")" else { return nil }
    return url
  }

  public static func parseOwnClouds(_ input: JSONValue?) -> [AccountCloud] {
    var seen = Set<String>()
    var clouds: [AccountCloud] = []
    for entry in (input?.arrayValue ?? []).prefix(20) {
      guard let id = entry["id"]?.stringValue, isCloudId(id), !seen.contains(id),
            entry["role"]?.stringValue == "owner", entry["teamId"] == nil || entry["teamId"]?.isNull == true,
            entry["managed"]?.boolValue != false, let status = entry["status"]?.stringValue else { continue }
      seen.insert(id)
      let name = entry["name"]?.stringValue?.trimmingCharacters(in: .whitespacesAndNewlines).prefix(40).description
      let power = entry["power"]?["state"]?.stringValue
      let fixBy = entry["payment"]?["fixBy"]?.doubleValue.flatMap { $0 > 0 && $0.rounded() == $0 ? EpochMillis($0) : nil }
      let deleteAfter = status == "ended" ? entry["deleteAfter"]?.doubleValue.flatMap { $0 > 0 && $0.rounded() == $0 ? EpochMillis($0) : nil } : nil
      clouds.append(AccountCloud(id: id, name: name.flatMap { $0.isEmpty ? nil : $0 } ?? "my cloud", status: status, origin: httpsOrigin(entry["origin"]),
                                 primary: entry["primary"]?.boolValue == true, asleep: status == "ready" && (power == "asleep" || power == "waking"),
                                 paymentFixBy: fixBy, trial: fixBy != nil && entry["payment"]?["trial"]?.boolValue == true, deleteAfter: deleteAfter, isTeam: false))
    }
    return clouds.enumerated().sorted { ($0.element.primary ? 0 : 1, $0.offset) < ($1.element.primary ? 0 : 1, $1.offset) }.map(\.element)
  }

  public static func parseTeamClouds(_ input: JSONValue?) -> [AccountCloud] {
    var seen = Set<String>()
    var teams: [AccountCloud] = []
    for entry in (input?.arrayValue ?? []).prefix(20) {
      guard let id = entry["id"]?.stringValue, isCloudId(id), !seen.contains(id), let machine = entry["machine"],
            let status = machine["state"]?.stringValue else { continue }
      seen.insert(id)
      let name = entry["name"]?.stringValue?.trimmingCharacters(in: .whitespacesAndNewlines).prefix(40).description
      let power = machine["power"]?["state"]?.stringValue
      teams.append(AccountCloud(id: id, name: name.flatMap { $0.isEmpty ? nil : $0 } ?? "team cloud", status: status, origin: httpsOrigin(machine["origin"]),
                                primary: false, asleep: status == "ready" && (power == "asleep" || power == "waking"), paymentFixBy: nil, trial: false,
                                deleteAfter: nil, isTeam: true))
    }
    return teams
  }

  public static func parseComputers(_ input: JSONValue?) -> [AccountComputer] {
    guard let input, input["v"]?.intValue == 1, let list = input["computers"]?.arrayValue else { return [] }
    var seen = Set<String>()
    var computers: [AccountComputer] = []
    for entry in list.prefix(50) {
      guard let id = entry["id"]?.stringValue, id.wholeMatch(of: /ws_[A-Za-z0-9_-]{1,64}/) != nil, !seen.contains(id),
            let kind = entry["kind"]?.stringValue, ["vps", "mac", "linux", "windows"].contains(kind),
            let presence = entry["presence"]?.stringValue, ["online", "asleep", "offline"].contains(presence) else { continue }
      seen.insert(id)
      let name = entry["name"]?.stringValue?.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60).description
      let environmentId = entry["environmentId"]?.stringValue.flatMap { $0.wholeMatch(of: /[A-Za-z0-9_-]{1,80}/) != nil ? $0 : nil }
      computers.append(AccountComputer(id: id, name: name.flatMap { $0.isEmpty ? nil : $0 } ?? (kind == "vps" ? "server" : "computer"), kind: kind, presence: presence, environmentId: environmentId,
                                       lastSeenAt: entry["lastSeenAt"]?.doubleValue.flatMap { $0 > 0 && $0 < 1e15 ? EpochMillis($0) : nil }))
    }
    return computers
  }

  static let clockSlack: Double = 10 * 60_000
  static let maxGrant: Double = 10 * 60_000

  /// A computer's pairing link, only a v2 phone link whose grant is still live.
  public static func parseComputerPair(_ input: JSONValue, now: Date = Date()) -> String? {
    let nowMs = now.timeIntervalSince1970 * 1000
    guard input["v"]?.intValue == 1, let link = input["link"]?.stringValue, link.count <= 8192, link.wholeMatch(of: /duskbot:\/\/pair\?m=[A-Za-z0-9_-]+/) != nil,
          let expires = input["expiresAt"]?.doubleValue, expires > nowMs - clockSlack, expires <= nowMs + maxGrant + clockSlack else { return nil }
    return link
  }

  /// A cloud's pairing grant; refused when its origin differs from the cloud's (when known) or it is out of time.
  public static func parsePairGrant(_ input: JSONValue, origin: URL?, now: Date = Date()) -> CloudPairGrant? {
    let nowMs = now.timeIntervalSince1970 * 1000
    guard input["cloudContractVersion"]?.intValue == 1, let granted = httpsOrigin(input["origin"]), origin == nil || granted == origin,
          let code = input["code"]?.stringValue, code.wholeMatch(of: /[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}/) != nil,
          let expires = input["expiresAt"]?.doubleValue, expires > nowMs - clockSlack, expires <= nowMs + maxGrant + clockSlack else { return nil }
    return CloudPairGrant(origin: granted, code: code, expiresAt: EpochMillis(expires))
  }

  static func parseIce(_ input: JSONValue?) -> [IceServer] {
    var servers: [IceServer] = []
    for entry in (input?.arrayValue ?? []).prefix(8) {
      let raw = entry["urls"]?.arrayValue ?? [entry["urls"] ?? .null]
      let urls = raw.compactMap(\.stringValue).filter { $0.wholeMatch(of: /(?i)(?:stun|turns?):[^\s]{1,300}/) != nil }
      guard !urls.isEmpty else { continue }
      let turn = urls.contains { $0.lowercased().hasPrefix("turn") }
      if turn {
        guard let username = entry["username"]?.stringValue, let credential = entry["credential"]?.stringValue else { continue }
        servers.append(IceServer(urls: urls, username: username, credential: credential))
      } else {
        servers.append(IceServer(urls: urls))
      }
    }
    return servers
  }

  /// An address the service's own check would take, lowercased; nil for anything else (electron/cloud-signin.mjs).
  public static func cleanEmail(_ value: String) -> String? {
    guard value.count <= 512 else { return nil }
    let invisible: Set<UInt32> = [0xAD, 0x180E, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0xFEFF]
    let normalized = value.precomposedStringWithCompatibilityMapping
    var cleaned = String.UnicodeScalarView()
    for scalar in normalized.unicodeScalars where !invisible.contains(scalar.value) && !(0x200B...0x200F).contains(scalar.value) && !(0x202A...0x202E).contains(scalar.value) {
      cleaned.append(scalar)
    }
    let email = String(cleaned).trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.count <= 254, let at = email.lastIndex(of: "@") else { return nil }
    let local = String(email[..<at]), domain = String(email[email.index(after: at)...])
    let atom = "[a-z0-9!#$%&'*+/=?^_`{|}~-]+"
    guard !local.isEmpty, local.count <= 64, local.wholeMatch(of: try! Regex("\(atom)(?:\\.\(atom))*")) != nil else { return nil }
    let labels = domain.split(separator: ".", omittingEmptySubsequences: false)
    guard labels.count >= 2, labels.allSatisfy({ $0.wholeMatch(of: /[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?/) != nil }),
          let tld = labels.last, tld.wholeMatch(of: /[a-z]{2,63}|xn--[a-z0-9-]{1,59}/) != nil else { return nil }
    return email
  }

  /// Eight digits, as typed or pasted with spaces or a dash.
  public static func cleanCode(_ value: String) -> String? {
    guard value.count <= 32 else { return nil }
    let digits = value.filter { $0 != "-" && !$0.isWhitespace }
    return digits.wholeMatch(of: /[0-9]{8}/) != nil ? digits : nil
  }

  /// A desktop's 8-letter phone sign-in code.
  public static func cleanPhoneCode(_ value: String) -> String? {
    guard value.count <= 40 else { return nil }
    let code = value.filter { $0 != "-" && !$0.isWhitespace }.uppercased()
    return code.wholeMatch(of: /[A-Z]{8}/) != nil ? code : nil
  }
}
