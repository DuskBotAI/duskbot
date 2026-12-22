import DuskKit
import SwiftUI
import UIKit

/// Edit your message, then send it again: the bot answers the new words.
struct EditMessageSheet: View {
  let message: WireMessage
  let send: (String) -> Void
  @Environment(\.dismiss) private var dismiss
  @State private var text: String
  @FocusState private var focused: Bool

  init(message: WireMessage, send: @escaping (String) -> Void) {
    self.message = message
    self.send = send
    _text = State(initialValue: ChatAttachmentTags.strip(message.text ?? ""))
  }

  private var trimmed: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

  var body: some View {
    NavigationStack {
      TextEditor(text: $text)
        .font(DuskFont.bubble)
        .foregroundStyle(DuskColor.ink)
        .scrollContentBackground(.hidden)
        .padding(12)
        .background(DuskColor.composer, in: .rect(cornerRadius: 16, style: .continuous))
        .overlay { RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(DuskColor.edge, lineWidth: 0.5) }
        .focused($focused)
        .accessibilityLabel("Message")
        .padding(16)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(DuskColor.profilePage.ignoresSafeArea())
        .navigationTitle("Edit message")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel", systemImage: "xmark") { dismiss() }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Send", systemImage: "arrow.up") {
              Haptics.play(.light)
              send(trimmed)
              dismiss()
            }
            .disabled(trimmed.isEmpty || trimmed == ChatAttachmentTags.strip(message.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines))
            .tint(DuskColor.ink)
          }
        }
    }
    .presentationDetents([.medium, .large])
    .presentationBackground(DuskColor.profilePage)
    .onAppear { focused = true }
  }
}

/// The chat's model from its ⋯ menu: the profile's model page in its own sheet.
struct ChatModelSheet: View {
  let botId: String
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var model: ProfileModel?

  var body: some View {
    NavigationStack {
      Group {
        if let model { ProfileModelPage(model: model) } else { Color.clear }
      }
      .profilePage("Model")
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
    .presentationBackground(DuskColor.profilePage)
    .task {
      if model == nil { model = ProfileModel(botId: botId, session: session) }
      if session.models.instances.isEmpty { await session.models.load() }
    }
  }
}

/// Starts a sheet, alert or dialog picked from a menu once the menu has gone and nothing else is being presented or
/// dismissed. UIKit drops a presentation asked for while the menu's own dismissal, or another sheet's, still runs, and
/// the menu is itself a presented controller on the window's root (iOS 27.2).
@MainActor
enum AfterMenu {
  static func present(_ show: @escaping () -> Void) {
    AfterMenuGate.shared.enqueue(show)
  }
}

@MainActor
private final class AfterMenuGate: NSObject {
  static let shared = AfterMenuGate()

  private enum State {
    case idle
    case waiting(show: () -> Void, frames: Int)
  }

  private var state = State.idle
  private var link: CADisplayLink?
  /// A root that never clears (the chat shown over another presentation) still gets its sheet after this many frames.
  private static let mostFrames = 90

  func enqueue(_ show: @escaping () -> Void) {
    state = .waiting(show: show, frames: 0)
    guard link == nil else { return }
    let link = CADisplayLink(target: self, selector: #selector(tick))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  @objc private func tick(_ link: CADisplayLink) {
    guard case .waiting(let show, let frames) = state else { return stop() }
    guard Self.clear() || frames >= Self.mostFrames else {
      state = .waiting(show: show, frames: frames + 1)
      return
    }
    state = .idle
    stop()
    show()
  }

  private func stop() {
    link?.invalidate()
    link = nil
  }

  private static func clear() -> Bool {
    let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows)
    guard let root = windows.first(where: \.isKeyWindow)?.rootViewController else { return true }
    return root.presentedViewController == nil && root.transitionCoordinator == nil
  }
}
