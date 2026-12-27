import AppIntents
import CoreSpotlight
import DuskKit
import SwiftUI
import UIKit
import WidgetKit

extension View {
  /// Keeps the system's copy of the bot list (widgets, Siri, Spotlight, Shortcuts, the share sheet) in step with the
  /// session, and picks up a waiting share whenever the app comes to the front.
  func systemIntegrations(_ session: DuskSession) -> some View {
    modifier(SystemSync(session: session))
  }

  /// Runs what an intent or the share sheet left for this chat, once its thread is open.
  func systemInbox(botId: String, onCall: @escaping () -> Void) -> some View {
    modifier(ChatInboxTaker(botId: botId, onCall: onCall))
  }
}

private struct SystemSync: ViewModifier {
  let session: DuskSession
  @Environment(\.scenePhase) private var scenePhase

  func body(content: Content) -> some View {
    content
      .task(id: SystemSync.snapshot(session)) {
        let bots = SystemSync.snapshot(session)
        guard session.home.loaded, let environmentId = session.place?.environmentId ?? (bots.isEmpty ? nil : "direct") else { return }
        // a burst of frames (a turn's activity, unread marks) publishes once, after it settles
        try? await Task.sleep(for: .milliseconds(600))
        guard !Task.isCancelled else { return }
        let change = await SystemSync.publish(bots, environmentId: environmentId)
        if change.widgets { WidgetCenter.shared.reloadAllTimelines() }
        if change.names {
          ControlCenter.shared.reloadAllControls()
          DuskShortcuts.updateAppShortcutParameters()
        }
      }
      .onChange(of: scenePhase, initial: true) { _, phase in
        if phase == .active { SystemInbox.shared.takeShare() }
      }
      .task {
        LiveActivityCenter.endLeftovers()
        PlaceCleanup.install(session)
        SystemLaunch.run(session)
      }
  }

  /// Saves the bot list where widgets and Siri read it and indexes it for Spotlight, off the main thread (Keychain
  /// writes and indexing are slow). Returns what changed.
  @concurrent
  private static func publish(_ bots: [ShelfBot], environmentId: String) async -> SystemShelf.Change {
    let change = SystemShelf.save(bots, environmentId: environmentId)
    if !change.named.isEmpty {
      try? await CSSearchableIndex.default().indexAppEntities(BotEntity.all().filter { change.named.contains($0.id) })
    }
    if !change.gone.isEmpty {
      try? await CSSearchableIndex.default().deleteAppEntities(identifiedBy: Array(change.gone), ofType: BotEntity.self)
    }
    return change
  }

  private static func snapshot(_ session: DuskSession) -> [ShelfBot] {
    let environmentId = session.place?.environmentId ?? "direct"
    let label = session.place?.label ?? ""
    return session.home.bots.filter { !$0.hidden }.map { bot in
      let threads = bot.tasks.filter { !$0.background }
      let last = threads.map { Double($0.lastThreadOrderAt ?? $0.updatedAt ?? $0.createdAt) }.max() ?? Double(bot.createdAt)
      return ShelfBot(id: bot.id, name: bot.name, color: bot.color, environmentId: environmentId, placeLabel: label,
                      lastAt: last, unread: bot.unread, activity: bot.activity,
                      mascot: MascotBodies.resolve(bot.raw["mascotBody"]?.stringValue), face: bot.raw["mascotFaceColor"]?.stringValue)
    }
  }
}

private struct ChatInboxTaker: ViewModifier {
  let botId: String
  let onCall: () -> Void
  @Environment(DuskSession.self) private var session
  @Environment(ConsentHold.self) private var consent

  private var ready: Bool {
    session.chat.botId == botId && !session.chat.isLoading && SystemInbox.shared.waiting[botId] != nil
  }

  func body(content: Content) -> some View {
    content.onChange(of: ready, initial: true) { _, ready in
      guard ready, let waiting = SystemInbox.shared.take(botId) else { return }
      switch waiting {
      case .call:
        onCall()
      case .send(let words):
        let chat = session.chat
        consent.run(allowed: AIConsentStore.shared.allows(session)) {
          Task { _ = await chat.send(words) }
        }
      case .share(let text, let images):
        let model = ComposerDrafts.shared.model(for: ComposerDrafts.key(botId: botId, threadId: session.chat.threadId))
        if !text.isEmpty { model.text = model.hasText ? model.text + "\n" + text : text }
        let picks = images.map { PickedAttachment.pasted(NSItemProvider(item: $0 as NSData, typeIdentifier: "public.jpeg")) }
        AttachmentIntake.accept(picks, into: model) { consent.upload($0, session: session) }
      }
    }
  }
}

/// What the app keeps per bot outside DuskKit goes with the place it belonged to: drafts, read marks, the widgets' and
/// Siri's bot list, Spotlight, and the push registration once no place is left.
@MainActor
private enum PlaceCleanup {
  static func install(_ session: DuskSession) {
    session.onForgetPlace = { [weak session] forgotten in
      ComposerDrafts.shared.forget(botIds: forgotten.botIds, roomIds: forgotten.roomIds)
      ChatReadMarks.forget(threads: forgotten.threadIds)
      SystemShelf.forget(environmentId: forgotten.record.environmentId)
      WidgetCenter.shared.reloadAllTimelines()
      ControlCenter.shared.reloadAllControls()
      DuskShortcuts.updateAppShortcutParameters()
      let botIds = forgotten.botIds
      Task {
        try? await CSSearchableIndex.default().deleteAppEntities(identifiedBy: botIds, ofType: BotEntity.self)
        if session?.places.isEmpty ?? false { UIApplication.shared.unregisterForRemoteNotifications() }
      }
    }
  }
}

/// Debug launch arguments that show the system surfaces without a real call or turn:
/// `-duskLiveActivity call|turn` starts a Live Activity for the first bot once the list is in.
@MainActor
private enum SystemLaunch {
  static func run(_ session: DuskSession) {
    #if DEBUG
    guard let kind = UserDefaults.standard.string(forKey: "duskLiveActivity") else { return }
    Task {
      while !session.home.loaded { try? await Task.sleep(for: .milliseconds(200)) }
      guard let bot = session.home.bots.first(where: { !$0.hidden }) else { return }
      if kind == "call" {
        LiveActivityCenter.startCall(bot: bot, status: "Listening")
      } else {
        LiveActivityCenter.startTurn(bot: bot, status: "Writing a file")
      }
    }
    #endif
  }
}
