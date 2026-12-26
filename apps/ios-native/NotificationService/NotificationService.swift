import UIKit
import UserNotifications

/// Runs for every message push (`mutable-content`) and hands it to `PushPresentation`. The system's deadline delivers
/// the push as it came.
final class NotificationService: UNNotificationServiceExtension {
  private var deliver: ((UNNotificationContent) -> Void)?
  private var original: UNNotificationContent?

  override func didReceive(_ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
    deliver = contentHandler
    original = request.content
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else { return finish(request.content) }
    finish(PushPresentation.present(content))
  }

  override func serviceExtensionTimeWillExpire() {
    if let original { finish(original) }
  }

  private func finish(_ content: UNNotificationContent) {
    deliver?(content)
    deliver = nil
  }
}
