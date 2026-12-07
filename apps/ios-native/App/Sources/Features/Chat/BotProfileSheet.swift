import DuskKit
import SwiftUI

/// A bot's profile from its chat: who it is, its colour, and the model its chat runs on.
struct BotProfileSheet: View {
  let botId: String
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var choosing: ModelSelection?
  @State private var failed = false

  var body: some View {
    let bot = session.home.bot(botId)
    let look = ChatBotLook(bot: bot)
    NavigationStack {
      List {
        Section {
          VStack(spacing: 10) {
            ChatAvatar(look: look, size: 64)
            Text(look.name)
              .font(DuskFont.title)
              .foregroundStyle(DuskColor.ink)
              .lineLimit(2)
              .multilineTextAlignment(.center)
            if let line = bot?.tagline {
              Text(line)
                .font(DuskFont.caption)
                .foregroundStyle(DuskColor.inkSecondary)
                .multilineTextAlignment(.center)
            }
          }
          .frame(maxWidth: .infinity)
          .padding(.vertical, 8)
          .listRowBackground(Color.clear)
          .accessibilityElement(children: .combine)
        }
        Section {
          HStack {
            Text("Colour")
              .font(DuskFont.geist(16, .medium))
              .foregroundStyle(DuskColor.ink)
            Spacer()
            Circle()
              .fill(look.fill)
              .frame(width: 14, height: 14)
              .accessibilityHidden(true)
            Text(look.color.capitalized)
              .font(DuskFont.geist(16))
              .foregroundStyle(DuskColor.inkSecondary)
          }
          .frame(minHeight: 52)
          .accessibilityElement(children: .combine)
        }
        models(bot)
      }
      .listStyle(.insetGrouped)
      .navigationTitle("Profile")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
    .task {
      if session.models.instances.isEmpty { await session.models.load() }
    }
  }

  @ViewBuilder
  private func models(_ bot: WireBot?) -> some View {
    let store = session.models
    let current = bot.flatMap { store.selection(botId: $0.id, threadId: $0.threadId) }
    if failed {
      Section {
        Label("Couldn't change the model. Try again.", systemImage: "exclamationmark.circle")
          .font(DuskFont.geist(15))
          .foregroundStyle(DuskColor.danger)
      }
    }
    if store.available.isEmpty {
      Section("Model") {
        if store.isLoading {
          ProgressView().frame(maxWidth: .infinity, minHeight: 52)
        } else {
          Text(store.error == nil ? "No AI is connected on this computer yet." : "Your computer didn't answer. Check it's online, then try again.")
            .font(DuskFont.geist(15))
            .foregroundStyle(DuskColor.inkSecondary)
            .frame(minHeight: 52, alignment: .leading)
        }
      }
    } else {
      ForEach(store.available) { instance in
        Section(store.available.count > 1 ? instance.displayName : "Model") {
          ForEach(instance.models) { option in
            let selection = ModelSelection(instanceId: instance.instanceId, model: option.id)
            modelRow(option.label ?? option.id, selection: selection,
                     selected: current?.instanceId == instance.instanceId && current?.model == option.id, bot: bot)
          }
        }
      }
    }
  }

  private func modelRow(_ title: String, selection: ModelSelection, selected: Bool, bot: WireBot?) -> some View {
    Button {
      guard let bot, !selected else { return }
      choose(selection, bot: bot)
    } label: {
      HStack {
        Text(title)
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(DuskColor.ink)
        Spacer()
        if choosing == selection {
          ProgressView()
        } else if selected {
          Image(systemName: "checkmark")
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(DuskColor.accent)
        }
      }
      .frame(minHeight: 52)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .disabled(choosing != nil)
    .accessibilityAddTraits(selected ? .isSelected : [])
  }

  private func choose(_ selection: ModelSelection, bot: WireBot) {
    Haptics.play(.selection)
    choosing = selection
    failed = false
    Task {
      do throws(DuskError) {
        try await session.models.select(selection, botId: bot.id, threadId: bot.threadId)
      } catch {
        Haptics.play(.error)
        failed = true
      }
      choosing = nil
    }
  }
}
