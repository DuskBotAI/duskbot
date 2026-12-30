import DuskKit
import Foundation
import UserNotifications

/// The keys a notification offers, by the category the place sets (protocol.md 2.12), and what each does. Reply,
/// Approve and Deny run in the background behind the device unlock; Answer opens the chat.
enum NotificationActions {
  nonisolated static let approve = "dusk.approve"
  nonisolated static let deny = "dusk.deny"
  nonisolated static let answer = "dusk.answer"
  nonisolated static let reply = "dusk.reply"

  static func register() {
    let approve = UNNotificationAction(identifier: approve, title: "Approve", options: [.authenticationRequired],
                                       icon: UNNotificationActionIcon(systemImageName: "checkmark"))
    let deny = UNNotificationAction(identifier: deny, title: "Deny", options: [.authenticationRequired, .destructive],
                                    icon: UNNotificationActionIcon(systemImageName: "xmark"))
    let answer = UNNotificationAction(identifier: answer, title: "Answer", options: [.foreground],
                                      icon: UNNotificationActionIcon(systemImageName: "text.bubble"))
    let reply = UNTextInputNotificationAction(identifier: reply, title: "Reply", options: [.authenticationRequired],
                                              icon: UNNotificationActionIcon(systemImageName: "arrowshape.turn.up.left"),
                                              textInputButtonTitle: "Send", textInputPlaceholder: "Message")
    UNUserNotificationCenter.current().setNotificationCategories([
      UNNotificationCategory(identifier: "dusk.approval", actions: [approve, deny], intentIdentifiers: []),
      UNNotificationCategory(identifier: "dusk.question", actions: [answer], intentIdentifiers: []),
      UNNotificationCategory(identifier: "dusk.message", actions: [reply], intentIdentifiers: [], options: []),
    ])
  }

  /// What a pressed key asks for, read from the notification's `dusk` (or `omb`) block (phone-actions.ts).
  enum Action: Sendable {
    case reply(botId: String, threadId: String, environmentId: String?, text: String)
    case decide(threadId: String, environmentId: String?, requestId: String, allow: Bool)
  }

  nonisolated static func action(_ identifier: String, text: String?, userInfo: [AnyHashable: Any]) -> Action? {
    guard let block = (userInfo["dusk"] ?? userInfo["omb"]) as? [String: Any] else { return nil }
    let id = { (key: String) -> String? in
      guard let value = block[key] as? String, value.wholeMatch(of: /[\w:.-]{1,128}/) != nil else { return nil }
      return value
    }
    guard let threadId = id("threadId") else { return nil }
    let environmentId = id("environmentId")
    if identifier == approve || identifier == deny, let requestId = id("requestId") {
      return .decide(threadId: threadId, environmentId: environmentId, requestId: requestId, allow: identifier == approve)
    }
    let words = text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    if identifier == reply, !words.isEmpty, let botId = id("botId"), id("groupId") == nil {
      return .reply(botId: botId, threadId: threadId, environmentId: environmentId, text: String(words.prefix(8000)))
    }
    return nil
  }

  enum Outcome: Equatable {
    case done
    case failed
    /// A reply waits on "Before you chat", which this phone has not answered Allow for the place.
    case needsConsent
  }

  /// Runs `action` through the place it came from, starting the session when the press launched the app in the
  /// background.
  @MainActor
  static func perform(_ action: Action) async -> Outcome {
    let environmentId: String?
    switch action {
    case .reply(_, _, let environment, _), .decide(_, let environment, _, _): environmentId = environment
    }
    guard let client = await client(for: environmentId) else { return .failed }
    do throws(DuskError) {
      switch action {
      case .reply(let botId, let threadId, _, let text):
        guard AIConsentStore.shared.allows(AppModel.shared.session) else { return .needsConsent }
        _ = try await client.send(botId: botId, OutgoingMessage(text: text, threadId: threadId))
      case .decide(let threadId, _, let requestId, let allow):
        try await client.respond(threadId: threadId, requestId: requestId, behavior: allow ? "allow" : "deny")
      }
      return .done
    } catch {
      return .failed
    }
  }

  /// A connected client for the place with `environmentId` (the one in use when nil), waiting up to 15s for launch.
  @MainActor
  private static func client(for environmentId: String?) async -> APIClient? {
    let session = AppModel.shared.session
    await AppModel.shared.launch()
    if let environmentId, session.place?.environmentId != environmentId,
       let place = session.places.first(where: { $0.environmentId == environmentId }) {
      await session.switchPlace(place.id)
    }
    let deadline = ContinuousClock.now + .seconds(15)
    while session.client == nil, ContinuousClock.now < deadline {
      try? await Task.sleep(for: .milliseconds(150))
    }
    return session.client
  }
}

#if DEBUG
/// `-duskExportPreviewKey YES` writes this phone's push preview public key to Documents/preview-key.txt, so a simulator
/// test can seal a preview to it and deliver it with `xcrun simctl push` (Tools/sealed-push.mjs).
enum PreviewKeyExport {
  static func runIfAsked() {
    guard UserDefaults.standard.bool(forKey: "duskExportPreviewKey"), let key = PushPreviewKey().publicKey() else { return }
    let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("preview-key.txt")
    try? Data(key.utf8).write(to: url)
  }
}
#endif

#if DEBUG
/// `-duskPushPreview <file.apns>` shows that push 4s after launch the way the Notification Service Extension would,
/// for simulators, where `xcrun simctl push` hands pushes straight to the system without running the extension.
enum PushPreviewDebug {
  static func runIfAsked() {
    guard let path = UserDefaults.standard.string(forKey: "duskPushPreview"), let data = FileManager.default.contents(atPath: path),
          let payload = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let aps = payload["aps"] as? [String: Any], let alert = aps["alert"] as? [String: Any] else { return }
    let content = UNMutableNotificationContent()
    content.title = alert["title"] as? String ?? ""
    content.body = alert["body"] as? String ?? ""
    content.sound = .default
    content.categoryIdentifier = aps["category"] as? String ?? ""
    content.threadIdentifier = aps["thread-id"] as? String ?? ""
    content.userInfo = payload.filter { $0.key != "aps" }
    let shown = PushPresentation.present(content)
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 4, repeats: false)
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: shown, trigger: trigger))
  }
}
#endif

/// Reading a notification's place block (`dusk`, or `omb` from older relays).
nonisolated enum NotificationPresentation {
  /// Banner, sound and list entry, except for the chat on screen, which shows nothing.
  static func options(threadId: String?, viewing: String?) -> UNNotificationPresentationOptions {
    if let threadId, !threadId.isEmpty, threadId == viewing { return [] }
    return [.banner, .sound, .list, .badge]
  }

  /// The chat a notification is about: the block's `threadId`, else the APNs `thread-id`.
  static func threadId(of content: UNNotificationContent) -> String? {
    PushBlock(content.userInfo)["threadId"] ?? (content.threadIdentifier.isEmpty ? nil : content.threadIdentifier)
  }
}
