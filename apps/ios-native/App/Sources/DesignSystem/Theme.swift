import SwiftUI
import UIKit

/// Colour tokens from docs/native-apps/design-spec.md section 1.1.
enum DuskColor {
  static let app = dynamic(0xFDFDFD, 0x121212)
  static let card = dynamic(0xEFEFEF, 0x1F1F1F)
  static let composer = dynamic(0xFFFFFF, 0x1F1F1F)
  static let menu = dynamic(0xFFFFFF, 0x2A2A2D)
  static let sheetPage = dynamic(0xF2F2F2, 0x1D1D1D)
  static let botBubble = dynamic(0xEFEFEF, 0x1B1B1B)
  static let ink = dynamic(0x1C1C1C, 0xF5F5F5)
  static let inkSecondary = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.68, 0.66))
  static let inkTertiary = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.65, 0.54))
  static let hairline = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.24, 0.22))
  static let edge = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.08, 0.06))
  static let accent = dynamic(0x126FD4, 0x116DD2)
  static let accentText = dynamic(0x0B69CC, 0x4D9BFF)
  static let unread = dynamic(0x0B6DD3, 0x4D9BFF)
  static let success = dynamic(0x007A44, 0x00BA69)
  static let danger = dynamic(0xCD2834, 0xFF6463)
  static let warning = dynamic(0x9C5B00, 0xE28600)
  static let userBubbleNeutral = dynamic(0x1C1C1C, 0x3B3B3B)
  /// Text on a chromatic fill.
  static let onFill = dynamic(0xFFFFFF, 0xF5F5F5)

  /// A bot's identity colour as its bubble and send-button fill (`grokFill`).
  static func identity(_ name: String?) -> Color {
    switch name?.lowercased() {
    case "green", "emerald": dynamic(0x10A760, 0x03A35D)
    case "blue": dynamic(0x286EF9, 0x286EF9)
    case "red": dynamic(0xEF3A3F, 0xEF3A3F)
    case "orange", "tangerine": dynamic(0xEB7300, 0xE06E00)
    case "purple", "violet": dynamic(0x894EF0, 0x894EF0)
    case "cyan", "sky": dynamic(0x009DE7, 0x0096DD)
    case "pink": dynamic(0xF12B93, 0xF12B93)
    case "yellow", "sun": dynamic(0xC08C00, 0xB78500)
    case "teal", "mint": dynamic(0x00A97B, 0x00A175)
    case "coral": dynamic(0xF75E51, 0xF35B4E)
    case "brown": dynamic(0xA8672F, 0xA8672F)
    default: userBubbleNeutral
    }
  }

  // SwiftUI resolves colours on its async render thread (iOS 27), so the provider must not be main-actor isolated.
  nonisolated static func dynamic(_ light: UInt32, _ dark: UInt32, alpha: (Double, Double) = (1, 1)) -> Color {
    Color(UIColor { @Sendable traits in
      let isDark = traits.userInterfaceStyle == .dark
      var value = isDark ? alpha.1 : alpha.0
      // Increase Contrast: translucent ink moves most of the way to solid
      if traits.accessibilityContrast == .high, value < 1 { value += (1 - value) * 0.4 }
      return UIColor(hex: isDark ? dark : light, alpha: value)
    })
  }
}

extension UIColor {
  nonisolated convenience init(hex: UInt32, alpha: Double = 1) {
    self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255, alpha: alpha)
  }
}

/// Type roles from design-spec section 1.2. Geist when bundled, the system face otherwise.
enum DuskFont {
  static func geist(_ size: CGFloat, _ weight: Font.Weight = .regular, relativeTo style: Font.TextStyle = .body) -> Font {
    if UIFont(name: "Geist-Regular", size: size) != nil || UIFont(name: "Geist", size: size) != nil {
      return .custom("Geist", size: size, relativeTo: style).weight(weight)
    }
    // the system face scales with Dynamic Type only through a text style (a `.custom` fallback scales but drops bold),
    // so a size that is some style's default size takes that style
    if let match = ([style] + Self.styles).first(where: { Self.defaultSize($0) == size }) {
      return .system(match, weight: weight).leading(.standard)
    }
    return .system(size: size, weight: weight).leading(.standard)
  }

  private static let styles: [Font.TextStyle] = [.body, .subheadline, .footnote, .caption, .caption2, .callout, .title3, .title2, .title, .largeTitle]

  /// Default (Large) point sizes of the text styles.
  private static func defaultSize(_ style: Font.TextStyle) -> CGFloat {
    switch style {
    case .largeTitle: 34
    case .title: 28
    case .title2: 22
    case .title3: 20
    case .headline, .body: 17
    case .callout: 16
    case .subheadline: 15
    case .footnote: 13
    case .caption: 12
    case .caption2: 11
    default: 17
    }
  }
  static let bubble = geist(17)
  static let headline = geist(26, .semibold, relativeTo: .largeTitle)
  static let title = geist(17, .semibold, relativeTo: .headline)
  static let titlePill = geist(17, .medium, relativeTo: .headline)
  static let rowName = geist(17)
  static let rowPreview = geist(15, relativeTo: .subheadline)
  static let caption = geist(13, relativeTo: .footnote)
  static let pill = geist(13, .medium, relativeTo: .footnote)
  static let button = geist(17, .semibold)
  static let mono = Font.system(size: 13, design: .monospaced)
}

/// Radii and sizes from design-spec sections 1.3 and 1.4.
enum DuskMetric {
  static let bubbleRadius: CGFloat = 20
  static let composerHeight: CGFloat = 48
  static let rowMinHeight: CGFloat = 80
  static let avatar: CGFloat = 48
  static let sideInset: CGFloat = 16
  static let groupGap: CGFloat = 16
  static let inGroupGap: CGFloat = 4
  static let touch: CGFloat = 44
  static let sheetCorner: CGFloat = 28
  static let codeRadius: CGFloat = 14
}

/// Motion from design-spec section 3 (speed B: durations x1.4, softer curve).
enum DuskMotion {
  static let curveB = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28)
  /// Sent bubble: scale 0.9 to 1, rise 16pt from its bottom trailing corner.
  static let send = curveB
  static let snappy = Animation.spring(response: 0.35, dampingFraction: 0.86)
  static let soft = Animation.spring(response: 0.5, dampingFraction: 0.9)
  static let statusSwap = Animation.easeInOut(duration: 0.88)
}

/// Which navigation surfaces draw real Liquid Glass. Content never does.
enum GlassSurfaces {
  static var chatTopBar = true
  static var composer = true
  static var jumpButton = true
  static var homeBar = true
  static var statusPills = true
  static var viewers = true
}

/// Speed B pacing and the home list's motion, from design-spec section 3.1.
extension DuskMotion {
  /// `paced(ms) = ms * 1.4`.
  static func paced(_ seconds: Double) -> Double { seconds * 1.4 }
  /// `pacedSpring(k, c) = (k / 1.96, max(2 * sqrt(k / 1.96), c / 1.4 * 1.08))`.
  static func pacedSpring(stiffness: Double, damping: Double, mass: Double = 1) -> Animation {
    let k = stiffness / 1.96
    return .interpolatingSpring(mass: mass, stiffness: k, damping: max(2 * (k * mass).squareRoot(), damping / 1.4 * 1.08))
  }
  static let easeOutB = (0.25, 0.85, 0.3, 1.0)
  static func outB(_ seconds: Double) -> Animation {
    .timingCurve(easeOutB.0, easeOutB.1, easeOutB.2, easeOutB.3, duration: seconds)
  }
  /// spring settle k380 c34.
  static let settle = pacedSpring(stiffness: 380, damping: 34)
  /// feel.soft k400 c28: morphs and pills.
  static let morph = pacedSpring(stiffness: 400, damping: 28)
  /// feel.press: in over 110ms, released on k620 c30.
  static let pressIn = outB(paced(0.11))
  static let pressRelease = pacedSpring(stiffness: 620, damping: 30)
  /// Row highlight clears over 220ms.
  static let rowHighlightOut = Animation.easeOut(duration: 0.22)
  /// Folder chevron turns over 150ms.
  static let folderToggle = outB(paced(0.15))
  /// contentMove: rows changing place.
  static let contentMove = Animation.timingCurve(0.1992, 0.0106, 0.2792, 0.9103, duration: paced(0.25))
  /// The list fades up once when data first arrives (6pt, 280ms).
  static let listArrive = outB(0.28)
}

extension DuskColor {
  /// menu-active: a pressed or selected row's tonal ground.
  static let rowPressed = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.08, 0.08))
  /// ink 5%: tonal cards and fields.
  static let tonal = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.05, 0.06))
}
