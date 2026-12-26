import DuskKit
import SwiftUI

/// Onboarding when no place is paired, the app shell when one is. A retry from the unreachable screen stays on it until
/// the place answers. A dusk cloud paused for its plan says so in place of either.
struct RootView: View {
  @Environment(DuskSession.self) private var session
  /// The last unreachable answer, kept on screen while a retry is connecting.
  @State private var unreachable: DuskError?
  /// A link started from first run: first run stays up until it lands, so an empty Home never shows in between.
  @State private var holdOnboarding = false
  /// The quiet moment after the place stopped answering has passed, so a problem may show.
  @State private var downLongEnough = false
  private let flow = FirstRunFlow.shared
  private var grace: ConnectionGrace { .shared }

  private var shownError: DuskError? {
    switch session.phase {
    case .unreachable(let error): error
    case .connecting: unreachable
    default: nil
    }
  }

  private var unpaired: Bool { session.phase == .unpaired || session.phase == .refused }

  var body: some View {
    Group {
      if let paused = session.paused, !(holdOnboarding && flow.linking) {
        PausedPlaceView(paused: paused)
      } else if unpaired || (holdOnboarding && flow.linking) {
        OnboardingView()
      } else if !session.home.loaded, downLongEnough, !session.checkingPaused, let error = shownError {
        UnreachableView(error: error)
      } else if !session.home.loaded, session.phase == .connecting || shownError != nil {
        ProgressView()
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .background(DuskColor.app)
      } else {
        AppShell()
      }
    }
    .onChange(of: flow.linking, initial: true) { _, linking in
      holdOnboarding = linking && unpaired
    }
    .onChange(of: session.placeIsDown, initial: true) { _, down in grace.update(down: down) }
    .onChange(of: session.place?.id) { grace.restart(down: session.placeIsDown) }
    .task(id: grace.downSince) {
      downLongEnough = false
      guard let since = grace.downSince else { return }
      try? await Task.sleep(for: .seconds(max(0, ConnectionGrace.quiet - Date().timeIntervalSince(since))))
      if !Task.isCancelled { downLongEnough = true }
    }
    .onChange(of: session.phase, initial: true) { _, phase in
      switch phase {
      case .unreachable(let error): unreachable = error
      case .connecting: break
      default: unreachable = nil
      }
    }
  }
}
