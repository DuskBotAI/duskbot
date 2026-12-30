import AVFoundation
import DuskKit
import Observation
import SwiftUI
import VisionKit

/// Where first run stands and what it is doing: the step on screen, a link waiting for a yes, the attempt in flight
/// and its failure, and the Success moment after a link. Owner-locked order: Get started, Sign in, then the place
/// (cloud and computer picker, or scan / code). "Connect your AI" is desktop only.
@MainActor
@Observable
final class FirstRunFlow {
  static let shared = FirstRunFlow()

  enum Step: Equatable {
    case welcome
    case signIn
    case picker
    case code
    case paste
    case confirm(LinkConfirmation, link: String)
  }

  /// What Success shows over Home once a link lands.
  struct Linked: Equatable {
    var name: String
  }

  var steps: [Step] = [.welcome]
  var step: Step { steps.last ?? .welcome }
  var linking = false
  /// A link that opened the app is still being looked up: first run shows its ground, not Welcome, until it lands.
  private(set) var classifying = false
  var problem: FirstRunProblem?
  /// The last scan failed: the code step offers "Scan again".
  var scanFailed = false
  var cameraDenied = false
  var scannerOpen = false
  /// A pairing or sign-in link opened while a place is already in use: confirm in a sheet over the app.
  var pendingLink: (confirmation: LinkConfirmation, link: String)?
  var linked: Linked?
  /// First run is shown from inside the app ("Link another computer").
  var addingPlace = false

  @ObservationIgnored private var session: DuskSession { AppModel.shared.session }
  @ObservationIgnored private var placeAtLinkStart: String?
  /// The link the app was launched with, already taken in before the first frame; its later delivery is skipped.
  @ObservationIgnored private var launchLink: URL?

  /// A link was redeemed and its place is opening: first run has left the screen, Success should already cover it.
  var linkedPlaceOpening: Bool {
    linking && session.phase == .connecting && session.place != nil && session.place?.id != placeAtLinkStart
  }

  /// Where "Log in to dusk cloud" goes: the picker when an account is already signed in.
  var accountStep: Step { session.account.profile == nil ? .signIn : .picker }

  func push(_ next: Step) {
    problem = nil
    withAnimation(FirstRunMotion.step) { steps.append(next) }
  }

  func back() {
    problem = nil
    guard steps.count > 1 else { return }
    withAnimation(FirstRunMotion.step) { _ = steps.removeLast() }
  }

  func reset() {
    problem = nil
    scanFailed = false
    steps = [.welcome]
  }

  // MARK: links from outside

  /// The link a cold start carries, taken in as the scene connects so the first frame is already its step.
  func openAtLaunch(_ url: URL) {
    guard open(url) else { return }
    launchLink = url
  }

  /// A pairing, sign-in or open link opened the app. Returns false for anything that is not a dusk bot link.
  @discardableResult
  func open(_ url: URL) -> Bool {
    if let launchLink, launchLink == url {
      self.launchLink = nil
      return true
    }
    let parsed: ScannedInput
    do throws(DuskError) {
      parsed = try PairingLink.parse(url.absoluteString)
    } catch {
      return false
    }
    let link = url.absoluteString
    switch parsed {
    case .open(let target):
      PushCenter.shared.pendingOpen = ChatTarget(target)
    case .storeLink:
      _ = fail(Self.problem(.storeQR, name: nil))
    case .typedCode(let code):
      classifying = true
      Task {
        let resolved = try? await PairingLink.lookup(code: code, linkService: session.linkService)
        confirm(resolved.map(LinkConfirmation.init(pairing:)) ?? parsed.confirmation, link: link)
        classifying = false
      }
    case .pairing, .legacy, .signIn:
      confirm(parsed.confirmation, link: link)
    }
    return true
  }

  /// Every pairing and sign-in link from outside waits on a tap: in first run as a step, over the app as a sheet.
  private func confirm(_ confirmation: LinkConfirmation?, link: String) {
    guard let confirmation else { return }
    if session.place == nil || session.phase == .unpaired || session.phase == .refused {
      reset()
      push(.confirm(confirmation, link: link))
    } else {
      pendingLink = (confirmation, link)
    }
  }

  // MARK: scanning

  /// `openScanner` (design-spec 2.1): ask for the camera when it was never asked, open the scanner after 450ms when
  /// granted, show the camera-off line when refused, and go to the code step on a phone with no camera.
  func openScanner() async {
    problem = nil
    guard DataScannerViewController.isSupported else {
      push(.code)
      return
    }
    var status = AVCaptureDevice.authorizationStatus(for: .video)
    if status == .notDetermined {
      status = await AVCaptureDevice.requestAccess(for: .video) ? .authorized : .denied
    }
    guard status == .authorized else {
      Haptics.play(.error)
      withAnimation(FirstRunMotion.step) { cameraDenied = true }
      return
    }
    cameraDenied = false
    try? await Task.sleep(for: .milliseconds(450))
    scannerOpen = true
  }

  /// The scanner read a code.
  func scanned(_ text: String) async {
    Haptics.play(.medium)
    let ok = await link(text)
    if ok {
      scannerOpen = false
    } else {
      scannerOpen = false
      scanFailed = true
      if step != .code { push(.code) }
    }
  }

  // MARK: linking

  /// Links whatever the scanner, a field or a link produced. Returns whether this phone is now on a place.
  @discardableResult
  func link(_ input: String) async -> Bool {
    guard !linking else { return false }
    problem = nil
    placeAtLinkStart = session.place?.id
    linking = true
    defer { linking = false }
    let parsed: ScannedInput
    do throws(DuskError) {
      parsed = try PairingLink.parse(input)
    } catch {
      return fail(Self.problem(for: error, name: nil, via: []))
    }
    switch parsed {
    case .storeLink:
      return fail(Self.problem(.storeQR, name: nil))
    case .signIn(let code, _, _):
      guard let code else { return fail(Self.problem(.signIn, name: nil)) }
      return await signInWithPhoneCode(code)
    case .open:
      return fail(Self.problem(.invalid, name: nil))
    case .legacy(let origin, _, _):
      do throws(DuskError) {
        try await session.pair(input)
      } catch {
        return fail(Self.problem(for: error, name: origin.host(), via: []))
      }
    case .pairing(let payload):
      do throws(DuskError) {
        try await session.pair(input)
      } catch {
        return fail(Self.problem(for: error, name: payload.workspace.name, via: payload.via))
      }
    case .typedCode:
      do throws(DuskError) {
        try await session.pair(input)
      } catch {
        if case .network = error { return fail(Self.problem(.relayUnavailable, name: nil)) }
        return fail(Self.problem(for: error, name: nil, via: []))
      }
    }
    succeeded()
    return true
  }

  /// Opens a dusk cloud on the account: a pairing grant from the account, then `/api/pair` on the cloud.
  func link(cloud: AccountCloud) async throws(AccountError) {
    try await session.pairCloud(cloud)
    succeeded()
  }

  /// Opens a computer on the account through the v2 link the account mints for it.
  func link(computer: AccountComputer) async throws(AccountError) {
    try await session.pairComputer(computer)
    succeeded()
  }

  @discardableResult
  private func signInWithPhoneCode(_ code: String) async -> Bool {
    do throws(AccountError) {
      try await session.account.phoneCode(code)
      Haptics.play(.success)
      if case .confirm = step { steps = [.welcome] }
      if step != .picker { push(.picker) }
      return true
    } catch {
      return fail(FirstRunProblem(body: error.signInMessage()))
    }
  }

  private func succeeded() {
    Haptics.play(.success)
    problem = nil
    scanFailed = false
    pendingLink = nil
    linked = Linked(name: session.place?.label ?? "Your computer")
    addingPlace = false
    steps = [.welcome]
  }

  private func fail(_ problem: FirstRunProblem) -> Bool {
    Haptics.play(.error)
    withAnimation(FirstRunMotion.step) { self.problem = problem }
    return false
  }

  // MARK: failure copy (design-spec 2.5, en `mobile.onboarding.err.*`)

  enum Kind {
    case expired, unknown, storeQR, used, signIn, limited, unreachable, network, mismatch, refused, relayUnavailable, invalid, unsupported, accountOffline
  }

  static func problem(_ kind: Kind, name: String?) -> FirstRunProblem {
    let who = name.flatMap { $0.isEmpty ? nil : $0 } ?? "your computer"
    let Who = name.flatMap { $0.isEmpty ? nil : $0 } ?? "Your computer"
    switch kind {
    case .expired:
      return FirstRunProblem(title: "That code expired", body: "Codes last ten minutes. On your computer, open Settings › Phone and choose New code, then try again.")
    case .unknown:
      return FirstRunProblem(title: "We couldn't find that code", body: "Check the code and try again. Only a code from Settings › Phone on your computer works here, and it lasts ten minutes.", action: .signIn)
    case .storeQR:
      return FirstRunProblem(title: "That's the App Store code", body: "You already have the app. On your computer, choose Scan a QR code in Settings › Phone and scan the code it shows.")
    case .used:
      return FirstRunProblem(title: "That code was already used", body: "Each code links one phone. Make a new one on your computer.")
    case .signIn:
      return FirstRunProblem(title: "This is a dusk cloud", body: "A phone opens a dusk cloud by logging in with your account. No code needed.", action: .signIn)
    case .limited:
      return FirstRunProblem(title: "Too many tries", body: "Wait a minute, then try again.")
    case .unreachable:
      return FirstRunProblem(title: "Can't reach your computer", body: "Couldn't reach \(who). Check that it's on and online, then try again.")
    case .network:
      return FirstRunProblem(title: "Not on the same network", body: "Your phone couldn't reach \(who) directly. Join the same Wi-Fi as your computer and try again.")
    case .mismatch:
      return FirstRunProblem(title: "That code is for another computer", body: "Make a new code on the computer you want to link.")
    case .refused:
      return FirstRunProblem(title: "The link was refused", body: "\(Who) turned down this phone. Make a new code and try again.")
    case .relayUnavailable:
      return FirstRunProblem(title: "The link service didn't answer", body: "Couldn't reach \(who) through the link service. Try again in a moment.")
    case .invalid:
      return FirstRunProblem(title: "That isn't a phone code", body: "Scan the QR code in Settings › Phone on your computer, or check the code and try again.")
    case .unsupported:
      return FirstRunProblem(title: "This phone can't link securely", body: "It's missing the encryption the link needs. Update the system, or link from another phone.")
    case .accountOffline:
      return FirstRunProblem(title: "Can't reach dusk cloud", body: "Check that your phone is online, then try again.")
    }
  }

  static func problem(for error: DuskError, name: String?, via: [MobileTransport]) -> FirstRunProblem {
    switch error {
    case .pairing(let failure):
      switch failure {
      case .expired: return problem(.expired, name: name)
      case .unknownCode: return problem(.unknown, name: name)
      case .alreadyUsed: return problem(.used, name: name)
      case .signInInstead: return problem(.signIn, name: name)
      case .rateLimited: return problem(.limited, name: name)
      case .refused: return problem(.refused, name: name)
      case .environmentMismatch: return problem(.mismatch, name: name)
      case .unreachable:
        let lanOnly = !via.isEmpty && via.allSatisfy {
          if case .companion(_, let net, _) = $0 { return net == "lan" || net == "bonjour" }
          return false
        }
        return problem(lanOnly ? .network : .unreachable, name: name)
      case .notAPairingLink(let what):
        switch what {
        case "store": return problem(.storeQR, name: name)
        case "signin": return problem(.signIn, name: name)
        default: return problem(.invalid, name: name)
        }
      case .malformed: return problem(.invalid, name: name)
      }
    case .network, .asleep: return problem(.unreachable, name: name)
    case .unauthorized, .gone: return problem(.refused, name: name)
    case .http(let status, _, _):
      if status == 429 { return problem(.limited, name: name) }
      if status == 410 { return problem(.expired, name: name) }
      if status == 409 { return problem(.used, name: name) }
      if status >= 500 { return problem(.unreachable, name: name) }
      return problem(.unknown, name: name)
    case .keychain: return problem(.unsupported, name: name)
    default: return problem(.invalid, name: name)
    }
  }
}
