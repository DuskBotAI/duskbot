import SwiftUI

/// Holds the transcript's stack and adds room under the row a send pinned to the top, so that row can sit at the top of
/// the screen while the reply grows into the space below it. The pinned row's top reaches this layout as an alignment
/// guide through the stack, so the room is worked out in the same layout pass as the rows: a growing reply shrinks it by
/// exactly what it adds, and the column never changes height while the reply fits.
nonisolated struct ChatColumn: Layout {
  /// The height the pinned row and everything after it may fill before the column starts to grow.
  var room: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let stack = subviews.first else { return .zero }
    let size = stack.sizeThatFits(proposal)
    return CGSize(width: size.width, height: size.height + extra(stack, proposal: proposal, height: size.height))
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    subviews.first?.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(width: bounds.width, height: nil))
  }

  private func extra(_ stack: LayoutSubview, proposal: ProposedViewSize, height: CGFloat) -> CGFloat {
    let pinTop = stack.dimensions(in: proposal)[.chatPinTop]
    guard pinTop >= 0 else { return 0 }
    return max(0, room - (height - pinTop))
  }
}

nonisolated extension VerticalAlignment {
  private enum ChatPinTop: AlignmentID {
    /// No row is pinned.
    static func defaultValue(in context: ViewDimensions) -> CGFloat { -1 }
  }

  /// The top of the row a send pinned, measured in the transcript's stack.
  static let chatPinTop = VerticalAlignment(ChatPinTop.self)
}

/// A zero-height mark set just above the pinned row, so the row itself keeps its identity when the pin moves on.
struct ChatPinMark: View {
  var body: some View {
    Color.clear
      .frame(height: 0)
      .alignmentGuide(.chatPinTop) { $0[.top] }
      .accessibilityHidden(true)
  }
}

/// Where the reader stopped in each thread: the newest row they had on screen when they left while scrolled up. A chat
/// left at its end has no mark and opens at its end.
@MainActor
enum ChatReadMarks {
  private static let key = "dusk.chat.readMarks"
  private static var marks: [String: String] = UserDefaults.standard.dictionary(forKey: key) as? [String: String] ?? [:]

  static func mark(thread: String) -> String? { marks[thread] }

  static func set(_ rowId: String?, thread: String) {
    guard marks[thread] != rowId else { return }
    marks[thread] = rowId
    // keep the newest few hundred threads; the dictionary is small strings
    if marks.count > 300, let drop = marks.keys.first(where: { $0 != thread }) { marks[drop] = nil }
    UserDefaults.standard.set(marks, forKey: key)
  }

  /// Drops the marks of a forgotten place's threads.
  static func forget(threads: [String]) {
    let before = marks.count
    for thread in threads { marks[thread] = nil }
    if marks.count != before { UserDefaults.standard.set(marks, forKey: key) }
  }
}
