import Foundation
import Observation

/// Carries out the steps a bot waits on the person for. Security: a typed secret passes through `submit` alone, sealed for
/// the place; it is never kept here, in a draft, the outbox, the transcript or a log.
@MainActor
@Observable
public final class WaitDesk {
  public enum State: Sendable, Hashable {
    case working
    /// Taken by the place; the card settles when its row says so.
    case sent
    case failed(String)
  }

  /// What the person typed into a secret card.
  public struct Typed: Sendable {
    public var value = ""
    public var username = ""
    public var totp = ""
    public var address = ""
    public var keep = true

    public init() {}
  }

  public private(set) var states: [String: State] = [:]

  public init() {}

  public static let secretFailed = "Couldn't send that securely. Try again."
  public static let untrusted = "This place couldn't prove it is the one you linked, so nothing was sent."
  public static let mailServerUnknown = "We couldn't reach your mail server. Finish this card in dusk bot on your computer, where you can add its name."
  public static let stepFailed = "That didn't go through. Try again."

  public func isBusy(_ id: String) -> Bool { states[id] == .working || states[id] == .sent }

  /// Seals and sends a secret; true once the place has it.
  public func submit(_ card: WaitCard, _ typed: Typed, client: APIClient?, botId: String?, threadId: String?) async -> Bool {
    guard case .secret(let secret) = card.step, card.isWaiting, !isBusy(card.id), !typed.value.isEmpty else { return false }
    let saved = await run(card.id, otherwise: Self.secretFailed) {
      guard let client, let botId, let threadId else { throw DuskError.network(code: -1, description: "no connection") }
      switch secret.use {
      case .setting(let path): try await client.saveSettingSecret(path: path, typed.value.trimmingCharacters(in: .whitespacesAndNewlines))
      case .onePassword: try await client.connectOnePassword(token: typed.value.trimmingCharacters(in: .whitespacesAndNewlines))
      default:
        try await client.saveCardSecret(typed, for: secret, botId: botId, threadId: threadId, messageId: card.id)
        return
      }
      try await client.cardStep("secret-cards", "provided", botId: botId, threadId: threadId, messageId: card.id)
    }
    // the place asks for the server's name, which only the computer's card has room for
    if case .email = secret.use, case .failed(let words)? = states[card.id], words.contains("mail server") { states[card.id] = .failed(Self.mailServerUnknown) }
    return saved
  }

  public enum Move: Sendable, Hashable { case done, skip, resume }

  /// Done, Not now and Try again, for any of the cards.
  public func take(_ move: Move, _ card: WaitCard, client: APIClient?, botId: String?, threadId: String?) async {
    guard !isBusy(card.id), card.isWaiting || card.stuck != nil else { return }
    let (route, verb): (String, String) = switch (card.step, move) {
    case (.secret, .skip): ("secret-cards", "dismiss")
    case (.secret, _): ("secret-cards", "resume")
    case (.signIn, .skip): ("sign-in-cards", "cancel")
    case (.signIn, _): ("sign-in-cards", "done")
    case (.connector, .skip): ("connector-cards", "dismiss")
    case (.connector, _): ("connector-cards", "resume")
    }
    _ = await run(card.id, otherwise: Self.stepFailed) {
      guard let client, let botId, let threadId else { throw DuskError.network(code: -1, description: "no connection") }
      try await client.cardStep(route, verb, botId: botId, threadId: threadId, messageId: card.id)
    }
  }

  /// The page where the person connects the app; nil when it couldn't start.
  public func connect(_ card: WaitCard, alias: String?, client: APIClient?, botId: String?, threadId: String?) async -> URL? {
    guard case .connector = card.step, card.isWaiting, states[card.id] != .working else { return nil }
    var page: URL?
    _ = await run(card.id, otherwise: "Couldn't open the sign-in page. Try again.") {
      guard let client, let botId, let threadId else { throw DuskError.network(code: -1, description: "no connection") }
      page = try await client.authorizeCard(botId: botId, threadId: threadId, messageId: card.id, alias: alias)
    }
    // the card itself goes on waiting for the page
    if states[card.id] == .sent { states[card.id] = nil }
    return page
  }

  private func run(_ id: String, otherwise: String, _ work: () async throws -> Void) async -> Bool {
    states[id] = .working
    do {
      try await work()
      states[id] = .sent
      return true
    } catch is SecretSeal.Untrusted {
      states[id] = .failed(Self.untrusted)
    } catch let error as DuskError {
      // the place's own words say what to change; anything else is ours
      if case .http(let status, let code, let words?) = error, (400..<500).contains(status) || code == "secret_store_failed", !words.isEmpty { states[id] = .failed(words) } else { states[id] = .failed(otherwise) }
    } catch {
      states[id] = .failed(otherwise)
    }
    return false
  }
}

extension APIClient {
  private struct Offered: Decodable { var sealKey: SecretSeal.Key }

  /// Seals with the place's key and sends; a place that restarted since has a new key, which gets one more try.
  private func sealed(_ key: () async throws -> SecretSeal.Key, _ send: (SecretSeal) async throws -> Void) async throws {
    let first = try await key()
    do {
      try await send(SecretSeal(first))
    } catch let error as DuskError where error.status == 409 {
      let fresh = try await key()
      guard fresh != first else { throw error }
      try await send(SecretSeal(fresh))
    }
  }

  /// `POST /api/bots/:id/secret-cards/:id/save`.
  func saveCardSecret(_ typed: WaitDesk.Typed, for secret: WaitCard.Secret, botId: String, threadId: String, messageId: String) async throws {
    let path = "/api/bots/\(try pathId(botId))/secret-cards/\(try pathId(messageId))/save"
    var value = typed.value
    let keep = secret.canBeKept && typed.keep
    var body: JSONObject = ["threadId": .string(threadId)]
    switch secret.use {
    case .email: body["address"] = .string(typed.address.trimmingCharacters(in: .whitespaces))
    case .login:
      value = String(decoding: try JSONEncoder().encode(["password": typed.value, "totp": typed.totp.trimmingCharacters(in: .whitespaces)]), as: UTF8.self)
      body["username"] = .string(typed.username.trimmingCharacters(in: .whitespaces))
      body["remember"] = .bool(keep)
    default:
      value = value.trimmingCharacters(in: .whitespacesAndNewlines)
      body["remember"] = .bool(keep)
    }
    try await sealed({ try await decode(Offered.self, .json("POST", path, ["threadId": .string(threadId), "prepare": .bool(true)])).sealKey }) { seal in
      var sent = body
      sent["sealed"] = try seal.card(value, botId: botId, threadId: threadId, messageId: messageId, requestKey: secret.requestKey, remember: keep)
      _ = try await data(.json("POST", path, sent))
    }
  }

  private func sealKey() async throws -> SecretSeal.Key { try await decode(Offered.self, APIRequest("GET", "/api/seal-key")).sealKey }

  /// `PUT /api/config` with one key of the place's settings, sealed.
  func saveSettingSecret(path: [String], _ value: String) async throws {
    let dotted = path.joined(separator: ".")
    // the first Anthropic key leaves every bot signed in to Claude on its sign-in
    let rest: JSONObject = path[0] == "anthropic" ? ["everyClaudeBot": .bool(false)] : [:]
    try await sealed(sealKey) { seal in
      let sealed = try seal.values([dotted: value], purpose: "config", target: [dotted])
      _ = try await data(.json("PUT", "/api/config", [path[0]: .object(rest), "sealed": sealed, "sealedPaths": .array([.string(dotted)])]))
    }
  }

  /// `POST /api/logins/1password`, sealed.
  func connectOnePassword(token: String) async throws {
    try await sealed(sealKey) { seal in
      _ = try await data(.json("POST", "/api/logins/1password", ["sealed": try seal.values(["token": token], purpose: "onepassword.connect", target: [])]))
    }
  }

  /// `POST /api/bots/:id/{secret,sign-in,connector}-cards/:id/:verb {threadId}`.
  func cardStep(_ route: String, _ verb: String, botId: String, threadId: String, messageId: String) async throws(DuskError) {
    let path = "/api/bots/\(try pathId(botId))/\(route)/\(try pathId(messageId))/\(verb)"
    _ = try await data(.json("POST", path, ["threadId": .string(threadId)]))
  }

  /// `POST /api/bots/:id/connector-cards/:id/authorize`: the https page where the person signs in.
  func authorizeCard(botId: String, threadId: String, messageId: String, alias: String?) async throws(DuskError) -> URL {
    var body: JSONObject = ["threadId": .string(threadId)]
    if let alias { body["alias"] = .string(alias) }
    let answer = try await decode(JSONObject.self, .json("POST", "/api/bots/\(try pathId(botId))/connector-cards/\(try pathId(messageId))/authorize", body))
    guard let url = answer["url"]?.stringValue.flatMap(URL.init(string:)), url.scheme == "https", url.user() == nil, url.password() == nil else { throw .decoding("no sign-in page") }
    return url
  }

  /// `GET /api/bots/:id/connector-cards/:id/status`: asks the app whether it is connected yet; the row says so when it is.
  public func checkConnectorCard(botId: String, threadId: String, messageId: String) async throws(DuskError) -> Bool {
    let request = APIRequest("GET", "/api/bots/\(try pathId(botId))/connector-cards/\(try pathId(messageId))/status", query: [URLQueryItem(name: "threadId", value: threadId)])
    return try await decode(JSONObject.self, request)["connected"].isTruthy
  }
}
