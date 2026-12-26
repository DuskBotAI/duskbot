import DuskKit
import SwiftUI

/// The step after sign-in (design-spec 2.4): the account's clouds and computers, one tap to open one here.
struct CloudPickerView: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  var flow = FirstRunFlow.shared

  @State private var connecting: String?
  @State private var loadFailed = false
  @State private var rowProblem: (id: String, text: String)?
  @State private var autoPicked = false

  private enum Entry: Identifiable {
    case cloud(AccountCloud)
    case computer(AccountComputer)

    var id: String {
      switch self {
      case .cloud(let cloud): "cloud.\(cloud.id)"
      case .computer(let computer): "computer.\(computer.id)"
      }
    }
  }

  private var account: AccountStore { session.account }
  private var clouds: [AccountCloud] { (account.places?.clouds ?? []) + (account.places?.teams ?? []) }
  private var computers: [AccountComputer] { account.places?.computers ?? [] }
  private var entries: [Entry] { clouds.map(Entry.cloud) + computers.map(Entry.computer) }
  private var loading: Bool { account.places == nil && !loadFailed }
  private var empty: Bool { account.places != nil && entries.isEmpty }
  private var email: String { account.email ?? "" }

  private var title: String {
    if empty { return "Nothing here yet" }
    return computers.isEmpty && !clouds.isEmpty ? "Pick a cloud" : "Pick where to work"
  }

  private var message: String {
    if empty { return "Nothing on this account yet. Link your computer with its QR or code." }
    let who = email.isEmpty ? "" : "Signed in as \(email). "
    if computers.isEmpty && !clouds.isEmpty { return who + "Tap a cloud to open it here." }
    return who + "Tap one to open it here."
  }

  var body: some View {
    FirstRunScreen(
      leading: .init(symbol: "chevron.left", label: "Back") { flow.back() },
      art: {
        if empty {
          PixelArtView(art: .signpost, size: 84)
        } else {
          StillMascotView(color: MascotInk.body("blue"), size: 64)
        }
      },
      title: title,
      message: message
    ) {
      list.padding(.top, 28)
      if flow.cameraDenied { CameraOffNote().padding(.top, 20) }
    } actions: {
      if empty {
        Button { Task { await flow.openScanner() } } label: { FirstRunLabel(title: "Scan a QR code", symbol: "qrcode") }
          .buttonStyle(.firstRunTonal)
        Button { flow.push(.code) } label: { FirstRunLabel(title: "Enter a code", symbol: "keyboard") }
          .buttonStyle(.firstRunTonal)
      } else {
        Button("Link a computer instead") { flow.push(.code) }.buttonStyle(.firstRunQuiet)
      }
      HStack(spacing: 0) {
        Button("Add another account") { flow.push(.signIn) }
        if session.places.isEmpty {
          Button("Sign out") {
            Task {
              await account.signOut()
              flow.reset()
            }
          }
        }
      }
      .buttonStyle(.firstRunQuiet)
    }
    .task {
      await load()
      autoPick()
      // a computer linked or woken meanwhile shows up by itself, and each row's status stays true
      await session.watchPresence()
    }
    .onChange(of: scenePhase) { _, phase in
      if phase == .active { Task { await load() } }
    }
  }

  @ViewBuilder
  private var list: some View {
    VStack(alignment: .leading, spacing: 8) {
      if loading {
        HStack(spacing: 12) {
          WorkingDots().foregroundStyle(DuskColor.inkSecondary).frame(width: 22)
          Text("Looking for your clouds…").font(DuskFont.geist(17, relativeTo: .body)).foregroundStyle(DuskColor.inkSecondary)
          Spacer()
        }
        .padding(.horizontal, 16)
        .frame(minHeight: 64)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
        .transition(.opacity)
      } else if loadFailed && account.places == nil {
        FirstRunProblemView(problem: FirstRunProblem(title: nil, body: "Couldn't load your clouds."))
        Button { Task { await load() } } label: {
          Label("Try again", systemImage: "arrow.clockwise").font(FirstRunType.quiet)
        }
        .foregroundStyle(DuskColor.ink)
        .frame(minHeight: 44)
      } else if !entries.isEmpty {
        Text(computers.isEmpty ? "Your clouds" : "Your clouds and computers")
          .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.inkSecondary)
          .padding(.leading, 4)
        ForEach(Array(entries.enumerated()), id: \.element.id) { index, entry in
          row(entry)
            .transition(.opacity.combined(with: .offset(y: 8)))
            .animation(FirstRunMotion.settle.delay(Double(index) * 0.028), value: entries.count)
          if let rowProblem, rowProblem.id == entry.id {
            FirstRunProblemView(problem: FirstRunProblem(body: rowProblem.text)).padding(.horizontal, 4)
          }
        }
      }
    }
    .animation(FirstRunMotion.step, value: loading)
  }

  private func row(_ entry: Entry) -> some View {
    let (name, status, symbol, alreadyHere): (String, String, String, Bool) = switch entry {
    case .cloud(let cloud):
      (cloud.name, cloud.statusLabel, "cloud", session.places.contains { $0.via.contains { $0.directURL == cloud.origin } })
    case .computer(let computer):
      (computer.name, computer.statusLabel, "laptopcomputer", session.places.contains { $0.environmentId == computer.environmentId })
    }
    let isConnecting = connecting == entry.id
    return Button { Task { await open(entry) } } label: {
      HStack(spacing: 12) {
        Image(systemName: symbol).font(.system(size: 20)).frame(width: 24).foregroundStyle(DuskColor.ink)
        VStack(alignment: .leading, spacing: 2) {
          Text(name).font(DuskFont.geist(17, .semibold, relativeTo: .body)).foregroundStyle(DuskColor.ink)
          Text(isConnecting ? "Connecting…" : (alreadyHere ? "Already on this phone" : status))
            .font(DuskFont.geist(14, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.opacity)
        }
        Spacer(minLength: 8)
        if isConnecting {
          WorkingDots().foregroundStyle(DuskColor.inkSecondary)
        } else {
          Image(systemName: "chevron.right").font(.system(size: 15, weight: .semibold)).foregroundStyle(DuskColor.inkTertiary)
        }
      }
      .padding(.horizontal, 16)
      .padding(.vertical, 12)
      .frame(minHeight: 64)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
      .contentShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
    .buttonStyle(PickerRowStyle())
    .disabled(connecting != nil)
    .accessibilityLabel("Connect to \(name)")
    .accessibilityValue(status)
  }

  private func open(_ entry: Entry) async {
    guard connecting == nil else { return }
    connecting = entry.id
    rowProblem = nil
    defer { connecting = nil }
    do throws(AccountError) {
      switch entry {
      case .cloud(let cloud): try await flow.link(cloud: cloud)
      case .computer(let computer): try await flow.link(computer: computer)
      }
    } catch {
      Haptics.play(.error)
      let (name, online) = switch entry {
      case .cloud(let cloud): (cloud.name, false)
      case .computer(let computer): (computer.name, computer.presence == "online")
      }
      withAnimation(FirstRunMotion.step) { rowProblem = (entry.id, error.pickerMessage(name: name, online: online)) }
    }
  }

  /// One ready cloud and nothing linked yet: open it without a tap.
  private func autoPick() {
    guard !autoPicked, session.places.isEmpty, computers.isEmpty else { return }
    let ready = clouds.filter { $0.status == "ready" }
    guard clouds.count == 1, let only = ready.first else { return }
    autoPicked = true
    Task { await open(.cloud(only)) }
  }

  private func load() async {
    do throws(AccountError) {
      try await account.loadPlaces()
      loadFailed = false
    } catch {
      loadFailed = true
    }
  }
}

/// Rows don't scale: they highlight on press (design-spec 3.1).
private struct PickerRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(DuskColor.ink.opacity(configuration.isPressed ? 0.05 : 0)))
      .animation(configuration.isPressed ? .easeOut(duration: 0.07).delay(0.09) : .easeOut(duration: 0.22), value: configuration.isPressed)
  }
}
