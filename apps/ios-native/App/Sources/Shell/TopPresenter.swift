import UIKit

/// Presents a UIKit controller over whatever is on screen, once nothing on screen is opening or closing. A `ShareLink`
/// in a menu of the bot profile (itself presented through UIKit) presents nothing (iOS 27.2), so its share sheet goes
/// through here.
enum TopPresenter {
  static func present(_ controller: UIViewController) {
    guard let window = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow),
          var top = window.rootViewController else { return }
    while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
    if let coordinator = top.transitionCoordinator {
      coordinator.animate(alongsideTransition: nil) { _ in present(controller) }
      return
    }
    if let popover = controller.popoverPresentationController {
      popover.sourceView = top.view
      popover.sourceRect = CGRect(x: top.view.bounds.maxX - 44, y: top.view.safeAreaInsets.top, width: 1, height: 1)
    }
    top.present(controller, animated: true)
  }
}
