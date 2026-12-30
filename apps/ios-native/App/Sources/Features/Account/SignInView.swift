import AuthenticationServices
import DuskKit
import SwiftUI

/// Sign in (design-spec 2.2): Apple and Google first, then the email code. Ends on the cloud and computer picker.
struct SignInView: View {
  @ScaledMetric(relativeTo: .title2) private var codeSize: CGFloat = 21
  var flow = FirstRunFlow.shared
  @Environment(DuskSession.self) private var session
  /// Shown from Settings: dismiss when signed in instead of moving on to the picker.
  var onSignedIn: (() -> Void)?
  var onClose: (() -> Void)?

  @State private var email = ""
  @State private var code = ""
  @State private var attempt: EmailSignIn?
  @State private var busy: Busy?
  @State private var failure: Failure?
  @State private var now = Date()
  @FocusState private var focus: Field?
  @Environment(\.openURL) private var openURL
  @Environment(\.webAuthenticationSession) private var webAuthentication

  enum Busy { case send, verify, resend, apple, google }

  struct Failure: Equatable {
    var error: AccountError
    var apple = false
    var message: String { error.signInMessage(apple: apple) }
  }

  private var account: AccountStore { session.account }
  enum Field { case email, code }

  var body: some View {
    Group {
      if let attempt { codePhase(attempt) } else { emailPhase }
    }
    .animation(FirstRunMotion.step, value: attempt)
    .animation(FirstRunMotion.step, value: failure)
    .task { await account.loadProviders() }
  }

  private var leading: FirstRunScreen<AnyView, AnyView, AnyView>.TopButton? {
    if let onClose { return .init(symbol: "xmark", label: "Close", action: onClose) }
    return .init(symbol: "chevron.left", label: "Back") { flow.back() }
  }

  /// iOS shows no providers at all when Apple is not offered (App Store 4.8).
  private var showProviders: Bool { account.providers.contains("apple") }

  // MARK: phase A

  private var emailPhase: some View {
    FirstRunScreen(
      leading: leading,
      hideArtWithKeyboard: true,
      art: { AnyView(PixelArtView(art: .key, size: 60)) },
      title: "Log in to dusk bot",
      message: "Log in to open your dusk cloud. Your own computer doesn't need an account."
    ) {
      AnyView(VStack(spacing: 16) {
        if showProviders {
          VStack(spacing: 8) {
            Button { Task { await apple() } } label: {
              FirstRunLabel(title: "Continue with Apple", symbol: "apple.logo", busy: busy == .apple)
            }
            .buttonStyle(.firstRunTonal)
            if account.providers.contains("google") {
              Button { Task { await google() } } label: {
                HStack(spacing: 8) {
                  GoogleMark().frame(width: 18, height: 18)
                  Text("Continue with Google")
                }
                .opacity(busy == .google ? 0 : 1)
                .overlay { if busy == .google { WorkingDots() } }
              }
              .buttonStyle(.firstRunTonal)
            }
          }
          HStack(spacing: 12) {
            Rectangle().fill(DuskColor.ink.opacity(0.08)).frame(height: 1)
            Text("Or").font(FirstRunType.legal).foregroundStyle(DuskColor.inkTertiary)
            Rectangle().fill(DuskColor.ink.opacity(0.08)).frame(height: 1)
          }
          .padding(.vertical, 4)
        }
        FirstRunField(label: "Email", invalid: failure?.error == .invalidEmail, focused: focus == .email) {
          TextField("name@example.com", text: $email)
            .keyboardType(.emailAddress)
            .textContentType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .submitLabel(.send)
            .focused($focus, equals: .email)
            .onSubmit { Task { await send() } }
            .onChange(of: email) { if failure != nil { failure = nil } }
        }
        if let failure { failureLine(failure) }
      }
      .padding(.top, 24))
    } actions: {
      AnyView(VStack(spacing: 8) {
        Button { Task { await send() } } label: { FirstRunLabel(title: "Send code", busy: busy == .send) }
          .buttonStyle(.firstRunPrimary)
          .disabled(email.trimmingCharacters(in: .whitespaces).isEmpty || busy != nil)
        legal
      })
    }
  }

  private var legal: some View {
    Text(Self.legalText)
      .font(DuskFont.geist(13, relativeTo: .footnote))
      .lineSpacing(7)
      .foregroundStyle(DuskColor.inkSecondary)
      .tint(DuskColor.ink)
      .multilineTextAlignment(.center)
      .padding(.top, 4)
  }

  private static let legalText: AttributedString = {
    var text = (try? AttributedString(markdown: "By continuing you agree to the [Terms of use](https://dusk.bot/terms) and the [Privacy policy](https://dusk.bot/privacy)"))
      ?? AttributedString("By continuing you agree to the Terms of use and the Privacy policy")
    for run in text.runs where run.link != nil { text[run.range].underlineStyle = .single }
    return text
  }()

  // MARK: phase B

  private func codePhase(_ attempt: EmailSignIn) -> some View {
    FirstRunScreen(
      leading: .init(symbol: "chevron.left", label: "Back") { change() },
      hideArtWithKeyboard: true,
      art: { AnyView(PixelArtView(art: .mailbox, size: 60)) },
      title: "Check your email",
      message: "We sent an 8-digit code to \(attempt.email)."
    ) {
      AnyView(VStack(spacing: 16) {
        FirstRunField(label: "Code", invalid: failure != nil, focused: focus == .code) {
          TextField("00000000", text: Binding(get: { code }, set: { code = String($0.filter(\.isNumber).prefix(8)) }))
            .font(.system(size: min(codeSize, 40), design: .monospaced))
            .tracking(3.4)
            .multilineTextAlignment(.center)
            .keyboardType(.numberPad)
            .textContentType(.oneTimeCode)
            .focused($focus, equals: .code)
            .onChange(of: code) { _, value in
              if failure != nil, !value.isEmpty { failure = nil }
              if value.count == 8 { Task { await verify() } }
            }
            .accessibilityLabel("Code")
        }
        if let failure { failureLine(failure) }
      }
      .padding(.top, 24))
    } actions: {
      AnyView(VStack(spacing: 8) {
        Button { Task { await verify() } } label: { FirstRunLabel(title: "Sign in", busy: busy == .verify) }
          .buttonStyle(.firstRunPrimary)
          .disabled(code.count != 8 || busy != nil)
        HStack(spacing: 8) {
          Button("Change email") { change() }
          TimelineView(.periodic(from: .now, by: 1)) { context in
            Button(busy == .resend ? "Sending…" : "Resend code") { Task { await resend() } }
              .disabled(context.date < attempt.resendAt || busy != nil)
          }
        }
        .buttonStyle(.firstRunQuiet)
      })
    }
    .onAppear { focus = .code }
  }

  private func failureLine(_ failure: Failure) -> some View {
    FirstRunProblemView(problem: FirstRunProblem(body: failure.message))
  }

  // MARK: actions

  private func send() async {
    guard busy == nil else { return }
    busy = .send
    defer { busy = nil }
    do throws(AccountError) {
      attempt = try await account.emailStart(email)
      failure = nil
      code = ""
    } catch {
      Haptics.play(.error)
      failure = Failure(error: error)
      if error == .useBrowser || error == .sso { await google() }
    }
  }

  private func resend() async {
    guard let current = attempt, busy == nil else { return }
    busy = .resend
    defer { busy = nil }
    do throws(AccountError) {
      attempt = try await account.emailStart(current.email)
      failure = nil
      code = ""
    } catch {
      Haptics.play(.error)
      failure = Failure(error: error)
    }
  }

  private func verify() async {
    guard code.count == 8, busy == nil else { return }
    busy = .verify
    defer { busy = nil }
    do throws(AccountError) {
      try await account.emailVerify(code)
      signedIn()
    } catch {
      Haptics.play(.error)
      failure = Failure(error: error)
      code = ""
    }
  }

  private func change() {
    attempt = nil
    code = ""
    failure = nil
    focus = .email
  }

  private func signedIn() {
    Haptics.play(.success)
    if let onSignedIn { onSignedIn() } else { flow.push(.picker) }
  }

  private func apple() async {
    guard busy == nil else { return }
    busy = .apple
    defer { busy = nil }
    do throws(AccountError) {
      let (credential, nonce) = try await AppleSignIn.run()
      try await account.signInWithApple(credential, nonce: nonce)
      signedIn()
    } catch {
      if error == .canceled { return }
      Haptics.play(.error)
      failure = Failure(error: error, apple: true)
    }
  }

  private func google() async {
    guard busy == nil || busy == .send else { return }
    busy = .google
    defer { busy = nil }
    do throws(AccountError) {
      try await BrowserSignIn.run(provider: "google", account: account, session: webAuthentication)
      signedIn()
    } catch {
      if error == .canceled { return }
      Haptics.play(.error)
      failure = Failure(error: error)
    }
  }
}

/// Google's four-colour G as Google publishes it (the paths of src/mobile/account/marks.tsx), 18pt.
struct GoogleMark: View {
  private static let paths: [(String, Color)] = [
    ("M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.8z", Color(red: 0x42 / 255, green: 0x85 / 255, blue: 0xF4 / 255)),
    ("M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.87-3c-1.08.72-2.45 1.15-4.08 1.15-3.13 0-5.79-2.12-6.74-4.97H1.27v3.1A12 12 0 0 0 12 24z", Color(red: 0x34 / 255, green: 0xA8 / 255, blue: 0x53 / 255)),
    ("M5.26 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.27a12 12 0 0 0 0 10.76z", Color(red: 0xFB / 255, green: 0xBC / 255, blue: 0x05 / 255)),
    ("M12 4.75c1.77 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l3.99 3.1C6.21 6.87 8.87 4.75 12 4.75z", Color(red: 0xEA / 255, green: 0x43 / 255, blue: 0x35 / 255)),
  ]

  var body: some View {
    Canvas { context, size in
      let scale = CGAffineTransform(scaleX: size.width / 24, y: size.height / 24)
      for (data, color) in Self.paths {
        context.fill(SVGPath.parse(data).applying(scale), with: .color(color))
      }
    }
    .accessibilityHidden(true)
  }
}

/// A minimal SVG path reader for brand marks: M L H V C S A Z, absolute and relative; arcs with equal radii.
enum SVGPath {
  static func parse(_ data: String) -> Path {
    var tokens: [String] = []
    var number = ""
    func flush() { if !number.isEmpty { tokens.append(number); number = "" } }
    for char in data {
      if char.isLetter && char != "e" {
        flush(); tokens.append(String(char))
      } else if char == "-" {
        if number.last == "e" { number.append(char) } else { flush(); number = "-" }
      } else if char == "," || char == " " {
        flush()
      } else if char == "." && number.contains(".") {
        flush(); number = "."
      } else {
        number.append(char)
      }
    }
    flush()

    var path = Path()
    var index = 0, command = "M"
    var current = CGPoint.zero, start = CGPoint.zero, lastControl: CGPoint?
    func next() -> CGFloat { defer { index += 1 }; return CGFloat(Double(tokens[index]) ?? 0) }
    while index < tokens.count {
      if let first = tokens[index].first, first.isLetter { command = tokens[index]; index += 1 }
      let relative = command == command.lowercased()
      let base = relative ? current : .zero
      switch command.uppercased() {
      case "M":
        current = CGPoint(x: base.x + next(), y: base.y + next())
        start = current
        path.move(to: current)
        command = relative ? "l" : "L"
        lastControl = nil
      case "L":
        current = CGPoint(x: base.x + next(), y: base.y + next())
        path.addLine(to: current)
        lastControl = nil
      case "H":
        current = CGPoint(x: (relative ? current.x : 0) + next(), y: current.y)
        path.addLine(to: current)
        lastControl = nil
      case "V":
        current = CGPoint(x: current.x, y: (relative ? current.y : 0) + next())
        path.addLine(to: current)
        lastControl = nil
      case "C":
        let c1 = CGPoint(x: base.x + next(), y: base.y + next())
        let c2 = CGPoint(x: base.x + next(), y: base.y + next())
        current = CGPoint(x: base.x + next(), y: base.y + next())
        path.addCurve(to: current, control1: c1, control2: c2)
        lastControl = c2
      case "S":
        let c1 = lastControl.map { CGPoint(x: 2 * current.x - $0.x, y: 2 * current.y - $0.y) } ?? current
        let c2 = CGPoint(x: base.x + next(), y: base.y + next())
        current = CGPoint(x: base.x + next(), y: base.y + next())
        path.addCurve(to: current, control1: c1, control2: c2)
        lastControl = c2
      case "A":
        let r = next()
        _ = next(); _ = next()
        let large = next() != 0, sweep = next() != 0
        let end = CGPoint(x: base.x + next(), y: base.y + next())
        arc(&path, from: current, to: end, radius: r, large: large, sweep: sweep)
        current = end
        lastControl = nil
      case "Z":
        path.closeSubpath()
        current = start
        lastControl = nil
      default:
        index += 1
      }
    }
    return path
  }

  /// An SVG arc with equal radii and no rotation, through its centre.
  private static func arc(_ path: inout Path, from p0: CGPoint, to p1: CGPoint, radius: CGFloat, large: Bool, sweep: Bool) {
    let mid = CGPoint(x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2)
    let dx = p1.x - p0.x, dy = p1.y - p0.y
    let chord = hypot(dx, dy)
    guard chord > 0 else { return }
    let r = max(radius, chord / 2)
    let h = sqrt(max(0, r * r - chord * chord / 4))
    let sign: CGFloat = large == sweep ? -1 : 1
    let center = CGPoint(x: mid.x - sign * h * dy / chord, y: mid.y + sign * h * dx / chord)
    let a0 = atan2(p0.y - center.y, p0.x - center.x), a1 = atan2(p1.y - center.y, p1.x - center.x)
    path.addArc(center: center, radius: r, startAngle: .radians(a0), endAngle: .radians(a1), clockwise: !sweep)
  }
}
