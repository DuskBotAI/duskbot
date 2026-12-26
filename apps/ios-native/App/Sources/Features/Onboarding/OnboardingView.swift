import DuskKit
import SwiftUI

/// First run when no place is in use, and the re-link screen when the place refused this phone. Owner-locked order:
/// Get started, Sign in, then the place.
struct OnboardingView: View {
  @Environment(DuskSession.self) private var session
  var flow = FirstRunFlow.shared
  /// Shown from inside the app to link another computer; adds a close button.
  var onClose: (() -> Void)?

  @State private var relinking = false

  var body: some View {
    ZStack {
      DuskColor.app.ignoresSafeArea()
      if session.phase == .refused, session.place != nil, !relinking, onClose == nil, !linkOpened {
        RefusedPlaceView(onRelink: { withAnimation(FirstRunMotion.step) { relinking = true } })
          .transition(.opacity)
      } else if !(flow.classifying && flow.step == .welcome) {
        stepView(flow.step)
          .id(stepKey(flow.step))
          .transition(.asymmetric(insertion: .opacity.combined(with: .offset(y: 8)), removal: .opacity))
      }
    }
    .animation(FirstRunMotion.step, value: stepKey(flow.step))
    .fullScreenCover(isPresented: Binding(get: { flow.scannerOpen }, set: { flow.scannerOpen = $0 })) {
      PairingScannerView()
    }
    .onAppear { flow.addingPlace = onClose != nil }
    #if DEBUG
    .task { await FirstRunPreviewLaunch.apply(flow) }
    #endif
  }

  @ViewBuilder
  private func stepView(_ step: FirstRunFlow.Step) -> some View {
    switch step {
    case .welcome: WelcomeStep(onClose: onClose)
    case .signIn: SignInView()
    case .picker: CloudPickerView()
    case .code: PairingCodeStep(mode: .code)
    case .paste: PairingCodeStep(mode: .paste)
    case .confirm(let confirmation, let link): PairingConfirmStep(confirmation: confirmation, link: link)
    }
  }

  /// A pairing or sign-in link opened from outside waits on its confirm step, in front of the refused screen.
  private var linkOpened: Bool {
    if case .confirm = flow.step { return true }
    return false
  }

  private func stepKey(_ step: FirstRunFlow.Step) -> String {
    switch step {
    case .welcome: "welcome"
    case .signIn: "signIn"
    case .picker: "picker"
    case .code: "code"
    case .paste: "paste"
    case .confirm(_, let link): "confirm.\(link)"
    }
  }
}

// MARK: welcome

/// Welcome / Get started (design-spec 2.1).
struct WelcomeStep: View {
  var flow = FirstRunFlow.shared
  var onClose: (() -> Void)?
  @Environment(\.openURL) private var openURL

  var body: some View {
    FirstRunScreen(
      leading: onClose.map { close in .init(symbol: "xmark", label: "Close", action: close) },
      art: { MascotTrio(scale: 1.4) },
      title: onClose == nil ? "Your bots, on your phone" : "Link another computer",
      message: "In dusk bot on your computer, go to Settings › Phone and scan the QR. On dusk cloud? Log in instead."
    ) {
      VStack(spacing: 16) {
        if flow.cameraDenied {
          CameraOffNote()
        }
        if let problem = flow.problem {
          FirstRunProblemView(problem: problem) { action in
            if action == .signIn { flow.push(flow.accountStep) }
          }
        }
      }
      .padding(.top, 20)
    } actions: {
      Button { Task { await flow.openScanner() } } label: {
        FirstRunLabel(title: "Scan a QR code", symbol: "qrcode")
      }
      .buttonStyle(.firstRunPrimary)
      Button { flow.push(flow.accountStep) } label: {
        FirstRunLabel(title: "Log in to dusk cloud", symbol: "person")
      }
      .buttonStyle(.firstRunTonal)
      Button { flow.push(.code) } label: {
        FirstRunLabel(title: "Enter a code", symbol: "keyboard")
      }
      .buttonStyle(.firstRunQuiet)
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 4) { downloadLine }
        VStack(spacing: 2) { downloadLine }.multilineTextAlignment(.center)
      }
      .font(FirstRunType.footer)
      .frame(minHeight: 32)
    }
  }
}

extension WelcomeStep {
  @ViewBuilder private var downloadLine: some View {
    Text("Need dusk bot on your computer?").foregroundStyle(DuskColor.inkSecondary)
    Button("Get it at dusk.bot") { openURL(URL(string: "https://dusk.bot/download")!) }
      .fontWeight(.semibold)
      .underline()
      .foregroundStyle(DuskColor.ink)
  }
}

/// Scanning was asked for with the camera off: what to do about it.
struct CameraOffNote: View {
  @Environment(\.openURL) private var openURL

  var body: some View {
    VStack(spacing: 4) {
      Text("The camera is off").font(FirstRunType.errorTitle).foregroundStyle(DuskColor.ink)
      Text("Turn the camera on in settings, or type the code.")
        .font(FirstRunType.errorBody)
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
      Button("Open settings") {
        if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
      }
      .font(FirstRunType.errorTitle)
      .foregroundStyle(DuskColor.ink)
      .underline()
      .frame(minHeight: 44)
    }
    .frame(maxWidth: .infinity)
    .transition(.opacity.combined(with: .offset(y: 6)))
  }
}

// MARK: confirm

/// A pairing link opened the app: ask before linking (design-spec 2.5 Confirm).
struct PairingConfirmStep: View {
  let confirmation: LinkConfirmation
  let link: String
  var flow = FirstRunFlow.shared
  var onDone: (() -> Void)?

  var body: some View {
    FirstRunScreen(
      art: { PixelArtView(art: confirmation.action == .pair ? .computer : .cloud, size: 84) },
      title: title,
      message: message
    ) {
      if let problem = flow.problem {
        FirstRunProblemView(problem: problem) { action in
          if action == .signIn { flow.push(flow.accountStep) }
        }
        .padding(.top, 20)
      }
    } actions: {
      Button {
        Task {
          if await flow.link(link) { onDone?() }
        }
      } label: {
        FirstRunLabel(title: flow.problem == nil ? (confirmation.action == .pair ? "Link" : "Log in") : "Try again", busy: flow.linking)
      }
      .buttonStyle(.firstRunPrimary)
      .disabled(flow.linking)
      Button("Cancel") {
        if let onDone { onDone() } else { flow.reset() }
      }
      .buttonStyle(.firstRunQuiet)
    }
  }

  private var title: String {
    switch confirmation.action {
    case .pair:
      if let name = confirmation.placeName ?? confirmation.host { return "Link this phone to \(name)?" }
      return "Link this phone?"
    case .signIn:
      if let email = confirmation.accountEmail { return "Log in as \(email)?" }
      return "Log in to dusk cloud?"
    }
  }

  private var message: String {
    var lines: [String] = []
    switch confirmation.action {
    case .pair:
      if let host = confirmation.host { lines.append("It connects to \(host).") }
      if let code = confirmation.code, confirmation.placeName == nil { lines.append("Code \(code).") }
      if let email = confirmation.accountEmail { lines.append("It also logs in to dusk cloud as \(email).") }
      lines.append("This phone sees the same bots and chats.")
    case .signIn:
      lines.append("This phone logs in to dusk cloud with the code in the link.")
    }
    lines.append("Only go on if you opened this link yourself.")
    return lines.joined(separator: " ")
  }
}

// MARK: refused

/// The place answered but no longer takes this phone's session (design-spec 2.14 Refused).
struct RefusedPlaceView: View {
  @Environment(DuskSession.self) private var session
  var onRelink: () -> Void
  @State private var confirmRemove = false

  var body: some View {
    FirstRunScreen(
      art: { PixelArtView(art: .computer, size: 84) },
      title: "Can't reach \(session.place?.label ?? "your computer")",
      message: "It answered but didn't take this phone's link. It may still be starting, so this phone keeps trying. If it keeps happening, link this phone again."
    ) {
      OtherPlacesList().padding(.top, 24)
    } actions: {
      Button("Link this phone again", action: onRelink).buttonStyle(.firstRunPrimary)
      Button("Remove from this phone", role: .destructive) { confirmRemove = true }
        .buttonStyle(.firstRunQuietDanger)
    }
    .confirmRemovePlace(isPresented: $confirmRemove)
  }
}
