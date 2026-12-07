import DuskKit
import SwiftUI

/// The pill in the middle of home's bar: which place this phone is showing, with its cloud or computer icon, and a menu
/// to switch to another saved place or link one more.
struct PlaceSwitcher: View {
  @Environment(DuskSession.self) private var session
  @State private var linking = false

  var body: some View {
    Menu {
      if session.places.count > 1 {
        Section {
          ForEach(session.places) { place in
            Button {
              Haptics.play(.selection)
              Task { await session.switchPlace(place.id) }
            } label: {
              Label(place.label, systemImage: Self.icon(place, cloudPower: nil))
              if place.id == session.place?.id { Text("Open now") }
            }
            .disabled(place.id == session.place?.id)
          }
        }
      }
      Button("Link another computer", systemImage: "plus") { linking = true }
    } label: {
      HStack(spacing: 6) {
        Image(systemName: Self.icon(session.place, cloudPower: session.cloudPower))
          .font(.system(size: 14, weight: .medium))
        Text(session.place?.label ?? "dusk bot")
          .font(DuskFont.titlePill)
          .lineLimit(1)
        Image(systemName: "chevron.down")
          .font(.system(size: 11, weight: .semibold))
          .foregroundStyle(DuskColor.inkTertiary)
      }
      .foregroundStyle(DuskColor.ink)
      .padding(.horizontal, 6)
      .frame(minHeight: DuskMetric.touch)
      .contentShape(.rect)
    }
    .accessibilityLabel("Place: \(session.place?.label ?? "none")")
    .accessibilityHint("Switch to another computer or cloud")
    .sheet(isPresented: $linking) { OnboardingView() }
  }

  /// The cloud icon for a dusk cloud, the laptop for a computer.
  static func icon(_ place: PlaceRecord?, cloudPower: String?) -> String {
    guard let place else { return "laptopcomputer" }
    let looksCloud = cloudPower != nil || place.environmentId.localizedCaseInsensitiveContains("cloud") || place.label.localizedCaseInsensitiveContains("cloud")
    return looksCloud ? "cloud" : "laptopcomputer"
  }
}
