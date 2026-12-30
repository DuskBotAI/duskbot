import DuskKit
import SwiftUI

/// Your picture: a drawn head you shuffle or pick from a few, or your sign-in photo. Saved to your dusk account, so
/// every computer and phone signed in shows the same one.
struct AvatarPane: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var choice: UserAvatar.Face?
  @State private var suggestions: [String] = (0..<5).map { _ in UserAvatar.newSeed() }
  @State private var saving = false
  @State private var problem: String?

  private var profile: AccountProfile? { session.account.profile }

  private var saved: UserAvatar.Face? {
    profile.map { UserAvatar.face(accountId: $0.id, avatarUrl: $0.avatarUrl, avatar: $0.avatar) }
  }

  private var shown: UserAvatar.Face? { choice ?? saved }

  var body: some View {
    ProfileScroll {
      if let shown {
        UserFaceView(face: shown, size: 112)
          .overlay { Circle().strokeBorder(DuskColor.ink.opacity(0.08), lineWidth: 1) }
          .frame(maxWidth: .infinity)
          .padding(.vertical, 8)
          .animation(.spring(response: 0.3, dampingFraction: 0.8), value: shown)
      }
      ProfileGroup(label: "Pick a head") {
        HStack(spacing: 10) {
          ForEach(suggestions, id: \.self) { seed in
            let face = UserAvatar.Face.drawn(seed: seed)
            Button {
              Haptics.play(.selection)
              choice = face
            } label: {
              UserFaceView(face: face, size: 52)
                .overlay { Circle().strokeBorder(DuskColor.ink.opacity(shown == face ? 0.7 : 0), lineWidth: 2).padding(-4) }
                .frame(maxWidth: .infinity, minHeight: 64)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Head \((suggestions.firstIndex(of: seed) ?? 0) + 1)")
            .accessibilityAddTraits(shown == face ? .isSelected : [])
          }
        }
        .padding(12)
        ProfileActionRow(title: "Shuffle") {
          Haptics.play(.light)
          withAnimation(.easeOut(duration: 0.2)) {
            suggestions = (0..<5).map { _ in UserAvatar.newSeed() }
            choice = .drawn(seed: suggestions[0])
          }
        }
        if let photo = profile?.avatarUrl.flatMap(URL.init(string:)) {
          ProfileChoiceRow(title: "Use my sign-in photo", selected: shown == .photo(photo)) {
            Haptics.play(.selection)
            choice = .photo(photo)
          }
        }
      }
      ProfileGroup(footnote: "Shows on every computer and phone signed in to \(profile?.email ?? "your account").") {
        ProfileActionRow(title: saving ? "Saving…" : "Save", busy: saving) { save() }
          .disabled(choice == nil || choice == saved)
          .opacity(choice == nil || choice == saved ? 0.5 : 1)
      }
      ProfileProblem(text: problem)
    }
    .profilePage("Your picture")
    .animation(.easeOut(duration: 0.2), value: problem)
  }

  /// What the account keeps: the default (nil) when the choice looks the same as having none.
  private var stored: String? {
    switch choice {
    case .drawn(let seed)?:
      if seed == profile?.id { return profile?.avatarUrl == nil ? nil : "drawn" }
      return "g:\(seed)"
    case .photo?: return nil
    case nil: return profile?.avatar
    }
  }

  private func save() {
    guard choice != nil, !saving else { return }
    saving = true
    problem = nil
    Task {
      defer { saving = false }
      do throws(AccountError) {
        try await session.account.setAvatar(stored)
        Haptics.play(.success)
        choice = nil
        dismiss()
      } catch {
        problem = error == .signedOut ? "You're signed out. Sign in again to change your picture." : "Your picture wasn't saved. Check your connection and try again."
      }
    }
  }
}
