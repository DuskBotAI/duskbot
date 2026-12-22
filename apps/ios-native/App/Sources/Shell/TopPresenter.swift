import UIKit

/// Presents a UIKit controller over whatever is on screen, once nothing on screen is opening or closing. A `ShareLink`
/// in a menu of the bot profile (itself presented through UIKit) presents nothing (iOS 27.2), so its share sheet goes
/// through here.
enum TopPresenter {
  static func present(_ controller: UIViewController) {
    whenSettled {
      guard let top = topController() else { return }
      if let popover = controller.popoverPresentationController {
        popover.sourceView = top.view
        popover.sourceRect = CGRect(x: top.view.bounds.maxX - 44, y: top.view.safeAreaInsets.top, width: 1, height: 1)
      }
      top.present(controller, animated: true)
    }
  }

  /// Runs `action` once no sheet or cover is opening or closing. A dismissal SwiftUI was just asked for starts its UIKit
  /// transition on a later pass, so the check waits one main-queue turn first.
  static func whenSettled(_ action: @escaping @MainActor () -> Void) {
    DispatchQueue.main.async {
      if let coordinator = presentationChain().lazy.compactMap(\.transitionCoordinator).first {
        coordinator.animate(alongsideTransition: nil) { _ in whenSettled(action) }
      } else {
        action()
      }
    }
  }

  private static func presentationChain() -> [UIViewController] {
    guard let window = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow),
          let root = window.rootViewController else { return [] }
    var chain = [root]
    while let next = chain.last?.presentedViewController { chain.append(next) }
    return chain
  }

  private static func topController() -> UIViewController? {
    presentationChain().last { !$0.isBeingDismissed }
  }
}
