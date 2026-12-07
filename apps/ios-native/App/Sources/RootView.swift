import DuskKit
import SwiftUI

/// Onboarding when no place is paired, the app shell when one is. A retry from the unreachable screen stays on it until
/// the place answers.
struct RootView: View {
  @Environment(DuskSession.self) private var session
  /// The last unreachable answer, kept on screen while a retry is connecting.
  @State private var unreachable: DuskError?
  /// A link started from first run: first run stays up until it lands, so an empty Home never shows in between.
  @State private var holdOnboarding = false
  private let flow = FirstRunFlow.shared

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
      if unpaired || (holdOnboarding && flow.linking) {
        OnboardingView()
      } else if !session.home.loaded, let error = shownError {
        UnreachableView(error: error)
      } else if !session.home.loaded, session.phase == .connecting {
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
    .onChange(of: session.phase, initial: true) { _, phase in
      switch phase {
      case .unreachable(let error): unreachable = error
      case .connecting: break
      default: unreachable = nil
      }
    }
  }
}
