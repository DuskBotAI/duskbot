import DuskKit
import SafariServices
import SwiftUI
import UIKit

/// The apps bots can use (Gmail, Slack, GitHub, ...): connected first, then popular, then by category. An app's page
/// connects it in a browser sheet and watches the place until the new account shows up, or disconnects an account.
@MainActor
@Observable
final class ConnectorsModel {
  /// The catalog with its connections: read together, so an app never moves from one group to another as they land.
  nonisolated struct Apps: Codable, Sendable, Equatable {
    var catalog: ConnectorCatalog
    var services: [String: ConnectedService]
  }

  let known = LastKnown<Apps>("connected-apps")
  var catalog: ConnectorCatalog? { known.value?.catalog }
  var services: [String: ConnectedService] { known.value?.services ?? [:] }

  func load(_ session: DuskSession) async {
    await known.load(from: session) { [known] (client) async throws(DuskError) -> Apps in
      async let servicesRead = try? client.connectedServices()
      let catalog = try await client.connectorCatalog()
      let services = await servicesRead
      return Apps(catalog: catalog, services: services ?? known.value?.services ?? [:])
    }
  }

  func isConnected(_ slug: String) -> Bool { !(services[slug]?.activeIds.isEmpty ?? true) }

  func update(_ slug: String, _ service: ConnectedService?) {
    known.change { $0.services[slug] = service }
  }
}

struct ConnectorsPane: View {
  @Environment(DuskSession.self) private var session
  @State private var model = ConnectorsModel()
  @State private var query = ""
  @State private var expanded: Set<String> = []

  var body: some View {
    ProfileScroll {
      if let catalog = model.catalog {
        if !catalog.configured {
          ProfileGroup {
            ProfileNoteRow(text: "Connected apps aren't set up on \(session.place?.label ?? "this computer") yet. Open dusk bot there and turn them on in Settings, then come back.")
          }
        }
        if searching {
          let hits = catalog.cards.filter(matches)
          if hits.isEmpty {
            noMatch
          } else {
            ProfileGroup { ForEach(hits.prefix(40)) { card in row(card) } }
          }
        } else {
          groups(catalog)
        }
      } else if model.known.failed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't load your apps. Your computer didn't answer in time. Check it's online, then try again.")
          ProfileActionRow(title: "Try again") { Task { await model.load(session) } }
        }
      } else if model.known.waiting {
        ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
      }
    }
    .profilePage("Connected apps")
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .automatic), prompt: "Search apps")
    .onAppear { model.known.open(in: session) }
    .refreshes(with: session) { await model.load(session) }
    .refreshable { await model.load(session) }
  }

  private var searching: Bool { !query.trimmingCharacters(in: .whitespaces).isEmpty }

  private func matches(_ card: ConnectorCard) -> Bool {
    let terms = query.lowercased().split(whereSeparator: \.isWhitespace)
    let haystack = ([card.label, card.blurb, card.slug] + card.categories).joined(separator: " ").lowercased()
    return terms.allSatisfy { haystack.contains($0) }
  }

  @ViewBuilder private func groups(_ catalog: ConnectorCatalog) -> some View {
    let connected = catalog.cards.filter { model.isConnected($0.slug) }
    let rest = catalog.cards.filter { !model.isConnected($0.slug) }
    if !connected.isEmpty {
      ProfileGroup(label: "Connected") { ForEach(connected) { card in row(card) } }
    }
    let popular = Array(rest.prefix(8))
    if !popular.isEmpty {
      ProfileGroup(label: "Popular") { ForEach(popular) { card in row(card) } }
    }
    let others = rest.dropFirst(8)
    let categories = Self.categories(Array(others))
    ForEach(categories, id: \.name) { category in
      let open = expanded.contains(category.name)
      ProfileGroup(label: category.name) {
        ForEach(open ? category.cards : Array(category.cards.prefix(5))) { card in row(card) }
        if !open && category.cards.count > 5 {
          ProfileActionRow(title: "Show all \(category.cards.count)") {
            withAnimation(.easeOut(duration: 0.2)) { _ = expanded.insert(category.name) }
          }
        }
      }
    }
  }

  static func categories(_ cards: [ConnectorCard]) -> [(name: String, cards: [ConnectorCard])] {
    var order: [String] = []
    var byName: [String: [ConnectorCard]] = [:]
    for card in cards {
      let name = card.categories.first ?? "More apps"
      if byName[name] == nil { order.append(name) }
      byName[name, default: []].append(card)
    }
    return order.map { ($0, byName[$0] ?? []) }
  }

  private func row(_ card: ConnectorCard) -> some View {
    NavigationLink { ConnectorDetailPane(model: model, card: card) } label: {
      HStack(spacing: 12) {
        ConnectorLogo(card: card, size: 32)
        ProfileRowTitle(title: card.label, hint: card.blurb.isEmpty ? nil : card.blurb)
        Spacer(minLength: 8)
        if model.isConnected(card.slug) {
          Label("Connected", systemImage: "checkmark.circle.fill")
            .labelStyle(.iconOnly)
            .font(.system(size: 18))
            .foregroundStyle(DuskColor.success)
            .accessibilityLabel("Connected")
        } else {
          Image(systemName: "chevron.right")
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
  }

  private var noMatch: some View {
    VStack(spacing: 6) {
      Text("No apps match your search")
        .font(DuskFont.geist(17, .medium))
        .foregroundStyle(DuskColor.ink)
      Text("Try the app's name or what it does, like \u{201C}calendar\u{201D} or \u{201C}invoices\u{201D}.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 40)
  }
}

/// The app's logo from its https address, or its first letter on a tile while there is none.
struct ConnectorLogo: View {
  let card: ConnectorCard
  let size: CGFloat
  /// Logos already fetched, so a page opened again draws them in its first frame.
  private static let fetched = NSCache<NSURL, UIImage>()
  @State private var logo: UIImage?

  var body: some View {
    Group {
      if let logo = logo ?? card.logo.flatMap({ Self.fetched.object(forKey: $0 as NSURL) }) {
        Image(uiImage: logo).resizable().scaledToFit()
      } else {
        letter
      }
    }
    .task(id: card.logo) {
      guard let url = card.logo, Self.fetched.object(forKey: url as NSURL) == nil,
            let (data, _) = try? await URLSession.shared.data(from: url), let image = UIImage(data: data) else { return }
      Self.fetched.setObject(image, forKey: url as NSURL)
      logo = image
    }
    .frame(width: size, height: size)
    .clipShape(.rect(cornerRadius: size * 0.25, style: .continuous))
    .accessibilityHidden(true)
  }

  private var letter: some View {
    RoundedRectangle(cornerRadius: size * 0.25, style: .continuous)
      .fill(DuskColor.ink.opacity(0.07))
      .overlay {
        Text(card.label.prefix(1).uppercased())
          .font(DuskFont.geist(size * 0.45, .semibold))
          .foregroundStyle(DuskColor.inkSecondary)
      }
  }
}

/// One app: what it does, the accounts connected, connect another or disconnect one.
struct ConnectorDetailPane: View {
  let model: ConnectorsModel
  let card: ConnectorCard
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  @State private var browser: URL?
  @State private var connecting = false
  @State private var watcher: Task<Void, Never>?
  @State private var removing: ConnectedService.Account?
  @State private var busyAccount: String?
  @State private var note: String?
  @State private var problem: String?
  @State private var before: Set<String> = []

  private var service: ConnectedService? { model.services[card.slug] }

  var body: some View {
    ProfileScroll {
      HStack(spacing: 14) {
        ConnectorLogo(card: card, size: 52)
        VStack(alignment: .leading, spacing: 2) {
          Text(card.label)
            .font(DuskFont.geist(19, .semibold, relativeTo: .title3))
            .foregroundStyle(DuskColor.ink)
          if !card.blurb.isEmpty {
            Text(card.blurb)
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
          }
        }
      }
      .padding(.horizontal, 4)
      let accounts = service?.accounts ?? []
      if !accounts.isEmpty {
        ProfileGroup(label: accounts.count == 1 ? "Account" : "Accounts") {
          ForEach(accounts) { account in
            HStack(spacing: 12) {
              ProfileRowTitle(title: account.alias?.isEmpty == false ? account.alias! : card.label, hint: Self.state(account.status))
              Spacer(minLength: 8)
              if busyAccount == account.id {
                ProgressView()
              } else {
                Button("Disconnect") { removing = account }
                  .font(DuskFont.geist(15, .medium))
                  .foregroundStyle(DuskColor.danger)
                  .buttonStyle(.borderless)
              }
            }
            .profileRowPadding()
          }
        }
      }
      ProfileGroup(footnote: note) {
        if card.noAuth {
          ProfileNoteRow(text: "\(card.label) works without signing in. Your bots can use it already.")
        } else if model.catalog?.configured == false && accounts.isEmpty {
          ProfileNoteRow(text: "Connected apps aren't set up on \(session.place?.label ?? "this computer") yet. Open dusk bot there and turn them on in Settings, then come back.")
        } else {
          ProfileActionRow(title: accounts.isEmpty ? "Connect \(card.label)" : "Connect another account", busy: connecting) { connect() }
        }
      }
      ProfileProblem(text: problem)
    }
    .profilePage(card.label)
    .animation(.easeOut(duration: 0.2), value: problem)
    .sheet(item: Binding(get: { browser.map(BrowserPage.init) }, set: { if $0 == nil { browser = nil } }), onDismiss: {
      connecting = false
      if watcher != nil { Task { await check() } }
    }) { page in
      SafariSheet(url: page.url).ignoresSafeArea()
    }
    .onChange(of: scenePhase) { _, phase in
      if phase == .active, watcher != nil { Task { await check() } }
    }
    .onDisappear { watcher?.cancel() }
    .confirmationDialog(removing.map { "Disconnect \($0.alias ?? card.label)?" } ?? "", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }),
                        titleVisibility: .visible, presenting: removing) { account in
      Button("Disconnect", role: .destructive) { disconnect(account) }
    } message: { _ in Text("Your bots stop using it. You can connect it again any time.") }
  }

  static func state(_ status: String) -> String {
    switch status.uppercased() {
    case "ACTIVE": "Connected"
    case "EXPIRED": "Signed out. Connect it again."
    case "FAILED": "Didn't connect. Try again."
    case "INITIATED", "INITIALIZING": "Waiting for sign-in"
    default: status.capitalized
    }
  }

  private func connect() {
    guard let client = session.client, !connecting else { return }
    Haptics.play(.selection)
    connecting = true
    problem = nil
    note = nil
    before = service?.activeIds ?? []
    Task {
      do throws(DuskError) {
        browser = try await client.authorizeConnector(card.slug)
        watch()
      } catch {
        connecting = false
        if case .http(let status, let code, _) = error, status == 403, code == "managed_policy" {
          problem = "Your organization doesn't allow connecting \(card.label)."
        } else {
          problem = "Couldn't start connecting \(card.label). Check that connected apps are set up on your computer, then try again."
        }
      }
    }
  }

  /// Reads the app's accounts every 5 seconds for up to 10 minutes (the sign-in page's life) until a new one works.
  private func watch() {
    watcher?.cancel()
    watcher = Task {
      for _ in 0..<120 {
        try? await Task.sleep(for: .seconds(5))
        if Task.isCancelled { return }
        if await check() { return }
      }
      connecting = false
      watcher = nil
    }
  }

  @discardableResult
  private func check() async -> Bool {
    guard let client = session.client, let latest = try? await client.connectorStatus(card.slug) else { return false }
    let previous = before
    model.update(card.slug, latest)
    if !latest.activeIds.subtracting(previous).isEmpty {
      finish(note: "\(card.label) is connected. Your bots can use it now.", success: true)
      return true
    }
    if latest.accounts.contains(where: { !previous.contains($0.id) && ["FAILED", "EXPIRED"].contains($0.status.uppercased()) }) {
      finish(note: nil, success: false)
      problem = "\(card.label) didn't connect. Try again."
      return true
    }
    return false
  }

  private func finish(note: String?, success: Bool) {
    watcher?.cancel()
    watcher = nil
    connecting = false
    browser = nil
    self.note = note
    if success { Haptics.play(.success) }
  }

  private func disconnect(_ account: ConnectedService.Account) {
    guard let client = session.client else { return }
    busyAccount = account.id
    problem = nil
    Task {
      defer { busyAccount = nil }
      do throws(DuskError) {
        try await client.disconnectConnector(card.slug, accountId: account.id)
        model.update(card.slug, try? await client.connectorStatus(card.slug))
        Haptics.play(.success)
        note = "Disconnected."
      } catch {
        problem = "Couldn't disconnect it. Try again."
      }
    }
  }
}

struct BrowserPage: Identifiable {
  let url: URL
  var id: String { url.absoluteString }
}

/// A web page over the app, for signing in to another service.
struct SafariSheet: UIViewControllerRepresentable {
  let url: URL

  func makeUIViewController(context: Context) -> SFSafariViewController {
    let controller = SFSafariViewController(url: url)
    controller.dismissButtonStyle = .close
    return controller
  }

  func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
}
