import DuskKit
import SwiftUI

/// A bot's profile from its chat, as the old phone panel laid it out: the avatar with its pencil and the name, then
/// Details, Computer and Advanced, each page a column of grouped rows that push their own pages.
struct BotProfileSheet: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(\.dismiss) private var dismiss
  @State private var tab: ProfileTab = .details
  @State private var path: [ProfileRoute] = []
  @State private var renaming = false
  @State private var nameDraft = ""

  var body: some View {
    NavigationStack(path: $path) {
      content(model)
        .background(DuskColor.profilePage.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItemGroup(placement: .topBarTrailing) {
            ProfileShareMenu(model: model)
            Button("Close", systemImage: "xmark") { dismiss() }
          }
        }
        .navigationDestination(for: ProfileRoute.self) { route in
          ProfilePageView(route: route, model: model, push: { path.append($0) })
        }
    }
    .task {
      if session.models.instances.isEmpty { await session.models.load() }
    }
    .alert("Name", isPresented: $renaming) {
      TextField("Name", text: $nameDraft)
        .textInputAutocapitalization(.words)
      Button("Cancel", role: .cancel) {}
      Button("Save") {
        let name = nameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        if !name.isEmpty, name != model.bot?.name { model.patch(["name": .string(String(name.prefix(60)))]) }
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
          ZStack(alignment: .top) {
            ForEach(ProfileTab.allCases) { page in
              VStack(alignment: .leading, spacing: 22) { pageContent(page, model) }
                .keptAlive(shown: page == tab)
            }
          }
        }
        .padding(.horizontal, 16)
      }
      .padding(.top, 4)
      .padding(.bottom, 32)
      .readableColumn()
    }
    .scrollEdgeEffectStyle(.soft, for: .top)
    .animation(.easeOut(duration: 0.2), value: model.problem)
  }

  @ViewBuilder private func pageContent(_ page: ProfileTab, _ model: ProfileModel) -> some View {
    switch page {
    case .details: ProfileDetailsTab(model: model, push: { path.append($0) }, openThread: openThread)
    case .computer: ProfileComputerTab(model: model, open: openComputer)
    case .advanced: ProfileAdvancedTab(model: model, push: { path.append($0) })
    }
  }

  private func openThread(_ threadId: String) {
    dismiss()
    navigator.openChat(model.botId, threadId: threadId)
  }

  private var openComputer: (() -> Void)? {
    let botId = model.botId
    guard session.home.bot(botId)?.opensBrowser(cloudHome: session.identity?.cloudHome == true) == true else { return nil }
    return {
      navigator.profileBotId = nil
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { navigator.computerBotId = botId }
    }
  }
}

private extension View {
  /// A page that stays built while another is shown, so switching never reloads it: hidden it takes no room and
  /// cannot be touched; shown it fades up from 35% where it stands, so no frame between pages is blank.
  func keptAlive(shown: Bool) -> some View {
    frame(maxWidth: .infinity, alignment: .leading)
      .frame(height: shown ? nil : 0, alignment: .top)
      .clipped()
      .animation(shown ? .timingCurve(0.22, 1, 0.36, 1, duration: 0.22) : nil) { $0.opacity(shown ? 1 : 0.35) }
      .allowsHitTesting(shown)
      .accessibilityHidden(!shown)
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
          .padding(.vertical, 8)
          .contentShape(.rect)
          .padding(.vertical, -8)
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
            .frame(minHeight: 40)
            .background {
              if tab == item {
                Capsule().fill(DuskColor.ink.opacity(0.08)).matchedGeometryEffect(id: "pill", in: pill)
              }
            }
            .padding(.vertical, 2)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(tab == item ? .isSelected : [])
      }
    }
    .padding(.vertical, -2)
    .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.35), value: tab)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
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
      if hasTranscript, let bot = model.bot {
        Button("Copy chat", systemImage: "doc.on.doc") {
          guard let text = ChatTranscriptText.markdown(session.chat, botName: bot.name) else { return }
          UIPasteboard.general.string = text
          Haptics.play(.success)
        }
        Button("Share chat", systemImage: "square.and.arrow.up") {
          guard let text = ChatTranscriptText.markdown(session.chat, botName: bot.name) else { return }
          TopPresenter.present(UIActivityViewController(activityItems: [text], applicationActivities: nil))
        }
      }
    } label: {
      Image(systemName: "square.and.arrow.up")
    }
    .accessibilityLabel("Share and more")
  }

  /// The words themselves are gathered only on a tap, never on a streamed token.
  private var hasTranscript: Bool { session.chat.botId == model.botId && !session.chat.messages.isEmpty }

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

