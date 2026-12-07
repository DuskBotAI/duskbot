import SwiftUI
import UIKit

extension View {
  /// Keeps the edge swipe back working on a screen that hides the system navigation bar for its own glass bar.
  func keepsSwipeBack() -> some View {
    background(SwipeBackProbe().frame(width: 0, height: 0).accessibilityHidden(true))
  }
}

// UIKit turns the interactive pop gesture off while the navigation bar is hidden (iOS 26 and 27); a delegate that
// allows it whenever there is a screen to go back to turns it on again.
private struct SwipeBackProbe: UIViewControllerRepresentable {
  func makeUIViewController(context: Context) -> Probe { Probe() }
  func updateUIViewController(_ controller: Probe, context: Context) {}

  final class Probe: UIViewController {
    override func viewWillAppear(_ animated: Bool) {
      super.viewWillAppear(animated)
      guard let pop = navigationController?.interactivePopGestureRecognizer else { return }
      pop.delegate = PopGate.shared
      pop.isEnabled = true
    }
  }
}

private final class PopGate: NSObject, UIGestureRecognizerDelegate {
  static let shared = PopGate()

  func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
    guard let navigation = gesture.view?.next as? UINavigationController else { return false }
    return navigation.viewControllers.count > 1 && navigation.transitionCoordinator == nil
  }
}
