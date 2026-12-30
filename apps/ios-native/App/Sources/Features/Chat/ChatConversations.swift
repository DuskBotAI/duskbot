import DuskKit
import SwiftUI

/// One conversation of a bot as the chat lists it.
struct BotConversation: Identifiable, Equatable {
  let task: WireTask
  let main: Bool
  let current: Bool
  var id: String { task.threadId }

  var label: String { BotConversation.label(title: task.title, main: main) }
  var at: EpochMillis { task.updatedAt ?? task.createdAt }
  var unread: Bool { task.unread && !current }

  static func label(title: String, main: Bool) -> String {
    if main { return "Main chat" }
    let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty || trimmed == "New thread" ? "New conversation" : trimmed
  }

  /// The person's conversations with a bot: no work or background runs, archived ones only while open; the main chat
  /// first, then the newest.
  static func all(of bot: WireBot?, current: String?) -> [BotConversation] {
    guard let bot else { return [] }
    let main = bot.mainThreadId.flatMap { id in bot.tasks.contains { $0.threadId == id } ? id : nil } ?? bot.threadId
    let open = current ?? bot.threadId
    return bot.tasks
      .filter { task in
        !task.background && task.raw["openedBy"]?.objectValue?["kind"]?.stringValue != "work"
          && (task.archivedAt == nil || task.threadId == open)
      }
      .map { BotConversation(task: $0, main: $0.threadId == main, current: $0.threadId == open) }
      .sorted { a, b in a.main != b.main ? a.main : a.at > b.at }
  }

  static let searchFrom = 6
}

/// The bot's conversations from its chat: open one, start one, or rename, set as main, archive or delete one.
struct ConversationsSheet: View {
  let botId: String
  let open: (String) -> Void
  let startNew: () -> Void
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var query = ""
  @State private var renaming: BotConversation?
  @State private var draft = ""
  @State private var deleting: BotConversation?
  @State private var problem: String?

  var body: some View {
    let bot = session.home.bot(botId)
    let all = BotConversation.all(of: bot, current: session.chat.botId == botId ? session.chat.threadId : nil)
    let found = filtered(all)
    NavigationStack {
      ProfileScroll {
        ProfileProblem(text: problem)
        ProfileGroup {
          Button {
            Haptics.play(.light)
            dismiss()
            startNew()
          } label: {
            HStack(spacing: 12) {
              Image(systemName: "square.and.pencil")
                .font(.system(size: 16, weight: .medium))
                .frame(width: 22)
              Text("New conversation")
                .font(DuskFont.geist(16, .medium))
              Spacer()
            }
            .foregroundStyle(DuskColor.ink)
            .profileRowPadding()
          }
          .buttonStyle(ProfileRowPress())
        }
        ProfileGroup {
          if all.count >= BotConversation.searchFrom {
            HStack(spacing: 8) {
              Image(systemName: "magnifyingglass").foregroundStyle(DuskColor.inkTertiary)
              TextField("Search conversations", text: $query)
                .font(DuskFont.geist(16))
                .submitLabel(.search)
                .textInputAutocapitalization(.never)
                .onSubmit { if found.count == 1, let only = found.first { choose(only) } }
                .accessibilityLabel("Search \(bot?.name ?? "")'s conversations")
            }
            .profileRowPadding()
          }
          ForEach(found) { conversation in row(conversation) }
          if found.isEmpty {
            ProfileNoteRow(text: emptyLine(all))
          }
        }
      }
      .profilePage("Conversations")
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
      .animation(.easeOut(duration: 0.2), value: problem)
      .animation(.easeOut(duration: 0.2), value: found.map(\.id))
    }
    .presentationDetents([.medium, .large])
    .presentationBackground(DuskColor.profilePage)
    .alert("Rename conversation", isPresented: Binding(get: { renaming != nil }, set: { if !$0 { renaming = nil } }), presenting: renaming) { conversation in
      TextField("Title", text: $draft)
      Button("Cancel", role: .cancel) {}
      Button("Save") {
        let title = String(draft.trimmingCharacters(in: .whitespacesAndNewlines).prefix(120))
        guard !title.isEmpty, title != conversation.task.title else { return }
        save(failure: "Couldn't rename that conversation. Try again.") {
          try await session.home.patchThread(botId: botId, threadId: conversation.id, ["title": .string(title)])
        }
      }
    }
    .confirmationDialog("Delete conversation?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                        titleVisibility: .visible, presenting: deleting) { conversation in
      Button("Delete conversation", role: .destructive) {
        save(failure: "Couldn't delete that conversation. Try again.") {
          try await session.home.deleteThread(botId: botId, threadId: conversation.id)
          Haptics.play(.success)
          if conversation.current, let next = session.home.bot(botId)?.threadId, next != conversation.id { open(next) }
        }
      }
    } message: { conversation in
      Text("\u{201C}\(conversation.label)\u{201D} and its messages go too. This can't be undone.")
    }
  }

  private func emptyLine(_ all: [BotConversation]) -> String {
    if all.isEmpty { return "No conversations yet." }
    let words = query.trimmingCharacters(in: .whitespaces)
    return "Nothing matches \u{201C}" + words + "\u{201D}"
  }

  private func filtered(_ all: [BotConversation]) -> [BotConversation] {
    let words = query.lowercased().split(whereSeparator: \.isWhitespace)
    guard !words.isEmpty else { return all }
    return all.filter { conversation in
      let haystack = "\(conversation.label) \(conversation.task.title)".lowercased()
      return words.allSatisfy { haystack.contains($0) }
    }
  }

  private func row(_ conversation: BotConversation) -> some View {
    Button { choose(conversation) } label: {
      HStack(spacing: 12) {
        if conversation.main {
          Image(systemName: "star.fill")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
            .accessibilityHidden(true)
        }
        Text(conversation.label)
          .font(DuskFont.geist(16, conversation.unread ? .semibold : .medium))
          .foregroundStyle(DuskColor.ink)
          .lineLimit(1)
        Spacer(minLength: 8)
        if conversation.unread {
          Circle().fill(DuskColor.unread).frame(width: 8, height: 8).accessibilityHidden(true)
        }
        Text(ListTime.string(conversation.at))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .monospacedDigit()
          .foregroundStyle(DuskColor.inkSecondary)
          .lineLimit(1)
        if conversation.current {
          Image(systemName: "checkmark")
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(DuskColor.ink)
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .accessibilityElement(children: .combine)
    .accessibilityValue(conversation.current ? "Open now" : conversation.unread ? "Unread" : "")
    .accessibilityAddTraits(conversation.current ? .isSelected : [])
    .contextMenu {
      Button("Rename", systemImage: "pencil") {
        let title = conversation.task.title
        draft = title == "New thread" ? "" : title
        renaming = conversation
      }
      if !conversation.main {
        Button("Set as main", systemImage: "star") {
          save(failure: "Couldn't make that the main chat. Try again.") {
            try await session.home.patch(botId: botId, ["mainThreadChoice": .string(conversation.id)])
          }
        }
      }
      Button("Archive", systemImage: "archivebox") {
        save(failure: "Couldn't archive that conversation. Try again.") {
          try await session.home.patchThread(botId: botId, threadId: conversation.id,
                                             ["archivedAt": .number((Date().timeIntervalSince1970 * 1000).rounded())])
        }
      }
      Button("Delete", systemImage: "trash", role: .destructive) { deleting = conversation }
        .disabled(conversation.task.busy)
    }
  }

  private func choose(_ conversation: BotConversation) {
    Haptics.play(.selection)
    dismiss()
    if !conversation.current { open(conversation.id) }
  }

  private func save(failure: String, _ work: @escaping () async throws -> Void) {
    problem = nil
    Task {
      do { try await work() } catch {
        Haptics.play(.error)
        problem = failure
      }
    }
  }
}
