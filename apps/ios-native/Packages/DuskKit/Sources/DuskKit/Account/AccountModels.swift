import CryptoKit
import Foundation

/// The dusk account service: `https://dusk.bot`, or `https://preview.dusk.bot` for testers (protocol.md 1.7).
public enum AccountService: String, Sendable, Hashable, Codable, CaseIterable {
  case production
  case preview

  public var origin: URL {
    switch self {
    case .production: URL(string: "https://dusk.bot")!
    case .preview: URL(string: "https://preview.dusk.bot")!
    }
  }

  /// The service a sign-in link's `s=` names; nil for anything else.
  public init?(link value: String?) {
    guard let value, let service = AccountService(rawValue: value) else { return nil }
    self = service
  }
}

/// The phone as account sign-ins name it (`deviceName ≤ 100`, `platform`, `appVersion` or `0.0.0`).
public struct AccountDevice: Sendable, Hashable {
  public var name: String
  public var platform: String
  public var appVersion: String

  public init(name: String, platform: String = "ios", appVersion: String) {
    self.name = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(100))
    self.platform = platform
    self.appVersion = appVersion.wholeMatch(of: /[0-9A-Za-z][0-9A-Za-z.+-]{0,39}/) != nil ? appVersion : "0.0.0"
  }

  var json: JSONObject {
    ["deviceName": .string(name), "platform": .string(platform), "appVersion": .string(appVersion)]
  }
}

/// Who is signed in: the account's id and email, and its name and face when the service has them.
public struct AccountProfile: Sendable, Hashable, Codable, Identifiable {
  public var id: String
  public var email: String
  public var name: String?
  /// An https photo.
  public var avatarUrl: String?
  /// The avatar choice (`shared/user-avatar.ts`), e.g. `g:seed`.
  public var avatar: String?

  public init(id: String, email: String, name: String? = nil, avatarUrl: String? = nil, avatar: String? = nil) {
    self.id = id
    self.email = email
    self.name = name
    self.avatarUrl = avatarUrl
    self.avatar = avatar
  }

  /// The profile fields of a grant's or session read's `account`, only in the shapes the service sends.
  init?(raw: JSONObject?, keeping known: AccountProfile? = nil) {
    guard let raw else { return nil }
    let id = known?.id ?? raw["id"]?.stringValue ?? ""
    let email = known?.email ?? raw["email"]?.stringValue.flatMap { AccountClient.cleanEmail($0) == nil ? nil : $0 } ?? ""
    guard !id.isEmpty, !email.isEmpty else { return nil }
    self.id = id
    self.email = email
    let trimmed = raw["name"]?.stringValue?.trimmingCharacters(in: .whitespacesAndNewlines)
    name = trimmed.flatMap { $0.isEmpty ? nil : String($0.prefix(120)) }
    avatarUrl = raw["avatarUrl"]?.stringValue.flatMap { value in
      guard let url = URL(string: value), url.scheme == "https", url.host() != nil, value.count <= 2048 else { return nil }
      return value
    }
    avatar = raw["avatar"]?.stringValue.flatMap { $0 == "drawn" || $0 == "photo" || ($0.count <= 200 && $0.wholeMatch(of: /[a-z]+:[A-Za-z0-9_.:-]{1,190}/) != nil) ? $0 : nil }
  }
}

/// A signed-in account session, kept in the Keychain as `dusk.account` in the same JSON the Capacitor app wrote
/// (`StoredGrant`, account-client.ts:40), so a migrated sign-in reads unchanged.
public struct AccountGrant: Sendable, Hashable, Codable {
  /// The account service origin it was made on.
  public var origin: String
  /// `omc_` + 43 base64url characters.
  public var token: String
  public var expiresAt: EpochMillis
  public var account: AccountProfile
  public var deviceId: String

  public init(origin: String, token: String, expiresAt: EpochMillis, account: AccountProfile, deviceId: String) {
    self.origin = origin
    self.token = token
    self.expiresAt = expiresAt
    self.account = account
    self.deviceId = deviceId
  }

  /// A kept grant that still looks usable (token shape, expiry, identity).
  public var isWellFormed: Bool {
    token.wholeMatch(of: /omc_[A-Za-z0-9_-]{43}/) != nil && expiresAt > 0 && !account.id.isEmpty && !account.email.isEmpty && !deviceId.isEmpty
  }

  func isUsable(on origin: URL, now: Date = Date()) -> Bool {
    self.origin == origin.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/")) && expiresAt > EpochMillis(now.timeIntervalSince1970 * 1000)
  }
}

/// An email sign-in in progress (`POST /api/cloud/app/sign-in/start`).
public struct EmailSignIn: Sendable, Hashable {
  public var email: String
  public var expiresAt: Date
  /// When "Send a new code" may be offered.
  public var resendAt: Date
  /// False: new accounts are closed; the code reaches only an address that already has one.
  public var signupOpen: Bool
}

/// The account's own dusk cloud as the session lists it.
public struct AccountCloud: Sendable, Hashable, Identifiable {
  public var id: String
  public var name: String
  public var status: String
  public var origin: URL?
  public var primary: Bool
  /// Ready but asleep or waking.
  public var asleep: Bool
  /// Its renewal failed; it keeps running until then.
  public var paymentFixBy: EpochMillis?
  public var trial: Bool
  /// An ended cloud's bots and chats are deleted then.
  public var deleteAfter: EpochMillis?
  /// A team's cloud this account is a member of (paired with `pairTeamCloud`).
  public var isTeam: Bool
}

/// One of the account's computers (a Mac, a PC or a server it linked).
public struct AccountComputer: Sendable, Hashable, Identifiable {
  public var id: String
  public var name: String
  /// `vps`, `mac`, `linux`, `windows`.
  public var kind: String
  /// `online`, `asleep`, `offline`.
  public var presence: String
  public var environmentId: String?
  /// When the account last heard from it; nil when the service did not say.
  public var lastSeenAt: EpochMillis?
}

/// The account's plan: free, or paid with its package (`starter`, `plus`, `pro`, ...) and when the paid time runs to.
public struct AccountPlan: Sendable, Hashable {
  public var active: Bool
  public var tier: String?
  /// The end of the paid time: it renews then, unless it was cancelled.
  public var expiresAt: EpochMillis?
  public var clouds: [AccountCloud]

  public init(active: Bool, tier: String?, expiresAt: EpochMillis?, clouds: [AccountCloud]) {
    self.active = active
    self.tier = tier
    self.expiresAt = expiresAt
    self.clouds = clouds
  }

  /// "Free", or the package's name.
  public var name: String {
    guard active else { return "Free" }
    guard let tier, !tier.isEmpty else { return "Paid" }
    return tier.prefix(1).uppercased() + tier.dropFirst()
  }

  /// A cloud whose renewal failed, the earliest to stop first.
  public var owing: AccountCloud? {
    clouds.filter { $0.paymentFixBy != nil }.min { ($0.paymentFixBy ?? 0) < ($1.paymentFixBy ?? 0) }
  }
}

/// The website pages an app may open signed in (`HANDOFF_PAGES`, shared/account-api.ts).
public enum AccountWebPage: String, Sendable, CaseIterable {
  case billing, account, plans, usage, home
}

/// What the account has: its clouds, its teams' clouds and its computers.
public struct AccountPlaces: Sendable, Hashable {
  public var clouds: [AccountCloud]
  public var teams: [AccountCloud]
  public var computers: [AccountComputer]
}

/// A dusk cloud's one-time pairing code (`POST /api/cloud/desktop/pairing`), redeemed at `{origin}/api/pair`.
public struct CloudPairGrant: Sendable, Hashable {
  public var origin: URL
  /// `XXXX-XXXX-XXXX` from `[2-9A-HJ-NP-Z]`.
  public var code: String
  public var expiresAt: EpochMillis
}

/// A TURN or STUN server for the direct path (`POST /v1/app/screen-ice`).
public struct IceServer: Sendable, Hashable {
  public var urls: [String]
  public var username: String?
  public var credential: String?
}

/// Sign in with Apple's nonce: Apple gets `hash` (sha256 hex), the account service gets `raw` and checks they match.
public struct AppleNonce: Sendable, Hashable {
  public var raw: String
  public var hash: String

  public static func make() -> AppleNonce {
    let raw = LinkCrypto.randomBytes(32).base64URLEncoded
    return AppleNonce(raw: raw, hash: LinkCrypto.sha256hex(raw))
  }
}

/// What `ASAuthorizationAppleIDCredential` handed the app.
public struct AppleCredential: Sendable, Hashable {
  public var identityToken: String
  public var authorizationCode: String
  public var givenName: String?
  public var familyName: String?

  public init(identityToken: String, authorizationCode: String, givenName: String? = nil, familyName: String? = nil) {
    self.identityToken = identityToken
    self.authorizationCode = authorizationCode
    self.givenName = givenName
    self.familyName = familyName
  }
}

/// Why an account call did not work. `userMessage` is the one plain sentence to show.
public enum AccountError: Error, Sendable, Hashable {
  /// The code was wrong; `triesLeft` when known.
  case wrongCode(triesLeft: Int?)
  case expired
  case used
  case rateLimited
  /// The account signs in with single sign-on: use the browser.
  case sso
  /// This service has no email sign-in for apps: use browser sign-in.
  case useBrowser
  case invalidEmail
  case signupClosed
  case identityTaken
  case providerUnavailable
  case twoFactor
  case deviceLimit
  /// No account is signed in, or the service no longer knows the session.
  case signedOut
  /// The cloud is asleep and could not be woken from here.
  case asleep
  /// The cloud or computer cannot be paired now (`pair_refused`, not running).
  case unavailable
  /// The computer is on, but gave no route this phone can use (`computer_unreachable`).
  case computerUnreachable
  /// The computer is offline.
  case computerOffline
  /// The account service could not be reached.
  case offline
  /// A browser sign-in came back with a state this phone did not start, or too late.
  case invalidState
  /// The provider said no (`oauth_denied`, `oauth_failed`, `oauth_expired`).
  case oauth(String)
  case canceled
  /// Anything else; the cause is for logs.
  case failed(String)

  public var userMessage: String {
    switch self {
    case .wrongCode(let left?) where left > 0: "That code isn't right. \(left) \(left == 1 ? "try" : "tries") left."
    case .wrongCode: "That code isn't right."
    case .expired: "That code expired. Ask for a new one."
    case .used: "That code was already used. Ask for a new one."
    case .rateLimited: "Too many tries. Wait a moment and try again."
    case .sso: "Your account signs in with your company. Continue in the browser."
    case .useBrowser: "Continue in the browser to sign in."
    case .invalidEmail: "Check the email address and try again."
    case .signupClosed: "New accounts aren't open right now."
    case .identityTaken: "That sign-in already belongs to another account."
    case .providerUnavailable: "That sign-in option isn't available right now."
    case .twoFactor: "Your account needs two-step sign-in. Continue in the browser."
    case .deviceLimit: "This account is signed in on too many devices. Sign out of one and try again."
    case .signedOut: "You're signed out. Sign in again to continue."
    case .asleep: "Your cloud is asleep. Wake it and try again."
    case .unavailable: "That place can't be connected right now."
    case .computerUnreachable: "That computer is on, but your phone can't reach it right now."
    case .computerOffline: "That computer is offline. Open dusk bot on it and try again."
    case .offline: "Can't reach dusk bot right now. Check your connection."
    case .invalidState: "That sign-in link expired. Start again."
    case .oauth(let code) where code == "oauth_denied": "Sign-in was cancelled."
    case .oauth: "Sign-in didn't finish. Try again."
    case .canceled: "Sign-in was cancelled."
    case .failed: "That didn't work. Try again."
    }
  }
}
