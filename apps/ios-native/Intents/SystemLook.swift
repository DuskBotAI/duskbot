import SwiftUI
import UIKit

/// The app's tonal colours and bot identity fills for surfaces outside the app (widgets, Live Activities, the share
/// sheet, Spotlight thumbnails), which cannot read the app's design system. Values match design-spec section 1.1.
nonisolated enum SystemLook {
  static let ground = dynamic(0xFDFDFD, 0x121212)
  static let card = dynamic(0xEFEFEF, 0x1F1F1F)
  static let ink = dynamic(0x1C1C1C, 0xF5F5F5)
  static let inkSecondary = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.68, 0.66))
  static let inkTertiary = dynamic(0x1C1C1C, 0xF5F5F5, alpha: (0.65, 0.54))
  /// End-call fill; white on it holds 4.5:1 in both themes.
  static let dangerFill = Color(uiColor: UIColor(hex6: 0xCD2834))
  static let onFill = Color(uiColor: UIColor(hex6: 0xFFFFFF))

  /// A bot's identity colour, as its chat paints the send button; silver and chrome sit on near-black.
  static func identity(_ name: String?) -> Color { Color(uiColor: identityUIColor(name)) }

  static func identityUIColor(_ name: String?) -> UIColor {
    switch name?.lowercased() {
    case "green", "emerald": pair(0x10A760, 0x03A35D)
    case "blue": pair(0x286EF9, 0x286EF9)
    case "red": pair(0xEF3A3F, 0xEF3A3F)
    case "orange", "tangerine": pair(0xEB7300, 0xE06E00)
    case "purple", "violet": pair(0x894EF0, 0x894EF0)
    case "cyan", "sky": pair(0x009DE7, 0x0096DD)
    case "pink": pair(0xF12B93, 0xF12B93)
    case "yellow", "sun": pair(0xC08C00, 0xB78500)
    case "teal", "mint": pair(0x00A97B, 0x00A175)
    case "coral": pair(0xF75E51, 0xF35B4E)
    case "brown": pair(0xA8672F, 0xA8672F)
    default: pair(0x1C1C1C, 0x3B3B3B)
    }
  }

  /// The bot's swatch (identity fill, white initial) as a PNG, for Spotlight, Siri and Shortcuts.
  static func swatchPNG(initial: String, color: String, size: CGFloat = 96) -> Data? {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let rect = CGRect(x: 0, y: 0, width: size, height: size)
    let image = UIGraphicsImageRenderer(size: rect.size, format: format).image { _ in
      identityUIColor(color).resolvedColor(with: UITraitCollection(userInterfaceStyle: .light)).setFill()
      UIBezierPath(ovalIn: rect).fill()
      let font = UIFont.systemFont(ofSize: size * 0.4, weight: .medium)
      let text = NSAttributedString(string: initial, attributes: [.font: font, .foregroundColor: UIColor.white])
      let box = text.size()
      text.draw(at: CGPoint(x: (size - box.width) / 2, y: (size - box.height) / 2))
    }
    return image.pngData()
  }

  private static func pair(_ light: UInt32, _ dark: UInt32) -> UIColor {
    UIColor { @Sendable traits in UIColor(hex6: traits.userInterfaceStyle == .dark ? dark : light) }
  }

  private static func dynamic(_ light: UInt32, _ dark: UInt32, alpha: (Double, Double) = (1, 1)) -> Color {
    Color(uiColor: UIColor { @Sendable traits in
      let isDark = traits.userInterfaceStyle == .dark
      return UIColor(hex6: isDark ? dark : light, alpha: isDark ? alpha.1 : alpha.0)
    })
  }
}

/// A bot's identity circle with its initial, the home list's swatch.
struct SystemSwatch: View {
  let initial: String
  let color: String
  var size: CGFloat = 36

  var body: some View {
    Circle()
      .fill(SystemLook.identity(color))
      .overlay {
        Text(initial)
          .font(.system(size: size * 0.4, weight: .medium))
          .foregroundStyle(SystemLook.onFill)
      }
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

extension UIColor {
  nonisolated convenience init(hex6 hex: UInt32, alpha: Double = 1) {
    self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255, alpha: alpha)
  }
}
