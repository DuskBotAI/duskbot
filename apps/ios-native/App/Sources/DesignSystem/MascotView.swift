import SwiftUI

/// Mascot paint per bot colour: the electric palette (src/lib/mascot.ts `MASCOT_INK`), fixed in both modes.
enum MascotInk {
  static func body(_ botColor: String?) -> Color {
    switch botColor?.lowercased() {
    case "blue": hex(0x286EF9)
    case "red": hex(0xEF3A3F)
    case "orange": hex(0xFB7C01)
    case "purple": hex(0x894EF0)
    case "cyan": hex(0x04A2ED)
    case "pink": hex(0xF12B93)
    case "yellow": hex(0xE5A915)
    case "teal": hex(0x26CB96)
    case "coral": hex(0xF75E51)
    case "brown": hex(0xA8672F)
    case "silver": hex(0xA3AAB3)
    case "chrome": hex(0xB3BAC4)
    default: hex(0x10A760)
    }
  }

  /// A bot's face colour; without one the eyes are cut out in the page colour.
  static func eyes(faceColor: String?) -> Color {
    switch faceColor {
    case "white": hex(0xFFFFFF)
    case "black": hex(0x000000)
    default: DuskColor.app
    }
  }

  private static func hex(_ v: UInt32) -> Color {
    Color(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
  }
}

/// The bot's own pixel mascot at work, small enough to sit before a word (GlanceMascot.tsx): its face does the acting.
/// The body breathes, the eyes dart to each new look, lids, ears and the face change at the moments a step plans, and
/// a new step changes the face behind a blink. Reduced motion holds the step's face still.
struct WorkingMascotView: View {
  private let bodyId: String?
  private let color: Color
  private let eyeColor: Color
  private let mood: WorkingMood
  private let size: CGFloat
  private let seed: String

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.displayScale) private var displayScale
  @Environment(\.scenePhase) private var scenePhase
  @State private var driver = GlanceDriver()
  @State private var visible = false

  init(body: String?, color: Color, eyes: Color, mood: WorkingMood, size: CGFloat = 24, seed: String) {
    bodyId = body
    self.color = color
    eyeColor = eyes
    self.mood = mood
    self.size = size
    self.seed = seed
  }

  var body: some View {
    Group {
      if reduceMotion {
        canvas(driver.still(body: bodyId, mood: mood))
      } else {
        TimelineView(.animation(minimumInterval: 1.0 / 60, paused: !visible || scenePhase == .background)) { context in
          canvas(driver.frame(at: context.date.timeIntervalSinceReferenceDate, body: bodyId, seed: seed, mood: mood))
        }
      }
    }
    .frame(width: size, height: size)
    .onAppear { visible = true }
    .onDisappear { visible = false }
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }

  private func canvas(_ frame: MascotFrame) -> some View {
    let pad = size
    let sprite = frame.sprite
    let drawn = MascotSprite.crispSize(Double(size) * sprite.fit.scale, grid: sprite.g, scale: Double(displayScale))
    let left = jsRound((Double(size) - drawn) / 2 + sprite.fit.x * Double(size))
    let top = jsRound((Double(size) - drawn) / 2 + sprite.fit.y * Double(size))
    let unit = drawn / Double(sprite.g)
    return Canvas { context, _ in
      var ctx = context
      ctx.translateBy(x: pad + left, y: pad + top)
      let d = CGFloat(drawn), u = CGFloat(unit)
      func about(_ sx: Double, _ sy: Double) {
        ctx.translateBy(x: d / 2, y: d)
        ctx.scaleBy(x: sx, y: sy)
        ctx.translateBy(x: -d / 2, y: -d)
      }
      about(1 + 0.025 * frame.sink, 1 - 0.04 * frame.sink)
      ctx.translateBy(x: 0, y: -frame.rise * u)
      about(frame.breath.0, frame.breath.1)
      var bodyPath = Path()
      for cells in frame.layers { add(cells, to: &bodyPath, unit: u) }
      add(frame.base, to: &bodyPath, unit: u)
      ctx.fill(bodyPath, with: .color(color))
      ctx.translateBy(x: frame.gaze.0 * u, y: frame.gaze.1 * u)
      var eyePath = Path()
      add(frame.eyes, to: &eyePath, unit: u)
      ctx.fill(eyePath, with: .color(eyeColor))
    }
    .frame(width: size + pad * 2, height: size + pad * 2)
  }

  private func add(_ cells: [MascotCell], to path: inout Path, unit: CGFloat) {
    var i = 0
    while i < cells.count {
      let start = cells[i]
      var end = i
      while end + 1 < cells.count, cells[end + 1].y == start.y, cells[end + 1].x == cells[end].x + 1 { end += 1 }
      path.addRect(CGRect(x: CGFloat(start.x) * unit, y: CGFloat(start.y) * unit, width: CGFloat(end - i + 1) * unit, height: unit))
      i = end + 1
    }
  }
}

/// One drawn moment of the mascot: cells in sprite pixels, moves in sprite pixels.
struct MascotFrame {
  var sprite: MascotSprite
  var base: [MascotCell]
  var layers: [[MascotCell]]
  var eyes: [MascotCell]
  var gaze: (Double, Double)
  var rise: Double
  var sink: Double
  var breath: (Double, Double)
}

/// A CSS transition: retargets from where it is now, eased on a cubic bezier.
private struct Tween {
  var from: Double
  var to: Double
  var start: Double = 0
  var duration: Double

  init(_ value: Double, duration: Double) {
    from = value
    to = value
    self.duration = duration
  }

  func value(_ t: Double, _ curve: UnitBezier) -> Double {
    guard duration > 0 else { return to }
    let p = min(1, max(0, (t - start) / duration))
    return from + (to - from) * curve.y(p)
  }

  mutating func retarget(_ target: Double, at t: Double, duration: Double, _ curve: UnitBezier) {
    guard target != to else { return }
    from = value(t, curve)
    to = target
    start = t
    self.duration = duration
  }
}

/// `cubic-bezier(x1, y1, x2, y2)` solved for y at a progress x.
private struct UnitBezier {
  let cx: Double, bx: Double, ax: Double, cy: Double, by: Double, ay: Double

  init(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) {
    cx = 3 * x1
    bx = 3 * (x2 - x1) - cx
    ax = 1 - cx - bx
    cy = 3 * y1
    by = 3 * (y2 - y1) - cy
    ay = 1 - cy - by
  }

  private func sx(_ t: Double) -> Double { ((ax * t + bx) * t + cx) * t }
  private func sy(_ t: Double) -> Double { ((ay * t + by) * t + cy) * t }
  private func dx(_ t: Double) -> Double { (3 * ax * t + 2 * bx) * t + cx }

  func y(_ x: Double) -> Double {
    var t = x
    for _ in 0..<8 {
      let e = sx(t) - x
      if abs(e) < 1e-6 { return sy(t) }
      let d = dx(t)
      if abs(d) < 1e-6 { break }
      t -= e / d
    }
    var lo = 0.0, hi = 1.0
    t = x
    while lo < hi {
      let v = sx(t)
      if abs(v - x) < 1e-6 { break }
      if x > v { lo = t } else { hi = t }
      t = (hi - lo) / 2 + lo
      if hi - lo < 1e-7 { break }
    }
    return sy(t)
  }

  static let out = UnitBezier(0.22, 1, 0.36, 1)
  static let inOut = UnitBezier(0.42, 0, 0.58, 1)
}

/// Runs one mascot's steps (the glance player) and the transitions the web draws with CSS.
final class GlanceDriver {
  private static let swapS = 0.19
  private static let earStepS = 0.035
  private static let breathS = 3.8

  private var sprite = MascotSprite.of(nil)
  private var seed = ""
  private var player: GlancePlayer?
  private var was: GlancePlayer?
  private var changedAt = -Double.infinity
  private var mood: WorkingMood?
  private var first = true
  private var appearedAt = 0.0
  private var breathOffset = 0.0
  private var gazeX = Tween(0, duration: 0.11)
  private var gazeY = Tween(0, duration: 0.11)
  private var rise = Tween(0, duration: 0.2)
  private var sink = Tween(0, duration: 0.5)
  private var ears: [Double?] = []
  private var lastEarStep = -Double.infinity
  private var eyeCache: (key: String, cells: [MascotCell])?

  func still(body: String?, mood: WorkingMood) -> MascotFrame {
    let sprite = MascotSprite.of(body)
    let s = GlanceState.still(mood)
    let (gx, gy) = look(s, sprite: sprite)
    let (aL, aR) = s.ears
    return MascotFrame(
      sprite: sprite, base: sprite.base,
      layers: sprite.layers.map { $0.at(target(side: $0.side, aL, aR)) },
      eyes: eyes(s, swapLid: 0, gx, gy, sprite: sprite), gaze: (Double(gx), Double(gy)), rise: s.rise, sink: s.sink, breath: (1, 1))
  }

  func frame(at t: Double, body: String?, seed: String, mood: WorkingMood) -> MascotFrame {
    let id = MascotBodies.resolve(body)
    if id != sprite.id || seed != self.seed || player == nil {
      reset(sprite: MascotSprite.of(id), seed: seed, mood: mood, at: t)
    } else if self.mood != mood, let current = player {
      was = current
      player = GlancePlayer(mood: mood, seed: seed, began: t)
      changedAt = t
      self.mood = mood
      first = false
    }
    guard let player else { return still(body: body, mood: mood) }
    if first { player.state.wake = Self.wakeLid(t - appearedAt) }
    player.advance(t)
    var state = player.state
    var swapLid = 0.0
    if let old = was {
      // until the middle of the glide the old face stays, then it changes behind a blink
      old.advance(t)
      let d = t - (changedAt + Self.swapS)
      let differs = old.state.kind != state.kind || abs(old.state.lidShut - state.lidShut) > 0.2
      if d < 0 {
        state.kind = old.state.kind
        state.lid = old.state.lid
        state.lidOver = old.state.lidOver
        state.gx = old.state.gx
        state.gy = old.state.gy
        state.holdX = old.state.holdX
        state.holdY = old.state.holdY
      }
      if differs && abs(d) < 0.09 { swapLid = 1 - abs(d) / 0.09 }
      if d >= 0.09 { was = nil }
    }
    return draw(state, swapLid: swapLid, at: t)
  }

  private func reset(sprite: MascotSprite, seed: String, mood: WorkingMood, at t: Double) {
    self.sprite = sprite
    self.seed = seed
    self.mood = mood
    player = GlancePlayer(mood: mood, seed: seed, began: t)
    // it opens its eyes as it arrives
    player?.state.wake = 1
    was = nil
    changedAt = -.infinity
    first = true
    appearedAt = t
    breathOffset = Double(GlanceRandom.hash(seed) % 3800) / 1000
    let s = player?.state ?? GlanceState()
    let (gx, gy) = look(s, sprite: sprite)
    gazeX = Tween(Double(gx), duration: 0.11)
    gazeY = Tween(Double(gy), duration: 0.11)
    rise = Tween(s.rise, duration: s.riseMs / 1000)
    sink = Tween(s.sink, duration: 0.5)
    ears = Array(repeating: nil, count: sprite.layers.count)
    lastEarStep = -.infinity
    eyeCache = nil
  }

  private static func wakeLid(_ elapsed: Double) -> Double {
    elapsed < 0.14 ? 1 : elapsed < 0.2 ? 0.67 : elapsed < 0.26 ? 0.33 : 0
  }

  private func look(_ s: GlanceState, sprite: MascotSprite) -> (Int, Int) {
    let (tx, ty) = s.gaze
    let kind: EyeKind = s.kind == .wide || s.kind == .big || s.kind == .happy ? s.kind : .open
    return sprite.clamp(kind, Int(tx), Int(ty))
  }

  private func target(side: Int, _ aL: Double, _ aR: Double) -> Double {
    side < 0 ? aL : side > 0 ? aR : (aR - aL) / 2
  }

  private func eyes(_ s: GlanceState, swapLid: Double, _ gx: Int, _ gy: Int, sprite: MascotSprite) -> [MascotCell] {
    let eye = MascotEye(k: s.kind, lid: max(s.lidShut, swapLid))
    let key = "\(sprite.id)|\(eye.k.rawValue)|\(eye.lid)|\(gx)|\(gy)"
    if let eyeCache, eyeCache.key == key { return eyeCache.cells }
    let (l, r) = sprite.eyes(eye, eye, gx, gy)
    let cells = (l + r).sorted { ($0.y, $0.x) < ($1.y, $1.x) }
    eyeCache = (key, cells)
    return cells
  }

  private func draw(_ s: GlanceState, swapLid: Double, at t: Double) -> MascotFrame {
    let (gx, gy) = look(s, sprite: sprite)
    gazeX.retarget(Double(gx), at: t, duration: 0.11, .out)
    gazeY.retarget(Double(gy), at: t, duration: 0.11, .out)
    rise.retarget(s.rise, at: t, duration: s.riseMs / 1000, .out)
    sink.retarget(s.sink, at: t, duration: 0.5, .out)

    // flicks come in small steps of their own; a change of resting angle glides there a step at a time
    let (aL, aR) = s.ears
    var stepped = false
    let canStep = t - lastEarStep >= Self.earStepS
    for (i, layer) in sprite.layers.enumerated() {
      let goal = target(side: layer.side, aL, aR)
      guard let now = ears[i] else { ears[i] = goal; continue }
      if abs(goal - now) > 6.5 {
        if canStep {
          ears[i] = now + (goal > now ? 3 : -3)
          stepped = true
        }
      } else {
        ears[i] = goal
      }
    }
    if stepped { lastEarStep = t }

    let phase = ((t + breathOffset).truncatingRemainder(dividingBy: Self.breathS)) / Self.breathS
    let seg = phase < 0.5 ? phase / 0.5 : (phase - 0.5) / 0.5
    let eased = UnitBezier.inOut.y(seg)
    let amount = phase < 0.5 ? eased : 1 - eased

    return MascotFrame(
      sprite: sprite, base: sprite.base,
      layers: zip(sprite.layers, ears).map { $0.at($1 ?? 0) },
      eyes: eyes(s, swapLid: swapLid, gx, gy, sprite: sprite),
      gaze: (gazeX.value(t, .out), gazeY.value(t, .out)),
      rise: rise.value(t, .out), sink: sink.value(t, .out),
      breath: (1 + (0.981 - 1) * amount, 1 + (1.032 - 1) * amount))
  }
}
