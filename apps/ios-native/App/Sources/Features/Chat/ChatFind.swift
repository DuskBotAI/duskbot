import DuskKit
import SwiftUI

/// A message the chat should land on (a search hit, a find result, the pinned message) and the one ringed after landing.
@MainActor
@Observable
final class ChatFocus {
  /// Asked for; the chat loads it, scrolls it to the middle and rings it.
  var request: String?
  /// Ringed for a moment after landing.
  private(set) var ringedId: String?
  /// The message could not be opened.
  var failed = false
  /// The find bar is open.
  var finding = false

  @ObservationIgnored private var ringTask: Task<Void, Never>?

  static let ringFor: Duration = .milliseconds(1800)

  func ring(_ id: String) {
    ringTask?.cancel()
    withAnimation(.easeOut(duration: 0.2)) { ringedId = id }
    ringTask = Task {
      try? await Task.sleep(for: Self.ringFor)
      guard !Task.isCancelled else { return }
      withAnimation(.easeOut(duration: 0.32)) { ringedId = nil }
    }
  }
}

/// The ring a landed-on message wears for a moment.
struct FocusRing: ViewModifier {
  let messageId: String
  @Environment(ChatFocus.self) private var focus

  func body(content: Content) -> some View {
    content.overlay {
      RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius + 3, style: .continuous)
        .strokeBorder(DuskColor.accent.opacity(0.7), lineWidth: 2)
        .padding(-3)
        .opacity(focus.ringedId == messageId ? 1 : 0)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
  }
}

/// Find in this conversation: the place's search narrowed to the open thread, best match first, stepping lands on each.
struct ChatFindBar: View {
  @Environment(DuskSession.self) private var session
  @Environment(ChatFocus.self) private var focus
  @State private var query = ""
  @State private var hits: [SearchHit] = []
  @State private var index = 0
  @State private var searching = false
  @State private var failed = false
  @FocusState private var fieldFocused: Bool

  var body: some View {
    HStack(spacing: 4) {
      HStack(spacing: 8) {
        Image(systemName: "magnifyingglass")
          .font(.system(size: 14, weight: .medium))
          .foregroundStyle(DuskColor.inkTertiary)
        TextField("Find in this conversation", text: $query)
          .font(DuskFont.geist(16))
          .foregroundStyle(DuskColor.ink)
          .submitLabel(.search)
          .textInputAutocapitalization(.never)
          .focused($fieldFocused)
          .onSubmit { step(1) }
        if !query.trimmingCharacters(in: .whitespaces).isEmpty {
          Text(position)
            .font(DuskFont.geist(13, relativeTo: .footnote))
            .monospacedDigit()
            .foregroundStyle(failed ? DuskColor.danger : DuskColor.inkSecondary)
            .lineLimit(1)
            .fixedSize()
            .contentTransition(.numericText())
        }
      }
      .padding(.leading, 14)
      .padding(.trailing, 6)
      .frame(minHeight: 40)
      .frame(maxWidth: .infinity)
      .background(DuskColor.composer, in: .capsule)
      .overlay { Capsule().strokeBorder(DuskColor.edge, lineWidth: 0.5) }
      HStack(spacing: 0) {
        key("chevron.up", "Previous result") { step(-1) }
          .disabled(hits.count < 2)
        key("chevron.down", "Next result") { step(1) }
          .disabled(hits.count < 2)
        key("xmark", "Close find") { withAnimation(.easeOut(duration: 0.2)) { focus.finding = false } }
      }
      .frame(height: 40)
      .background(DuskColor.composer, in: .capsule)
      .overlay { Capsule().strokeBorder(DuskColor.edge, lineWidth: 0.5) }
    }
    .padding(.horizontal, DuskMetric.sideInset)
    .onAppear { fieldFocused = true }
    .task(id: query) { await find() }
  }

  private var position: String {
    if failed { return "Search didn't work. Try again." }
    if searching { return "Searching…" }
    return hits.isEmpty ? "No results" : "\(index + 1) of \(hits.count)"
  }

  private func key(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
    Button {
      Haptics.play(.light)
      action()
    } label: {
      Image(systemName: symbol)
        .font(.system(size: 15, weight: .semibold))
        .foregroundStyle(DuskColor.ink)
        .frame(width: 40, height: DuskMetric.touch)
        .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityLabel(label)
  }

  private func find() async {
    let trimmed = query.trimmingCharacters(in: .whitespaces)
    failed = false
    guard !trimmed.isEmpty, let threadId = session.chat.threadId else {
      hits = []
      index = 0
      searching = false
      return
    }
    searching = true
    try? await Task.sleep(for: .milliseconds(180))
    guard !Task.isCancelled else { return }
    do throws(DuskError) {
      guard let client = session.client else { throw .network(code: -1, description: "not connected") }
      let found = try await client.search(trimmed, limit: 100, threadId: threadId)
      guard !Task.isCancelled else { return }
      hits = found.filter { $0.threadId == threadId }
      index = 0
      searching = false
      if let first = hits.first { focus.request = first.messageId }
    } catch {
      guard !Task.isCancelled else { return }
      hits = []
      searching = false
      failed = true
    }
  }

  private func step(_ delta: Int) {
    guard !hits.isEmpty else { return }
    index = (index + delta + hits.count) % hits.count
    focus.request = hits[index].messageId
  }
}
