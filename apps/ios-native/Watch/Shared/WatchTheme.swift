import SwiftUI

/// The few tokens the watch uses, from docs/native-apps/design-spec.md section 1.1 (the watch is always dark).
nonisolated enum WatchColor {
  static let ink = Color(hex: 0xF5F5F5)
  static let inkSecondary = Color(hex: 0xF5F5F5).opacity(0.66)
  static let inkTertiary = Color(hex: 0xF5F5F5).opacity(0.54)
  static let hairline = Color(hex: 0xF5F5F5).opacity(0.22)
  static let card = Color(hex: 0x1F1F1F)
  static let danger = Color(hex: 0xFF6463)
  static let warning = Color(hex: 0xE28600)
  static let unread = Color(hex: 0x4D9BFF)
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

  /// A bot's mascot paint, the electric palette the phone uses (`MascotInk.body`), fixed in both modes.
  static func mascot(_ name: String?) -> Color {
    switch name?.lowercased() {
    case "blue": Color(hex: 0x286EF9)
    case "red": Color(hex: 0xEF3A3F)
    case "orange": Color(hex: 0xFB7C01)
    case "purple": Color(hex: 0x894EF0)
    case "cyan": Color(hex: 0x04A2ED)
    case "pink": Color(hex: 0xF12B93)
    case "yellow": Color(hex: 0xE5A915)
    case "teal": Color(hex: 0x26CB96)
    case "coral": Color(hex: 0xF75E51)
    case "brown": Color(hex: 0xA8672F)
    case "silver": Color(hex: 0xA3AAB3)
    case "chrome": Color(hex: 0xB3BAC4)
    default: Color(hex: 0x10A760)
    }
  }

  /// The mascot's eyes: its face colour, or cut out in the watch's black.
  static func mascotEyes(_ face: String?) -> Color {
    switch face {
    case "white": Color(hex: 0xFFFFFF)
    default: Color(hex: 0x000000)
    }
  }
}

/// The watch's one motion curve and its durations (the app's `cubic-bezier(0.22, 1, 0.36, 1)`).
nonisolated enum WatchMotion {
  static func ease(_ duration: Double) -> Animation { .timingCurve(0.22, 1, 0.36, 1, duration: duration) }
  static let quick = ease(0.16)
  static let state = ease(0.22)
  static let move = ease(0.42)
  /// Things the conversation moves (the dial shrinking to the corner): near critical, no visible overshoot.
  static let settle = Animation.interpolatingSpring(mass: 0.8, stiffness: 380, damping: 34)
}

extension Color {
  nonisolated init(hex: UInt32) {
    self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}
