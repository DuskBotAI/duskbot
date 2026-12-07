import Foundation

/// What a pairing or sign-in link would do, said before it does it. A link from outside the app never pairs or signs
/// in without a tap on a screen that names the place, the address it reaches and the account it logs in to.
public struct LinkConfirmation: Sendable, Hashable {
  public enum Action: Sendable, Hashable {
    /// Link this phone to a place.
    case pair
    /// Log this phone in to a dusk account.
    case signIn
  }

  public var action: Action
  /// The place's own name, when the link carries one.
  public var placeName: String?
  /// The host this phone would talk to: the place's address, or the service that carries the link.
  public var host: String?
  /// The account a sign-in riding on the link would log in to.
  public var accountEmail: String?
  /// The typed or sign-in code, for links that carry nothing else to name.
  public var code: String?

  public init(action: Action, placeName: String? = nil, host: String? = nil, accountEmail: String? = nil, code: String? = nil) {
    self.action = action
    self.placeName = placeName.flatMap { $0.isEmpty ? nil : $0 }
    self.host = host.flatMap { $0.isEmpty ? nil : $0 }
    self.accountEmail = accountEmail.flatMap { $0.isEmpty ? nil : $0 }
    self.code = code
  }

  /// A v2 pairing: the place's name, its first direct address (or the link service), and a sign-in riding along.
  public init(pairing payload: PairingPayload) {
    let direct = payload.via.lazy.compactMap { $0.directURL?.host() }.first
    let relay = payload.via.lazy.compactMap { route -> String? in
      if case .relay(let base, _, _, _) = route { return base.host() }
      return nil
    }.first
    self.init(action: .pair, placeName: payload.workspace.name, host: direct ?? relay,
              accountEmail: payload.signInCode == nil ? nil : payload.signInEmail)
  }
}

extension ScannedInput {
  /// The confirmation this input needs before it pairs or signs in; nil for input that does neither.
  public var confirmation: LinkConfirmation? {
    switch self {
    case .pairing(let payload):
      return LinkConfirmation(pairing: payload)
    case .typedCode(let code):
      return LinkConfirmation(action: .pair, host: "link.dusk.bot", code: code)
    case .legacy(let origin, let code, _):
      return LinkConfirmation(action: .pair, host: origin.host(), code: code)
    case .signIn(let code, let email, _):
      guard let code else { return nil }
      return LinkConfirmation(action: .signIn, accountEmail: email, code: code)
    case .storeLink, .open:
      return nil
    }
  }
}
