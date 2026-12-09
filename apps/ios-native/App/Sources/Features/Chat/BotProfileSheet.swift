import DuskKit
import SwiftUI

/// A bot's profile from its chat, as the old phone panel laid it out: the avatar with its pencil and the name, then
/// Details, Computer and Advanced, each page a column of grouped rows that push their own pages.
struct BotProfileSheet: View {
  let botId: String
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(\.dismiss) private var dismiss
  @State private var model: ProfileModel?
  @State private var tab: ProfileTab = .details
  @State private var path: [ProfileRoute] = []
  @State private var renaming = false
  @State private var nameDraft = ""

  var body: some View {
    NavigationStack(path: $path) {
      Group {
        if let model {
          content(model)
        } else {
          Color.clear
        }
      }
      .background(DuskColor.profilePage.ignoresSafeArea())
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItemGroup(placement: .topBarTrailing) {
          if let model { ProfileShareMenu(model: model) }
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
      .navigationDestination(for: ProfileRoute.self) { route in
        if let model { ProfilePageView(route: route, model: model, push: { path.append($0) }) }
      }
    }
    .presentationDetents([.large])
    .presentationBackground(DuskColor.profilePage)
    .task {
      if model == nil { model = ProfileModel(botId: botId, session: session) }
      if session.models.instances.isEmpty { await session.models.load() }
    }
    .alert("Name", isPresented: $renaming) {
      TextField("Name", text: $nameDraft)
        .textInputAutocapitalization(.words)
      Button("Cancel", role: .cancel) {}
      Button("Save") {
        let name = nameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        if !name.isEmpty, name != model?.bot?.name { model?.patch(["name": .string(String(name.prefix(60)))]) }
      }
    }
  }

  private func content(_ model: ProfileModel) -> some View {
    ScrollView {
      VStack(spacing: 0) {
        ProfileHero(look: ChatBotLook(bot: model.bot), onAvatar: { path.append(.avatar) }, onName: {
          nameDraft = model.bot?.name ?? ""
          renaming = true
        })
        .padding(.bottom, 20)
        ProfileTabs(tab: $tab)
          .padding(.bottom, 18)
        VStack(alignment: .leading, spacing: 22) {
          ProfileProblem(text: model.problem)
          switch tab {
          case .details: ProfileDetailsTab(model: model, push: { path.append($0) }, openThread: openThread)
          case .computer: ProfileComputerTab(model: model, open: openComputer)
          case .advanced: ProfileAdvancedTab(model: model, push: { path.append($0) })
          }
        }
        .padding(.horizontal, 16)
        .id(tab)
        .transition(.opacity.combined(with: .offset(y: 6)))
      }
      .padding(.top, 4)
      .padding(.bottom, 32)
    }
    .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.25), value: tab)
    .animation(.easeOut(duration: 0.2), value: model.problem)
  }

  private func openThread(_ threadId: String) {
    dismiss()
    navigator.openChat(botId, threadId: threadId)
  }

  private var openComputer: (() -> Void)? {
    guard session.home.bot(botId)?.opensBrowser(cloudHome: session.identity?.cloudHome == true) == true else { return nil }
    return {
      navigator.profileBotId = nil
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { navigator.computerBotId = botId }
    }
  }
}

enum ProfileTab: String, CaseIterable, Identifiable {
  case details = "Details", computer = "Computer", advanced = "Advanced"
  var id: String { rawValue }
}

/// The avatar with its pencil, and the name under it; both open their editors.
private struct ProfileHero: View {
  let look: ChatBotLook
  let onAvatar: () -> Void
  let onName: () -> Void

  var body: some View {
    VStack(spacing: 16) {
      Button(action: onAvatar) {
        ChatAvatar(look: look, size: 64)
          .overlay(alignment: .bottomTrailing) {
            Image(systemName: "pencil")
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(DuskColor.app)
              .frame(width: 26, height: 26)
              .background(DuskColor.ink, in: .circle)
              .overlay { Circle().strokeBorder(DuskColor.profilePage, lineWidth: 3) }
              .offset(x: 8, y: 6)
          }
          .frame(width: 80, height: 76)
          .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Change \(look.name)'s look")
      Button(action: onName) {
        Text(look.name)
          .font(DuskFont.geist(22, .semibold, relativeTo: .title2))
          .tracking(-0.2)
          .foregroundStyle(DuskColor.ink)
          .lineLimit(2)
          .multilineTextAlignment(.center)
      }
      .buttonStyle(.plain)
      .accessibilityHint("Rename")
    }
    .frame(maxWidth: .infinity)
    .padding(.horizontal, 24)
  }
}

/// Details, Computer, Advanced: the chosen one sits on a grey pill that slides to it.
private struct ProfileTabs: View {
  @Binding var tab: ProfileTab
  @Namespace private var pill

  var body: some View {
    HStack(spacing: 2) {
      ForEach(ProfileTab.allCases) { item in
        Button {
          guard tab != item else { return }
          Haptics.play(.selection)
          tab = item
        } label: {
          Text(item.rawValue)
            .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
            .foregroundStyle(tab == item ? DuskColor.ink : DuskColor.ink.opacity(0.62))
            .padding(.horizontal, 10)
            .frame(height: 40)
            .background {
              if tab == item {
                Capsule().fill(DuskColor.ink.opacity(0.08)).matchedGeometryEffect(id: "pill", in: pill)
              }
            }
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(tab == item ? .isSelected : [])
      }
    }
    .animation(.spring(response: 0.32, dampingFraction: 0.86), value: tab)
    .frame(maxWidth: .infinity)
  }
}

/// Duplicate the bot, or copy or share the open chat as text.
private struct ProfileShareMenu: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var copied = false

  var body: some View {
    Menu {
      Button("Duplicate bot", systemImage: "plus.square.on.square") { duplicate() }
      if let transcript {
        Button("Copy chat", systemImage: "doc.on.doc") {
          UIPasteboard.general.string = transcript
          Haptics.play(.success)
        }
        ShareLink(item: transcript) { Label("Share chat", systemImage: "square.and.arrow.up") }
      }
    } label: {
      Image(systemName: "square.and.arrow.up")
    }
    .accessibilityLabel("Share and more")
  }

  private var transcript: String? {
    guard session.chat.botId == model.botId, let bot = model.bot else { return nil }
    let lines = session.chat.visibleMessages.compactMap { message -> String? in
      guard let text = message.text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
      return "**\(message.isUser ? "You" : bot.name):** \(text)"
    }
    return lines.isEmpty ? nil : lines.joined(separator: "\n\n")
  }

  private func duplicate() {
    Task {
      do throws(DuskError) {
        _ = try await session.home.duplicate(botId: model.botId)
        Haptics.play(.success)
      } catch {
        Haptics.play(.error)
        model.problem = "Couldn't duplicate \(model.bot?.name ?? "the bot"). Try again."
      }
    }
  }
}
