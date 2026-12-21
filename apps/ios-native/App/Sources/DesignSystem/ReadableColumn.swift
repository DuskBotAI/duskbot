import SwiftUI

extension DuskMetric {
  /// The widest a reading column grows: a wide screen (the iPhone Duo's inner screen) keeps a phone's line lengths,
  /// centred, instead of stretching every row across it. No iPhone screen reaches it.
  static let readableColumn: CGFloat = 560
}

extension View {
  /// Centres a scroll view's content in a column no wider than `DuskMetric.readableColumn`; the scroll view itself stays
  /// full width, so it scrolls from anywhere and its edge effects reach the screen's edges.
  func readableScrollColumn() -> some View { modifier(ReadableScrollColumn()) }

  /// Centres a bar's content in the reading column.
  func readableColumn() -> some View {
    frame(maxWidth: DuskMetric.readableColumn).frame(maxWidth: .infinity)
  }
}

private struct ReadableScrollColumn: ViewModifier {
  @State private var side: CGFloat = 0

  func body(content: Content) -> some View {
    content
      .safeAreaPadding(.horizontal, side)
      .onGeometryChange(for: CGFloat.self) { max(0, (($0.size.width - DuskMetric.readableColumn) / 2).rounded()) } action: { side = $0 }
  }
}
