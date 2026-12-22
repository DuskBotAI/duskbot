import UIKit
import Capacitor
import UserNotifications

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        registerNotificationActions()
        return true
    }

    /// Info.plist keeps the app portrait at launch and everywhere else; a plist alone would also hold the remote screen
    /// viewer upright, so the app's orientations come from here: sideways only while that viewer allows it.
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        (window?.rootViewController as? RootViewController)?.app.supportedInterfaceOrientations ?? .portrait
    }

    /// The buttons a push from the bot host offers, by its category. Each opens the app, which does what was pressed:
    /// talking to the bot host needs the page's own connection. Approve and Deny ask for Face ID first.
    private func registerNotificationActions() {
        let approve = UNNotificationAction(identifier: "dusk.approve", title: "Approve", options: [.authenticationRequired, .foreground])
        let deny = UNNotificationAction(identifier: "dusk.deny", title: "Deny", options: [.authenticationRequired, .destructive, .foreground])
        let answer = UNNotificationAction(identifier: "dusk.answer", title: "Answer", options: [.foreground])
        let reply = UNTextInputNotificationAction(identifier: "dusk.reply", title: "Reply", options: [.authenticationRequired, .foreground], textInputButtonTitle: "Send", textInputPlaceholder: "Message")
        UNUserNotificationCenter.current().setNotificationCategories([
            UNNotificationCategory(identifier: "dusk.approval", actions: [approve, deny], intentIdentifiers: []),
            UNNotificationCategory(identifier: "dusk.question", actions: [answer], intentIdentifiers: []),
            UNNotificationCategory(identifier: "dusk.message", actions: [reply], intentIdentifiers: []),
        ])
    }

    /// A conversation read on another device: the notifications the read names leave Notification Center. Apple wakes the
    /// app for a background push when it chooses, and never once the person has swiped the app away; the app also clears
    /// what was read whenever it runs.
    func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any],
                     fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void) {
        guard NotificationPresentation.field("kind", of: userInfo) == "read" else { return completionHandler(.noData) }
        let center = UNUserNotificationCenter.current()
        center.getDeliveredNotifications { delivered in
            let read = NotificationPresentation.readIdentifiers(delivered.map { one in
                (identifier: one.request.identifier, threadId: NotificationPresentation.threadId(of: one.request.content),
                 id: NotificationPresentation.field("id", of: one.request.content.userInfo))
            }, read: userInfo)
            if !read.isEmpty { center.removeDeliveredNotifications(withIdentifiers: read) }
            completionHandler(read.isEmpty ? .noData : .newData)
        }
    }

    // the push plugin hears the device token only through these
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}
