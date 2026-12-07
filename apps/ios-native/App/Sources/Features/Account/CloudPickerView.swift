import DuskKit
import SwiftUI

/// The step after sign-in (design-spec 2.4): the account's clouds and computers, one tap to open one here.
struct CloudPickerView: View {
  @Environment(DuskSession.self) private var session
  var flow = FirstRunFlow.shared
  var account = AccountStore.shared

  @State private var connecting: String?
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

  private var entries: [Entry] { account.clouds.map(Entry.cloud) + account.computers.map(Entry.computer) }
  private var empty: Bool { account.listing == .loaded && entries.isEmpty }
  private var email: String { account.email ?? "" }

  private var title: String {
    if empty { return "Nothing here yet" }
    return account.computers.isEmpty && !account.clouds.isEmpty ? "Pick a cloud" : "Pick where to work"
  }

  private var message: String {
    if empty { return "Nothing on this account yet. Link your computer with its QR or code." }
    if account.computers.isEmpty && !account.clouds.isEmpty { return "Signed in as \(email). Tap a cloud to open it here." }
    return "Signed in as \(email). Tap one to open it here."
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
      if account.listing == .idle || account.listing == .failed { await account.loadPlaces() }
      autoPick()
    }
  }

  @ViewBuilder
  private var list: some View {
    VStack(alignment: .leading, spacing: 8) {
      if account.listing == .loading || account.listing == .idle {
        HStack(spacing: 12) {
          WorkingDots().foregroundStyle(DuskColor.inkSecondary).frame(width: 22)
          Text("Looking for your clouds…").font(DuskFont.geist(17, relativeTo: .body)).foregroundStyle(DuskColor.inkSecondary)
          Spacer()
        }
        .padding(.horizontal, 16)
        .frame(minHeight: 64)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
        .transition(.opacity)
      } else if account.listing == .failed {
        FirstRunProblemView(problem: FirstRunProblem(title: nil, body: "Couldn't load your clouds."))
        Button { Task { await account.loadPlaces() } } label: {
          Label("Try again", systemImage: "arrow.clockwise").font(FirstRunType.quiet)
        }
        .foregroundStyle(DuskColor.ink)
        .frame(minHeight: 44)
      } else if !entries.isEmpty {
        Text(account.computers.isEmpty ? "Your clouds" : "Your clouds and computers")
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
    .animation(FirstRunMotion.step, value: account.listing)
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
    do throws(DuskError) {
      switch entry {
      case .cloud(let cloud): try await flow.link(cloud: cloud)
      case .computer(let computer): try await flow.link(computer: computer)
      }
    } catch {
      FirstRunHaptics.play(.error)
      let name = switch entry {
      case .cloud(let cloud): cloud.name
      case .computer(let computer): computer.name
      }
      withAnimation(FirstRunMotion.step) { rowProblem = (entry.id, Self.message(for: error, name: name)) }
    }
  }

  /// One ready cloud and nothing linked yet: open it without a tap.
  private func autoPick() {
    guard !autoPicked, session.places.isEmpty, account.computers.isEmpty else { return }
    let ready = account.clouds.filter { $0.status == "ready" }
    guard account.clouds.count == 1, let only = ready.first else { return }
    autoPicked = true
    Task { await open(.cloud(only)) }
  }

  static func message(for error: DuskError, name: String) -> String {
    switch error {
    case .unauthorized: return "Sign in again to see your clouds."
    case .http(let status, let code, let message):
      let reason = code ?? message
      if status == 429 || reason == "rate_limited" { return "Too many tries for \(name). Wait a minute, then try again." }
      if reason == "not_running" { return "\(name) is still starting up. Try again in a minute." }
      if status == 409 || status == 404 { return "\(name) isn't running right now." }
      return "Couldn't connect to \(name)."
    case .pairing(.rateLimited): return "Too many tries for \(name). Wait a minute, then try again."
    default: return "Couldn't connect to \(name)."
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
