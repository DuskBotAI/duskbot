import DuskKit
import Intents
import UIKit
import UserNotifications

/// How a message push shows (protocol.md 2.12): the sealed preview becomes the body, the bot's name the title, the
/// chat its thread, and the notification becomes a message from the bot with its own face as the
/// avatar. Anything missing leaves that part as the push sent it. Shared by the Notification Service Extension and,
/// in debug builds, the app's own preview of a push.
nonisolated enum PushPresentation {
  static func present(_ content: UNMutableNotificationContent, key: PushPreviewKey = PushPreviewKey()) -> UNNotificationContent {
    let push = PushBlock(content.userInfo)
    if let sealed = push["sealed"], let preview = key.open(sealed) {
      let line = preview.trimmingCharacters(in: .whitespacesAndNewlines)
      if !line.isEmpty { content.body = line }
    }
    let bot = push["botId"].flatMap(SystemShelf.bot)
    if let name = push["botName"] ?? bot?.name, !name.isEmpty { content.title = name }
    if let thread = push["threadId"] { content.threadIdentifier = thread }
    return fromBot(content, botId: push["botId"], bot: bot, threadId: push["threadId"])
  }

  /// A communication notification from the bot: its avatar leads the banner and its replies group under the chat.
  static func fromBot(_ content: UNMutableNotificationContent, botId: String?, bot: ShelfBot?, threadId: String?) -> UNNotificationContent {
    let name = content.title
    guard !name.isEmpty else { return content }
    let initial = name.trimmingCharacters(in: .whitespacesAndNewlines).first.map { String($0).uppercased() } ?? "?"
    let image = SystemLook.avatarPNG(initial: initial, color: bot?.color ?? "chrome", mascot: bot?.mascot, face: bot?.face, size: 192).map { INImage(imageData: $0) }
    let handle = INPersonHandle(value: botId ?? name, type: .unknown)
    let sender = INPerson(personHandle: handle, nameComponents: nil, displayName: name, image: image, contactIdentifier: nil,
                          customIdentifier: botId, isMe: false, suggestionType: .none)
    let intent = INSendMessageIntent(recipients: nil, outgoingMessageType: .outgoingMessageText, content: content.body,
                                     speakableGroupName: nil, conversationIdentifier: threadId ?? botId, serviceName: nil, sender: sender,
                                     attachments: nil)
    intent.setImage(image, forParameterNamed: \.sender)
    let interaction = INInteraction(intent: intent, response: nil)
    interaction.direction = .incoming
    interaction.donate(completion: nil)
    return (try? content.updating(from: intent)) ?? content
  }
}

/// The place's block on a push: `dusk`, or `omb` from older relays.
nonisolated struct PushBlock {
  let fields: [String: Any]

  init(_ userInfo: [AnyHashable: Any]) {
    fields = (userInfo["dusk"] as? [String: Any]) ?? (userInfo["omb"] as? [String: Any]) ?? [:]
  }

  subscript(_ key: String) -> String? {
    guard let value = fields[key] as? String, !value.isEmpty else { return nil }
    return value
  }
}
