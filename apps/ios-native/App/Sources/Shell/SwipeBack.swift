import SwiftUI
import UIKit

extension View {
  /// Keeps the swipe back (from the edge or anywhere on the screen) working on a screen that hides the system
  /// navigation bar for its own glass bar.
  func keepsSwipeBack() -> some View {
    background(SwipeBackProbe().frame(width: 0, height: 0).accessibilityHidden(true))
  }
}

// UIKit turns the edge and full-width pop gestures off while the navigation bar is hidden (iOS 26 and 27); a delegate
// that allows them whenever there is a screen to go back to turns them on again.
private struct SwipeBackProbe: UIViewControllerRepresentable {
  func makeUIViewController(context: Context) -> Probe { Probe() }
  func updateUIViewController(_ controller: Probe, context: Context) {}

  final class Probe: UIViewController {
    override func viewWillAppear(_ animated: Bool) {
      super.viewWillAppear(animated)
      for pop in [navigationController?.interactivePopGestureRecognizer, navigationController?.interactiveContentPopGestureRecognizer] {
        guard let pop else { continue }
        pop.delegate = PopGate.shared
        pop.isEnabled = true
      }
    }
  }
}

private final class PopGate: NSObject, UIGestureRecognizerDelegate {
  static let shared = PopGate()

  func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
    var responder: UIResponder? = gesture.view
    while let current = responder, !(current is UINavigationController) { responder = current.next }
    guard let navigation = responder as? UINavigationController else { return false }
    return navigation.viewControllers.count > 1 && navigation.transitionCoordinator == nil
  }

  /// A sideways pan inside the screen (swipe to reply on a bubble) waits until an edge swipe has been ruled out, so a
  /// back swipe that starts on a bubble goes back instead of replying. Scrolling never waits.
  func gestureRecognizer(_ gesture: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
    other is UIPanGestureRecognizer && !(other.view is UIScrollView) && other !== gesture
  }
}

extension View {
  /// Puts the navigation bar back in view when this screen reappears.
  func restoresNavigationBar() -> some View {
    background(BarRestoreProbe().frame(width: 0, height: 0).accessibilityHidden(true))
  }
}

// An interactive swipe back out of a zoom transition into a screen whose bar is shown, from a screen that hides it,
// leaves UIKit's navigation bar at alpha 0: present, tappable and invisible (iOS 27.2).
private struct BarRestoreProbe: UIViewControllerRepresentable {
  func makeUIViewController(context: Context) -> Probe { Probe() }
  func updateUIViewController(_ controller: Probe, context: Context) {}

  final class Probe: UIViewController {
    override func viewWillAppear(_ animated: Bool) {
      super.viewWillAppear(animated)
      guard let bar = navigationController?.navigationBar, let coordinator = transitionCoordinator else { return }
      coordinator.animate(alongsideTransition: { _ in bar.alpha = 1 })
    }

    override func viewDidAppear(_ animated: Bool) {
      super.viewDidAppear(animated)
      guard let bar = navigationController?.navigationBar, bar.alpha < 1 else { return }
      UIView.animate(withDuration: 0.2, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) { bar.alpha = 1 }
    }
  }
}
