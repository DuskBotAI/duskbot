import CryptoKit
import Foundation

/// One way to reach a place (`MobileTransport`, shared/mobile-link.ts:36-42).
public enum MobileTransport: Sendable, Hashable, Codable {
  /// The place's own https origin.
  case https(url: URL)
  /// The Mac's companion on LAN, tailnet or Bonjour (`net`: hosted|tailnet|lan|bonjour).
  case companion(url: URL, net: String, priority: Int)
  /// The sealed tunnel through the link service.
  case relay(base: URL, channel: String, token: String, key: String)

  /// What a phone remembers a working route by (route-order.ts `routeKey`).
  public var key: String {
    switch self {
    case .https(let url), .companion(let url, _, _): url.absoluteString
    case .relay: "relay"
    }
  }

  /// The http(s) origin of a direct route; nil for the relay.
  public var directURL: URL? {
    switch self {
    case .https(let url), .companion(let url, _, _): url
    case .relay: nil
    }
  }

  public var kind: String {
    switch self {
    case .https: "https"
    case .companion: "companion"
    case .relay: "relay"
    }
  }

  private enum CodingKeys: String, CodingKey { case kind, url, net, priority, base, channel, token, key }

  public init(from decoder: any Decoder) throws {
    let raw = try rawObject(from: decoder)
    guard let route = MobileTransport(raw: raw) else {
      throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "malformed route"))
    }
    self = route
  }

  public func encode(to encoder: any Encoder) throws {
    var c = encoder.container(keyedBy: CodingKeys.self)
    try c.encode(kind, forKey: .kind)
    switch self {
    case .https(let url): try c.encode(url.absoluteString, forKey: .url)
    case .companion(let url, let net, let priority):
      try c.encode(url.absoluteString, forKey: .url)
      try c.encode(net, forKey: .net)
      try c.encode(priority, forKey: .priority)
    case .relay(let base, let channel, let token, let key):
      try c.encode(base.absoluteString, forKey: .base)
      try c.encode(channel, forKey: .channel)
      try c.encode(token, forKey: .token)
      try c.encode(key, forKey: .key)
    }
  }

  /// Validates one route the way `mobileTransports` does (mobile-link.ts:175-202); nil for anything malformed.
  init?(raw: JSONObject) {
    switch raw["kind"]?.stringValue {
    case "https":
      guard let url = origin(raw["url"]?.stringValue, schemes: ["https"]) else { return nil }
      self = .https(url: url)
    case "relay":
      guard let base = origin(raw["base"]?.stringValue, schemes: ["https", "http"]),
            let channel = raw["channel"]?.stringValue, channel.wholeMatch(of: /[a-z2-7]{10}/) != nil,
            let token = raw["token"]?.stringValue, token.count <= 200, token.wholeMatch(of: /[A-Za-z0-9_-]+/) != nil,
            let key = raw["key"]?.stringValue, key.count == 43, key.wholeMatch(of: /[A-Za-z0-9_-]+/) != nil else { return nil }
      self = .relay(base: base, channel: channel, token: token, key: key)
    case "companion":
      guard let net = raw["net"]?.stringValue, ["hosted", "tailnet", "lan", "bonjour"].contains(net),
            let url = origin(raw["url"]?.stringValue, schemes: net == "hosted" ? ["https"] : ["https", "http"]),
            let host = url.host() else { return nil }
      if net == "tailnet" && !host.lowercased().hasSuffix(".ts.net") { return nil }
      if url.scheme == "http" && !cleartextAllowed(host: host) { return nil }
      self = .companion(url: url, net: net, priority: raw["priority"]?.intValue ?? 0)
    default:
      return nil
    }
  }
}

/// An origin (scheme, host, port) with no path, query, fragment or credentials.
private func origin(_ value: String?, schemes: Set<String>) -> URL? {
  guard let value, value.count <= 2048, let components = URLComponents(string: value),
        let scheme = components.scheme?.lowercased(), schemes.contains(scheme), let host = components.host, !host.isEmpty,
        components.user == nil, components.password == nil, components.query == nil, components.fragment == nil,
        components.path.isEmpty || components.path == "/" else { return nil }
  var clean = URLComponents()
  clean.scheme = scheme
  clean.host = host
  clean.port = components.port
  return clean.url
}

/// The place a pairing grant belongs to.
public struct PairingWorkspace: Sendable, Hashable, Codable {
  public var name: String
  public var environmentId: String?
  /// `vps`, `mac` or `server`.
  public var kind: String
}

/// The one-time secret of a pairing (valid ~10 minutes).
public struct PairingGrant: Sendable, Hashable, Codable {
  public var id: String
  public var secret: String
  public var expiresAt: EpochMillis
  public var issuedAt: EpochMillis?
}

/// What a QR, deep link or typed code carries (`MobileLinkPayload` v2, mobile-link.ts:45-54).
public struct PairingPayload: Sendable, Hashable, Codable {
  public var workspace: PairingWorkspace
  public var grant: PairingGrant
  public var via: [MobileTransport]
  /// An account sign-in code riding along (`a=`/`ae=`/`as=` or `signIn`), not used by pairing itself.
  public var signInCode: String?
  public var signInEmail: String?

  /// Validates a decoded payload object (`parseMobilePayload`).
  public init?(raw: JSONObject) {
    guard raw["v"]?.intValue == 2, let workspace = raw["workspace"]?.objectValue, let grant = raw["grant"]?.objectValue,
          let via = raw["via"]?.arrayValue,
          let name = workspace["name"]?.stringValue, let kind = workspace["kind"]?.stringValue, ["vps", "mac", "server"].contains(kind),
          let grantId = grant["id"]?.stringValue, let secret = grant["secret"]?.stringValue,
          let expiresAt = grant["expiresAt"]?.millis else { return nil }
    var seen = Set<String>()
    let routes = via.compactMap { $0.objectValue.flatMap(MobileTransport.init(raw:)) }.filter { seen.insert($0.key).inserted }
    guard !routes.isEmpty else { return nil }
    self.workspace = PairingWorkspace(name: String(name.prefix(80)), environmentId: workspace["environmentId"]?.stringValue, kind: kind)
    let issuedAt = grant["issuedAt"]?.millis.flatMap { $0 <= expiresAt ? $0 : nil }
    self.grant = PairingGrant(id: grantId, secret: secret, expiresAt: expiresAt, issuedAt: issuedAt)
    self.via = Array(routes.prefix(10))
    if let signIn = raw["signIn"]?.objectValue, let code = signIn["code"]?.stringValue {
      signInCode = code
      signInEmail = signIn["email"]?.stringValue
    }
  }

  /// Whether the grant lapsed, timed on this phone's clock from `firstSeen` when the grant carries `issuedAt`
  /// (pair.ts:15-26).
  public func isExpired(now: Date = Date(), firstSeen: Date) -> Bool {
    let nowMs = EpochMillis(now.timeIntervalSince1970 * 1000)
    if let issuedAt = grant.issuedAt {
      return nowMs - EpochMillis(firstSeen.timeIntervalSince1970 * 1000) >= grant.expiresAt - issuedAt
    }
    return grant.expiresAt + 10 * 60 * 1000 <= nowMs
  }
}

/// What a scanned QR, opened link or typed text means (pair.ts:59-101).
public enum ScannedInput: Sendable, Hashable {
  /// A v2 pairing; redeem it.
  case pairing(PairingPayload)
  /// A 12-character typed code; look it up on the link service.
  case typedCode(String)
  /// The desktop's store QR: the person already has the app.
  case storeLink
  /// An account sign-in link or 8-letter phone code.
  case signIn(code: String?, email: String?, service: String?)
  /// A legacy `/api/pair` pairing (server QR, v1 link, `host CODE`). Not implemented in DuskKit yet.
  case legacy(origin: URL, code: String?, credential: String?)
  /// `duskbot://open?…`: open a bot, thread or view.
  case open(OpenTarget)
}

/// A place in the app a link opens (`duskbot://open`).
public struct OpenTarget: Sendable, Hashable {
  public var environmentId: String?
  public var botId: String?
  public var groupId: String?
  public var threadId: String?
  public var messageId: String?
  /// `chat|computer|profile|routines|settings|notifications`.
  public var view: String?
}

public enum PairingLink {
  /// `https://dusk.bot/m/…` as the `duskbot://` link it stands for (`appLinkFromUniversal`); nil for any other address.
  public static func appLink(fromUniversal link: String) -> String? {
    guard let components = URLComponents(string: link.trimmingCharacters(in: .whitespacesAndNewlines)),
          components.scheme == "https", components.host == "dusk.bot", components.port == nil,
          components.user == nil, components.password == nil else { return nil }
    let fragment = components.percentEncodedFragment ?? ""
    switch components.path {
    case "/m/open":
      let query = components.percentEncodedQuery ?? fragment
      return "duskbot://open" + (query.isEmpty ? "" : "?\(query)")
    case "/m/pair" where !fragment.isEmpty && components.query == nil:
      return "duskbot://pair?\(fragment)"
    case "/m/signin" where components.query == nil:
      return "duskbot://signin" + (fragment.isEmpty ? "" : "?\(fragment)")
    default:
      return nil
    }
  }

  /// Classifies anything the scanner or code field produced; throws `.pairing(.malformed)` when nothing fits.
  public static func parse(_ input: String) throws(DuskError) -> ScannedInput {
    let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
    if text.hasPrefix("https://apps.apple.com/") || text.hasPrefix("https://play.google.com/") || text == "https://dusk.bot/download" {
      return .storeLink
    }
    let app = appLink(fromUniversal: text) ?? text
    if let components = URLComponents(string: app), components.scheme == "duskbot" {
      let route = components.host ?? components.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
      let items = components.queryItems ?? []
      let value = { (name: String) in items.first { $0.name == name }?.value }
      switch route {
      case "pair":
        if let encoded = value("m") {
          guard let payload = decodePayload(encoded) else { throw .pairing(.malformed) }
          var withSignIn = payload
          if let account = value("a")?.uppercased().filter(\.isLetter), account.count == 8 {
            withSignIn.signInCode = account
            withSignIn.signInEmail = value("ae")
          }
          return .pairing(withSignIn)
        }
        if let code = value("c").map(normalizeCode), code.count == 12 { return .typedCode(code) }
        if let address = value("address"), let url = URL(string: address) {
          return .legacy(origin: url, code: value("code"), credential: value("token"))
        }
        throw .pairing(.malformed)
      case "signin":
        let code = value("c")?.uppercased()
        return .signIn(code: code?.wholeMatch(of: /[A-Z]{8}/) != nil ? code : nil, email: value("email"), service: value("s"))
      case "open":
        let id = { (name: String) -> String? in
          guard let v = value(name), v.wholeMatch(of: /[A-Za-z0-9_.:-]{1,200}/) != nil else { return nil }
          return v
        }
        let views: Set<String> = ["chat", "computer", "profile", "routines", "settings", "notifications"]
        return .open(OpenTarget(environmentId: id("env"), botId: id("bot"), groupId: id("group"), threadId: id("thread"),
                                messageId: id("message"), view: value("view").flatMap { views.contains($0) ? $0 : nil }))
      default:
        throw .pairing(.malformed)
      }
    }
    if let components = URLComponents(string: text), components.scheme == "https" || components.scheme == "http",
       components.path == "/pair", let fragment = components.fragment, fragment.hasPrefix("code="),
       let origin = origin(components.scheme! + "://" + (components.host ?? "") + (components.port.map { ":\($0)" } ?? ""), schemes: ["https", "http"]) {
      return .legacy(origin: origin, code: normalizeCode(String(fragment.dropFirst(5))), credential: nil)
    }
    let parts = text.split(separator: " ", omittingEmptySubsequences: true)
    if parts.count == 2, let url = origin(String(parts[0]), schemes: ["https", "http"]) {
      let code = normalizeCode(String(parts[1]))
      if code.count == 12 { return .legacy(origin: url, code: code, credential: nil) }
    }
    let code = normalizeCode(text)
    if code.count == 8, code.allSatisfy(\.isLetter) { return .signIn(code: code, email: nil, service: nil) }
    if code.count == 12, code.wholeMatch(of: /[A-Z0-9]{12}/) != nil { return .typedCode(code) }
    throw .pairing(.malformed)
  }

  /// Uppercase, without `-` and spaces.
  public static func normalizeCode(_ code: String) -> String {
    code.uppercased().filter { $0 != "-" && !$0.isWhitespace }
  }

  /// The `m` parameter: base64url JSON, ≤ 8192 chars.
  static func decodePayload(_ encoded: String) -> PairingPayload? {
    guard encoded.count <= 8192, encoded.wholeMatch(of: /[A-Za-z0-9_-]+/) != nil, let data = Data(base64URL: encoded),
          let raw = try? JSONDecoder().decode(JSONObject.self, from: data) else { return nil }
    return PairingPayload(raw: raw)
  }

  /// The link service lookup id and seal key for a typed code (protocol.md 1.3).
  public static func codeKeys(_ code: String) -> (lookupId: String, key: SymmetricKey) {
    let ikm = SymmetricKey(data: Data(normalizeCode(code).utf8))
    let salt = Data("omb-mobile-v1".utf8)
    let lookup = HKDF<SHA256>.deriveKey(inputKeyMaterial: ikm, salt: salt, info: Data("lookup".utf8), outputByteCount: 16)
    let key = HKDF<SHA256>.deriveKey(inputKeyMaterial: ikm, salt: salt, info: Data("seal".utf8), outputByteCount: 32)
    let lookupId = lookup.withUnsafeBytes { Data($0) }.map { String(format: "%02x", $0) }.joined()
    return (lookupId, key)
  }

  /// Opens a sealed lookup (`iv(12) | ciphertext | tag(16)`, AAD = lookup id) into its payload.
  public static func openLookup(sealed: String, code: String) throws(DuskError) -> PairingPayload {
    let (lookupId, key) = codeKeys(code)
    guard let data = Data(base64URL: sealed), data.count > 28 else { throw .pairing(.malformed) }
    do {
      let box = try AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: data.prefix(12)), ciphertext: data.dropFirst(12).dropLast(16), tag: data.suffix(16))
      let plain = try AES.GCM.open(box, using: key, authenticating: Data(lookupId.utf8))
      let raw = try JSONDecoder().decode(JSONObject.self, from: plain)
      guard let payload = PairingPayload(raw: raw) else { throw DuskError.pairing(.malformed) }
      return payload
    } catch {
      throw .pairing(.malformed)
    }
  }

  /// Resolves a typed 12-character code through `GET {linkService}/v1/lookups/<id>` (protocol.md 1.3).
  public static let defaultLinkService = URL(string: "https://link.dusk.bot")!

  public static func lookup(code: String, linkService: URL = defaultLinkService, session: URLSession = .dusk) async throws(DuskError) -> PairingPayload {
    let (lookupId, _) = codeKeys(code)
    let client = try APIClient(baseURL: linkService, token: nil, session: session)
    let answer: JSONObject
    do {
      answer = try await client.decode(APIRequest("GET", "/v1/lookups/\(lookupId)", timeout: 15))
    } catch {
      if error.status == 404 { throw .pairing(.unknownCode) }
      throw error
    }
    guard let sealed = answer["sealed"]?.stringValue else { throw .pairing(.malformed) }
    return try openLookup(sealed: sealed, code: code)
  }
}

extension Data {
  /// Decodes base64url with or without padding.
  init?(base64URL: String) {
    var text = base64URL.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while text.count % 4 != 0 { text += "=" }
    self.init(base64Encoded: text)
  }

  /// base64url without padding.
  var base64URLEncoded: String {
    base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
  }
}
