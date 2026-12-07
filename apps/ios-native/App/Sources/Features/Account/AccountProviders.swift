import AuthenticationServices
import CryptoKit
import SwiftUI
import UIKit

/// Sign in with Apple in the system sheet, with a nonce whose sha-256 the identity token carries.
@MainActor
enum AppleSignIn {
  struct Credential {
    var identityToken: String
    var authorizationCode: String
    var rawNonce: String
    var givenName: String?
    var familyName: String?
  }

  /// The controller holds its delegate weakly; this keeps it alive until the sheet answers.
  private static var pending: Delegate?

  static func run() async throws(AccountFailure) -> Credential {
    let raw = AccountStore.randomToken()
    let hash = AccountStore.sha256(raw).map { String(format: "%02x", $0) }.joined()
    let request = ASAuthorizationAppleIDProvider().createRequest()
    request.requestedScopes = [.fullName, .email]
    request.nonce = hash
    let delegate = Delegate()
    pending = delegate
    defer { pending = nil }
    let controller = ASAuthorizationController(authorizationRequests: [request])
    controller.delegate = delegate
    controller.presentationContextProvider = delegate
    let result: Result<ASAuthorization, any Error> = await withCheckedContinuation { continuation in
      delegate.continuation = continuation
      controller.performRequests()
    }
    switch result {
    case .success(let authorization):
      guard let apple = authorization.credential as? ASAuthorizationAppleIDCredential,
            let token = apple.identityToken.map({ String(decoding: $0, as: UTF8.self) }),
            let code = apple.authorizationCode.map({ String(decoding: $0, as: UTF8.self) }) else { throw .apple("failed") }
      return Credential(identityToken: token, authorizationCode: code, rawNonce: raw,
                        givenName: apple.fullName?.givenName, familyName: apple.fullName?.familyName)
    case .failure(let error):
      if let error = error as? ASAuthorizationError, error.code == .canceled { throw .canceled }
      throw .apple("failed")
    }
  }

  private final class Delegate: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    var continuation: CheckedContinuation<Result<ASAuthorization, any Error>, Never>?

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
      continuation?.resume(returning: .success(authorization))
      continuation = nil
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: any Error) {
      continuation?.resume(returning: .failure(error))
      continuation = nil
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
      let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first!
      return scene.keyWindow ?? UIWindow(windowScene: scene)
    }
  }
}

/// Google (or Apple) through the account service's app sign-in with PKCE (protocol.md 1.7), in
/// `ASWebAuthenticationSession`, coming back on `duskbot://auth`.
@MainActor
enum BrowserSignIn {
  static func run(provider: String, origin: URL, session: WebAuthenticationSession) async throws(AccountFailure) {
    let verifier = AccountStore.randomToken(32)
    let state = AccountStore.randomToken(24)
    let challenge = AccountStore.sha256(verifier).base64EncodedString()
      .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    var components = URLComponents(url: origin.appending(path: "/v1/auth/app/start"), resolvingAgainstBaseURL: false)!
    components.queryItems = [
      URLQueryItem(name: "provider", value: provider),
      URLQueryItem(name: "code_challenge", value: challenge),
      URLQueryItem(name: "code_challenge_method", value: "S256"),
      URLQueryItem(name: "state", value: state),
      URLQueryItem(name: "redirect_uri", value: "duskbot://auth"),
      URLQueryItem(name: "landing", value: "page"),
    ]
    guard let url = components.url else { throw .oauth("oauth_failed") }
    let callback: URL
    do {
      callback = try await session.authenticate(using: url, callback: .customScheme("duskbot"), preferredBrowserSession: .shared, additionalHeaderFields: [:])
    } catch {
      if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin { throw .canceled }
      throw .oauth("oauth_failed")
    }
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard callback.host() == "auth", value("state") == state else { throw .oauth("oauth_failed") }
    if let error = value("error") { throw .oauth(error) }
    guard let code = value("code") else { throw .oauth("oauth_failed") }
    try await AccountStore.shared.redeemBrowserCode(code, verifier: verifier)
  }
}
