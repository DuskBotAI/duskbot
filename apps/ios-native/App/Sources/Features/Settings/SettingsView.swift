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
    .duskPhonePrefs()
  }
}

/// The Settings list: who this phone is, its computers, notifications, this phone, privacy, about, leaving.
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

  @State private var sheet: Sheet?
  @State private var alert: Confirm?
  @State private var problem: String?
  @State private var versionTaps: [Date] = []
  @State private var showServers = false
  @State private var serversArmed = false

  enum Sheet: String, Identifiable {
    case signIn, link, consent
    var id: String { rawValue }
  }

  enum Confirm: Identifiable {
    case removeActive(String)
    case removePlace(PlaceRecord)
    case signOut
    case delete
    var id: String {
      switch self {
      case .removeActive: "removeActive"
      case .removePlace(let place): "remove-\(place.id)"
      case .signOut: "signOut"
      case .delete: "delete"
      }
    }
  }

  var body: some View {
    Form {
      identity
      computers
      Section {
        NotificationRows()
      } header: { SettingsSectionTitle("Notifications") }
      thisPhone
      Section {
        NavigationLink { ModelsPane() } label: { Text("Models") }
      } header: { SettingsSectionTitle("Your bots") }
      Section {
        Button { sheet = .consent } label: {
          LabeledContent {
            Text(aiSharingOn ? "On" : "Off").foregroundStyle(DuskColor.inkSecondary)
          } label: {
            Text("Sharing with your AI").foregroundStyle(DuskColor.ink)
          }
        }
        .disabled(session.place == nil)
      } header: { SettingsSectionTitle("Privacy") }
      about
      if !account.isSignedIn {
        Section {
          Button { sheet = .signIn } label: {
            SettingsRowLabel(title: "Sign in to dusk cloud", detail: "Only needed for dusk cloud")
          }
        }
      }
      leaving
      footer
    }
    .navigationTitle("Settings")
    .navigationBarTitleDisplayMode(.inline)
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
      await PushCenter.shared.refreshAuthorization()
      if session.models.instances.isEmpty { await session.models.load() }
    }
  }

  // MARK: identity

  @ViewBuilder private var identity: some View {
    Section {
      rowLayout(spacing: 14) {
        avatar
        VStack(alignment: .leading, spacing: 2) {
          Text(displayName)
            .font(.title3.weight(.semibold))
            .tracking(-0.19)
            .foregroundStyle(DuskColor.ink)
            .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
          Text(subtitle)
            .font(.subheadline)
            .foregroundStyle(DuskColor.inkSecondary)
            .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
        }
        Spacer(minLength: 0)
      }
      .padding(.vertical, 6)
      .accessibilityElement(children: .combine)
      if account.isSignedIn {
        ForEach(account.others) { other in
          Button {
            Haptics.play(.selection)
            Task { try? await account.switchAccount(other.id) }
          } label: {
            SettingsRowLabel(title: other.email, detail: "Also signed in here. Tap to switch.")
          }
        }
        Button { sheet = .signIn } label: { Text("Add another account").foregroundStyle(DuskColor.ink) }
      } else if session.places.isEmpty {
        Button { sheet = .signIn } label: {
          SettingsRowLabel(title: "Log in", detail: "Only needed for dusk cloud")
        }
      }
    }
  }

  private var avatar: some View {
    ZStack {
      Circle().fill(DuskColor.ink.opacity(0.06))
      Text(initials)
        .font(.system(size: 21, weight: .semibold))
        .foregroundStyle(DuskColor.inkSecondary)
    }
    .frame(width: 56, height: 56)
    .accessibilityHidden(true)
  }

  private var initials: String {
    let source = account.profile?.name?.trimmingCharacters(in: .whitespaces) ?? ""
    let words = (source.isEmpty ? (account.email.map { String($0.prefix { $0 != "@" }) } ?? session.place?.label ?? "") : source).split(whereSeparator: { !$0.isLetter && !$0.isNumber })
    let letters = words.prefix(2).compactMap(\.first).map { String($0).uppercased() }.joined()
    return letters.isEmpty ? "D" : letters
  }

  private var displayName: String {
    if let account = account.profile {
      let name = account.name?.trimmingCharacters(in: .whitespaces) ?? ""
      return name.isEmpty ? account.email : name
    }
    return "You"
  }

  private var subtitle: String {
    if let email = account.email { return email }
    if let place = session.place { return "Connected to \(place.label)" }
    return "On your computer"
  }

  // MARK: computers

  @ViewBuilder private var computers: some View {
    Section {
      ForEach(session.places) { place in
        Button {
          guard place.id != session.place?.id else { return }
          Haptics.play(.selection)
          Task {
            await session.switchPlace(place.id)
            if case .unreachable = session.phase { problem = "\(place.label) is asleep or not running right now. Try again in a moment." }
          }
        } label: {
          HStack(alignment: .firstTextBaseline, spacing: 12) {
            StatusDot(state: status(of: place))
            rowLayout(spacing: 8) {
              Text(place.label).foregroundStyle(DuskColor.ink).lineLimit(typeSize.isAccessibilitySize ? nil : 1)
              Spacer(minLength: 0)
              if place.id == session.place?.id {
                Text(status(of: place).label).font(.subheadline).foregroundStyle(DuskColor.inkSecondary)
              }
            }
          }
        }
        .accessibilityLabel(place.label + (place.id == session.place?.id ? ", \(status(of: place).label)" : ""))
        .swipeActions(edge: .trailing) {
          Button("Remove connection", role: .destructive) { askRemove(place) }
        }
        .contextMenu {
          Button("Remove connection", systemImage: "trash", role: .destructive) { askRemove(place) }
        }
      }
      Button { sheet = .link } label: { Text("Add a computer or server").foregroundStyle(DuskColor.ink) }
    } header: {
      SettingsSectionTitle("Computers")
    } footer: {
      if account.isSignedIn {
        Text("Synced from your dusk bot account. New computers show up here on their own.")
      }
    }
  }

  /// Side by side, or stacked at accessibility text sizes so nothing truncates.
  private func rowLayout<Content: View>(spacing: CGFloat, @ViewBuilder _ content: () -> Content) -> some View {
    let layout = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: spacing / 2))
      : AnyLayout(HStackLayout(spacing: spacing))
    return layout(content)
  }

  private func status(of place: PlaceRecord) -> StatusDot.State {
    guard place.id == session.place?.id else { return .offline }
    if session.cloudPower == "asleep" || session.cloudPower == "waking" { return .asleep }
    return session.phase == .connected ? .online : .offline
  }

  private func askRemove(_ place: PlaceRecord) {
    alert = place.id == session.place?.id ? .removeActive(place.label) : .removePlace(place)
  }

  // MARK: this phone

  @ViewBuilder private var thisPhone: some View {
    Section {
      VStack(alignment: .leading, spacing: 10) {
        Text("Appearance").foregroundStyle(DuskColor.ink)
        Picker("Appearance", selection: Binding(get: { appearance }, set: { value in
          Haptics.play(.selection)
          appearance = value
        })) {
          ForEach(AppearanceChoice.allCases) { Text($0.label).tag($0.rawValue) }
        }
        .pickerStyle(.segmented)
        .labelsHidden()
      }
      .padding(.vertical, 4)
      Toggle("Haptics", isOn: Binding(get: { haptics != "off" }, set: { on in
        haptics = on ? "on" : "off"
        Haptics.play(.selection)
      }))
      .tint(DuskColor.success)
      NavigationLink {
        TextSizePane()
      } label: {
        LabeledContent("Text size", value: (TextSizeChoice(rawValue: textSize) ?? .system).label)
      }
    } header: { SettingsSectionTitle("This phone") }
  }

  private var aiSharingOn: Bool {
    guard let id = session.place?.id else { return false }
    return consent.covers(placeId: id, providers: AIConsentStore.providers(bots: session.home.bots, instances: session.models.instances))
  }

  // MARK: about

  @ViewBuilder private var about: some View {
    Section {
      link("Help and support", "https://dusk.bot/support")
      link("Contact us", "mailto:hello@dusk.bot?subject=dusk%20bot%20app")
      link("Privacy policy", "https://dusk.bot/privacy")
      link("Terms of use", "https://dusk.bot/terms")
      if showServers {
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
    } header: { SettingsSectionTitle("About") }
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

  // MARK: leaving

  @ViewBuilder private var leaving: some View {
    if session.place != nil || account.isSignedIn {
      Section {
        if let place = session.place {
          Button("Remove this computer", role: .destructive) { alert = .removeActive(place.label) }
        }
        if account.isSignedIn {
          Button("Sign out", role: .destructive) { alert = .signOut }
        }
      }
    }
  }

  @ViewBuilder private var footer: some View {
    Section {
      VStack(spacing: 14) {
        if account.isSignedIn {
          Button("Delete account") { alert = .delete }
            .font(.footnote)
            .foregroundStyle(DuskColor.danger)
            .buttonStyle(.borderless)
            .frame(minHeight: 44)
        }
        Text(versionLine)
          .font(.footnote)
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
    case .removeActive(let name): "Remove \(name) from this phone?"
    case .removePlace(let place): "Remove \(place.label)?"
    case .signOut:
      if !account.others.isEmpty, let email = account.email { "Sign out of \(email)?" } else { "Sign out of dusk bot?" }
    case .delete: "Delete your dusk bot account?"
    case nil: ""
    }
  }

  private func alertMessage(_ confirm: Confirm) -> String {
    switch confirm {
    case .removeActive(let name):
      return "This phone stops reaching \(name), and the chats saved here are cleared. You can link it again with its QR or code."
    case .removePlace(let place):
      return place.transport == "https"
        ? "This phone disconnects from \(place.label), and the chats saved here are cleared. Your dusk cloud stays on your account and can be opened again anytime."
        : "This phone stops reaching \(place.label), and the chats saved here are cleared. You can link it again with its QR or code."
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
    case .removeActive:
      Button("Remove", role: .destructive) { Task { await session.forgetPlace() } }
    case .removePlace(let place):
      Button("Remove", role: .destructive) { Task { await remove(place) } }
    case .signOut:
      Button("Sign out", role: .destructive) { Task { await account.signOut() } }
    case .delete:
      Button("Delete my account", role: .destructive) {
        Task {
          do throws(AccountError) {
            try await account.deleteAccount()
          } catch {
            problem = "Couldn't delete the account. Check your connection and try again."
          }
        }
      }
    }
    Button("Cancel", role: .cancel) {}
  }

  /// Forgets a place that isn't the active one. DuskSession only refreshes its list on start, so this reopens the active
  /// place afterwards.
  private func remove(_ place: PlaceRecord) async {
    do throws(DuskError) {
      try session.store.remove(place.id)
    } catch {
      problem = "Couldn't remove \(place.label). Check your connection and try again."
      return
    }
    await session.start()
  }
}

/// A computer's state as a dot (design-spec 2.12): online green with a soft 3pt halo, asleep a grey dot, not connected
/// a hollow ring.
struct StatusDot: View {
  enum State {
    case online, asleep, offline

    var label: String {
      switch self {
      case .online: "Online"
      case .asleep: "Asleep"
      case .offline: "Not connected"
      }
    }
  }

  let state: State

  var body: some View {
    ZStack {
      switch state {
      case .online:
        Circle().fill(Color(uiColor: .systemGreen).opacity(0.22)).frame(width: 14, height: 14)
        Circle().fill(Color(uiColor: .systemGreen)).frame(width: 8, height: 8)
      case .asleep:
        Circle().fill(DuskColor.ink.opacity(0.28)).frame(width: 8, height: 8)
      case .offline:
        Circle().strokeBorder(DuskColor.ink.opacity(0.34), lineWidth: 1.5).frame(width: 8, height: 8)
      }
    }
    .frame(width: 14, height: 14)
    .accessibilityHidden(true)
  }
}

/// Sign-in from Settings: the same screens as first run, closing once signed in.
private struct SettingsSignInSheet: View {
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SignInView(onSignedIn: { dismiss() }, onClose: { dismiss() })
  }
}
