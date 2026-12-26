import SwiftUI
import UIKit

/// Enter the code / Paste the link (design-spec 2.5).
struct PairingCodeStep: View {
  enum Mode { case code, paste }
  @ScaledMetric(relativeTo: .title3) private var codeSize: CGFloat = 19

  let mode: Mode
  var flow = FirstRunFlow.shared

  @State private var text = ""
  @FocusState private var focused: Bool

  private var normalized: String { text.uppercased().filter { $0.isLetter || $0.isNumber } }
  /// 12 characters, or the 8 letters of a dusk cloud phone code.
  private var complete: Bool {
    mode == .paste ? !text.trimmingCharacters(in: .whitespaces).isEmpty : (normalized.count == 12 || (normalized.count == 8 && normalized.allSatisfy(\.isLetter)))
  }

  var body: some View {
    FirstRunScreen(
      leading: .init(symbol: "chevron.left", label: "Back") { flow.back() },
      hideArtWithKeyboard: true,
      art: { PixelArtView(art: .computer, size: 76) },
      title: mode == .code ? "Enter the code" : "Paste the link",
      message: mode == .code ? "In dusk bot, go to Settings › Phone and enter the code it shows." : "Copy the phone link from dusk bot and paste it here."
    ) {
      VStack(alignment: .leading, spacing: 16) {
        FirstRunField(label: mode == .code ? "Pairing code" : "Phone link", invalid: flow.problem != nil, focused: focused) {
          if mode == .code { codeField } else { pasteField }
        }
        if let problem = flow.problem {
          FirstRunProblemView(problem: problem) { action in
            if action == .signIn { flow.push(flow.accountStep) }
          }
        }
      }
      .padding(.top, 28)
    } actions: {
      if flow.scanFailed && text.isEmpty {
        Button("Scan again") { Task { await flow.openScanner() } }.buttonStyle(.firstRunPrimary)
      } else {
        Button { submit() } label: {
          FirstRunLabel(title: flow.problem == nil ? "Link" : "Try again", busy: flow.linking)
        }
        .buttonStyle(.firstRunPrimary)
        .disabled(!complete || flow.linking)
      }
      if mode == .code {
        Button("Paste a link instead") { flow.push(.paste) }.buttonStyle(.firstRunQuiet)
      }
    }
    .onAppear { focused = true }
  }

  private var codeField: some View {
    TextField("XXXX-XXXX-XXXX", text: Binding(get: { text }, set: { text = Self.format($0, previous: text) }))
      .font(.system(size: min(codeSize, 30), design: .monospaced))
      .tracking(1.9)
      .multilineTextAlignment(.center)
      .textInputAutocapitalization(.characters)
      .autocorrectionDisabled()
      .keyboardType(.asciiCapable)
      .textContentType(.oneTimeCode)
      .submitLabel(.go)
      .focused($focused)
      .onSubmit(submit)
      .onChange(of: normalized) { _, value in
        if flow.problem != nil { flow.problem = nil }
        if value.count == 12 { submit() }
      }
      .accessibilityLabel("Pairing code")
  }

  private var pasteField: some View {
    HStack(spacing: 8) {
      TextField("duskbot://pair?...", text: $text)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .keyboardType(.URL)
        .submitLabel(.go)
        .focused($focused)
        .onSubmit(submit)
        .accessibilityLabel("Phone link")
      PasteButton(payloadType: String.self) { strings in
        guard let first = strings.first else { return }
        text = first.trimmingCharacters(in: .whitespacesAndNewlines)
        submit()
      }
      .labelStyle(.iconOnly)
      .buttonBorderShape(.roundedRectangle(radius: 12))
      .tint(DuskColor.ink.opacity(0.06))
      .accessibilityLabel("Paste from clipboard")
    }
  }

  private func submit() {
    guard complete, !flow.linking else { return }
    focused = false
    Task {
      let input = mode == .code ? normalized : text.trimmingCharacters(in: .whitespacesAndNewlines)
      await flow.link(input)
      if flow.problem != nil { focused = true }
    }
  }

  /// Groups of four with a dash added as the next group starts; deleting a dash deletes the character before it.
  static func format(_ value: String, previous: String) -> String {
    var raw = value.uppercased().filter { $0.isLetter || $0.isNumber }
    let before = previous.uppercased().filter { $0.isLetter || $0.isNumber }
    if value.count < previous.count, previous.hasSuffix("-"), raw == before, !raw.isEmpty { raw.removeLast() }
    raw = String(raw.prefix(12))
    var out = ""
    for (index, char) in raw.enumerated() {
      if index > 0 && index % 4 == 0 { out.append("-") }
      out.append(char)
    }
    return out
  }
}
