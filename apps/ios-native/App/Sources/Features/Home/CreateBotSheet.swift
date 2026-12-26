import DuskKit
import OSLog
import SwiftUI

private let createBotLog = Logger(subsystem: "bot.dusk.mobile", category: "create-bot")

/// "New bot": a name, a body and a colour, then Create opens its chat.
struct CreateBotSheet: View {
  let open: (String) -> Void
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var body_ = "kit"
  @State private var color = "blue"
  @State private var creating = false
  @State private var problem: String?
  @FocusState private var nameFocused: Bool
  @Environment(\.dynamicTypeSize) private var typeSize

  private static let nameField = "name"
  static let colors = ["blue", "cyan", "teal", "green", "yellow", "orange", "coral", "red", "pink", "purple"]

  private var trimmed: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
  private var look: ChatBotLook {
    ChatBotLook(name: trimmed.isEmpty ? "New bot" : trimmed, color: color, body: body_, faceColor: nil)
  }

  var body: some View {
    NavigationStack {
      ScrollViewReader { proxy in
        ProfileScroll {
          ChatAvatar(look: look, size: 96)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .animation(.spring(response: 0.3, dampingFraction: 0.8), value: look)
            .accessibilityLabel("Bot preview")
          ProfileGroup(label: "Name") {
            TextField("e.g. juniper", text: $name)
              .font(DuskFont.geist(16))
              .foregroundStyle(DuskColor.ink)
              .textInputAutocapitalization(.words)
              .submitLabel(.done)
              .focused($nameFocused)
              .onChange(of: name) { _, now in if now.count > 80 { name = String(now.prefix(80)) } }
              .onSubmit { nameFocused = false }
              .profileRowPadding()
              .accessibilityLabel("Name")
          }
          .id(Self.nameField)
          ProfileGroup(label: "Body") {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 8) {
              ForEach(ProfileAvatarPage.bodies, id: \.self) { option in
                let chosen = body_ == option
                Button {
                  Haptics.play(.selection)
                  body_ = option
                } label: {
                  ChatAvatar(look: ChatBotLook(name: look.name, color: color, body: option, faceColor: nil), size: 40)
                    .frame(maxWidth: .infinity, minHeight: 56)
                    .background(DuskColor.ink.opacity(chosen ? 0.08 : 0), in: .rect(cornerRadius: 12, style: .continuous))
                    .overlay { RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(DuskColor.ink.opacity(chosen ? 0.5 : 0), lineWidth: 1.5) }
                }
                .buttonStyle(.plain)
                .accessibilityLabel(option.capitalized)
                .accessibilityAddTraits(chosen ? .isSelected : [])
              }
            }
            .padding(12)
          }
          ProfileGroup(label: "Colour") {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 12) {
              ForEach(Self.colors, id: \.self) { option in
                let chosen = color == option
                Button {
                  Haptics.play(.selection)
                  color = option
                } label: {
                  Circle()
                    .fill(MascotInk.body(option))
                    .frame(width: 30, height: 30)
                    .padding(4)
                    .overlay { Circle().strokeBorder(DuskColor.ink.opacity(chosen ? 0.7 : 0), lineWidth: 2) }
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(option.capitalized)
                .accessibilityAddTraits(chosen ? .isSelected : [])
              }
            }
            .padding(12)
          }
          ProfileProblem(text: problem)
        }
        .onChange(of: nameFocused) { _, focused in
          guard focused, typeSize.isAccessibilitySize else { return }
          withAnimation(.easeOut(duration: 0.25)) { proxy.scrollTo(Self.nameField, anchor: .top) }
        }
      }
      .safeAreaBar(edge: .bottom) { createButton }
      .profilePage("New bot")
      .animation(.easeOut(duration: 0.2), value: problem)
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.large])
    .presentationBackground(DuskColor.profilePage)
    .interactiveDismissDisabled(creating)
  }

  private var createButton: some View {
    Button(action: create) {
      HStack(spacing: 8) {
        if creating { ProgressView().tint(.white) }
        Text(creating ? "Creating bot" : "Create")
          .font(DuskFont.geist(17, .semibold))
      }
      .foregroundStyle(.white)
      .frame(maxWidth: .infinity, minHeight: 52)
      .background(look.fill, in: .capsule)
      .opacity(trimmed.isEmpty ? 0.45 : 1)
      .contentShape(.capsule)
    }
    .buttonStyle(PressStyle())
    .disabled(trimmed.isEmpty || creating)
    .accessibilityHint(trimmed.isEmpty ? "Name your bot to create it" : "")
    .padding(.horizontal, 16)
    .padding(.bottom, 8)
    .animation(.easeOut(duration: 0.16), value: trimmed.isEmpty)
  }

  private func create() {
    guard !trimmed.isEmpty, !creating else { return }
    guard let client = session.client else {
      problem = "Could not create this bot. Try again."
      return
    }
    nameFocused = false
    creating = true
    problem = nil
    Task {
      do throws(DuskError) {
        let bot = try await client.createBot(name: trimmed, color: color, mascotBody: body_)
        session.home.add(bot)
        Haptics.play(.success)
        dismiss()
        open(bot.id)
      } catch {
        Haptics.play(.error)
        createBotLog.error("create bot failed: \(String(describing: error), privacy: .public)")
        if error.code == "bot_limit" {
          problem = "This place has as many bots as it can hold. Delete one you don't need to make room."
        } else {
          problem = "Could not create this bot. Try again."
        }
      }
      creating = false
    }
  }
}
