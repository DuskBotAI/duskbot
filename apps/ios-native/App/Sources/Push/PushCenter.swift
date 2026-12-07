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

  @ObservationIgnored private var registeredPlace: String?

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
    return true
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
    DispatchQueue.main.async { completionHandler([.banner, .list, .sound, .badge]) }
  }

  nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                          withCompletionHandler completionHandler: @escaping @Sendable () -> Void) {
    let target = response.actionIdentifier == UNNotificationDefaultActionIdentifier
      ? ChatTarget(userInfo: response.notification.request.content.userInfo) : nil
    DispatchQueue.main.async {
      if let target { PushCenter.shared.pendingOpen = target }
      completionHandler()
    }
  }
}
