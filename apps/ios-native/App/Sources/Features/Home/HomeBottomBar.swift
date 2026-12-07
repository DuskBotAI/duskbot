import SwiftUI

/// Two glass discs at the bottom corners: Search, which opens into the search field, and New chat, which never hides.
struct HomeBottomBar: View {
  @Bindable var search: HomeSearch
  var zoom: Namespace.ID?
  let newChat: () -> Void
  @FocusState private var fieldFocused: Bool
  @Namespace private var glass
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    GlassEffectContainer(spacing: 12) {
      HStack(spacing: 12) {
        if search.isActive {
          field
            .glassEffect(.regular.interactive(), in: .capsule)
            .glassEffectID("search", in: glass)
        } else {
          Button(action: openSearch) {
            Image(systemName: "magnifyingglass")
              .font(.system(size: 19, weight: .medium))
              .frame(width: 48, height: 48)
              .contentShape(.circle)
          }
          .buttonStyle(.plain)
          .glassEffect(.regular.interactive(), in: .circle)
          .glassEffectID("search", in: glass)
          .accessibilityLabel("Search")
          Spacer(minLength: 0)
        }
        Button(action: newChat) {
          Image(systemName: "square.and.pencil")
            .font(.system(size: 19, weight: .medium))
            .offset(x: 1, y: -1)
            .frame(width: 48, height: 48)
            .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .circle)
        .glassEffectID("new", in: glass)
        .sheetZoomSource("newChat", in: zoom)
        .accessibilityLabel("New chat")
      }
      .foregroundStyle(DuskColor.ink)
    }
    .padding(.horizontal, DuskMetric.sideInset)
    .padding(.bottom, 6)
    .onChange(of: search.isActive) { _, active in
      fieldFocused = active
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
        .font(DuskFont.geist(17))
        .focused($fieldFocused)
        .submitLabel(.search)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
      Button(action: search.query.isEmpty ? closeSearch : { search.query = "" }) {
        Image(systemName: "xmark.circle.fill")
          .font(.system(size: 18))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(width: 36, height: 44)
          .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityLabel(search.query.isEmpty ? "Cancel" : "Clear search")
    }
    .padding(.leading, 16)
    .padding(.trailing, 6)
    .frame(height: 48)
  }

  private func openSearch() {
    Haptics.play(.light)
    withAnimation(reduceMotion ? .easeOut(duration: 0.16) : DuskMotion.morph) { search.open() }
  }

  private func closeSearch() {
    withAnimation(reduceMotion ? .easeOut(duration: 0.16) : DuskMotion.morph) { search.close() }
  }
}
