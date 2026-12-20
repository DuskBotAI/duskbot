import SwiftUI
import WidgetKit

/// What a bot's face is doing on the wrist.
nonisolated enum WatchFace: Equatable, Sendable {
  case rest
  case listening
  case thinking
  case speaking
  case happy
  case sad
  case asleep

  var eyes: EyeKind {
    switch self {
    case .rest, .speaking, .thinking: .open
    case .listening: .wide
    case .happy: .happy
    case .sad: .sad
    case .asleep: .closed
    }
  }
}

/// A bot's own pixel mascot, drawn crisp at `size` in its paint. `gaze` moves the eyes a cell or two (thinking looks
/// up and away), `lid` closes them (a blink).
struct WatchMascot: View {
  let body_: String?
  let color: String?
  let faceColor: String?
  var face: WatchFace = .rest
  var size: CGFloat
  var gaze: (x: Int, y: Int) = (0, 0)
  var lid: Double = 0
  @Environment(\.displayScale) private var displayScale
  @Environment(\.widgetRenderingMode) private var renderingMode

  init(body: String?, color: String?, faceColor: String?, face: WatchFace = .rest, size: CGFloat, gaze: (x: Int, y: Int) = (0, 0), lid: Double = 0) {
    self.body_ = body
    self.color = color
    self.faceColor = faceColor
    self.face = face
    self.size = size
    self.gaze = gaze
    self.lid = lid
  }

  var body: some View {
    let sprite = MascotSprite.of(body_)
    let drawn = MascotSprite.crispSize(Double(size) * sprite.fit.scale, grid: sprite.g, scale: Double(displayScale))
    let left = jsRound((Double(size) - drawn) / 2 + sprite.fit.x * Double(size))
    let top = jsRound((Double(size) - drawn) / 2 + sprite.fit.y * Double(size))
    let unit = CGFloat(drawn / Double(sprite.g))
    let eye = MascotEye(k: face.eyes, lid: face.eyes == .open || face.eyes == .wide ? lid : 0)
    let (l, r) = sprite.eyes(eye, eye, gaze.x, gaze.y)
    let ink = WatchColor.mascot(color)
    let eyes = WatchColor.mascotEyes(faceColor)
    let tinted = renderingMode != .fullColor
    Canvas { context, _ in
      context.translateBy(x: left, y: top)
      var bodyPath = Path()
      for layer in sprite.layers { Self.add(layer.rest, to: &bodyPath, unit: unit) }
      Self.add(sprite.base, to: &bodyPath, unit: unit)
      context.fill(bodyPath, with: .color(ink))
      var eyePath = Path()
      Self.add(l + r, to: &eyePath, unit: unit)
      // a tinted face paints every opaque pixel one colour, so the eyes are cut out of the body instead
      if tinted { context.blendMode = .destinationOut }
      context.fill(eyePath, with: .color(tinted ? .black : eyes))
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }

  private static func add(_ cells: [MascotCell], to path: inout Path, unit: CGFloat) {
    for cell in cells { path.addRect(CGRect(x: CGFloat(cell.x) * unit, y: CGFloat(cell.y) * unit, width: unit, height: unit)) }
  }
}
