import DuskKit
import SwiftUI

/// "Move to": every folder plus Chats (no folder); the current one carries a check.
struct MoveToSheet: View {
  let bot: WireBot
  @Environment(DuskSession.self) private var session
  @Environment(HomeModel.self) private var model
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      List {
        Section {
          ForEach(model.folderNames(session.home), id: \.self) { name in
            row(name, folder: name)
          }
          row("Chats", folder: nil)
        }
      }
      .listStyle(.insetGrouped)
      .navigationTitle("Move to")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
  }

  private func row(_ title: String, folder: String?) -> some View {
    let current = (bot.section ?? "") == (folder ?? "")
    return Button {
      dismiss()
      if !current { model.move(bot, to: folder) }
    } label: {
      HStack {
        Text(title)
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(DuskColor.ink)
        Spacer()
        if current {
          Image(systemName: "checkmark")
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(DuskColor.accent)
        }
      }
      .frame(minHeight: 52)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(current ? .isSelected : [])
  }
}

/// "New chat": pick the bot, get a fresh thread with it.
struct NewChatSheet: View {
  let open: (String) -> Void
  @Environment(DuskSession.self) private var session
  @Environment(HomeModel.self) private var model
  @Environment(\.dismiss) private var dismiss
  @State private var starting: String?
  @State private var failed = false

  var body: some View {
    NavigationStack {
      List {
        if failed {
          Label("Couldn't start a new chat. Try again.", systemImage: "exclamationmark.circle")
            .font(DuskFont.geist(15))
            .foregroundStyle(DuskColor.danger)
            .listRowBackground(Color.clear)
        }
        Section {
          ForEach(bots) { bot in
            Button { start(bot) } label: {
              HStack(spacing: 14) {
                BotSwatch(bot: bot, size: 40)
                VStack(alignment: .leading, spacing: 2) {
                  Text(bot.name)
                    .font(DuskFont.geist(17))
                    .foregroundStyle(DuskColor.ink)
                  if let line = subtitle(bot) {
                    Text(line)
                      .font(DuskFont.geist(13, relativeTo: .footnote))
                      .foregroundStyle(DuskColor.inkSecondary)
                      .lineLimit(1)
                  }
                }
                Spacer(minLength: 8)
                if starting == bot.id { ProgressView() }
              }
              .frame(minHeight: 52)
              .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .disabled(starting != nil)
          }
        }
      }
      .listStyle(.insetGrouped)
      .navigationTitle("New chat")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
  }

  /// Tiles first, then the list order.
  private var bots: [WireBot] {
    let layout = model.layout(session.home)
    return layout.tiles + layout.folders.flatMap(\.bots) + layout.loose
  }

  private func subtitle(_ bot: WireBot) -> String? {
    let line = bot.title.isEmpty ? bot.description : bot.title
    let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
  }

  private func start(_ bot: WireBot) {
    starting = bot.id
    failed = false
    Task {
      do throws(DuskError) {
        try await session.chat.newThread(botId: bot.id)
        dismiss()
        open(bot.id)
      } catch {
        Haptics.play(.error)
        failed = true
      }
      starting = nil
    }
  }
}
