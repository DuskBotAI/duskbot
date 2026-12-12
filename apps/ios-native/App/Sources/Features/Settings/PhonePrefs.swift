import SwiftUI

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

  var scheme: ColorScheme? {
    switch self {
    case .system: nil
    case .light: .light
    case .dark: .dark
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
      .preferredColorScheme((AppearanceChoice(rawValue: appearance) ?? .system).scheme)
  }
}

extension View {
  func duskPhonePrefs() -> some View { modifier(DuskPhonePrefs()) }
}
