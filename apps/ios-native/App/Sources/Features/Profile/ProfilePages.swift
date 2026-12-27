import DuskKit
import SwiftUI

/// The pages the profile's rows push.
struct ProfilePageView: View {
  let route: ProfileRoute
  let model: ProfileModel
  let push: (ProfileRoute) -> Void

  var body: some View {
    switch route {
    case .avatar: ProfileAvatarPage(model: model).profilePage("Look")
    case .routine(let id): ProfileRoutinePage(model: model, id: id).profilePage("Routine")
    case .model: ProfileModelPage(model: model).profilePage("Model")
    case .thinking: ProfileThinkingPage(model: model).profilePage("Thinking")
    case .nameRole: ProfileNameRolePage(model: model).profilePage("Name and role")
    case .instructions: ProfileInstructionsPage(model: model).profilePage("Instructions")
    case .memory: ProfileMemoryPage(model: model, push: push).profilePage("What it remembers")
    case .memoryNotes: ProfileNotesPage(model: model).profilePage("Notes")
    case .skills: ProfileSkillsPage(model: model).profilePage("Skills")
    case .sessions: ProfileSessionsPage(model: model).profilePage("Sessions")
    case .folder: ProfileFolderPage(model: model).profilePage("Working folder")
    case .backups: ProfileBackupsPage(model: model).profilePage("Backup AIs")
    case .limit: ProfileLimitPage(model: model).profilePage("When the AI hits a limit")
    case .voiceLanguage: ProfileVoiceLanguagePage(model: model).profilePage("Language")
    }
  }
}

// MARK: voice language

/// The language a bot's replies are spoken in and the call listens for, kept on this phone.
private struct ProfileVoiceLanguagePage: View {
  let model: ProfileModel
  @State private var chosen: String?

  var body: some View {
    ProfileScroll {
      ProfileGroup(footnote: "Kept on this phone. Auto-detect hears and speaks the language of each message.") {
        ForEach(BotVoicePrefs.languages, id: \.self) { code in
          ProfileChoiceRow(title: BotVoicePrefs.languageName(code), selected: (chosen ?? "auto") == code) {
            Haptics.play(.selection)
            chosen = code == "auto" ? nil : code
            if let id = model.bot?.id { BotVoicePrefs.setLanguage(chosen, for: id) }
          }
        }
      }
    }
    .onAppear { chosen = BotVoicePrefs.language(model.bot?.id) }
  }
}

// MARK: look

struct ProfileAvatarPage: View {
  let model: ProfileModel
  static let bodies = ["kit", "pip", "hop", "bruin", "boo", "mochi", "loaf", "cheep", "ribbit", "goo",
                       "puff", "sprout", "drip", "hearty", "starry", "hoot", "boxo", "egg", "wisp", "tofu"]
  static let colors = ["green", "blue", "teal", "cyan", "purple", "pink", "red", "coral", "orange", "yellow", "brown", "silver", "chrome"]

  var body: some View {
    let look = ChatBotLook(bot: model.bot)
    ProfileScroll {
      ChatAvatar(look: look, size: 96)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: look)
      ProfileGroup(label: "Body") {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 8) {
          ForEach(Self.bodies, id: \.self) { body in
            let chosen = (look.body ?? "kit") == body
            Button {
              Haptics.play(.selection)
              model.patch(["mascotBody": .string(body)])
            } label: {
              ChatAvatar(look: ChatBotLook(name: look.name, color: look.color, body: body, faceColor: look.faceColor), size: 40)
                .frame(maxWidth: .infinity, minHeight: 56)
                .background(DuskColor.ink.opacity(chosen ? 0.08 : 0), in: .rect(cornerRadius: 12, style: .continuous))
                .overlay { RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(DuskColor.ink.opacity(chosen ? 0.5 : 0), lineWidth: 1.5) }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(body.capitalized)
            .accessibilityAddTraits(chosen ? .isSelected : [])
          }
        }
        .padding(12)
      }
      ProfileGroup(label: "Colour") {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 7), spacing: 12) {
          ForEach(Self.colors, id: \.self) { color in
            let chosen = look.color == color
            Button {
              Haptics.play(.selection)
              model.patch(["color": .string(color)])
            } label: {
              Circle()
                .fill(MascotInk.body(color))
                .frame(width: 30, height: 30)
                .padding(4)
                .overlay { Circle().strokeBorder(DuskColor.ink.opacity(chosen ? 0.7 : 0), lineWidth: 2) }
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(.circle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(color.capitalized)
            .accessibilityAddTraits(chosen ? .isSelected : [])
          }
        }
        .padding(12)
      }
    }
  }
}

extension ChatBotLook {
  init(name: String, color: String, body: String?, faceColor: String?) {
    self.init(bot: nil)
    self.name = name
    self.color = color
    self.body = body
    self.faceColor = faceColor
  }
}

// MARK: routine

private struct ProfileRoutinePage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var consent = ConsentHold()
  let id: String
  @Environment(\.dismiss) private var dismiss
  @State private var running = false
  @State private var ran = false
  @State private var confirmDelete = false
  @State private var problem: String?

  var body: some View {
    ProfileScroll {
      if let routine = model.routines?.first(where: { $0.id == id }) {
        ProfileGroup {
          ProfileSwitchRow(title: routine.name.isEmpty ? "Routine" : routine.name, hint: RoutineWhen.label(routine.schedule),
                           isOn: Binding(get: { routine.enabled }, set: { model.setRoutine(routine, enabled: $0) }))
        }
        if !routine.prompt.isEmpty {
          ProfileGroup(label: "What it does") { ProfileNoteRow(text: routine.prompt, tone: DuskColor.ink) }
        }
        ProfileGroup(footnote: ran ? "Started. Its result lands in the chat." : nil) {
          ProfileActionRow(title: "Run now", busy: running) {
            consent.run(allowed: AIConsentStore.shared.allows(session)) {
              running = true
              problem = nil
              Task {
                if await model.runRoutine(routine) { ran = true; Haptics.play(.success) } else { problem = "Couldn't start it. Try again." }
                running = false
              }
            }
          }
          ProfileActionRow(title: "Delete routine", role: .destructive) { confirmDelete = true }
        }
        ProfileProblem(text: problem)
          .confirmationDialog("Delete \(routine.name)?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) {
              Task {
                if await model.deleteRoutine(routine) { dismiss() } else { problem = "Couldn't delete it. Try again." }
              }
            }
          } message: { Text("It stops running. Past results stay in the chat.") }
          .asksConsent(consent)
      } else {
        ProfileGroup { ProfileNoteRow(text: "This routine was deleted.") }
      }
    }
  }
}

// MARK: model and thinking

struct ProfileModelPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var choosing: ModelSelection?
  @State private var failed = false

  var body: some View {
    let store = session.models
    let bot = model.bot
    let current = bot.flatMap { store.selection(botId: $0.id, threadId: $0.threadId) }
    ProfileScroll {
      ProfileProblem(text: failed ? "Couldn't change the model. Try again." : nil)
      if store.available.isEmpty {
        if store.known.value != nil {
          ProfileGroup { ProfileNoteRow(text: "No AI is connected on this computer yet.") }
        } else if store.known.failed {
          ProfileGroup {
            ProfileNoteRow(text: "Your computer didn't answer. Check it's online, then try again.")
            ProfileActionRow(title: "Try again") { Task { await store.load(fresh: true) } }
          }
        } else if store.known.waiting {
          ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
        }
      } else {
        ForEach(store.available) { instance in
          ProfileGroup(label: store.available.count > 1 ? instance.displayName : nil) {
            ForEach(instance.models) { option in
              let selection = ModelSelection(instanceId: instance.instanceId, model: option.id)
              ProfileChoiceRow(title: option.label ?? option.id, engine: instance,
                               selected: current?.instanceId == instance.instanceId && current?.model == option.id) {
                guard let bot, choosing == nil, !(current?.instanceId == instance.instanceId && current?.model == option.id) else { return }
                Haptics.play(.selection)
                choosing = selection
                failed = false
                Task {
                  do throws(DuskError) { try await store.select(selection, botId: bot.id, threadId: bot.threadId) } catch {
                    Haptics.play(.error)
                    failed = true
                  }
                  choosing = nil
                }
              }
              .overlay(alignment: .trailing) { if choosing == selection { ProgressView().padding(.trailing, 16) } }
            }
          }
        }
      }
    }
  }
}

private struct ProfileThinkingPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var failed = false

  var body: some View {
    let bot = model.bot
    let current = bot.flatMap { session.models.selection(botId: $0.id, threadId: $0.threadId) ?? $0.modelSelection }
    let levels = current.flatMap { selection in
      session.models.instances.first { $0.instanceId == selection.instanceId }?.models.first { $0.id == selection.model }?.effortLevels
    } ?? []
    ProfileScroll {
      ProfileProblem(text: failed ? "Couldn't change that. Try again." : nil)
      ProfileGroup(footnote: "More thinking answers harder questions better, and takes longer.") {
        ProfileChoiceRow(title: "Default", selected: current?.effort == nil) { choose(nil, current) }
        ForEach(levels, id: \.self) { level in
          ProfileChoiceRow(title: ProfileDetailsTab.effortName(level), selected: current?.effort == level) { choose(level, current) }
        }
      }
    }
  }

  private func choose(_ effort: String?, _ current: ModelSelection?) {
    guard let bot = model.bot, var selection = current, selection.effort != effort else { return }
    Haptics.play(.selection)
    selection.effort = effort
    failed = false
    Task {
      do throws(DuskError) { try await session.models.select(selection, botId: bot.id, threadId: bot.threadId) } catch { failed = true }
    }
  }
}

// MARK: this bot

private struct ProfileNameRolePage: View {
  let model: ProfileModel
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var title = ""
  @State private var about = ""
  @State private var loaded = false

  var body: some View {
    ProfileScroll {
      ProfileGroup(label: "Name") { field("Name", text: $name, limit: 60) }
      ProfileGroup(label: "Title", footnote: "A few words under its name, like \"Research assistant\".") { field("Title", text: $title, limit: 80) }
      ProfileGroup(label: "What it does") {
        TextField("What it does", text: $about, axis: .vertical)
          .lineLimit(3...8)
          .font(DuskFont.geist(16))
          .profileRowPadding()
      }
    }
    .toolbar {
      ToolbarItem(placement: .confirmationAction) {
        Button("Save") {
          let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
          var fields: JSONObject = ["title": .string(title), "description": .string(String(about.prefix(500)))]
          if !trimmed.isEmpty { fields["name"] = .string(trimmed) }
          model.patch(fields)
          Haptics.play(.success)
          dismiss()
        }
        .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
      }
    }
    .onAppear {
      guard !loaded, let bot = model.bot else { return }
      loaded = true
      name = bot.name
      title = bot.title
      about = bot.description
    }
  }

  private func field(_ label: String, text: Binding<String>, limit: Int) -> some View {
    TextField(label, text: text)
      .font(DuskFont.geist(16))
      .onChange(of: text.wrappedValue) { _, value in if value.count > limit { text.wrappedValue = String(value.prefix(limit)) } }
      .profileRowPadding()
  }
}

private struct ProfileInstructionsPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var consent = ConsentHold()
  @Environment(\.dismiss) private var dismiss
  @State private var draft: String
  @State private var loaded: Bool
  private static let limit = 20_000

  init(model: ProfileModel) {
    self.model = model
    _draft = State(initialValue: model.lastSoul ?? "")
    _loaded = State(initialValue: model.soul != nil)
  }

  var body: some View {
    ProfileScroll {
      ProfileGroup(footnote: "How \(model.bot?.name ?? "it") should work, what to keep in mind, and what to avoid. It reads this before every reply.") {
        TextField("For example: keep replies short, and ask before sending anything.", text: $draft, axis: .vertical)
          .lineLimit(8...30)
          .font(DuskFont.geist(16))
          .disabled(!loaded)
          .profileRowPadding()
      }
      Text("\(draft.count.formatted()) of \(Self.limit.formatted())")
        .font(DuskFont.geist(13, relativeTo: .footnote))
        .foregroundStyle(draft.count > Self.limit ? DuskColor.danger : DuskColor.inkTertiary)
        .padding(.horizontal, 16)
    }
    .toolbar {
      ToolbarItem(placement: .confirmationAction) {
        Button("Save") {
          consent.run(allowed: draft.isEmpty || AIConsentStore.shared.allows(session)) {
            model.saveSoul(draft)
            Haptics.play(.success)
            dismiss()
          }
        }
        .disabled(!loaded || draft.count > Self.limit || draft == model.soul)
      }
    }
    .task {
      if model.soul == nil { await model.loadSoul() }
      if !loaded, let soul = model.soul {
        draft = soul
        loaded = true
      }
    }
    .asksConsent(consent)
  }
}

private struct ProfileMemoryPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var consent = ConsentHold()
  let push: (ProfileRoute) -> Void
  @State private var adding = false
  @State private var draft = ""

  var body: some View {
    let on = model.bool("memoryEnabled") != false
    let count = model.notes.count
    ProfileScroll {
      ProfileGroup(footnote: on ? "It keeps short notes about you and your work, and reads them before it replies." : nil) {
        ProfileSwitchRow(title: "Let this bot use memory", isOn: Binding(get: { on }, set: { model.patch(["memoryEnabled": .bool($0)]) }),
                         disabled: model.bot?.busy == true)
        if on {
          ProfileNavRow(title: "Notes", value: model.knownMemory.failed ? "Couldn't read" : model.memory == nil ? nil : count == 0 ? "Nothing yet" : count == 1 ? "1 note" : "\(count) notes") {
            push(.memoryNotes)
          }
          ProfileActionRow(title: "Add a note") { adding = true }
        }
      }
    }
    .task { await model.loadMemory() }
    .alert("Add a note", isPresented: $adding) {
      TextField("Something it should remember", text: $draft)
      Button("Cancel", role: .cancel) { draft = "" }
      Button("Add") {
        let text = draft
        draft = ""
        consent.run(allowed: AIConsentStore.shared.allows(session)) { Task { if await model.addNote(text) { Haptics.play(.success) } } }
      }
    }
    .asksConsent(consent)
  }
}

private struct ProfileNotesPage: View {
  let model: ProfileModel

  var body: some View {
    let notes = model.notes
    ProfileScroll {
      ProfileProblem(text: model.problem)
      if model.knownMemory.failed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't read its notes. Your computer didn't answer. Check it's online, then try again.")
          ProfileActionRow(title: "Try again") { Task { await model.loadMemory() } }
        }
      } else if model.memory == nil {
        if model.knownMemory.waiting { ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() } }
      } else if notes.isEmpty {
        ProfileGroup { ProfileNoteRow(text: "Nothing yet. \(model.bot?.name ?? "It") writes notes here as it learns how you work.") }
      } else {
        let groups = Dictionary(grouping: notes, by: { $0.topic ?? "" })
        let order = notes.reduce(into: [String]()) { list, note in if !list.contains(note.topic ?? "") { list.append(note.topic ?? "") } }
        ForEach(order, id: \.self) { topic in
          ProfileGroup(label: topic.isEmpty ? nil : topic) {
            ForEach(groups[topic] ?? []) { note in
              HStack(spacing: 10) {
                Text(note.text)
                  .font(DuskFont.geist(15, relativeTo: .subheadline))
                  .foregroundStyle(DuskColor.ink)
                  .frame(maxWidth: .infinity, alignment: .leading)
                  .fixedSize(horizontal: false, vertical: true)
                Button {
                  Task { if await model.forget(note) { Haptics.play(.light) } }
                } label: {
                  Image(systemName: "trash")
                    .font(.system(size: 14))
                    .foregroundStyle(DuskColor.inkTertiary)
                    .frame(width: 32, height: 32)
                    .padding(6)
                    .contentShape(.rect)
                    .padding(-6)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Forget this note")
              }
              .profileRowPadding()
            }
          }
        }
      }
    }
    .task { if model.memory == nil { await model.loadMemory() } }
  }
}

private struct ProfileSkillsPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session
  @State private var consent = ConsentHold()
  @State private var adding = false
  @State private var link = ""
  @State private var addProblem: String?
  @State private var installing = false

  var body: some View {
    ProfileScroll {
      ProfileProblem(text: addProblem ?? model.problem)
      ProfileGroup(label: "Installed", footnote: "Skills teach it how to do a kind of task well. Turn one off to keep it without using it.") {
        if let skills = model.skills {
          if skills.isEmpty {
            ProfileNoteRow(text: "No skills yet.")
          } else {
            ForEach(skills) { skill in
              ProfileSwitchRow(title: skill.name, hint: skill.description.isEmpty ? nil : skill.description,
                               isOn: Binding(get: { skill.enabled }, set: { model.setSkill(skill, enabled: $0) }))
                .contextMenu {
                  Button("Remove", systemImage: "trash", role: .destructive) { Task { await model.removeSkill(skill) } }
                }
            }
          }
        } else if model.knownSkills.failed {
          ProfileNoteRow(text: "Your computer didn't answer. Check it's online, then try again.")
          ProfileActionRow(title: "Try again") { Task { await model.loadSkills() } }
        } else {
          ProfileWaitRow(waiting: model.knownSkills.waiting)
        }
      }
      ProfileGroup(footnote: "A GitHub or skills.sh link, or owner/repo.") {
        ProfileActionRow(title: "Add from a link", busy: installing) { adding = true }
      }
    }
    .task { await model.loadSkills() }
    .alert("Add a skill", isPresented: $adding) {
      TextField("github.com/owner/repo", text: $link)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .keyboardType(.URL)
      Button("Cancel", role: .cancel) { link = "" }
      Button("Add") {
        let source = link
        link = ""
        consent.run(allowed: AIConsentStore.shared.allows(session)) {
          installing = true
          addProblem = nil
          Task {
            addProblem = await model.addSkill(from: source)
            if addProblem == nil { Haptics.play(.success) }
            installing = false
          }
        }
      }
    }
    .asksConsent(consent)
  }
}

struct ProfileSessionsPage: View {
  let model: ProfileModel

  static func summary(_ model: ProfileModel) -> String {
    guard let fresh = model.bot?.raw["freshSession"]?.objectValue else { return "Never fresh" }
    if fresh["every"]?.stringValue == "day" { return "Fresh daily" }
    if let hours = fresh["idleHours"]?.intValue { return "Fresh after \(hours)h" }
    return "Never fresh"
  }

  var body: some View {
    let fresh = model.bot?.raw["freshSession"]?.objectValue
    let daily = fresh?["every"]?.stringValue == "day"
    let idle = fresh?["idleHours"]?.intValue
    let compact = model.bot?.raw["compactAt"]?.doubleValue
    ProfileScroll {
      ProfileGroup(label: "Start a fresh session", footnote: "A fresh session starts with an empty context. The chat stays as it was, and it can still look back through it.") {
        ProfileChoiceRow(title: "Never", selected: fresh == nil) { model.patch(["freshSession": .null]) }
        ProfileChoiceRow(title: "Every day", hint: "With your first message of a new day", selected: daily) { model.patch(["freshSession": .object(["every": .string("day")])]) }
        ForEach([6, 24], id: \.self) { hours in
          ProfileChoiceRow(title: "After \(hours) hours idle", selected: idle == hours) { model.patch(["freshSession": .object(["idleHours": .number(Double(hours))])]) }
        }
      }
      ProfileGroup(label: "Compact at", footnote: "How full its memory of the chat gets before it sums up the older part by itself.") {
        ProfileChoiceRow(title: "Default", selected: compact == nil) { model.patch(["compactAt": .null]) }
        ForEach([0.5, 0.7, 0.9], id: \.self) { share in
          ProfileChoiceRow(title: "\(Int(share * 100))% full", selected: compact.map { abs($0 - share) < 0.001 } == true) { model.patch(["compactAt": .number(share)]) }
        }
      }
    }
  }
}

// MARK: access

private struct ProfileFolderPage: View {
  let model: ProfileModel
  @State private var path = ""
  @State private var choosing = false

  var body: some View {
    let cwd = model.string("cwd")
    ProfileScroll {
      ProfileGroup(footnote: "Where its tasks read and write files on your computer.") {
        ProfileChoiceRow(title: "Its own private folder", selected: cwd == nil && !choosing) {
          choosing = false
          model.patch(["cwd": .null])
        }
        ProfileChoiceRow(title: "A folder you choose", hint: cwd, selected: cwd != nil || choosing) { choosing = true }
      }
      if choosing || cwd != nil {
        ProfileGroup(label: "Folder") {
          HStack {
            TextField("~/Projects/site", text: $path)
              .font(DuskFont.geistMono(15))
              .textInputAutocapitalization(.never)
              .autocorrectionDisabled()
            Button("Save") {
              let trimmed = path.trimmingCharacters(in: .whitespacesAndNewlines)
              guard !trimmed.isEmpty else { return }
              model.patch(["cwd": .string(trimmed)])
              Haptics.play(.success)
              choosing = false
            }
            .font(DuskFont.geist(16, .semibold))
            .disabled(path.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || path == cwd)
          }
          .profileRowPadding()
        }
      }
    }
    .onAppear { path = cwd ?? "" }
  }
}

private struct ProfileBackupsPage: View {
  let model: ProfileModel
  @Environment(DuskSession.self) private var session

  var body: some View {
    let list = backups
    ProfileScroll {
      ProfileGroup(label: "Main AI") { ProfileNoteRow(text: label(model.bot?.modelSelection), tone: DuskColor.ink) }
      ProfileGroup(label: "Backups", footnote: "If the main AI hits a limit, is signed out or fails, it carries on with the first backup that works.") {
        if model.bot?.raw["fallback"] == nil || model.bot?.raw["fallback"]?.isNull == true {
          ProfileNoteRow(text: "Automatic: it picks a backup from the AIs you have.")
        } else if list.isEmpty {
          ProfileNoteRow(text: "No backup.")
        }
        ForEach(Array(list.enumerated()), id: \.offset) { index, item in
          HStack(spacing: 4) {
            Text("\(index + 1).  \(label(item))")
              .font(DuskFont.geist(16, .medium))
              .foregroundStyle(DuskColor.ink)
              .frame(maxWidth: .infinity, alignment: .leading)
            iconButton("chevron.up", "Move up", disabled: index == 0) { move(index, by: -1) }
            iconButton("chevron.down", "Move down", disabled: index == list.count - 1) { move(index, by: 1) }
            iconButton("xmark", "Remove") { save(list.enumerated().filter { $0.offset != index }.map(\.element)) }
          }
          .profileRowPadding()
        }
        Menu {
          ForEach(session.models.available) { instance in
            Section(instance.displayName) {
              ForEach(instance.models) { option in
                Button(option.label ?? option.id) { save(list + [ModelSelection(instanceId: instance.instanceId, model: option.id)]) }
              }
            }
          }
        } label: {
          HStack {
            Text("Add a backup AI").font(DuskFont.geist(16, .medium)).foregroundStyle(DuskColor.ink)
            Spacer()
            Image(systemName: "plus").foregroundStyle(DuskColor.inkTertiary)
          }
          .profileRowPadding()
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
      }
      ProfileGroup {
        ProfileActionRow(title: "Choose automatically") { model.patch(["fallback": .null]) }
        ProfileActionRow(title: "No backup", role: .destructive) { save([]) }
      }
    }
    .task { if session.models.instances.isEmpty { await session.models.load() } }
  }

  private var backups: [ModelSelection] {
    (model.bot?.raw["fallback"]?.arrayValue ?? []).compactMap { value in
      guard let object = value.objectValue, let instance = object["instanceId"]?.stringValue, let name = object["model"]?.stringValue else { return nil }
      return ModelSelection(instanceId: instance, model: name)
    }
  }

  private func label(_ selection: ModelSelection?) -> String {
    guard let selection else { return "Default" }
    let instance = session.models.instances.first { $0.instanceId == selection.instanceId }
    let name = instance?.models.first { $0.id == selection.model }.map { $0.label ?? $0.id } ?? selection.model
    return session.models.available.count > 1 ? "\(name) · \(instance?.displayName ?? "")" : name
  }

  private func move(_ index: Int, by step: Int) {
    var list = backups
    list.swapAt(index, index + step)
    save(list)
  }

  private func save(_ list: [ModelSelection]) {
    Haptics.play(.selection)
    model.patch(["fallback": .array(list.map { .object(["instanceId": .string($0.instanceId), "model": .string($0.model)]) })])
  }

  private func iconButton(_ symbol: String, _ label: String, disabled: Bool = false, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      Image(systemName: symbol)
        .font(.system(size: 13, weight: .semibold))
        .foregroundStyle(disabled ? DuskColor.placeholder : DuskColor.inkSecondary)
        .frame(width: 36, height: 36)
        .padding(4)
        .contentShape(.rect)
        .padding(-4)
    }
    .buttonStyle(.plain)
    .disabled(disabled)
    .accessibilityLabel(label)
  }
}

struct ProfileLimitPage: View {
  let model: ProfileModel

  static func name(_ mode: String?) -> String {
    switch mode {
    case "ask": "Ask me"
    case "free": "Free model"
    default: "Wait"
    }
  }

  var body: some View {
    let mode = model.string("limitMode") ?? "wait"
    ProfileScroll {
      ProfileGroup(footnote: "When its AI's usage limit runs out and no backup can take over.") {
        ProfileChoiceRow(title: "Wait and continue", hint: "It carries on by itself when the limit resets", selected: mode == "wait") { model.patch(["limitMode": .string("wait")]) }
        ProfileChoiceRow(title: "Ask me", hint: "It asks whether to wait or use the free model", selected: mode == "ask") { model.patch(["limitMode": .string("ask")]) }
        ProfileChoiceRow(title: "Switch to the free model", hint: "It keeps going on the free model", selected: mode == "free") { model.patch(["limitMode": .string("free")]) }
      }
    }
  }
}
