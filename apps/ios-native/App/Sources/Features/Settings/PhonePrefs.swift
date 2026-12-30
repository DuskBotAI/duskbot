import SwiftUI
import UIKit

/// The in-app text size override (design-spec 1.2), stored as `dusk.mobile.textSize`. Each choice maps onto the Dynamic
/// Type step whose body size over 17 matches the web factor: small 15/17 = .88, large 19/17 = 1.12, larger 21/17 = 1.24.
enum TextSizeChoice: String, CaseIterable, Identifiable {
  case system, small, `default`, large, larger

  static let key = "dusk.mobile.textSize"

  var id: String { rawValue }

  var label: String {
    switch self {
    case .system: "Same as this phone"
    case .small: "Small"
    case .default: "Default"
    case .large: "Large"
    case .larger: "Larger"
    }
  }

  /// The Dynamic Type sizes the app may use: one step for a fixed choice, the phone's whole range otherwise.
  var range: ClosedRange<DynamicTypeSize> {
    fixed.map { $0 ... $0 } ?? DynamicTypeSize.xSmall ... DynamicTypeSize.accessibility5
  }

  var fixed: DynamicTypeSize? {
    switch self {
    case .system: nil
    case .small: .small
    case .default: .large
    case .large: .xLarge
    case .larger: .xxLarge
    }
  }
}

/// Light, dark or the phone's own, stored as `dusk.mobile.appearance`.
enum AppearanceChoice: String, CaseIterable, Identifiable {
  case system, light, dark

  static let key = "dusk.mobile.appearance"

  var id: String { rawValue }

  var label: String {
    switch self {
    case .system: "System"
    case .light: "Light"
    case .dark: "Dark"
    }
  }

  var style: UIUserInterfaceStyle {
    switch self {
    case .system: .unspecified
    case .light: .light
    case .dark: .dark
    }
  }

  /// Sets the choice on every window rather than through `preferredColorScheme`: a sheet that is open keeps the scheme
  /// it was given when the choice goes back to nil (iOS 26), and a window style reaches every sheet at once.
  @MainActor static func apply(_ rawValue: String) {
    let style = (AppearanceChoice(rawValue: rawValue) ?? .system).style
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      for window in scene.windows where window.overrideUserInterfaceStyle != style {
        window.overrideUserInterfaceStyle = style
      }
    }
  }
}

/// Applies the phone's text size and appearance choices. "Same as this phone" follows Dynamic Type across its whole
/// range, accessibility sizes included.
struct DuskPhonePrefs: ViewModifier {
  @AppStorage(TextSizeChoice.key) private var textSize = TextSizeChoice.system.rawValue
  @AppStorage(AppearanceChoice.key) private var appearance = AppearanceChoice.system.rawValue

  func body(content: Content) -> some View {
    content
      .dynamicTypeSize((TextSizeChoice(rawValue: textSize) ?? .system).range)
      .onAppear { AppearanceChoice.apply(appearance) }
      .onChange(of: appearance) { _, choice in AppearanceChoice.apply(choice) }
  }
}

extension View {
  func duskPhonePrefs() -> some View { modifier(DuskPhonePrefs()) }
}
