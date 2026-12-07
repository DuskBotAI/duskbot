import SwiftUI

/// The few tokens the watch uses, from docs/native-apps/design-spec.md section 1.1 (the watch is always dark).
enum WatchColor {
  static let ink = Color(hex: 0xF5F5F5)
  static let inkSecondary = Color(hex: 0xF5F5F5).opacity(0.66)
  static let inkTertiary = Color(hex: 0xF5F5F5).opacity(0.54)
  static let danger = Color(hex: 0xFF6463)
  /// Text on a chromatic fill.
  static let onFill = Color(hex: 0xF5F5F5)

  /// A bot's identity colour, dark variant (`grokFill`).
  static func identity(_ name: String?) -> Color {
    switch name?.lowercased() {
    case "green", "emerald": Color(hex: 0x03A35D)
    case "blue": Color(hex: 0x286EF9)
    case "red": Color(hex: 0xEF3A3F)
    case "orange", "tangerine": Color(hex: 0xE06E00)
    case "purple", "violet": Color(hex: 0x894EF0)
    case "cyan", "sky": Color(hex: 0x0096DD)
    case "pink": Color(hex: 0xF12B93)
    case "yellow", "sun": Color(hex: 0xB78500)
    case "teal", "mint": Color(hex: 0x00A175)
    case "coral": Color(hex: 0xF35B4E)
    case "brown": Color(hex: 0xA8672F)
    default: Color(hex: 0x3B3B3B)
    }
  }
}

extension Color {
  init(hex: UInt32) {
    self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}
