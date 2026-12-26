import Foundation

/// Every failure DuskKit reports. `userMessage` is the one plain sentence a person sees; the raw cause stays in
/// `debugDescription` for logs.
public enum DuskError: Error, Sendable, Hashable {
  /// 401: the session ended or was refused; run the connect walk again, then re-pair.
  case unauthorized
  /// A dusk cloud is asleep or waking (503 + `x-dusk-cloud-power`); wake it and retry.
  case asleep(state: String)
  /// The dusk cloud was deleted (410 + `x-dusk-cloud-power: gone`).
  case gone
  /// Any other non-2xx answer, with the server's `{error, code}`.
  case http(status: Int, code: String?, message: String?)
  /// The request never got an answer (offline, timeout, refused connection).
  case network(code: Int, description: String)
  /// The answer did not have the expected shape.
  case decoding(String)
  /// The caller passed something the protocol forbids (empty text, bad id, http to a public host).
  case invalidInput(String)
  /// A pairing link or code could not be used.
  case pairing(PairingFailure)
  /// A Keychain call failed with this OSStatus.
  case keychain(status: Int32)
  case cancelled
  /// The person has not allowed sharing with the AI for this place; nothing was sent.
  case consentNeeded

  /// The one sentence to show a person.
  public var userMessage: String {
    switch self {
    case .unauthorized: "This phone was signed out of this place. Pair it again to keep chatting."
    case .asleep: "Your cloud is waking up, usually under a minute."
    case .gone: "This cloud was deleted."
    case .http(let status, _, _) where status == 429: "Too many tries. Wait a moment and try again."
    case .http(let status, _, _) where status >= 500: "The place had a problem answering. Try again."
    case .http: "That didn't work. Try again."
    case .network: "Can't reach this place right now. Check your connection."
    case .decoding: "The place sent something this app can't read. Update the app or try again."
    case .invalidInput: "That can't be sent."
    case .pairing(let failure): failure.userMessage
    case .keychain: "This phone's secure storage is locked. Unlock the phone and try again."
    case .cancelled: "Stopped."
    case .consentNeeded: "Allow sharing with your AI first, in Settings under Your bots."
    }
  }

  /// The server's error code (`{code}`), when it sent one.
  public var code: String? {
    if case .http(_, let code, _) = self { return code }
    return nil
  }

  /// HTTP status, when the request got an answer.
  public var status: Int? {
    switch self {
    case .unauthorized: 401
    case .asleep: 503
    case .gone: 410
    case .http(let status, _, _): status
    default: nil
    }
  }

  /// Worth retrying on another route or later (network failure, 5xx, 408/425/429).
  public var isTransient: Bool {
    switch self {
    case .network, .asleep: true
    case .http(let status, _, _): status >= 500 || [408, 425, 429].contains(status)
    default: false
    }
  }
}

/// Why a pairing attempt failed (`pair.ts:152-160`).
public enum PairingFailure: Sendable, Hashable {
  case malformed
  case expired
  case alreadyUsed
  case signInInstead
  case rateLimited
  case refused
  case unreachable
  case environmentMismatch
  case unknownCode
  /// A store, sign-in or legacy link this client does not pair with; the associated value says which.
  case notAPairingLink(String)

  public var userMessage: String {
    switch self {
    case .malformed: "That code isn't a dusk bot pairing code."
    case .expired: "That code expired. Show a new one on your computer."
    case .alreadyUsed: "That code was already used. Show a new one on your computer."
    case .signInInstead: "This place wants you to sign in to your dusk account instead."
    case .rateLimited: "Too many tries. Wait a moment and try again."
    case .refused: "The place refused this phone."
    case .unreachable: "Can't reach that place. Make sure this phone and the computer are online."
    case .environmentMismatch: "That code belongs to a different place."
    case .unknownCode: "That code wasn't found. Check it or show a new one."
    case .notAPairingLink: "That isn't a pairing code."
    }
  }
}
