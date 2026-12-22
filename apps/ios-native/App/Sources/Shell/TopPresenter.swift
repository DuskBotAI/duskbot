import UIKit

/// Presents over whatever is on screen once nothing on screen is opening or closing. UIKit drops a presentation asked for
/// while a menu's own dismissal, or a sheet's, still runs (iOS 27.2). A `ShareLink` in a menu of the bot profile (itself
/// presented through UIKit) presents nothing (iOS 27.2), so its share sheet goes through here.
@MainActor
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

  /// Runs `action` once no sheet, cover or menu is opening or closing: a sheet, alert or dialog picked from a menu, or
  /// one opened as another closes. The keyboard goes down first: UIKit sometimes leaves it up over a sheet presented
  /// while a text field keeps the focus (iOS 27.2).
  static func whenSettled(_ action: @escaping @MainActor () -> Void) {
    SettleGate.shared.enqueue(action)
  }

  fileprivate static func presentationChain() -> [UIViewController] {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let windows = scenes.filter { $0.activationState == .foregroundActive }.flatMap(\.windows) + scenes.flatMap(\.windows)
    guard let root = (windows.first(where: \.isKeyWindow) ?? windows.first)?.rootViewController else { return [] }
    var chain = [root]
    while let next = chain.last?.presentedViewController { chain.append(next) }
    return chain
  }

  private static func topController() -> UIViewController? {
    presentationChain().last { !$0.isBeingDismissed }
  }
}

/// Checks every frame. A dismissal SwiftUI was just asked for starts its UIKit transition on a later pass, so the screen
/// counts as settled only after it has been still for two frames in a row.
@MainActor
private final class SettleGate: NSObject {
  static let shared = SettleGate()

  private var waiting: [@MainActor () -> Void] = []
  private var stillFrames = 0
  private var frames = 0
  private var link: CADisplayLink?
  /// A screen that never settles (a transition stuck by the system) still gets its action after this many frames.
  private static let mostFrames = 90

  func enqueue(_ action: @escaping @MainActor () -> Void) {
    waiting.append(action)
    guard link == nil else { return }
    stillFrames = 0
    frames = 0
    let link = CADisplayLink(target: self, selector: #selector(tick))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  @objc private func tick(_ link: CADisplayLink) {
    frames += 1
    stillFrames = Self.still() ? stillFrames + 1 : 0
    guard stillFrames >= 2 || frames >= Self.mostFrames else { return }
    link.invalidate()
    self.link = nil
    let ready = waiting
    waiting = []
    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    for action in ready { action() }
  }

  private static func still() -> Bool {
    TopPresenter.presentationChain().allSatisfy { $0.transitionCoordinator == nil && !$0.isBeingPresented && !$0.isBeingDismissed }
  }
}
