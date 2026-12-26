import DuskKit
import Foundation

extension AccountStore {
  var isSignedIn: Bool { profile != nil }
  var email: String? { profile?.email }
  /// The other accounts still signed in on this phone.
  var others: [AccountProfile] { accounts.filter { $0.id != profile?.id } }
}

extension AccountError {
  /// The sentence the phone shows for a sign-in failure, in the app's own words (design-spec 2.2; en
  /// `cloudSignIn.*`, `mobile.account.err.*`, the Apple lines of AccountGate.tsx).
  func signInMessage(apple: Bool = false) -> String {
    if apple {
      switch self {
      case .providerUnavailable: return "Sign in with Apple isn't available right now. Use your email instead."
      case .signupClosed: return "New accounts aren't open yet."
      case .identityTaken: return "That Apple ID is linked to another account. Use your email instead."
      case .rateLimited: return "Too many tries just now. Wait a minute, then try again."
      case .offline: return "Couldn't reach dusk bot. Check your connection and try again."
      default: return "Sign in with Apple didn't finish. Try again, or use your email."
      }
    }
    switch self {
    case .invalidEmail: return "Enter an email address like name@example.com."
    case .rateLimited: return "Too many codes were asked for just now. Wait a minute, then try again."
    case .wrongCode(let left?) where left > 0: return left == 1 ? "That code isn't right. 1 try left." : "That code isn't right. \(left) tries left."
    case .wrongCode, .expired, .used: return "That code can't be used any more. Send a new one."
    case .signupClosed: return "New cloud accounts aren't available yet."
    case .deviceLimit: return "This account has too many computers signed in. Sign one out on your plan page, then try again."
    case .sso: return "Your organization uses single sign-on."
    case .twoFactor: return "This account uses two-step verification, so it signs in through your browser."
    case .useBrowser: return "dusk cloud signs this app in through your browser."
    case .canceled, .oauth("oauth_denied"): return "Sign-in was canceled. Try again when you are ready."
    case .oauth("oauth_expired"), .invalidState: return "This sign-in expired. Please start again."
    case .providerUnavailable: return "This sign-in provider is unavailable. Try another way."
    case .identityTaken: return "This identity belongs to another account. Try another way."
    case .oauth: return "Browser sign-in failed. Please try again."
    default: return "Couldn't reach dusk cloud. Check your connection and try again."
    }
  }

  /// A picker row's failure for `name` (design-spec 2.4).
  func pickerMessage(name: String, online: Bool = false) -> String {
    switch self {
    case .asleep: "\(name) is still starting up. Try again in a minute."
    case .rateLimited: "Too many tries for \(name). Wait a minute, then try again."
    case .signedOut: "Sign in again to see your clouds."
    case .computerUnreachable: "\(name) is on, but your phone can't reach it right now."
    case .computerOffline where online: "\(name) is on, but it didn't answer in time. Try again in a moment."
    case .unavailable, .computerOffline: "\(name) isn't running right now."
    default: "Couldn't connect to \(name)."
    }
  }
}

extension AccountCloud {
  var statusLabel: String {
    switch status {
    case "ready": "Ready"
    case "provisioning", "creating", "starting": "Setting up"
    default: "Not running"
    }
  }
}

extension AccountComputer {
  var statusLabel: String {
    switch presence {
    case "online": "Online"
    case "asleep": "Asleep"
    default: "Not connected"
    }
  }
}
