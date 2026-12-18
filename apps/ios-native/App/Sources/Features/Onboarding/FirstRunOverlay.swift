import DuskKit
import SwiftUI

extension View {
  /// First-run moments that sit over the whole app: a pairing link opened while a place is in use (confirm in a
  /// sheet), Success after a link, then the AI consent sheet once the bots have loaded, push registration after each
  /// connect, and the saved account sign-in at launch. Put it once on the root view.
  func duskFirstRun() -> some View { modifier(FirstRunOverlay()) }
}

private struct FirstRunOverlay: ViewModifier {
  @Environment(DuskSession.self) private var session
  var flow = FirstRunFlow.shared
  @State private var consentOpen = false
  @State private var askConsentAfterSuccess = false

  /// Success covers the app from the moment the linked place starts opening, so no spinner or half-loaded list shows
  /// between Link and Success.
  private var successName: String? {
    switch session.phase {
    case .connecting, .connected:
      if let linked = flow.linked { return linked.name }
      return flow.linkedPlaceOpening ? session.place?.label ?? "Your computer" : nil
    default:
      return nil
    }
  }

  func body(content: Content) -> some View {
    content
      .overlay {
        if let name = successName {
          SuccessOverlay(name: name, ready: flow.linked != nil && session.phase == .connected) {
            flow.linked = nil
            askConsentAfterSuccess = true
            openConsentIfNeeded()
          }
          .transition(.asymmetric(insertion: .identity, removal: .opacity))
        }
      }
      .sheet(isPresented: Binding(get: { flow.pendingLink != nil }, set: { if !$0 { flow.pendingLink = nil } })) {
        if let pending = flow.pendingLink {
          PairingConfirmStep(confirmation: pending.confirmation, link: pending.link) { flow.pendingLink = nil }
            .presentationDetents([.large])
        }
      }
      .sheet(isPresented: $consentOpen, onDismiss: askForNotifications) { AIConsentSheet() }
      .task { await session.account.restore() }
      .onChange(of: session.phase) { _, phase in
        if phase == .connected { PushCenter.shared.registerIfPossible(session: session) }
      }
      .onChange(of: session.home.loaded) { _, loaded in
        if loaded && askConsentAfterSuccess { openConsentIfNeeded() }
      }
  }

  /// The consent sheet opens on first run once the bots have loaded, when this place has no answer yet. Notifications
  /// are asked after it, so the two questions never stack.
  private func openConsentIfNeeded() {
    guard askConsentAfterSuccess, flow.linked == nil, session.home.loaded, let place = session.place else { return }
    askConsentAfterSuccess = false
    if AIConsentStore.shared.answer(for: place.id) == nil {
      consentOpen = true
    } else {
      askForNotifications()
    }
  }

  private func askForNotifications() {
    Task { await PushCenter.shared.requestPermissionAndRegister(session: session) }
  }
}

/// "Link another computer" from inside the app: first run in a full sheet with a close button.
struct LinkAnotherComputerSheet: View {
  @Environment(\.dismiss) private var dismiss
  var flow = FirstRunFlow.shared

  var body: some View {
    OnboardingView(onClose: { dismiss() })
      .onAppear { flow.reset() }
      .onChange(of: flow.linked) { _, linked in if linked != nil { dismiss() } }
  }
}
