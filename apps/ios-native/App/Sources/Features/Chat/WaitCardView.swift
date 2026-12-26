import DuskKit
import SwiftUI

/// A step only the person can take, done right in the chat: a secret typed for the place, a site to sign in to, an app to
/// connect. Once done it leaves one quiet line.
struct WaitCardView: View {
  let card: WaitCard
  let name: String
  let desk: WaitDesk
  let threadId: String?
  /// The bot that asks.
  let botId: String?
  /// The place took a step.
  var onTaken: () -> Void = {}
  @Environment(DuskSession.self) private var session

  var body: some View {
    if let ending = card.ending {
      VStack(spacing: 6) {
        Text(ending)
          .font(DuskFont.caption)
          .foregroundStyle(DuskColor.inkTertiary)
          .multilineTextAlignment(.center)
        if let stuck = card.stuck {
          Text(stuck).font(DuskFont.caption).foregroundStyle(DuskColor.danger).multilineTextAlignment(.center)
          Button("Try again") { take(.resume) }
            .buttonStyle(AskButtonStyle(kind: .tonal))
            .environment(\.askAnswersStacked, false)
            .disabled(desk.isBusy(card.id))
        }
      }
      .frame(maxWidth: .infinity)
    } else {
      VStack(alignment: .leading, spacing: 12) {
        switch card.step {
        case .secret(let secret): SecretStep(card: card, secret: secret, desk: desk, threadId: threadId, botId: botId, skip: { take(.skip) })
        case .signIn(let signIn): SignInStep(signIn: signIn, busy: desk.isBusy(card.id), botId: botId, take: take)
        case .connector(let connector): ConnectorStep(card: card, connector: connector, desk: desk, threadId: threadId, botId: botId, take: take, onTaken: onTaken)
        }
        if case .failed(let words) = desk.states[card.id] { StepProblem(words: words) }
      }
      .askSurface()
      .animation(.easeOut(duration: 0.2), value: desk.states[card.id])
      .accessibilityElement(children: .contain)
      .accessibilityLabel("\(name) needs you for this step")
      .task(id: desk.states[card.id]) {
        // the row settles by the live stream; one that missed it is read again
        guard let state = desk.states[card.id], state != .working else { return }
        onTaken()
        try? await Task.sleep(for: .seconds(3))
        if !Task.isCancelled { onTaken() }
      }
    }
  }

  private func take(_ move: WaitDesk.Move) {
    Haptics.play(move == .skip ? .light : .success)
    Task {
      await desk.take(move, card, client: session.client, botId: botId, threadId: threadId)
      if case .failed = desk.states[card.id] { Haptics.play(.error) }
    }
  }
}

private struct StepHead: View {
  let title: String
  let sentence: String
  var reason: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(title).font(DuskFont.geist(16, .semibold)).foregroundStyle(DuskColor.ink).accessibilityAddTraits(.isHeader)
      Group {
        if let reason { Text(reason) }
        if !sentence.isEmpty { Text(sentence) }
      }
      .font(DuskFont.geist(15, relativeTo: .subheadline))
      .foregroundStyle(DuskColor.inkSecondary)
    }
    .fixedSize(horizontal: false, vertical: true)
  }
}

private struct StepProblem: View {
  let words: String

  var body: some View {
    Label(words, systemImage: "exclamationmark.circle")
      .font(DuskFont.geist(14, relativeTo: .footnote))
      .foregroundStyle(DuskColor.danger)
      .fixedSize(horizontal: false, vertical: true)
      .transition(.opacity)
  }
}

/// A card's answers side by side, or one under another when they don't fit.
private struct StepAnswers<Content: View>: View {
  @ViewBuilder let content: Content

  var body: some View {
    ViewThatFits(in: .horizontal) {
      HStack(spacing: 8) { content }.environment(\.askAnswersStacked, false)
      VStack(spacing: 8) { content }.environment(\.askAnswersStacked, true)
    }
  }
}

private extension View {
  func stepField() -> some View {
    font(DuskFont.bubble)
      .textInputAutocapitalization(.never)
      .autocorrectionDisabled()
      .cardField(insets: EdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12))
      .background(DuskColor.app, in: .rect(cornerRadius: 10, style: .continuous))
      // keys, addresses and passwords read left to right in any language
      .environment(\.layoutDirection, .leftToRight)
  }
}

/// Security: what is typed lives in this view alone until it is sealed and sent; it is dropped once the place has it.
private struct SecretStep: View {
  let card: WaitCard
  let secret: WaitCard.Secret
  let desk: WaitDesk
  let threadId: String?
  let botId: String?
  let skip: () -> Void
  @Environment(DuskSession.self) private var session
  @State private var typed: WaitDesk.Typed

  init(card: WaitCard, secret: WaitCard.Secret, desk: WaitDesk, threadId: String?, botId: String?, skip: @escaping () -> Void) {
    (self.card, self.secret, self.desk, self.threadId, self.botId, self.skip) = (card, secret, desk, threadId, botId, skip)
    var typed = WaitDesk.Typed()
    if case .email(let address) = secret.use { typed.address = address }
    _typed = State(initialValue: typed)
  }

  private var busy: Bool { desk.isBusy(card.id) }
  private var allowed: Bool { !secret.needsAdmin || session.place?.canWriteSettings == true }
  private var isEmail: Bool { if case .email = secret.use { true } else { false } }
  private var ready: Bool {
    !typed.value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && (!isEmail || typed.address.contains("@"))
  }

  var body: some View {
    StepHead(title: secret.label, sentence: allowed ? secret.sentence : "This phone can't change settings here. Add the key in dusk bot on your computer.")
    if allowed {
      VStack(spacing: 8) {
        if isEmail {
          TextField("Email address", text: $typed.address).keyboardType(.emailAddress).textContentType(.emailAddress).stepField().accessibilityLabel("Email address")
        }
        if secret.isLogin {
          TextField("Username or email", text: $typed.username).textContentType(.username).stepField().accessibilityLabel("Username or email")
        }
        SecureField(secret.isLogin ? "Password" : secret.placeholder.isEmpty ? secret.label : secret.placeholder, text: $typed.value)
          .textContentType(.password)
          .submitLabel(.go)
          .onSubmit { if ready { send() } }
          .stepField()
          .accessibilityLabel(secret.isLogin ? "Password" : secret.label)
        if secret.isLogin {
          // a second hidden field makes iOS take this for a sign-up and offer to invent a new password
          TextField("Setup key (optional)", text: $typed.totp).stepField().accessibilityLabel("Authenticator setup key, optional")
        }
      }
      if secret.canBeKept {
        Toggle("Save to Vault", isOn: $typed.keep)
          .font(DuskFont.geist(15, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink)
          .tint(DuskColor.success)
          .frame(minHeight: DuskMetric.touch)
      }
      if let help = secret.help {
        Link("Where to get this key", destination: help)
          .font(DuskFont.geist(14, .medium, relativeTo: .footnote))
          .foregroundStyle(DuskColor.ink)
          .frame(minHeight: DuskMetric.touch)
      }
      Label(secret.note, systemImage: "lock").font(DuskFont.caption).foregroundStyle(DuskColor.inkTertiary)
    }
    StepAnswers {
      Button("Not now", action: skip).buttonStyle(AskButtonStyle(kind: .quiet))
      if allowed {
        Button("Save securely", action: send).buttonStyle(AskButtonStyle(kind: .filled)).disabled(!ready)
      }
    }
    .disabled(busy)
  }

  private func send() {
    guard !busy else { return }
    Haptics.play(.success)
    Task {
      if await desk.submit(card, typed, client: session.client, botId: botId, threadId: threadId) {
        typed = WaitDesk.Typed()
      } else {
        Haptics.play(.error)
      }
    }
  }
}

private struct SignInStep: View {
  let signIn: WaitCard.SignIn
  let busy: Bool
  let botId: String?
  let take: (WaitDesk.Move) -> Void
  @Environment(Navigator.self) private var navigator

  var body: some View {
    StepHead(title: signIn.title, sentence: signIn.sentence, reason: signIn.reason)
    StepAnswers {
      Button("Skip") { take(.skip) }
        .buttonStyle(AskButtonStyle(kind: .quiet))
        .accessibilityHint("Your bot goes on without it")
      Button("Done") { take(.done) }.buttonStyle(AskButtonStyle(kind: signIn.opensHere ? .tonal : .filled))
      if signIn.opensHere, let botId {
        Button("Open browser") {
          Haptics.play(.light)
          navigator.computerBotId = botId
        }
        .buttonStyle(AskButtonStyle(kind: .filled))
      }
    }
    .disabled(busy)
  }
}

private struct ConnectorStep: View {
  let card: WaitCard
  let connector: WaitCard.Connector
  let desk: WaitDesk
  let threadId: String?
  let botId: String?
  let take: (WaitDesk.Move) -> Void
  let onTaken: () -> Void
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  @State private var page: URL?
  @State private var alias = ""

  private var allowed: Bool { connector.isServer || session.place?.canWriteSettings == true }
  private var problem: String? {
    if case .failed(let words) = desk.states[card.id] { return words }
    return connector.error
  }
  /// The app has an account already, so a second one needs a name of its own.
  private var needsAlias: Bool {
    problem?.firstMatch(of: /(?i)account alias.*(?:not replaced|already in use)/) != nil
  }

  var body: some View {
    StepHead(title: connector.title, sentence: allowed ? connector.sentence : "This phone can't connect apps here. Connect it in dusk bot on your computer.")
    if needsAlias {
      TextField("Account label (work, personal…)", text: $alias).stepField()
    } else if desk.states[card.id] == nil, let error = connector.error {
      StepProblem(words: error)
    }
    if allowed, connector.state != .connected {
      Text("Sign in on the page that opens, never in chat.").font(DuskFont.caption).foregroundStyle(DuskColor.inkTertiary)
    }
    StepAnswers {
      Button("Not now") { take(.skip) }.buttonStyle(AskButtonStyle(kind: .quiet))
      if connector.state == .connected {
        Button("Continue task") { take(.resume) }.buttonStyle(AskButtonStyle(kind: .filled))
      } else if allowed {
        Button(label, action: connect)
          .buttonStyle(AskButtonStyle(kind: connector.state == .authorizing ? .tonal : .filled))
          .disabled(needsAlias && alias.trimmingCharacters(in: .whitespaces).isEmpty)
      }
    }
    .disabled(desk.isBusy(card.id))
    .sheet(item: Binding(get: { page.map(BrowserPage.init) }, set: { if $0 == nil { page = nil } }), onDismiss: { Task { await check() } }) { page in
      SafariSheet(url: page.url).ignoresSafeArea()
    }
    .task(id: "\(connector.state.rawValue)|\(scenePhase == .active)") {
      // the app's own page says nothing back, so the place is asked, for as long as that page works
      guard connector.state == .authorizing, scenePhase == .active else { return }
      for _ in 0..<180 {
        if await check() { return }
        try? await Task.sleep(for: .seconds(4))
        if Task.isCancelled { return }
      }
    }
  }

  private var label: String {
    switch connector.state {
    case .authorizing: "Open again"
    case .failed: "Try again"
    default: connector.isServer ? "Sign in" : "Connect"
    }
  }

  private func connect() {
    Haptics.play(.light)
    let name = alias.trimmingCharacters(in: .whitespaces)
    Task {
      page = await desk.connect(card, alias: needsAlias ? name : nil, client: session.client, botId: botId, threadId: threadId)
      if page == nil { Haptics.play(.error) } else { onTaken() }
    }
  }

  @discardableResult private func check() async -> Bool {
    guard let client = session.client, let botId, let threadId,
          let connected = try? await client.checkConnectorCard(botId: botId, threadId: threadId, messageId: card.id), connected else { return false }
    page = nil
    onTaken()
    return true
  }
}

/// A row this app has no drawing for: what it is, its words, and where to see it.
struct StandInView: View {
  let standIn: StandIn

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(standIn.title).font(DuskFont.geist(16, .semibold)).foregroundStyle(DuskColor.ink).accessibilityAddTraits(.isHeader)
      if let text = standIn.text { MessageMarkdown(text: text) }
      Text(standIn.sentence).font(DuskFont.geist(14, relativeTo: .footnote)).foregroundStyle(DuskColor.inkSecondary)
    }
    .fixedSize(horizontal: false, vertical: true)
    .askSurface()
  }
}
