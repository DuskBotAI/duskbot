import DuskKit
import SwiftUI

/// The logins and secrets the place keeps for its bots, which bots may use each one, and deleting one. Adding a login
/// asks for a password, so it stays on the computer.
struct VaultPane: View {
  @Environment(DuskSession.self) private var session
  @State private var known = LastKnown<[VaultItem]>("vault", onDisk: false)
  @State private var problem: String?

  var body: some View {
    ProfileScroll {
      if let items = known.value {
        if items.isEmpty {
          VStack(alignment: .leading, spacing: 8) {
            Text("Your vault is empty")
              .font(DuskFont.geist(17, .medium))
              .foregroundStyle(DuskColor.ink)
            Text("Save a login once and your bots can sign in for you. They also ask here when they need one.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .fixedSize(horizontal: false, vertical: true)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.horizontal, 16)
          .padding(.vertical, 40)
        } else {
          let logins = items.filter { $0.kind == .login }
          let secrets = items.filter { $0.kind == .secret }
          if !logins.isEmpty {
            ProfileGroup(label: "Logins") { ForEach(logins) { item in row(item) } }
          }
          if !secrets.isEmpty {
            ProfileGroup(label: "Secrets") { ForEach(secrets) { item in row(item) } }
          }
        }
        Text("To add a login, open dusk bot on \(session.place?.label ?? "your computer") and go to Settings, then Logins. A bot that needs one asks you in chat.")
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.ink.opacity(0.64))
          .padding(.horizontal, 16)
          .fixedSize(horizontal: false, vertical: true)
        ProfileProblem(text: problem)
      } else if known.failed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't open your vault. Your computer didn't answer in time. Check it's online, then try again.")
          ProfileActionRow(title: "Try again") { Task { await load() } }
        }
      } else if known.waiting {
        ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
      }
    }
    .profilePage("Vault")
    .onAppear { known.open(in: session) }
    .refreshes(with: session) { await load() }
    .refreshable { await load() }
  }

  private func load() async {
    await known.load(from: session) { (client) async throws(DuskError) -> [VaultItem] in try await client.vault() }
  }

  private func row(_ item: VaultItem) -> some View {
    NavigationLink {
      VaultItemPane(item: item) { known.change { $0.removeAll { $0.id == item.id } } }
    } label: {
      HStack(spacing: 12) {
        Image(systemName: item.kind == .login ? "key.horizontal" : "lock")
          .font(.system(size: 15, weight: .medium))
          .foregroundStyle(DuskColor.inkSecondary)
          .frame(width: 32, height: 32)
          .background(DuskColor.ink.opacity(0.06), in: .rect(cornerRadius: 8, style: .continuous))
        ProfileRowTitle(title: item.title, hint: item.kind == .login ? (item.username ?? "No username saved") : "Saved secret")
          .lineLimit(1)
        Spacer(minLength: 8)
        Image(systemName: "chevron.right")
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(DuskColor.inkTertiary)
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
  }
}

/// One saved login or secret: its account, which bots may use it, and deleting it.
struct VaultItemPane: View {
  let item: VaultItem
  let onDelete: () -> Void
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var confirm = false
  @State private var deleting = false
  @State private var problem: String?

  var body: some View {
    ProfileScroll {
      if item.kind == .login {
        ProfileGroup(label: "Account") {
          ProfileValueRow(title: "Site", value: item.title)
          ProfileValueRow(title: "Username", value: item.username ?? "None saved")
        }
      }
      ProfileGroup(label: "Bot access") { ProfileNoteRow(text: access, tone: DuskColor.ink) }
      if item.external {
        ProfileGroup { ProfileNoteRow(text: "Manage this login in 1Password.") }
      } else {
        ProfileGroup {
          ProfileActionRow(title: item.kind == .login ? "Delete login" : "Delete secret", role: .destructive, busy: deleting) { confirm = true }
        }
      }
      ProfileProblem(text: problem)
    }
    .profilePage(item.title)
    .confirmationDialog("Delete \(item.title)?", isPresented: $confirm, titleVisibility: .visible) {
      Button("Delete", role: .destructive) { delete() }
    } message: { Text("Your bots can't use it any more. This can't be undone.") }
  }

  private var access: String {
    guard let bots = item.bots else { return "All bots can use this" }
    if bots.isEmpty { return "No bots can use this" }
    let names = bots.map { id in session.home.bots.first { $0.id == id }?.name ?? "Unknown bot" }
    return "Available to: \(names.joined(separator: ", "))"
  }

  private func delete() {
    guard let client = session.client else { return }
    deleting = true
    problem = nil
    Task {
      do throws(DuskError) {
        try await client.deleteVaultItem(item)
        Haptics.play(.success)
        onDelete()
        dismiss()
      } catch {
        problem = "Couldn't delete it. Try again."
      }
      deleting = false
    }
  }
}
