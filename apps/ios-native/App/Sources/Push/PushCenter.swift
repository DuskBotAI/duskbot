import DuskKit
import Foundation
import Observation
import UIKit
import UserNotifications

/// Notification permission, the APNs token and its registration with the active place (protocol.md 2.12).
/// Permission is asked only when the person does something a notification would follow up, never at launch.
@MainActor
@Observable
final class PushCenter {
  static let shared = PushCenter()

  enum TestResult: Equatable {
    case sending, sent, notRegistered, notPaired, undeliverable, failed

    var line: String {
      switch self {
      case .sending: "Sending…"
      case .sent: "Sent. It should show in a few seconds."
      case .notRegistered: "The server doesn't have this phone's notification token yet. Close and reopen dusk bot, then try again."
      case .notPaired: "This phone isn't paired, so the server can't send it notifications."
      case .undeliverable: "The server has no way to send to this phone yet. Its owner can check with duskbot push."
      case .failed: "The server couldn't send it. Check it's online, then try again."
      }
    }
  }

  private(set) var authorization: UNAuthorizationStatus = .notDetermined
  private(set) var token: Data?
  /// Whether the place delivers to this phone; nil until it answered.
  private(set) var delivering: Bool?
  /// The session is not a paired phone and could not be adopted as one.
  private(set) var notPaired = false
  /// Asking for permission or registering failed.
  private(set) var enrollmentFailed = false
  private(set) var test: TestResult?
  /// A chat a tapped notification or a `duskbot://open` link asked for. The app shell opens it, then sets this to nil.
  var pendingOpen: ChatTarget?
  /// The chat on screen: its notifications are not shown while it is open, and opening it clears them.
  @ObservationIgnored private(set) var viewingThread: String?

  @ObservationIgnored private var registeredPlace: String?
  @ObservationIgnored private var badgeTask: Task<Void, Never>?

  private init() {
    Task { await refreshAuthorization() }
  }

  static var environment: String {
    #if DEBUG
    "sandbox"
    #else
    "production"
    #endif
  }

  func refreshAuthorization() async {
    authorization = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
    if authorization == .authorized || authorization == .provisional || authorization == .ephemeral {
      UIApplication.shared.registerForRemoteNotifications()
    }
  }

  /// Asks for alert, badge and sound, then for an APNs token. A token arrives in `didRegister(token:)`.
  func requestPermissionAndRegister(session: DuskSession) async {
    enrollmentFailed = false
    do {
      let granted = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
      await refreshAuthorization()
      if granted { UIApplication.shared.registerForRemoteNotifications() }
    } catch {
      enrollmentFailed = true
    }
    registerIfPossible(session: session)
  }

  func didRegister(token: Data) {
    self.token = token
    enrollmentFailed = false
    registeredPlace = nil
    registerIfPossible(session: AppModel.shared.session)
  }

  func didFailToRegister() {
    enrollmentFailed = true
  }

  /// The chat screen calls this as it opens a thread (nil as it leaves): that thread's delivered notifications go, since
  /// opening it reads it (protocol.md 2.12).
  func viewing(_ threadId: String?) {
    viewingThread = threadId
    guard let threadId else { return }
    Task {
      let center = UNUserNotificationCenter.current()
      let ids = await center.deliveredNotifications()
        .filter { NotificationPresentation.threadId(of: $0.request.content) == threadId }
        .map(\.request.identifier)
      if !ids.isEmpty { center.removeDeliveredNotifications(withIdentifiers: ids) }
    }
  }

  /// What a notification shows while the app is in front: nothing for the chat on screen.
  func presentation(threadId: String?) -> UNNotificationPresentationOptions {
    NotificationPresentation.options(threadId: threadId, viewing: viewingThread)
  }

  /// Keeps the app icon's badge at the number of chats with an unread reply, here and when read elsewhere.
  func followUnread(_ session: DuskSession) {
    badgeTask?.cancel()
    badgeTask = Task {
      let counts = Observations { session.home.loaded ? session.home.bots.count { $0.unread && !$0.hidden } : nil }
      var last: Int?
      for await count in counts {
        guard let count, count != last else { continue }
        last = count
        try? await UNUserNotificationCenter.current().setBadgeCount(count)
      }
    }
  }

  /// Sends the token to the active place once per place; call after each connect.
  func registerIfPossible(session: DuskSession) {
    guard let token, session.phase == .connected, let place = session.place, place.id != "direct" || session.client != nil else { return }
    guard registeredPlace != place.id else { return }
    registeredPlace = place.id
    Task {
      do throws(DuskError) {
        delivering = try await session.registerPush(deviceToken: token, environment: Self.environment, preview: PushPreviewKey())
        notPaired = false
      } catch {
        registeredPlace = nil
        if error.status == 404 || error.status == 403 { notPaired = true }
      }
    }
  }

  /// `POST /api/mobile/push/test {}`, end to end through the place and its push service.
  func sendTest(session: DuskSession) async {
    test = .sending
    guard let client = session.client else {
      test = .notPaired
      return
    }
    if let token {
      delivering = (try? await session.registerPush(deviceToken: token, environment: Self.environment, preview: PushPreviewKey())) ?? delivering
    }
    var request = APIRequest.json("POST", "/api/mobile/push/test", [:])
    request.timeout = 30
    do throws(DuskError) {
      let answer = try await client.decode(JSONObject.self, request)
      let outcome = answer["results"]?.arrayValue?.first?["outcome"]?.stringValue
      switch outcome {
      case "sent":
        delivering = true
        test = .sent
      case "skipped":
        delivering = false
        test = .undeliverable
      case "unregistered", "gone": test = .notRegistered
      default: test = .failed
      }
    } catch {
      if error.status == 404 && error.code == "not_paired" {
        notPaired = true
        test = .notPaired
      } else {
        test = .failed
      }
    }
  }
}

/// The chat a notification or an open link points at (protocol.md 2.12 Taps).
nonisolated struct ChatTarget: Equatable, Sendable {
  var botId: String?
  var threadId: String?
  /// The place the chat lives in; switch to it first when it is not the one in use.
  var environmentId: String?

  init(botId: String?, threadId: String?, environmentId: String?) {
    self.botId = botId
    self.threadId = threadId
    self.environmentId = environmentId
  }

  init(_ target: OpenTarget) {
    self.init(botId: target.botId, threadId: target.threadId, environmentId: target.environmentId)
  }

  /// The `dusk` block of a notification (older relays send `omb`).
  init?(userInfo: [AnyHashable: Any]) {
    guard let block = (userInfo["dusk"] ?? userInfo["omb"]) as? [String: Any] else { return nil }
    let botId = block["botId"] as? String, threadId = block["threadId"] as? String
    guard botId != nil || threadId != nil else { return nil }
    self.init(botId: botId, threadId: threadId, environmentId: block["environmentId"] as? String)
  }
}

/// Forwards the APNs token to `PushCenter`, shows banners while the app is in front, and hands a tapped notification's
/// chat to the app.
final class PushAppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    NotificationActions.register()
    PushCenter.shared.followUnread(AppModel.shared.session)
    #if DEBUG
    PreviewKeyExport.runIfAsked()
    PushPreviewDebug.runIfAsked()
    #endif
    return true
  }

  /// A cold start from a link carries it here, before SwiftUI draws; `onOpenURL` only hears it after the first frame.
  func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession,
                   options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let web = options.userActivities.first { $0.activityType == NSUserActivityTypeBrowsingWeb }?.webpageURL
    if let url = options.urlContexts.first?.url ?? web { FirstRunFlow.shared.openAtLaunch(url) }
    return UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
  }

  func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
    OrientationGate.mask
  }

  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    PushCenter.shared.didRegister(token: deviceToken)
  }

  func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: any Error) {
    PushCenter.shared.didFailToRegister()
  }

  // UIKit (iOS 27.2) throws "Call must be made on main thread" when these complete off the main thread, which the
  // async variants do, so they take the completion handler and call it on the main queue.
  nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                          withCompletionHandler completionHandler: @escaping @Sendable (UNNotificationPresentationOptions) -> Void) {
    let threadId = NotificationPresentation.threadId(of: notification.request.content)
    DispatchQueue.main.async {
      completionHandler(MainActor.assumeIsolated { PushCenter.shared.presentation(threadId: threadId) })
    }
  }

  nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                          withCompletionHandler completionHandler: @escaping @Sendable () -> Void) {
    let content = response.notification.request.content
    if let action = NotificationActions.action(response.actionIdentifier, text: (response as? UNTextInputNotificationResponse)?.userText,
                                               userInfo: content.userInfo) {
      let title = content.title
      Task { @MainActor in
        switch await NotificationActions.perform(action) {
        case .done: break
        case .failed: Self.notDelivered(action, botName: title)
        case .needsConsent: Self.heldForConsent(action, botName: title)
        }
        completionHandler()
      }
      return
    }
    let target = response.actionIdentifier == UNNotificationDefaultActionIdentifier || response.actionIdentifier == NotificationActions.answer
      ? ChatTarget(userInfo: content.userInfo) : nil
    // only this phone's own "is waiting" notice carries words to send; a push never does
    let local = !(response.notification.request.trigger is UNPushNotificationTrigger)
    let held = target != nil && local ? PushBlock(content.userInfo)["heldReply"] : nil
    let unsent = target != nil && local ? PushBlock(content.userInfo)["unsentReply"] : nil
    DispatchQueue.main.async {
      if let target {
        if let unsent, let botId = target.botId { SystemInbox.shared.draft(botId: botId, words: unsent) }
        if let held, let botId = target.botId { SystemInbox.shared.hold(botId: botId, words: held) }
        PushCenter.shared.pendingOpen = target
      }
      completionHandler()
    }
  }

  /// A reply typed before "Before you chat" was answered Allow stays on the phone; a tap opens the chat, which asks
  /// and then sends it.
  @MainActor
  private static func heldForConsent(_ action: NotificationActions.Action, botName: String) {
    guard case .reply(let botId, let threadId, let environmentId, let text) = action else { return }
    let content = UNMutableNotificationContent()
    content.title = "Your reply to \(botName) is waiting"
    content.body = "Allow sharing with your AI to send it. Tap to open the chat."
    let info = ["botId": botId, "threadId": threadId, "environmentId": environmentId ?? "", "heldReply": text]
    content.userInfo = ["dusk": info.filter { !$0.value.isEmpty }]
    content.threadIdentifier = threadId
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
  }

  /// A reply or decision that could not reach the place says so, and a tap opens the chat to do it there.
  @MainActor
  private static func notDelivered(_ action: NotificationActions.Action, botName: String) {
    let content = UNMutableNotificationContent()
    var info: [String: String] = [:]
    switch action {
    case .reply(let botId, let threadId, let environmentId, let text):
      content.title = "Your reply to \(botName) didn't send"
      info = ["botId": botId, "threadId": threadId, "environmentId": environmentId ?? "", "unsentReply": text]
    case .decide(let threadId, let environmentId, _, _):
      content.title = "Your answer didn't reach \(botName)"
      info = ["threadId": threadId, "environmentId": environmentId ?? ""]
    }
    content.body = "Its server didn't answer. Open the chat to try again."
    content.userInfo = ["dusk": info.filter { !$0.value.isEmpty }]
    content.threadIdentifier = info["threadId"] ?? ""
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
  }
}
