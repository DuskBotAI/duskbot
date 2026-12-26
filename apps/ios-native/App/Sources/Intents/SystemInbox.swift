import DuskKit
import Foundation
import Observation

/// What Siri, Shortcuts, widgets, controls and the share sheet asked the app to do with a bot. The app shell opens the
/// bot's chat (`PushCenter.pendingOpen`); the chat then takes its waiting action with `take(_:)`.
@MainActor
@Observable
final class SystemInbox {
  static let shared = SystemInbox()

  enum Waiting: Equatable {
    case call
    case send(String)
    /// Shared text and pictures, put in the composer for the person to send.
    case share(text: String, images: [Data])
  }

  private(set) var waiting: [String: Waiting] = [:]

  private init() {}

  /// Opens a bot's chat and leaves it the action. With no bot known, the app just comes to the front.
  func post(botId: String?, environmentId: String?, action: BotAction) {
    guard let botId else { return }
    switch action {
    case .open: waiting[botId] = nil
    case .call: waiting[botId] = .call
    case .send(let words): waiting[botId] = .send(words)
    }
    PushCenter.shared.pendingOpen = ChatTarget(botId: botId, threadId: nil, environmentId: environmentId)
  }

  /// Picks up what the share sheet left: the chosen bot's chat opens with it in the composer.
  func takeShare() {
    guard let (share, images) = SystemShelf.takeShare() else { return }
    guard let botId = share.botId ?? SystemShelf.bots().first?.id else { return }
    waiting[botId] = .share(text: share.text, images: images)
    PushCenter.shared.pendingOpen = ChatTarget(botId: botId, threadId: nil, environmentId: share.environmentId)
  }

  /// Words to send once the bot's chat is open (a notification reply that waited on consent).
  func hold(botId: String, words: String) {
    waiting[botId] = .send(words)
  }

  /// Words put back in the chat's composer to send again (a notification reply whose send got no answer, so it may
  /// already be there: the person decides).
  func draft(botId: String, words: String) {
    waiting[botId] = .share(text: words, images: [])
  }

  func take(_ botId: String) -> Waiting? {
    waiting.removeValue(forKey: botId)
  }
}
