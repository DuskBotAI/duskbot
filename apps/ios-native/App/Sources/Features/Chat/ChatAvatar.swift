import DuskKit
import SwiftUI

/// What the chat needs to draw a bot: its name, identity fill, mascot body and paint.
struct ChatBotLook: Equatable {
  var name: String
  var color: String
  var body: String?
  var faceColor: String?

  init(bot: WireBot?) {
    name = bot?.name ?? ""
    color = bot?.color ?? "chrome"
    body = bot?.raw["mascotBody"]?.stringValue
    faceColor = bot?.raw["mascotFaceColor"]?.stringValue
  }

  /// The user's bubble and send fill: the bot's colour, or near-black for silver and chrome.
  var fill: Color {
    color == "silver" || color == "chrome" ? DuskColor.userBubbleNeutral : DuskColor.identity(color)
  }

  var ink: Color { MascotInk.body(color) }
  var eyes: Color { MascotInk.eyes(faceColor: faceColor) }
}

/// The bot's mascot at rest, drawn crisp at `size` (the top bar's 24pt avatar).
struct ChatAvatar: View {
  let look: ChatBotLook
  var size: CGFloat = 24
  @Environment(\.displayScale) private var displayScale

  var body: some View {
    let sprite = MascotSprite.of(look.body)
    let drawn = MascotSprite.crispSize(Double(size) * sprite.fit.scale, grid: sprite.g, scale: Double(displayScale))
    let left = jsRound((Double(size) - drawn) / 2 + sprite.fit.x * Double(size))
    let top = jsRound((Double(size) - drawn) / 2 + sprite.fit.y * Double(size))
    let unit = CGFloat(drawn / Double(sprite.g))
    let (l, r) = sprite.eyes(MascotEye(k: .open), MascotEye(k: .open), 0, 0)
    Canvas { context, _ in
      context.translateBy(x: left, y: top)
      var bodyPath = Path()
      for layer in sprite.layers { Self.add(layer.rest, to: &bodyPath, unit: unit) }
      Self.add(sprite.base, to: &bodyPath, unit: unit)
      context.fill(bodyPath, with: .color(look.ink))
      var eyePath = Path()
      Self.add(l + r, to: &eyePath, unit: unit)
      context.fill(eyePath, with: .color(look.eyes))
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }

  private static func add(_ cells: [MascotCell], to path: inout Path, unit: CGFloat) {
    for cell in cells { path.addRect(CGRect(x: CGFloat(cell.x) * unit, y: CGFloat(cell.y) * unit, width: unit, height: unit)) }
  }
}

/// The message the next send answers, set by swipe to reply or the hold menu; the composer reads and clears it.
@MainActor
@Observable
final class ChatReplyState {
  var target: WireMessage?
}
