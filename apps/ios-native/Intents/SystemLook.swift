import SwiftUI
import UIKit
import WidgetKit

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

  /// A mascot's paint, the same in both modes.
  static func mascotUIColor(_ name: String?) -> UIColor {
    let hex: UInt32 = switch name?.lowercased() {
    case "blue": 0x286EF9
    case "red": 0xEF3A3F
    case "orange": 0xFB7C01
    case "purple": 0x894EF0
    case "cyan": 0x04A2ED
    case "pink": 0xF12B93
    case "yellow": 0xE5A915
    case "teal": 0x26CB96
    case "coral": 0xF75E51
    case "brown": 0xA8672F
    case "silver": 0xA3AAB3
    case "chrome": 0xB3BAC4
    default: 0x10A760
    }
    return UIColor(hex6: hex)
  }

  /// The bot's picture for notifications, Spotlight, Siri and Shortcuts: its mascot on a pale disc, or its initial on
  /// its identity colour when its mascot isn't known.
  static func avatarPNG(initial: String, color: String, mascot: String?, face: String?, size: CGFloat = 96) -> Data? {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let rect = CGRect(x: 0, y: 0, width: size, height: size)
    let image = UIGraphicsImageRenderer(size: rect.size, format: format).image { context in
      let disc = UIBezierPath(ovalIn: rect)
      if let mascot {
        let ground = UIColor(hex6: 0xEFEFEF)
        ground.setFill()
        disc.fill()
        let side = (size * 0.68).rounded()
        let drawn = MascotStill(body: mascot, size: Double(side), scale: 1)
        let cg = context.cgContext
        cg.translateBy(x: (size - side) / 2, y: (size - side) / 2)
        cg.addPath(drawn.body.cgPath)
        cg.setFillColor(mascotUIColor(color).cgColor)
        cg.fillPath()
        cg.addPath(drawn.eyes.cgPath)
        cg.setFillColor((faceUIColor(face) ?? ground).cgColor)
        cg.fillPath()
      } else {
        identityUIColor(color).resolvedColor(with: UITraitCollection(userInterfaceStyle: .light)).setFill()
        disc.fill()
        let font = UIFont.systemFont(ofSize: size * 0.4, weight: .medium)
        let text = NSAttributedString(string: initial, attributes: [.font: font, .foregroundColor: UIColor.white])
        let box = text.size()
        text.draw(at: CGPoint(x: (size - box.width) / 2, y: (size - box.height) / 2))
      }
    }
    return image.pngData()
  }

  /// A bot's own face colour; nil when its eyes are cut out in the ground's colour.
  static func faceUIColor(_ face: String?) -> UIColor? {
    switch face {
    case "white": UIColor(hex6: 0xFFFFFF)
    case "black": UIColor(hex6: 0x000000)
    default: nil
    }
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

/// A mascot at rest as two paths, on whole pixels of `scale` inside a square of `size`.
nonisolated struct MascotStill {
  var body = Path()
  var eyes = Path()

  init(body id: String?, size: Double, scale: Double) {
    let sprite = MascotSprite.of(id)
    let drawn = MascotSprite.crispSize(size * sprite.fit.scale, grid: sprite.g, scale: scale)
    let left = jsRound((size - drawn) / 2 + sprite.fit.x * size), top = jsRound((size - drawn) / 2 + sprite.fit.y * size)
    let unit = drawn / Double(sprite.g)
    func add(_ cells: [MascotCell], to path: inout Path) {
      for cell in cells { path.addRect(CGRect(x: left + Double(cell.x) * unit, y: top + Double(cell.y) * unit, width: unit, height: unit)) }
    }
    for layer in sprite.layers { add(layer.rest, to: &body) }
    add(sprite.base, to: &body)
    let (l, r) = sprite.eyes(MascotEye(k: .open), MascotEye(k: .open), 0, 0)
    add(l + r, to: &eyes)
  }
}

/// A bot's face outside the app, as the home list draws it: its mascot, or its initial when its mascot isn't known.
struct SystemSwatch: View {
  let initial: String
  let color: String
  var mascot: String?
  var face: String?
  var size: CGFloat = 36
  @Environment(\.displayScale) private var displayScale
  @Environment(\.widgetRenderingMode) private var renderingMode

  var body: some View {
    Group {
      if let mascot {
        let still = MascotStill(body: mascot, size: Double(size), scale: Double(displayScale))
        let tinted = renderingMode != .fullColor
        Canvas { context, _ in
          context.fill(still.body, with: .color(Color(uiColor: SystemLook.mascotUIColor(color))))
          // a tinted widget paints every opaque pixel one colour, so the eyes are cut out of the body instead
          if tinted { context.blendMode = .destinationOut }
          let eyes = SystemLook.faceUIColor(face).map { Color(uiColor: $0) } ?? SystemLook.ground
          context.fill(still.eyes, with: .color(tinted ? .black : eyes))
        }
      } else {
        Circle()
          .fill(SystemLook.identity(color))
          .overlay {
            Text(initial)
              .font(.system(size: size * 0.4, weight: .medium))
              .foregroundStyle(SystemLook.onFill)
          }
      }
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
