import AuthenticationServices
import DuskKit
import SwiftUI
import UIKit

/// Sign in with Apple in the system sheet, with a nonce whose sha-256 the identity token carries.
@MainActor
enum AppleSignIn {
  /// The controller holds its delegate weakly; this keeps it alive until the sheet answers.
  private static var pending: Delegate?

  /// The system sheet's credential and the nonce whose hash it carries.
  static func run() async throws(AccountError) -> (AppleCredential, AppleNonce) {
    let nonce = AppleNonce.make()
    let request = ASAuthorizationAppleIDProvider().createRequest()
    request.requestedScopes = [.fullName, .email]
    request.nonce = nonce.hash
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
            let code = apple.authorizationCode.map({ String(decoding: $0, as: UTF8.self) }) else { throw .failed("no apple token") }
      return (AppleCredential(identityToken: token, authorizationCode: code, givenName: apple.fullName?.givenName, familyName: apple.fullName?.familyName), nonce)
    case .failure(let error):
      if let error = error as? ASAuthorizationError, error.code == .canceled { throw .canceled }
      throw .failed("apple \(error)")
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
  static func run(provider: String, account: AccountStore, session: WebAuthenticationSession) async throws(AccountError) {
    let url = try account.webSignInURL(provider: provider)
    let callback: URL
    do {
      callback = try await session.authenticate(using: url, callback: .customScheme("duskbot"), preferredBrowserSession: .shared, additionalHeaderFields: [:])
    } catch {
      if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin { throw .canceled }
      throw .oauth("oauth_failed")
    }
    try await account.completeWebSignIn(callback)
  }
}
