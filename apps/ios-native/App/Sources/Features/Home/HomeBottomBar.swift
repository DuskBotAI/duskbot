import SwiftUI

/// The search field at the bottom while searching (Search itself sits in the toolbar): glass, focused as it opens, and
/// the clear key closes it once the query is empty.
struct HomeBottomBar: View {
  @Bindable var search: HomeSearch
  @FocusState private var fieldFocused: Bool
  @State private var focusedOnce = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  var body: some View {
    field
      .foregroundStyle(DuskColor.ink)
      .surface(Capsule(), solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency), outline: contrast == .increased)
      .padding(.horizontal, DuskMetric.sideInset)
      .padding(.bottom, 6)
      .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 12)))
      .onAppear {
        guard !focusedOnce else { return }
        focusedOnce = true
        fieldFocused = true
      }
      // UIKit hands first responder back to the field when a pushed chat pops, before the bar has the keyboard inset,
      // so the field came back hidden under the keyboard (iOS 27.2).
      .onDisappear { fieldFocused = false }
  }

  private var field: some View {
    HStack(spacing: 8) {
      Image(systemName: "magnifyingglass")
        .font(.system(size: 16, weight: .medium))
        .foregroundStyle(DuskColor.inkTertiary)
      TextField("Search bots and messages", text: $search.query)
        .font(DuskFont.geist(DuskFont.bubbleSize))
        .focused($fieldFocused)
        .submitLabel(.search)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
      Button(action: search.query.isEmpty ? closeSearch : { search.query = "" }) {
        Image(systemName: "xmark.circle.fill")
          .font(.system(size: 18))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(width: 36, height: 44)
          .padding(.horizontal, 4)
          .contentShape(.rect)
          .padding(.horizontal, -4)
      }
      .buttonStyle(.plain)
      .accessibilityLabel(search.query.isEmpty ? "Cancel" : "Clear search")
    }
    .padding(.leading, 16)
    .padding(.trailing, 6)
    .frame(minHeight: 44)
    .dynamicTypeSize(...DynamicTypeSize.xxLarge)
  }

  private func closeSearch() {
    withAnimation(reduceMotion ? .easeOut(duration: 0.16) : DuskMotion.morph) { search.close() }
  }
}
