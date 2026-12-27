import DuskKit
import SwiftUI

enum ProfileRoute: Hashable {
  case avatar, routine(String), model, thinking, nameRole, instructions, memory, memoryNotes, skills, sessions, folder, backups, limit, voiceLanguage
}

// MARK: Details

struct ProfileDetailsTab: View {
  let model: ProfileModel
  let push: (ProfileRoute) -> Void
  let openThread: (String) -> Void
  @Environment(DuskSession.self) private var session

  var body: some View {
    routines
    ProfileConversations(model: model, openThread: openThread)
    ProfileGroup {
      ProfileNavRow(title: "Model", value: modelLabel, engine: engine) { push(.model) }
      if !efforts.isEmpty {
        ProfileNavRow(title: "Thinking", value: selection?.effort.map(Self.effortName) ?? "Default") { push(.thinking) }
      }
    }
  }

  @ViewBuilder private var routines: some View {
    ProfileGroup(label: "Routines") {
      if let list = model.routines {
        if list.isEmpty {
          ProfileNoteRow(text: "Routines are recurring tasks this bot runs on a schedule. Ask it in chat to set one up.")
        } else {
          ForEach(list) { routine in
            HStack(spacing: 12) {
              Button { push(.routine(routine.id)) } label: {
                ProfileRowTitle(title: routine.name.isEmpty ? "Routine" : routine.name, hint: RoutineWhen.label(routine.schedule))
                  .frame(maxWidth: .infinity, alignment: .leading)
                  .contentShape(.rect)
              }
              .buttonStyle(.plain)
              Toggle(routine.name, isOn: Binding(get: { routine.enabled }, set: { model.setRoutine(routine, enabled: $0) }))
                .labelsHidden()
                .tint(DuskColor.switchOn)
            }
            .profileRowPadding()
          }
        }
      } else if model.knownRoutines.failed {
        ProfileNoteRow(text: "Your computer didn't answer. Check it's online, then try again.")
        ProfileActionRow(title: "Try again") { Task { await model.loadRoutines() } }
      } else {
        ProfileWaitRow(waiting: model.knownRoutines.waiting)
      }
    }
    .refreshes(with: session) { await model.loadRoutines() }
  }

  private var selection: ModelSelection? {
    guard let bot = model.bot else { return nil }
    return session.models.selection(botId: bot.id, threadId: bot.threadId) ?? bot.modelSelection
  }

  private var engine: EngineInstance? { session.models.instances.first { $0.instanceId == selection?.instanceId } }

  private var modelLabel: String {
    guard let selection else { return "Default" }
    for instance in session.models.instances where instance.instanceId == selection.instanceId {
      if let option = instance.models.first(where: { $0.id == selection.model }) { return option.label ?? option.id }
    }
    return selection.model
  }

  private var efforts: [String] {
    guard let selection else { return [] }
    return session.models.instances.first { $0.instanceId == selection.instanceId }?
      .models.first { $0.id == selection.model }?.effortLevels ?? []
  }

  static func effortName(_ effort: String) -> String {
    switch effort {
    case "none": "Off"
    case "xhigh": "Extra high"
    case "max": "Max"
    default: effort.prefix(1).uppercased() + effort.dropFirst()
    }
  }
}

/// The bot's conversations from two on: open one, or set it as main, rename, archive or delete it from its menu.
private struct ProfileConversations: View {
  let model: ProfileModel
  let openThread: (String) -> Void
  @State private var query = ""
  @State private var showAll = false
  @State private var renaming: WireTask?
  @State private var draft = ""
  @State private var deleting: WireTask?

  var body: some View {
    let all = (model.bot?.tasks ?? []).filter { !$0.background && $0.archivedAt == nil }
    if all.count >= 2 {
      let found = query.isEmpty ? all : all.filter { $0.title.localizedCaseInsensitiveContains(query) }
      let shown = showAll || !query.isEmpty ? found : Array(found.prefix(5))
      ProfileGroup(label: "Conversations") {
        if all.count >= 6 {
          HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(DuskColor.inkTertiary)
            TextField("Search conversations", text: $query)
              .font(DuskFont.geist(16))
              .submitLabel(.search)
          }
          .profileRowPadding()
        }
        ForEach(shown) { task in row(task) }
        if found.isEmpty {
          ProfileNoteRow(text: "No conversation matches that.")
        }
        if query.isEmpty, found.count > 5 {
          ProfileActionRow(title: showAll ? "Show fewer" : "Show all \(found.count)") { showAll.toggle() }
        }
      }
      .alert("Rename conversation", isPresented: Binding(get: { renaming != nil }, set: { if !$0 { renaming = nil } })) {
        TextField("Title", text: $draft)
        Button("Cancel", role: .cancel) {}
        Button("Save") {
          guard let task = renaming else { return }
          let title = draft.trimmingCharacters(in: .whitespacesAndNewlines)
          Task { _ = await model.patchThread(task.threadId, ["title": .string(String(title.prefix(120)))]) }
        }
      }
      .confirmationDialog("Delete this conversation?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }), titleVisibility: .visible) {
        Button("Delete", role: .destructive) {
          guard let task = deleting else { return }
          Task { if await model.deleteThread(task.threadId) { Haptics.play(.success) } }
        }
      } message: {
        Text("Its messages go for good.")
      }
    }
  }

  private func row(_ task: WireTask) -> some View {
    let main = task.threadId == model.bot?.mainThreadId
    let current = task.threadId == model.bot?.threadId
    return Button { openThread(task.threadId) } label: {
      HStack(spacing: 12) {
        ProfileRowTitle(title: main ? "Main" : task.title.isEmpty || task.title == "New thread" ? "Untitled conversation" : task.title)
        Spacer(minLength: 8)
        Text(Date(timeIntervalSince1970: Double(task.updatedAt ?? task.createdAt) / 1000).formatted(.relative(presentation: .named)))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
          .lineLimit(1)
        if current {
          Image(systemName: "checkmark").font(.system(size: 14, weight: .semibold)).foregroundStyle(DuskColor.ink)
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .contextMenu {
      if !main {
        Button("Set as main", systemImage: "star") {
          model.patch(["mainThreadChoice": .string(task.threadId)])
        }
      }
      Button("Rename", systemImage: "pencil") {
        draft = task.title
        renaming = task
      }
      Button("Archive", systemImage: "archivebox") {
        Task { _ = await model.patchThread(task.threadId, ["archivedAt": .number(Date().timeIntervalSince1970 * 1000)]) }
      }
      Button("Delete", systemImage: "trash", role: .destructive) { deleting = task }
    }
  }
}

// MARK: Computer

struct ProfileComputerTab: View {
  let model: ProfileModel
  let open: (() -> Void)?

  var body: some View {
    let name = model.bot?.name ?? "This bot"
    ProfileGroup(label: "Screen of \(name)", footnote: open == nil ? "\(name) has no screen this phone can show yet. It opens its browser when a task needs one." : "Watch \(name) work in its browser, and take over when it asks.") {
      if let open {
        Button(action: open) {
          HStack(spacing: 10) {
            Image(systemName: "globe")
              .font(.system(size: 16, weight: .medium))
            Text("Open browser")
              .font(DuskFont.geist(16, .medium))
            Spacer()
            Image(systemName: "chevron.right")
              .font(.system(size: 13, weight: .semibold))
              .foregroundStyle(DuskColor.inkTertiary)
          }
          .foregroundStyle(DuskColor.ink)
          .profileRowPadding()
        }
        .buttonStyle(ProfileRowPress())
      } else {
        ProfileNoteRow(text: "Nothing to show right now.")
      }
    }
  }
}

// MARK: Advanced

struct ProfileAdvancedTab: View {
  let model: ProfileModel
  let push: (ProfileRoute) -> Void
  @Environment(DuskSession.self) private var session
  @State private var confirmDeleteAll = false
  @State private var deletingAll = false
  @State private var speed: Double
  @State private var language: String?

  init(model: ProfileModel, push: @escaping (ProfileRoute) -> Void) {
    self.model = model
    self.push = push
    _speed = State(initialValue: BotVoicePrefs.speed(model.botId))
    _language = State(initialValue: BotVoicePrefs.language(model.botId))
  }

  var body: some View {
    let bot = model.bot
    ProfileGroup(label: "Voice chat") {
      Menu {
        Picker("Voice", selection: Binding(get: { model.string("voice") ?? "" }, set: { model.patch(["voice": $0.isEmpty ? .null : .string($0)]) })) {
          Text("Default").tag("")
          ForEach(model.voices ?? []) { voice in Text(voice.label).tag(voice.id) }
        }
      } label: {
        HStack {
          ProfileRowTitle(title: "Voice")
          Spacer()
          Text(voiceName)
            .font(DuskFont.geist(16))
            .foregroundStyle(DuskColor.inkSecondary)
          Image(systemName: "chevron.up.chevron.down")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
        }
        .profileRowPadding()
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      Menu {
        Picker("Speed", selection: Binding(get: { speed }, set: { value in
          Haptics.play(.selection)
          speed = value
          if let id = bot?.id { BotVoicePrefs.setSpeed(value, for: id) }
        })) {
          ForEach(BotVoicePrefs.speeds, id: \.self) { value in Text(BotVoicePrefs.speedLabel(value)).tag(value) }
        }
      } label: {
        HStack {
          ProfileRowTitle(title: "Speed")
          Spacer()
          Text(BotVoicePrefs.speedLabel(speed))
            .font(DuskFont.geist(16))
            .foregroundStyle(DuskColor.inkSecondary)
          Image(systemName: "chevron.up.chevron.down")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
        }
        .profileRowPadding()
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      ProfileNavRow(title: "Language", value: BotVoicePrefs.languageName(language)) { push(.voiceLanguage) }
    }
    .task { await model.loadVoices() }
    .onAppear {
      speed = BotVoicePrefs.speed(bot?.id)
      language = BotVoicePrefs.language(bot?.id)
    }
    ProfileGroup(label: "This bot") {
      ProfileNavRow(title: "Name and role", value: bot?.title.isEmpty == false ? bot?.title : nil) { push(.nameRole) }
      ProfileNavRow(title: "Instructions", value: model.lastSoul.map { $0.isEmpty ? "None" : "Set" }) { push(.instructions) }
      ProfileNavRow(title: "What it remembers", value: memoryValue) { push(.memory) }
      ProfileNavRow(title: "Skills", value: skillsValue) { push(.skills) }
      ProfileNavRow(title: "Sessions", value: ProfileSessionsPage.summary(model)) { push(.sessions) }
    }
    .refreshes(with: session) {
      if model.soul == nil { await model.loadSoul() }
      await model.loadMemory()
      await model.loadSkills()
    }
    ProfileGroup(label: "Access") {
      ProfileNavRow(title: "Working folder", value: model.string("cwd").map { ($0 as NSString).lastPathComponent } ?? "Private") { push(.folder) }
      ProfileNavRow(title: "Backup AIs", value: backupsValue) { push(.backups) }
      ProfileNavRow(title: "When the AI hits a limit", value: ProfileLimitPage.name(model.string("limitMode"))) { push(.limit) }
    }
    ProfileGroup(label: "Actions") {
      ProfileActionRow(title: bot?.chiefOfStaff == true ? "Remove chief of staff" : "Make chief of staff") {
        model.patch(["chiefOfStaff": .bool(!(bot?.chiefOfStaff ?? false))])
      }
      ProfileActionRow(title: "Delete all conversations…", role: .destructive, busy: deletingAll) { confirmDeleteAll = true }
    }
    .confirmationDialog("Delete all of \(bot?.name ?? "this bot")'s conversations?", isPresented: $confirmDeleteAll, titleVisibility: .visible) {
      Button("Delete all", role: .destructive) {
        deletingAll = true
        Task {
          if await model.deleteAllConversations() { Haptics.play(.success) }
          deletingAll = false
        }
      }
    } message: {
      Text("Every conversation and its messages go for good. The bot, its memory and its settings stay.")
    }
  }

  private var voiceName: String {
    guard let id = model.string("voice"), !id.isEmpty else { return "Default" }
    return model.voices?.first { $0.id == id }?.label ?? "Custom"
  }

  private var memoryValue: String? {
    if model.bool("memoryEnabled") == false { return "Off" }
    guard model.memory != nil else { return nil }
    let count = model.notes.count
    return count == 0 ? "Nothing yet" : count == 1 ? "1 note" : "\(count) notes"
  }

  private var skillsValue: String? {
    guard let skills = model.skills else { return nil }
    let on = skills.filter(\.enabled).count
    return on == 0 ? "None" : "\(on) on"
  }

  private var backupsValue: String {
    guard let list = model.bot?.raw["fallback"]?.arrayValue else { return "Automatic" }
    return list.isEmpty ? "None" : "\(list.count)"
  }
}
