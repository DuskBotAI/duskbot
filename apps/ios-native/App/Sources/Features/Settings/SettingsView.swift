import DuskKit
import SwiftUI
import UIKit

/// Settings as a full sheet with its own navigation and a glass close button (design-spec 2.12).
struct SettingsSheet: View {
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      SettingsView()
        .toolbar {
          ToolbarItem(placement: .topBarTrailing) {
            Button(role: .close) { dismiss() }
              .accessibilityLabel("Close")
          }
        }
    }
    .readableNavigationColumn()
    .duskPhonePrefs()
  }
}

/// The Settings list, one screen tall: who you are, where your bots run, this phone, your bots, help, then leaving.
/// Everything below one level lives in a short pane. The search field filters the rows in place.
struct SettingsView: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.openURL) private var openURL
  @AppStorage(AppearanceChoice.key) private var appearance = AppearanceChoice.system.rawValue
  @AppStorage(TextSizeChoice.key) private var textSize = TextSizeChoice.system.rawValue
  @AppStorage("dusk.mobile.haptics") private var haptics = "on"
  @AppStorage("dusk.mobile.environment") private var environment = "production"
  @Environment(\.dynamicTypeSize) private var typeSize

  private var account: AccountStore { session.account }
  private var consent: AIConsentStore { .shared }
  private var push: PushCenter { .shared }
  private var watch: PlaceWatch { .shared }

  @State private var query = ""
  @State private var switchingAccounts = false
  @State private var switchingTo: String?
  @State private var pull: CGFloat = 0
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @State private var sheet: Sheet?
  @State private var alert: Confirm?
  @State private var problem: String?
  @State private var versionTaps: [Date] = []
  @State private var showServers = false
  @State private var serversArmed = false
  @State private var showAvatar = false

  enum Sheet: String, Identifiable {
    case signIn, link, consent
    var id: String { rawValue }
  }

  enum Confirm: String, Identifiable {
    case signOut, delete
    var id: String { rawValue }
  }

  var body: some View {
    Form {
      if visible(.account) || (account.isSignedIn && visible(.plan)) { identity }
      if visible(.places) { places }
      phone
      bots
      help
      if visible(.signOut) && account.isSignedIn {
        Section {
          Button("Sign out", role: .destructive) { alert = .signOut }
            .frame(maxWidth: .infinity)
        }
      }
      if searching && Row.allCases.allSatisfy({ !visible($0) }) {
        noMatches
      }
      if !searching { footer }
    }
    .readableForm()
    .onScrollGeometryChange(for: CGFloat.self) { geometry in
      max(0, -(geometry.contentOffset.y + geometry.contentInsets.top))
    } action: { _, overscroll in
      pull = overscroll
    }
    .navigationTitle("Settings")
    .navigationBarTitleDisplayMode(.inline)
    .navigationDestination(isPresented: $showAvatar) { AvatarPane() }
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search settings")
    .animation(.easeOut(duration: 0.16), value: query.isEmpty)
    .barMinimizesOverTheList()
    .sheet(item: $sheet) { which in
      switch which {
      case .signIn: SettingsSignInSheet()
      case .link: LinkAnotherComputerSheet()
      case .consent: AIConsentSheet()
      }
    }
    .alert(alertTitle, isPresented: Binding(get: { alert != nil }, set: { if !$0 { alert = nil } }), presenting: alert) { confirm in
      alertButtons(confirm)
    } message: { confirm in
      Text(alertMessage(confirm))
    }
    .alert("Something didn't work", isPresented: Binding(get: { problem != nil }, set: { if !$0 { problem = nil } })) {
      Button("OK", role: .cancel) {}
    } message: {
      Text(problem ?? "")
    }
    .task {
      await push.refreshAuthorization()
      if session.models.instances.isEmpty { await session.models.load() }
    }
    .task { await session.inbox.load() }
    .task(id: account.profile?.id) { if account.isSignedIn { try? await account.loadPlan() } }
    .task { await watch.watch(session) }
  }

  // MARK: search

  /// Every row the search can find, with the words people might type for it (including what its pane holds).
  enum Row: CaseIterable {
    case account, plan, places, notifications, appearance, textSize, haptics, glass, models, sharing, routines, connectors, vault, advanced,
         updates, whatsNew, feedback, help, contact, privacy, terms, signOut, delete

    var words: String {
      switch self {
      case .account: "account profile email name sign in log in switch account add another dusk cloud"
      case .plan: "plan billing subscription cancel manage card invoices payment usage limits pro starter"
      case .places: "computers clouds servers vps mac pc places link add remove wake asleep online status connection"
      case .notifications: "notifications inbox unread push alerts live activity lock screen test notification"
      case .appearance: "appearance dark light mode theme system"
      case .textSize: "text size font bigger smaller larger small large"
      case .haptics: "haptics vibration feel"
      case .glass: "reduce glass effects transparency blur solid"
      case .models: "models ai engines claude codex gemini default"
      case .sharing: "sharing with your ai privacy consent data"
      case .routines: "routines schedule recurring every morning automations tasks"
      case .connectors: "connected apps connectors gmail slack github notion integrations"
      case .vault: "vault logins passwords secrets keys"
      case .advanced: "advanced mode steps context tokens cost trace timing developer"
      case .updates: "check for updates version server app store"
      case .whatsNew: "what's new whats new release notes changelog"
      case .feedback: "give feedback bug report idea sent feedback"
      case .help: "help and support questions"
      case .contact: "contact us email feedback"
      case .privacy: "privacy policy"
      case .terms: "terms of use"
      case .signOut: "sign out log out"
      case .delete: "delete account"
      }
    }
  }

  private var searching: Bool { !query.trimmingCharacters(in: .whitespaces).isEmpty }

  private func visible(_ row: Row) -> Bool {
    let terms = query.lowercased().split(whereSeparator: \.isWhitespace)
    guard !terms.isEmpty else { return true }
    var haystack = row.words
    if row == .places { haystack += " " + session.places.map { $0.label.lowercased() }.joined(separator: " ") }
    return terms.allSatisfy { haystack.contains($0) }
  }

  private var noMatches: some View {
    VStack(spacing: 6) {
      Text("No settings match \u{201C}\(query.trimmingCharacters(in: .whitespaces))\u{201D}")
        .font(DuskFont.geist(17, .medium))
        .foregroundStyle(DuskColor.ink)
      Text("Try a shorter word, like \u{201C}dark\u{201D} or \u{201C}notifications\u{201D}.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
    }
    .multilineTextAlignment(.center)
    .frame(maxWidth: .infinity)
    .padding(.top, 40)
    .listRowBackground(Color.clear)
  }

  // MARK: identity

  @ViewBuilder private var identity: some View {
    Section {
      identityCard
      if account.isSignedIn && visible(.plan) {
        NavigationLink { PlanPane() } label: {
          titled("Plan and billing", value: account.plan?.name ?? "")
        }
      }
      if account.isSignedIn {
        Button {
          Haptics.play(.selection)
          withAnimation(DuskMotion.contentMove) { switchingAccounts.toggle() }
        } label: {
          HStack {
            Text("Switch account").foregroundStyle(DuskColor.ink)
            Spacer()
            Image(systemName: "chevron.down")
              .font(.footnote.weight(.semibold))
              .foregroundStyle(DuskColor.inkTertiary)
              .rotationEffect(.degrees(switchingAccounts ? -180 : 0))
          }
          .contentShape(.rect)
        }
        .accessibilityValue(switchingAccounts ? "Expanded" : "Collapsed")
        if switchingAccounts {
          ForEach(account.accounts) { other in accountRow(other) }
          Button { sheet = .signIn } label: {
            Label { Text("Add another account").foregroundStyle(DuskColor.ink) } icon: {
              Image(systemName: "plus").foregroundStyle(DuskColor.ink)
            }
            .labelStyle(.row)
          }
        }
      } else {
        Button { sheet = .signIn } label: {
          SettingsRowLabel(title: "Log in to dusk cloud", detail: "Only needed for dusk cloud")
        }
      }
    }
  }

  private func accountRow(_ other: AccountProfile) -> some View {
    let current = other.id == account.profile?.id
    return Button {
      guard !current, switchingTo == nil else { return }
      Haptics.play(.selection)
      switchingTo = other.id
      Task {
        do throws(AccountError) {
          try await account.switchAccount(other.id)
        } catch {
          problem = "Couldn't switch to \(other.email). Check your connection and try again."
        }
        switchingTo = nil
      }
    } label: {
      HStack(spacing: 12) {
        AccountAvatar(initials: AccountAvatar.initials(name: other.name, email: other.email, fallback: nil), size: 30, account: other)
        Text(switchingTo == other.id ? "Switching…" : other.email).foregroundStyle(DuskColor.ink).lineLimit(1)
        Spacer(minLength: 8)
        if current { Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(DuskColor.accent) }
      }
      .contentShape(.rect)
    }
    .accessibilityAddTraits(current ? .isSelected : [])
  }

  private var identityCard: some View {
    rowLayout(spacing: 14) {
      Group {
        if let profile = account.profile {
          Button { showAvatar = true } label: {
            AccountAvatar(initials: initials, size: 56, account: profile)
              .overlay(alignment: .bottomTrailing) {
                Image(systemName: "pencil")
                  .font(.system(size: 10, weight: .bold))
                  .foregroundStyle(DuskColor.inkSecondary)
                  .frame(width: 20, height: 20)
                  .background(DuskColor.profileRow, in: .circle)
                  .overlay { Circle().strokeBorder(DuskColor.ink.opacity(0.08), lineWidth: 1) }
              }
          }
          .buttonStyle(.borderless)
          .accessibilityLabel("Change your picture")
        } else {
          AccountAvatar(initials: nil, size: 56)
        }
      }
        .scaleEffect(1 + min(pull, 140) / 420, anchor: .leading)
      VStack(alignment: .leading, spacing: 2) {
        Text(displayName)
          .font(DuskFont.geist(19, .semibold, relativeTo: .title3))
          .tracking(-0.19)
          .foregroundStyle(DuskColor.ink)
          .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
        Text(subtitle)
          .font(DuskFont.geist(15, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.inkSecondary)
          .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
      }
      .offset(x: min(pull, 140) / 420 * 56)
      Spacer(minLength: 0)
    }
    .padding(.vertical, 6)
    .accessibilityElement(children: .combine)
  }

  private var initials: String {
    AccountAvatar.initials(name: account.profile?.name, email: account.email, fallback: session.place?.label)
  }

  private var displayName: String {
    if let profile = account.profile {
      let name = profile.name?.trimmingCharacters(in: .whitespaces) ?? ""
      return name.isEmpty ? profile.email : name
    }
    return "You"
  }

  private var subtitle: String {
    if let profile = account.profile {
      let name = profile.name?.trimmingCharacters(in: .whitespaces) ?? ""
      if !name.isEmpty { return profile.email }
      return "dusk cloud"
    }
    if let place = watch.active(in: session) { return "Connected to \(place.name)" }
    return "On your computer"
  }

  // MARK: places

  @ViewBuilder private var places: some View {
    let all = watch.all(in: session)
    Section {
      ForEach(all) { place in
        NavigationLink {
          if place.isDemo { PlaceDemoPane(facts: place) } else { PlaceDetailPane(placeId: place.id) }
        } label: {
          placeRow(place, sharesName: all.contains { $0.id != place.id && $0.name.localizedCaseInsensitiveCompare(place.name) == .orderedSame })
        }
        .accessibilityLabel(place.name)
        .accessibilityValue(place.isActive ? "\(place.state.word ?? ""), open now" : (place.state.word ?? ""))
        .contextMenu { placeActions(place) }
      }
      Button { sheet = .link } label: {
        Label { Text("Add a computer or server").foregroundStyle(DuskColor.ink) } icon: {
          Image(systemName: "plus").font(.body.weight(.medium)).foregroundStyle(DuskColor.ink)
        }
        .labelStyle(.row)
      }
    } header: {
      SettingsSectionTitle(all.contains { $0.kind == .cloud } ? "Computers and clouds" : "Computers")
    } footer: {
      if account.isSignedIn && !searching {
        Text("Synced from your dusk bot account. New computers show up here on their own.")
      }
    }
  }

  private func placeRow(_ place: PlaceFacts, sharesName: Bool) -> some View {
    let line = place.isActive ? "\(place.state.word ?? place.kind.label), open now" : place.line
    let address = sharesName ? self.address(of: place.id) : nil
    return HStack(spacing: 12) {
      PlaceGlyph(kind: place.kind, state: place.state, size: 17)
        .frame(width: 30)
      VStack(alignment: .leading, spacing: 2) {
        Text(place.name).foregroundStyle(DuskColor.ink).lineLimit(typeSize.isAccessibilitySize ? nil : 1)
        Text(address.map { "\(line), \($0)" } ?? line)
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
          .contentTransition(.opacity)
      }
    }
    .padding(.vertical, 2)
  }

  /// Where this phone reaches a saved place directly, to tell two places of the same name apart; nil for one reached
  /// only through the relay.
  private func address(of placeId: String) -> String? {
    guard let url = session.places.first(where: { $0.id == placeId })?.via.lazy.compactMap(\.directURL).first,
          let host = url.host() else { return nil }
    return url.port.map { "\(host):\($0)" } ?? host
  }

  /// A place row's long-press actions.
  @ViewBuilder
  private func placeActions(_ place: PlaceFacts) -> some View {
    if !place.isActive && !place.isDemo {
      Button("Open on this phone", systemImage: "arrow.right.circle") {
        Haptics.play(.selection)
        Task {
          await session.switchPlace(place.id)
          if case .unreachable = session.phase { problem = "\(place.name) is asleep or not running right now. Try again in a moment." }
        }
      }
    }
    if place.isActive && place.state == .asleep {
      Button("Wake it up", systemImage: "power") { watch.wake(session) }
    } else if place.isActive && place.state == .offline {
      Button("Try again", systemImage: "arrow.clockwise") { Task { await session.retry() } }
    }
    Button("Copy name", systemImage: "doc.on.doc") { UIPasteboard.general.string = place.name }
  }

  /// A row's title over its value at accessibility text sizes. A one-word title too wide for the row shrinks a little
  /// instead of breaking mid-word; longer titles wrap between words.
  @ViewBuilder private func titled(_ title: String, value: String) -> some View {
    let label = Text(title)
      .lineLimit(typeSize.isAccessibilitySize && !title.contains(" ") ? 1 : nil)
      .minimumScaleFactor(0.8)
    if value.isEmpty { label } else { LabeledContent { Text(value) } label: { label } }
  }

  /// Side by side, or stacked at accessibility text sizes so nothing truncates.
  private func rowLayout<Content: View>(spacing: CGFloat, @ViewBuilder _ content: () -> Content) -> some View {
    let layout = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: spacing / 2))
      : AnyLayout(HStackLayout(spacing: spacing))
    return layout(content)
  }

  // MARK: this phone

  @ViewBuilder private var phone: some View {
    if visible(.notifications) || visible(.appearance) || visible(.textSize) || visible(.haptics) || visible(.glass) {
      Section {
        if visible(.notifications) {
          NavigationLink { NotificationInboxPage() } label: {
            titled("Notifications", value: session.inbox.unreadCount > 0 ? "\(session.inbox.unreadCount)" : "")
          }
          .accessibilityValue(session.inbox.unreadCount > 0 ? "\(session.inbox.unreadCount) unread" : "")
        }
        if visible(.appearance) {
          Picker("Appearance", selection: Binding(get: { appearance }, set: { value in
            Haptics.play(.selection)
            appearance = value
          })) {
            ForEach(AppearanceChoice.allCases) { Text($0.label).tag($0.rawValue) }
          }
          .pickerStyle(.menu)
          .tint(DuskColor.inkSecondary)
        }
        if visible(.textSize) {
          NavigationLink { TextSizePane() } label: {
            LabeledContent("Text size", value: (TextSizeChoice(rawValue: textSize) ?? .system).label)
          }
        }
        if visible(.haptics) {
          Toggle("Haptics", isOn: Binding(get: { haptics != "off" }, set: { on in
            haptics = on ? "on" : "off"
            Haptics.play(.selection)
          }))
          .tint(DuskColor.success)
        }
        if visible(.glass) {
          Toggle(isOn: Binding(get: { GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency) }, set: { on in
            Haptics.play(.selection)
            reduceGlass = on == systemReduceTransparency ? "" : (on ? "on" : "off")
          })) {
            SettingsRowLabel(title: "Reduce glass effects", detail: "Solid buttons instead of see-through glass.")
          }
          .tint(DuskColor.success)
        }
        if !searching { VoiceHintRow() }
      } header: { SettingsSectionTitle("This phone") }
    }
  }

  // MARK: your bots

  @ViewBuilder private var bots: some View {
    if visible(.models) || visible(.sharing) || (session.place != nil && [.routines, .connectors, .vault, .advanced].contains(where: visible)) {
      Section {
        if visible(.models) {
          NavigationLink { ModelsPane() } label: { titled("Models", value: modelsValue) }
        }
        if session.place != nil {
          if visible(.routines) { NavigationLink("Routines") { RoutinesPane() } }
          if visible(.connectors) { NavigationLink("Connected apps") { ConnectorsPane() } }
          if visible(.vault) { NavigationLink("Vault") { VaultPane() } }
          if visible(.advanced) { NavigationLink("Advanced") { AdvancedPane() } }
        }
        if visible(.sharing) {
          Button { sheet = .consent } label: {
            LabeledContent {
              HStack(spacing: 8) {
                Text(aiSharingOn ? "On" : "Off").foregroundStyle(Color(uiColor: .secondaryLabel))
                Image(systemName: "chevron.right")
                  .font(.system(size: 13, weight: .semibold))
                  .foregroundStyle(DuskColor.ink.opacity(0.25))
              }
            } label: {
              Text("Sharing with your AI").foregroundStyle(DuskColor.ink)
            }
          }
          .disabled(session.place == nil)
        }
      } header: { SettingsSectionTitle("Your bots") } footer: {
        if let place = watch.active(in: session), !searching { Text("For \(place.name), the place open now.") }
      }
    }
  }

  private var modelsValue: String {
    let connected = session.models.instances.filter(\.isAvailable)
    switch connected.count {
    case 0: return session.models.instances.isEmpty ? "" : "None connected"
    case 1: return connected[0].displayName
    default: return "\(connected.count) connected"
    }
  }

  private var aiSharingOn: Bool {
    guard let id = session.place?.id else { return false }
    return consent.covers(placeId: id, providers: AIConsentStore.providers(bots: session.home.bots, instances: session.models.instances))
  }

  // MARK: help

  @ViewBuilder private var help: some View {
    let rows: [(Row, String, String)] = [
      (.help, "Help and support", "https://dusk.bot/support"),
      (.contact, "Contact us", "mailto:hello@dusk.bot?subject=dusk%20bot%20app"),
      (.privacy, "Privacy policy", "https://dusk.bot/privacy"),
      (.terms, "Terms of use", "https://dusk.bot/terms"),
    ].filter { visible($0.0) }
    let pages = [Row.updates, .whatsNew, .feedback].filter(visible)
    if !rows.isEmpty || !pages.isEmpty || showServers {
      Section {
        if visible(.updates) { NavigationLink("Check for updates") { UpdatesPane() } }
        if visible(.whatsNew) { NavigationLink("What's new") { WhatsNewPane() } }
        if visible(.feedback) {
          NavigationLink("Give feedback") { FeedbackPane() }
          if !searching && !SentFeedback.all().isEmpty { NavigationLink("Sent feedback") { SentFeedbackPane() } }
        }
        ForEach(rows, id: \.1) { row in link(row.1, row.2) }
        if showServers && !searching { serversRow }
      } header: { SettingsSectionTitle("Help") }
    }
  }

  private func link(_ title: String, _ address: String) -> some View {
    Button {
      if let url = URL(string: address) { openURL(url) }
    } label: {
      HStack {
        Text(title).foregroundStyle(DuskColor.ink)
        Spacer()
        Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold)).foregroundStyle(DuskColor.inkTertiary)
      }
    }
    .accessibilityHint("Opens outside the app")
  }

  private var serversRow: some View {
    Button {
      if serversArmed {
        serversArmed = false
        environment = environment == "preview" ? "production" : "preview"
        Task { await account.signOut() }
      } else {
        serversArmed = true
      }
    } label: {
      LabeledContent {
        Text(environment == "preview" ? "Preview" : "Production").foregroundStyle(DuskColor.inkSecondary)
      } label: {
        SettingsRowLabel(title: "Servers", detail: serversArmed ? "Tap again to switch and sign out" : "Switching signs this phone out of its dusk account",
                         detailColor: serversArmed ? DuskColor.danger : DuskColor.inkSecondary)
      }
    }
  }

  // MARK: footer

  @ViewBuilder private var footer: some View {
    Section {
      VStack(spacing: 10) {
        if account.isSignedIn {
          Button("Delete account") { alert = .delete }
            .font(DuskFont.geist(13, relativeTo: .footnote))
            .foregroundStyle(DuskColor.danger)
            .buttonStyle(.borderless)
            .frame(minHeight: 44)
        }
        Text(versionLine)
          .font(DuskFont.geist(13, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkTertiary)
          .contentShape(Rectangle())
          .onTapGesture(perform: tapVersion)
      }
      .frame(maxWidth: .infinity)
      .listRowBackground(Color.clear)
    }
  }

  private var versionLine: String {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
    return environment == "preview" ? "Version \(version) on preview servers" : "Version \(version)"
  }

  private func tapVersion() {
    let now = Date()
    versionTaps = versionTaps.filter { now.timeIntervalSince($0) < 3 } + [now]
    if versionTaps.count >= 7 && !showServers {
      Haptics.play(.medium)
      withAnimation(.easeOut(duration: 0.2)) { showServers = true }
    }
  }

  // MARK: alerts

  private var alertTitle: String {
    switch alert {
    case .signOut:
      if !account.others.isEmpty, let email = account.email { "Sign out of \(email)?" } else { "Sign out of dusk bot?" }
    case .delete: "Delete your dusk bot account?"
    case nil: ""
    }
  }

  private func alertMessage(_ confirm: Confirm) -> String {
    switch confirm {
    case .signOut:
      if !account.others.isEmpty {
        return "Its dusk clouds leave this phone, with their notifications and the chats saved here. Your other accounts stay signed in."
      }
      return session.places.contains(where: { $0.transport != "https" })
        ? "Your dusk clouds leave this phone, with their notifications and the chats saved here. Computers you linked with a QR or code stay."
        : "Your dusk clouds leave this phone, with their notifications and the chats saved here. You'll start again from the first screen."
    case .delete:
      return "This deletes the account \(account.email ?? "") right away, for good, and signs it out on every device. A paid plan on the account is cancelled and does not renew, and what it keeps for you is deleted 30 days after its paid time ends. Chats kept on your own computer stay there."
    }
  }

  @ViewBuilder private func alertButtons(_ confirm: Confirm) -> some View {
    switch confirm {
    case .signOut:
      Button("Sign out", role: .destructive) { Task { await session.signOutAccount() } }
    case .delete:
      Button("Delete my account", role: .destructive) {
        Task {
          do throws(AccountError) {
            try await session.deleteAccount()
          } catch {
            problem = "Couldn't delete the account. Check your connection and try again."
          }
        }
      }
    }
    Button("Cancel", role: .cancel) {}
  }
}

/// Sign-in from Settings: the same screens as first run, closing once signed in.
struct SettingsSignInSheet: View {
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SignInView(onSignedIn: { dismiss() }, onClose: { dismiss() })
  }
}

private extension View {
  /// iOS 27 minimizes a navigation bar that holds a search drawer as the list scrolls. When the safe area follows the
  /// bar, the scroll edge effect leaves the minimized field and the list jumps as the bar opens again on the way back
  /// from a pushed pane.
  @ViewBuilder
  func barMinimizesOverTheList() -> some View {
    if #available(iOS 27, *) {
      toolbarMinimizationSafeAreaAdjustment(.disabled, for: .navigationBar)
    } else {
      self
    }
  }
}
