import DuskKit
import SwiftUI

/// Placeholder onboarding: paste a pairing link or type a code. The real first run (Get started, Sign in, Connect)
/// is built by the UI work.
struct OnboardingView: View {
  @Environment(DuskSession.self) private var session
  @State private var code = ""
  @State private var error: DuskError?
  @State private var pairing = false

  var body: some View {
    VStack(spacing: 16) {
      Text("dusk bot").font(.largeTitle.bold())
      TextField("Pairing link or code", text: $code)
        .textFieldStyle(.roundedBorder)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
      Button("Connect") {
        pairing = true
        Task {
          do throws(DuskError) {
            try await session.pair(code)
            error = nil
          } catch {
            self.error = error
          }
          pairing = false
        }
      }
      .disabled(code.isEmpty || pairing)
      if let error { Text(error.userMessage).foregroundStyle(.secondary) }
    }
    .padding()
  }
}
