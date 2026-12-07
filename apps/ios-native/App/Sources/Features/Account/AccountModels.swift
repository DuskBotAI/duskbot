import Foundation

/// A signed-in dusk bot account as kept in the Keychain under `dusk.account` (protocol.md 1.1, 1.7).
struct AccountGrant: Codable, Hashable, Sendable {
  var origin: String
  var token: String
  var expiresAt: Int64
  var deviceId: String
  var account: AccountIdentity

  var isUsable: Bool {
    token.wholeMatch(of: /omc_[A-Za-z0-9_-]{43}/) != nil && expiresAt > Int64(Date().timeIntervalSince1970 * 1000)
  }
}

struct AccountIdentity: Codable, Hashable, Sendable {
  var id: String
  var email: String
  var name: String?
  var avatarUrl: String?
  var avatar: String?
}

/// One dusk cloud the account owns or shares through a team.
struct AccountCloud: Identifiable, Hashable, Sendable {
  var id: String
  var name: String
  /// `ready`, `provisioning`, `stopped`, `ended`…
  var status: String
  var origin: URL?
  var primary: Bool
  var asleep: Bool
  var teamId: String?

  var statusLabel: String {
    switch status {
    case "ready": "Ready"
    case "provisioning", "creating", "starting": "Setting up"
    default: "Not running"
    }
  }
}

/// A Mac or server linked to the account.
struct AccountComputer: Identifiable, Hashable, Sendable {
  var id: String
  var name: String
  /// `vps`, `mac`, `linux`, `windows`.
  var kind: String
  /// `online`, `asleep`, `offline`.
  var presence: String
  var environmentId: String?

  var statusLabel: String {
    switch presence {
    case "online": "Online"
    case "asleep": "Asleep"
    default: "Not connected"
    }
  }
}

/// The email-code attempt between "Send code" and "Sign in".
struct EmailAttempt: Hashable, Sendable {
  var id: String
  var email: String
  var expiresAt: Date
  var resendAt: Date
  var signupOpen: Bool
  var wrong = 0
}

/// Why an account call did not end signed in; each has its one sentence (design-spec 2.2, en `cloudSignIn.*`,
/// `mobile.account.err.*`).
enum AccountFailure: Error, Equatable, Sendable {
  case invalidEmail
  case rateLimited
  case wrongCode(triesLeft: Int)
  case expired
  case signupClosed
  case deviceLimit
  case sso
  case twoFactor
  case browser
  case storage
  case failed
  case canceled
  case oauth(String)
  case apple(String)

  var message: String {
    switch self {
    case .invalidEmail: "Enter an email address like name@example.com."
    case .rateLimited: "Too many codes were asked for just now. Wait a minute, then try again."
    case .wrongCode(let left): left == 1 ? "That code isn't right. 1 try left." : "That code isn't right. \(left) tries left."
    case .expired: "That code can't be used any more. Send a new one."
    case .signupClosed: "New cloud accounts aren't available yet."
    case .deviceLimit: "This account has too many computers signed in. Sign one out on your plan page, then try again."
    case .sso: "Your organization uses single sign-on."
    case .twoFactor: "This account uses two-step verification, so it signs in through your browser."
    case .browser: "dusk cloud signs this app in through your browser."
    case .storage: "This computer can't save your sign-in right now. Restart the app and try again."
    case .failed: "Couldn't reach dusk cloud. Check your connection and try again."
    case .canceled: "Sign-in was canceled. Try again when you are ready."
    case .oauth(let code):
      switch code {
      case "oauth_denied": "Sign-in was canceled. Try again when you are ready."
      case "oauth_expired": "This sign-in expired. Please start again."
      case "provider_unavailable": "This sign-in provider is unavailable. Try another way."
      case "identity_taken": "This identity belongs to another account. Try another way."
      case "signup_closed": "New cloud accounts aren't available yet."
      default: "Browser sign-in failed. Please try again."
      }
    case .apple(let code):
      switch code {
      case "unavailable": "Sign in with Apple isn't available right now. Use your email instead."
      case "signup-closed": "New accounts aren't open yet."
      case "taken": "That Apple ID is linked to another account. Use your email instead."
      case "rate-limited": "Too many tries just now. Wait a minute, then try again."
      case "offline": "Couldn't reach dusk bot. Check your connection and try again."
      default: "Sign in with Apple didn't finish. Try again, or use your email."
      }
    }
  }
}
