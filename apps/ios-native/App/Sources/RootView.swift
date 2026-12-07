import DuskKit
import SwiftUI

/// Onboarding when no place is paired, the app shell when one is.
struct RootView: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    switch session.phase {
    case .unpaired, .refused:
      OnboardingView()
    case .connecting where !session.home.loaded:
      ProgressView()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(DuskColor.app)
    case .unreachable(let error) where !session.home.loaded:
      ConnectionProblemView(error: error)
    default:
      AppShell()
    }
  }
}

/// The place can't be reached and nothing is cached yet.
struct ConnectionProblemView: View {
  @Environment(DuskSession.self) private var session
  let error: DuskError
  @State private var retrying = false

  private var isOffline: Bool {
    if case .network(let code, _) = error { return code == NSURLErrorNotConnectedToInternet }
    return false
  }

  var body: some View {
    VStack(spacing: 8) {
      Spacer()
      Text("Your chats didn't load")
        .font(DuskFont.geist(18, .semibold))
        .foregroundStyle(DuskColor.ink)
      Text(isOffline ? "This phone is offline. Your chats load as soon as it's back online." : "Your computer didn't answer this time. It keeps trying by itself, or you can try again now.")
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
        .frame(maxWidth: 300)
      Spacer()
      Button {
        retrying = true
        Task {
          await session.retry()
          retrying = false
        }
      } label: {
        Label(retrying ? "Trying" : "Try again", systemImage: "arrow.counterclockwise")
          .font(DuskFont.button)
          .foregroundStyle(DuskColor.app)
          .frame(maxWidth: .infinity, minHeight: 52)
          .background(DuskColor.ink, in: .capsule)
      }
      .buttonStyle(PressStyle())
      .disabled(retrying)
      .padding(.horizontal, 24)
      .padding(.bottom, 16)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(DuskColor.app)
  }
}
