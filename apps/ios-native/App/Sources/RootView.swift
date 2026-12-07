import DuskKit
import SwiftUI

/// Onboarding when no place is paired, the chat list when one is.
struct RootView: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    switch session.phase {
    case .unpaired, .refused:
      OnboardingView()
    case .connecting where session.place == nil:
      ProgressView()
    case .unreachable(let error) where !session.home.loaded:
      ConnectionProblemView(error: error)
    default:
      HomeView()
    }
  }
}

/// Placeholder: shown when the place can't be reached and nothing is cached.
struct ConnectionProblemView: View {
  @Environment(DuskSession.self) private var session
  let error: DuskError

  var body: some View {
    ContentUnavailableView {
      Text("Can't reach your bots")
    } description: {
      Text(error.userMessage)
    } actions: {
      Button("Try again") { Task { await session.retry() } }
    }
  }
}
