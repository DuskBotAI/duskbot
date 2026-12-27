import DuskKit
import SwiftUI

/// Every routine on the place: what it does, when it runs next, on or off. A routine's page runs it now, opens its
/// results and lists its last runs.
@MainActor
@Observable
final class RoutinesModel {
  let known = LastKnown<RoutineList>("routines")
  var list: RoutineList? { known.value }
  var problem: String?

  func load(_ session: DuskSession) async {
    await known.load(from: session) { (client) async throws(DuskError) -> RoutineList in try await client.routineList(since: .now.addingTimeInterval(-7 * 24 * 3600)) }
  }

  func routine(_ id: String) -> BotRoutine? { list?.routines.first { $0.id == id } }

  /// Shown at once; put back with a line when the place refuses.
  func setEnabled(_ routine: BotRoutine, _ on: Bool, session: DuskSession) {
    guard let client = session.client else { return }
    Haptics.play(.selection)
    problem = nil
    Task {
      do throws(DuskError) {
        try await known.change({ $0.setEnabled(routine.id, on) }, undo: { $0.setEnabled(routine.id, !on) }) { () async throws(DuskError) in
          try await client.setRoutine(id: routine.id, enabled: on)
        }
        await load(session)
      } catch {
        problem = "Couldn't change \(routine.name). Try again."
      }
    }
  }

  func run(_ routine: BotRoutine, session: DuskSession) async -> Bool {
    guard let client = session.client else { return false }
    do throws(DuskError) {
      try await client.runRoutine(id: routine.id)
      await load(session)
      return true
    } catch {
      return false
    }
  }

  func delete(_ routine: BotRoutine, session: DuskSession) async -> Bool {
    guard let client = session.client else { return false }
    do throws(DuskError) {
      try await client.deleteRoutine(id: routine.id)
      known.change { $0.routines.removeAll { $0.id == routine.id } }
      Haptics.play(.success)
      return true
    } catch {
      return false
    }
  }
}

extension RoutineList {
  mutating func setEnabled(_ id: String, _ on: Bool) {
    guard let index = routines.firstIndex(where: { $0.id == id }) else { return }
    routines[index].enabled = on
  }
}

struct RoutinesPane: View {
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @State private var model = RoutinesModel()
  @State private var consent = ConsentHold()
  @State private var deleting: BotRoutine?

  var body: some View {
    ProfileScroll {
      if let list = model.list {
        if list.routines.isEmpty {
          empty
        } else {
          ProfileGroup(footnote: "Bots run these on their own. Ask a bot in chat to add one or change when it runs.") {
            ForEach(list.routines) { routine in
              row(routine)
                .contextMenu {
                  Button("Run now", systemImage: "play") { consent.run(allowed: AIConsentStore.shared.allows(session)) { Task { _ = await model.run(routine, session: session) } } }
                  Button("Delete", systemImage: "trash", role: .destructive) { deleting = routine }
                }
            }
          }
          ProfileProblem(text: model.problem)
        }
      } else if model.known.failed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't load routines. Your computer didn't answer in time. Check it's online, then try again.")
          ProfileActionRow(title: "Try again") { Task { await model.load(session) } }
        }
      } else if model.known.waiting {
        ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
      }
    }
    .profilePage("Routines")
    .asksConsent(consent)
    .onAppear { model.known.open(in: session) }
    .refreshes(with: session) { await model.load(session) }
    .refreshable { await model.load(session) }
    .animation(.easeOut(duration: 0.2), value: model.problem)
    .confirmationDialog(deleting.map { "Delete \($0.name)?" } ?? "", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                        titleVisibility: .visible, presenting: deleting) { routine in
      Button("Delete", role: .destructive) {
        Task { if !(await model.delete(routine, session: session)) { model.problem = "Couldn't delete \(routine.name). Try again." } }
      }
    } message: { _ in Text("It stops running. Past results stay in the chat.") }
  }

  private func row(_ routine: BotRoutine) -> some View {
    let bot = session.home.bots.first { $0.id == routine.botId }
    return HStack(spacing: 12) {
      NavigationLink { RoutineDetailPane(model: model, id: routine.id) } label: {
        HStack(spacing: 12) {
      ChatAvatar(look: ChatBotLook(bot: bot), size: 32)
        .opacity(routine.enabled ? 1 : 0.5)
      VStack(alignment: .leading, spacing: 2) {
        Text(routine.name.isEmpty ? "Routine" : routine.name)
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(DuskColor.ink)
          .lineLimit(2)
        Text(RoutineWhen.label(routine.schedule))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
        Text(Self.nextLine(routine, bot: bot))
          .font(DuskFont.geist(13, relativeTo: .caption))
          .foregroundStyle(DuskColor.inkTertiary)
      }
          Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityHint("Opens the routine")
      Toggle("Turn on \(routine.name)", isOn: Binding(get: { routine.enabled }, set: { model.setEnabled(routine, $0, session: session) }))
        .labelsHidden()
        .tint(DuskColor.switchOn)
    }
    .profileRowPadding()
  }

  /// "Today, 8:30 AM", "Tomorrow, 8:30 AM", or the date and time.
  static func when(_ date: Date) -> String {
    let time = date.formatted(date: .omitted, time: .shortened)
    let calendar = Calendar.current
    if calendar.isDateInToday(date) { return "Today, \(time)" }
    if calendar.isDateInTomorrow(date) { return "Tomorrow, \(time)" }
    if calendar.isDateInYesterday(date) { return "Yesterday, \(time)" }
    return date.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated)) + ", " + time
  }

  static func nextLine(_ routine: BotRoutine, bot: WireBot?) -> String {
    let who = bot?.name ?? "A bot"
    guard routine.enabled else { return "\(who), off" }
    guard let next = routine.nextRunAt else { return who }
    return "\(who), next \(next.formatted(.relative(presentation: .named)))"
  }

  private var empty: some View {
    VStack(spacing: 8) {
      Text("No routines yet")
        .font(DuskFont.geist(17, .medium))
        .foregroundStyle(DuskColor.ink)
      Text("Ask a bot to do something on a schedule, like \u{201C}every morning, summarise my inbox\u{201D}.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
      if let bot = session.home.bots.first {
        Button("Ask \(bot.name)") {
          navigator.showSettings = false
          TopPresenter.whenSettled { navigator.openChat(bot.id) }
        }
        .buttonStyle(.bordered)
        .contentShape(.rect.inset(by: -(DuskMetric.touch - 30) / 2))
        .tint(DuskColor.ink)
        .padding(.top, 6)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 40)
  }
}

/// One routine: on or off, what it does, run it now, open its results, its last runs.
struct RoutineDetailPane: View {
  let model: RoutinesModel
  let id: String
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(\.dismiss) private var dismiss
  @State private var running = false
  @State private var started = false
  @State private var confirmDelete = false
  @State private var consent = ConsentHold()
  @State private var problem: String?

  var body: some View {
    ProfileScroll {
      if let routine = model.routine(id) {
        let bot = session.home.bots.first { $0.id == routine.botId }
        ProfileGroup(footnote: bot.map { "Runs in \($0.name)'s chat." }) {
          ProfileSwitchRow(title: routine.name.isEmpty ? "Routine" : routine.name, hint: RoutineWhen.label(routine.schedule),
                           isOn: Binding(get: { routine.enabled }, set: { model.setEnabled(routine, $0, session: session) }))
          if routine.enabled, let next = routine.nextRunAt {
            ProfileValueRow(title: "Next run", value: RoutinesPane.when(next))
          }
        }
        if !routine.prompt.isEmpty {
          ProfileGroup(label: "What it does") { ProfileNoteRow(text: routine.prompt, tone: DuskColor.ink) }
        }
        ProfileGroup(footnote: started ? "Started. Its result lands in the chat." : nil) {
          ProfileActionRow(title: "Run now", busy: running) {
            consent.run(allowed: AIConsentStore.shared.allows(session)) {
              running = true
              problem = nil
              Task {
                if await model.run(routine, session: session) { started = true; Haptics.play(.success) } else { problem = "Couldn't start it. Try again." }
                running = false
              }
            }
          }
          if let bot {
            ProfileNavRow(title: "Open results") {
              navigator.showSettings = false
              let thread = model.list?.runs(of: id).first(where: { $0.threadId != nil })?.threadId
              TopPresenter.whenSettled { navigator.openChat(bot.id, threadId: thread) }
            }
          }
        }
        runs
        ProfileGroup {
          ProfileActionRow(title: "Delete routine", role: .destructive) { confirmDelete = true }
        }
        ProfileProblem(text: problem ?? model.problem)
          .confirmationDialog("Delete \(routine.name)?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) {
              Task { if await model.delete(routine, session: session) { dismiss() } else { problem = "Couldn't delete it. Try again." } }
            }
          } message: { Text("It stops running. Past results stay in the chat.") }
      } else {
        ProfileGroup { ProfileNoteRow(text: "This routine was deleted.") }
      }
    }
    .profilePage("Routine")
    .asksConsent(consent)
    .refreshable { await model.load(session) }
  }

  @ViewBuilder private var runs: some View {
    let list = model.list?.runs(of: id) ?? []
    ProfileGroup(label: "Last runs") {
      if list.isEmpty {
        ProfileNoteRow(text: "No runs yet")
      } else {
        ForEach(list.prefix(10)) { run in
          ProfileValueRow(title: Self.status(run.status), hint: run.error, value: run.at.map(RoutinesPane.when) ?? "")
        }
      }
    }
  }

  static func status(_ status: String) -> String {
    switch status {
    case "queued": "Waiting to start"
    case "running": "Running"
    case "waiting": "Waiting on you"
    case "completed": "Done"
    case "failed": "Didn't finish"
    case "cancelled": "Stopped"
    case "missed": "Missed"
    default: status.capitalized
    }
  }
}
