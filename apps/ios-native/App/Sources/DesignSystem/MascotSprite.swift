import Foundation

/// The twenty pixel bodies (shared/pixel-bodies.ts) and the still sprite the chat's working mascot draws from them: a
/// port of the still path of src/pixel/core.ts and of src/pixel/sprite-layers.ts. Cells are whole sprite pixels in
/// the body box's own units (the G by G box, origin top left; parts may sit outside it).
nonisolated enum MascotBodies {
  struct Eyes: Sendable { var w: Double; var h: Double; var gap: Double; var y: Double }

  enum Shape: Sendable { case c, e, s, r, l, p }

  struct PartOptions: Sendable {
    var cut = false
    var mir = false
    var piv: (Double, Double)?
    var q: String?
    var g: String?
    var z: Double = 0
  }

  struct PartDef: Sendable {
    var shape: Shape
    var args: [Double]
    var o = PartOptions()
  }

  struct BodyDef: Sendable {
    var n: Int = 16
    var float = false
    var eyes: Eyes
    var parts: [PartDef]
  }

  static func part(_ shape: Shape, _ args: Double..., cut: Bool = false, mir: Bool = false, piv: (Double, Double)? = nil, q: String? = nil, g: String? = nil) -> PartDef {
    PartDef(shape: shape, args: args, o: PartOptions(cut: cut, mir: mir, piv: piv, q: q, g: g))
  }

  /// Picker order: kit, the brand's own, first.
  static let ids = ["kit", "pip", "hop", "bruin", "boo", "mochi", "loaf", "cheep", "ribbit", "goo", "puff", "sprout", "drip", "hearty", "starry", "hoot", "boxo", "egg", "wisp", "tofu"]

  static let defs: [String: BodyDef] = [
    "kit": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 4, y: 9), parts: [
      part(.s, 8, 10.8, 6.8, 5.3, 3),
      part(.p, 1.8, 8, 2.6, 1.4, 6.8, 6, mir: true, piv: (4.4, 7), q: "twitch"),
    ]),
    "pip": BodyDef(eyes: Eyes(w: 2, h: 4, gap: 4, y: 7), parts: [part(.e, 8, 10, 6.6, 6)]),
    "hop": BodyDef(n: 20, eyes: Eyes(w: 2, h: 4, gap: 4, y: 12.4), parts: [
      part(.e, 10, 14.6, 7.6, 5.4),
      part(.l, 7.2, 10, 6.4, 2, 3, mir: true, piv: (7.2, 10), q: "sway"),
    ]),
    "bruin": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 4, y: 8.6), parts: [
      part(.c, 8, 10, 6.3), part(.c, 3, 4.8, 2.4, mir: true, piv: (3.4, 6.4), q: "twitch"),
    ]),
    "boo": BodyDef(float: true, eyes: Eyes(w: 2, h: 4, gap: 3, y: 5.4), parts: [
      part(.c, 8, 7.5, 6), part(.r, 2, 7.5, 14, 15, 0),
      part(.c, 4.7, 15.6, 1.6, cut: true), part(.c, 8, 15.6, 1.6, cut: true), part(.c, 11.3, 15.6, 1.6, cut: true),
    ]),
    "mochi": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 6, y: 10), parts: [part(.s, 8, 12.2, 7.6, 4.3, 2.4)]),
    "loaf": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 5, y: 9), parts: [part(.r, 1.5, 6, 14.5, 16, 4.5)]),
    "cheep": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 3, y: 8), parts: [
      part(.c, 8, 10, 6),
      part(.l, 8, 4.6, 6, 1.2, 1.2, piv: (8, 4.6), q: "sway", g: "tuft"),
      part(.l, 8, 4.6, 10.4, 1.6, 1.2, piv: (8, 4.6), g: "tuft"),
    ]),
    "ribbit": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 5, y: 6.6), parts: [part(.s, 8, 12, 7.6, 4, 2.4), part(.c, 4.4, 7.6, 3.4, mir: true)]),
    "goo": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 3, y: 8.8), parts: [part(.e, 8, 13, 7.6, 3.2), part(.e, 8, 10, 5, 5.6)]),
    "puff": BodyDef(float: true, eyes: Eyes(w: 2, h: 3, gap: 3, y: 9), parts: [
      part(.c, 4.8, 11.2, 3.5), part(.c, 8.6, 8.6, 4.6), part(.c, 12, 11.6, 3.2), part(.r, 1.4, 11, 14.9, 15, 2.4),
    ]),
    "sprout": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 3, y: 9.4), parts: [
      part(.e, 8, 11, 6.6, 5),
      part(.l, 8, 6.4, 8, 3.8, 1.2, piv: (8, 6.2), q: "sway", g: "leaf"),
      part(.e, 10.6, 3.2, 2.5, 1.4, piv: (8, 6.2), g: "leaf"),
    ]),
    "drip": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 2, y: 9.6), parts: [part(.c, 8, 11.2, 4.9), part(.p, 8, 1.4, 3.6, 9.4, 12.4, 9.4)]),
    "hearty": BodyDef(eyes: Eyes(w: 1, h: 3, gap: 3, y: 6.4), parts: [
      part(.c, 5.2, 7, 3.8), part(.c, 10.8, 7, 3.8), part(.p, 1.5, 8.2, 14.5, 8.2, 8, 15.6),
    ]),
    "starry": BodyDef(n: 20, eyes: Eyes(w: 1, h: 3, gap: 2, y: 9.2), parts: [
      part(.p, 10, 1, 12.6, 7.3, 19.4, 7.6, 14.1, 12, 15.9, 19, 10, 15.2, 4.1, 19, 5.9, 12, 0.6, 7.6, 7.4, 7.3), part(.c, 10, 11, 4.6),
    ]),
    "hoot": BodyDef(eyes: Eyes(w: 2, h: 4, gap: 3, y: 6.4), parts: [
      part(.s, 8, 9.6, 6.2, 6.4, 2.6),
      part(.p, 2.4, 5, 3.2, 1, 6.2, 3.8, mir: true, piv: (4.2, 4.5), q: "twitch"),
    ]),
    "boxo": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 4, y: 7.6), parts: [
      part(.r, 2, 4.4, 14, 16, 1.2),
      part(.l, 8, 4.5, 8, 2.4, 1, piv: (8, 4.5), q: "bob", g: "ant"),
      part(.c, 8, 2, 2, piv: (8, 4.5), g: "ant"),
    ]),
    "egg": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 2, y: 8.4), parts: [part(.e, 8, 9.6, 5.2, 6.4)]),
    "wisp": BodyDef(float: true, eyes: Eyes(w: 1, h: 3, gap: 2, y: 9.4), parts: [
      part(.c, 8, 11, 4.8), part(.p, 8.6, 1, 3.4, 9.4, 12.6, 9.4, piv: (8, 10), q: "sway"),
    ]),
    "tofu": BodyDef(eyes: Eyes(w: 2, h: 3, gap: 4, y: 9), parts: [part(.r, 2, 4, 14, 16, 2.2)]),
  ]

  /// Body ids older versions saved (shared/body-migration.ts) and the Halloween costumes, as the body each draws as.
  static let migration: [String: String] = [
    "circle": "pip", "squircle": "loaf", "pill": "mochi", "hex": "boxo", "star": "starry", "heart": "hearty", "drop": "drip",
    "moon": "wisp", "cloud": "puff", "pixel": "tofu", "cursor": "kit", "blob": "pip", "capsule": "mochi", "shield": "boxo",
    "hexagon": "boxo", "diamond": "starry", "tablet": "tofu", "flower": "sprout", "sparkle": "starry", "wedge": "wisp",
    "fruit": "cheep", "clover": "puff", "square": "loaf", "teardrop": "drip", "pebble": "egg", "bean": "mochi",
    "cylinder": "tofu", "gem": "boxo", "crystal": "starry", "dome": "bruin", "arch": "boo", "leaf": "sprout",
    "house": "boxo", "crescent": "wisp",
    "pumpkin": "pip", "ghost": "boo", "witch": "drip", "bat": "wisp", "cat": "kit", "skull": "egg", "monster": "ribbit",
    "mummy": "tofu", "vampire": "hoot", "spider": "bruin",
  ]

  /// The body a stored id draws as; unknown and missing ids wear kit.
  static func resolve(_ id: String?) -> String {
    guard let id else { return "kit" }
    if defs[id] != nil { return id }
    return migration[id] ?? "kit"
  }
}

/// `Math.round`: halves go up, toward positive infinity.
nonisolated func jsRound(_ v: Double) -> Double {
  let down = v.rounded(.down)
  return v - down >= 0.5 ? down + 1 : down
}

nonisolated enum EyeKind: String, Sendable, CaseIterable {
  case open, wide, big, happy, sad, closed, x
}

/// One eye: its shape, how far the top lid is down (0 open, 1 shut) and the bottom lid up.
nonisolated struct MascotEye: Sendable, Equatable {
  var k: EyeKind
  var lid: Double = 0
  var lidB: Double = 0
}

nonisolated struct MascotCell: Hashable, Sendable {
  var x: Int
  var y: Int
}

/// A body's still sprite split into the parts that move apart (sprite-layers.ts).
nonisolated final class MascotSprite: @unchecked Sendable {
  struct Layer {
    /// -1 left, 0 middle, 1 right
    let side: Int
    fileprivate let parts: [Part]
    fileprivate let pivot: (Double, Double)
    fileprivate let w: Int, h: Int, px: Int, pt: Int
    let rest: [MascotCell]
    private let lock = NSLock()
    private let turned = Turned()

    fileprivate init(side: Int, parts: [Part], pivot: (Double, Double), w: Int, h: Int, px: Int, pt: Int, rest: [MascotCell]) {
      self.side = side
      self.parts = parts
      self.pivot = pivot
      self.w = w
      self.h = h
      self.px = px
      self.pt = pt
      self.rest = rest
    }

    /// The part turned `degrees` about its pivot, redrawn on the body's own pixel grid in 3 degree steps.
    func at(_ degrees: Double) -> [MascotCell] {
      let q = jsRound(degrees / 3) * 3
      if q == 0 { return rest }
      lock.lock()
      defer { lock.unlock() }
      if let seen = turned.cells[q] { return seen }
      let a = (-q * Double.pi) / 180, cs = cos(a), sn = sin(a)
      var out: [MascotCell] = []
      for gy in 0..<h {
        for gx in 0..<w {
          let x = Double(gx - px) + 0.5 - pivot.0, y = Double(gy - pt) + 0.5 - pivot.1
          let sx = pivot.0 + x * cs - y * sn, sy = pivot.1 + x * sn + y * cs
          if parts.contains(where: { !$0.cut && $0.test(sx, sy, 1) }) { out.append(MascotCell(x: gx - px, y: gy - pt)) }
        }
      }
      turned.cells[q] = out
      return out
    }

    private final class Turned { var cells: [Double: [MascotCell]] = [:] }
  }

  struct Fit: Sendable { var scale: Double; var x: Double; var y: Double }

  let id: String
  let g: Int
  let base: [MascotCell]
  let layers: [Layer]
  let fit: Fit
  /// The still frame's own paint (0 empty, 1 body, 2 eye) in its padded grid, for checks.
  let paint: [UInt8]
  let paintW: Int, paintH: Int, px: Int, pt: Int

  private let left: Box, right: Box
  private let sum: Int
  private let baseSet: Set<Int>
  private let lock = NSLock()
  private var rows: [EyeKind: [(dy: Int, x0: Int, x1: Int)]] = [:]

  private struct Box { var x: Int; var y: Int; var w: Int; var h: Int }

  nonisolated(unsafe) private static var known: [String: MascotSprite] = [:]
  private static let knownLock = NSLock()

  /// The sprite of a stored body id, built once per body.
  static func of(_ body: String?) -> MascotSprite {
    let id = MascotBodies.resolve(body)
    knownLock.lock()
    defer { knownLock.unlock() }
    if let hit = known[id] { return hit }
    let sprite = MascotSprite(id: id)
    known[id] = sprite
    return sprite
  }

  private init(id: String) {
    self.id = id
    let def = MascotDef.of(id)
    let frame = StillFrame(def: def)
    let W = frame.w, H = frame.h, px = frame.px, pt = frame.pt, G = def.n
    g = G
    paint = frame.paint
    paintW = W
    paintH = H
    self.px = px
    self.pt = pt

    var base = Set<Int>()
    var groupOrder: [Int] = []
    var groups: [Int: [Int]] = [:]
    var eyeCells: [Int] = []
    for gy in 0..<H {
      for gx in 0..<W {
        let i = gy * W + gx, v = frame.paint[i]
        if v == 0 { continue }
        if v == StillFrame.eye { eyeCells.append(i) }
        let x = Double(gx - px) + 0.5, y = Double(gy - pt) + 0.5
        var inBase = false, group = -1
        for part in def.parts {
          if !part.test(x, y, 1) { continue }
          if part.g < 0 { inBase = !part.cut } else if !part.cut { group = part.g }
        }
        if inBase || group < 0 {
          base.insert(i)
        } else {
          if groups[group] == nil { groups[group] = []; groupOrder.append(group) }
          groups[group]!.append(i)
        }
      }
    }
    func cells(_ indices: [Int]) -> [MascotCell] {
      indices.sorted().map { MascotCell(x: $0 % W - px, y: $0 / W - pt) }
    }
    self.base = cells(Array(base))
    baseSet = base
    let half = Double(G) / 2
    layers = groupOrder.map { group in
      let parts = def.parts.filter { $0.g == group }
      let pivot = parts.first(where: { $0.piv != nil })?.piv ?? (half, half)
      let mirrored = parts.contains { $0.m == -1 }
      let side = mirrored ? 1 : pivot.0 < half - 0.5 ? -1 : pivot.0 > half + 0.5 ? 1 : 0
      return Layer(side: side, parts: parts, pivot: pivot, w: W, h: H, px: px, pt: pt, rest: cells(groups[group]!))
    }

    let xs = eyeCells.map { $0 % W }
    let mid = eyeCells.isEmpty ? Double(W) / 2 : Double(xs.min()! + xs.max()!) / 2
    func boxOf(_ cells: [Int]) -> Box {
      if cells.isEmpty { return Box(x: G / 2 - 1, y: G / 2, w: 1, h: 1) }
      let xs = cells.map { $0 % W - px }, ys = cells.map { $0 / W - pt }
      let x = xs.min()!, y = ys.min()!
      return Box(x: x, y: y, w: xs.max()! - x + 1, h: ys.max()! - y + 1)
    }
    left = boxOf(eyeCells.filter { Double($0 % W) < mid })
    right = boxOf(eyeCells.filter { Double($0 % W) > mid })
    sum = left.x + right.x + right.w - 1
    fit = Self.fitOf(frame: frame, g: G)
  }

  private func solid(_ x: Int, _ y: Int) -> Bool {
    let gx = x + px, gy = y + pt
    if gx < 0 || gy < 0 || gx >= paintW || gy >= paintH { return false }
    let i = gy * paintW + gx, v = paint[i]
    return (v == StillFrame.body || v == StillFrame.eye) && baseSet.contains(i)
  }

  private func inner(_ x: Int, _ y: Int) -> Bool {
    for j in -1...1 { for i in -1...1 where !solid(x + i, y + j) { return false } }
    return true
  }

  private func shape(_ b: Box, _ e: MascotEye) -> [MascotCell] {
    var p: [MascotCell] = []
    func box(_ bx: Int, _ by: Int, _ bw: Int, _ bh: Int) {
      guard bw > 0, bh > 0 else { return }
      for j in 0..<bh { for i in 0..<bw { p.append(MascotCell(x: bx + i, y: by + j)) } }
    }
    let x = b.x, w = b.w
    var k = e.k
    if k == .open || k == .wide || k == .big {
      let grow = k == .open ? 0 : 1
      let y = b.y - grow, h = b.h + grow
      let bx = k == .big && w >= 2 ? x - 1 : x, bw = k == .big && w >= 2 ? w + 1 : w
      let top = Int(jsRound(min(1, max(0, e.lid)) * Double(h))), bottom = Int(jsRound(min(1, max(0, e.lidB)) * Double(h) * 0.5))
      if h - top - bottom > 0 { box(bx, y + top, bw, h - top - bottom); return p }
      k = .closed
    }
    switch k {
    case .closed:
      box(w == 1 ? x - 1 : x, b.y + b.h - 1 - (b.h >= 4 ? 1 : 0), max(w, 2), 1)
    case .happy:
      let r = b.y + b.h / 2 - 1
      box(x, r, w, 1)
      p.append(MascotCell(x: x - 1, y: r + 1))
      p.append(MascotCell(x: x + w, y: r + 1))
      if b.h >= 5 {
        p.append(MascotCell(x: x - 1, y: r + 2))
        p.append(MascotCell(x: x + w, y: r + 2))
      }
    case .sad:
      if b.h - 1 > 0 {
        for j in 0..<(b.h - 1) {
          for i in 0..<w {
            if (j == 0 && (i == w - 1 || (w >= 3 && i == w - 2))) || (b.h >= 4 && j == 1 && i == w - 1 && w >= 2) { continue }
            p.append(MascotCell(x: x + i, y: b.y + 1 + j))
          }
        }
      }
    case .x:
      let n = b.h >= 5 ? 5 : 3
      let a = Int((Double(x) + Double(w - n) / 2).rounded(.down)), c = Int((Double(b.y) + Double(b.h - n) / 2).rounded(.down))
      for i in 0..<n {
        p.append(MascotCell(x: a + i, y: c + i))
        p.append(MascotCell(x: a + n - 1 - i, y: c + i))
      }
    case .open, .wide, .big:
      break
    }
    return p
  }

  private func pair(_ l: MascotEye, _ r: MascotEye) -> ([MascotCell], [MascotCell]) {
    (shape(left, l), shape(left, r).map { MascotCell(x: sum - $0.x, y: $0.y) })
  }

  private func fits(_ pts: [MascotCell], _ gx: Int, _ gy: Int) -> Bool {
    pts.allSatisfy { inner($0.x + gx, $0.y + gy) }
  }

  private func rowsOf(_ k: EyeKind) -> [(dy: Int, x0: Int, x1: Int)] {
    if let seen = rows[k] { return seen }
    let (a, b) = pair(MascotEye(k: k), MascotEye(k: k))
    let both = a + b
    var out: [(dy: Int, x0: Int, x1: Int)] = []
    for dy in -2...2 {
      if !fits(both, 0, dy) { continue }
      var x0 = 0, x1 = 0
      while x0 > -2 && fits(both, x0 - 1, dy) { x0 -= 1 }
      while x1 < 2 && fits(both, x1 + 1, dy) { x1 += 1 }
      out.append((dy, x0, x1))
    }
    if out.isEmpty { out.append((0, 0, 0)) }
    rows[k] = out
    return out
  }

  /// The nearest look the eyes of `k` fit at.
  func clamp(_ k: EyeKind, _ gx: Int, _ gy: Int) -> (Int, Int) {
    lock.lock()
    defer { lock.unlock() }
    let r = rowsOf(k)
    var best = r[0]
    for row in r.dropFirst() where abs(row.dy - gy) < abs(best.dy - gy) { best = row }
    return (max(best.x0, min(best.x1, gx)), best.dy)
  }

  private static let simpler: [EyeKind: MascotEye] = [
    .big: MascotEye(k: .wide), .wide: MascotEye(k: .open), .happy: MascotEye(k: .closed),
    .sad: MascotEye(k: .open, lid: 0.5), .x: MascotEye(k: .closed),
  ]

  private func fitted(_ e: MascotEye, side: Int, _ gx: Int, _ gy: Int) -> MascotEye {
    var eye = e
    for _ in 0..<3 {
      let (l, r) = pair(eye, eye)
      let next = Self.simpler[eye.k]
      if fits(side == 0 ? l : r, gx, gy) || next == nil { return eye }
      eye = next!
    }
    return eye
  }

  /// Both eyes' cells at rest for a face looking `gx`, `gy` whole pixels away (the caller moves them by the look), each
  /// falling back to a simpler shape where it would not sit inside the body.
  func eyes(_ l: MascotEye, _ r: MascotEye, _ gx: Int, _ gy: Int) -> ([MascotCell], [MascotCell]) {
    lock.lock()
    defer { lock.unlock() }
    let left = pair(fitted(l, side: 0, gx, gy), r).0
    let right = pair(l, fitted(r, side: 1, gx, gy)).1
    return (left, right)
  }

  private static let fitTarget = 0.716
  private static let fitMaxExtent = 0.96

  /// `bodyFit` (mascot-view.tsx): the scale and offset that give every body the same optical weight in its box.
  private static func fitOf(frame: StillFrame, g: Int) -> Fit {
    var x0 = Int.max, y0 = Int.max, x1 = Int.min, y1 = Int.min, area = 0
    var sy = 0.0
    for y in 0..<frame.h {
      for x in 0..<frame.w where frame.paint[y * frame.w + x] != 0 {
        area += 1
        sy += Double(y) + 0.5
        x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y)
      }
    }
    guard area > 0 else { return Fit(scale: 1, x: 0, y: 0) }
    let G = Double(g)
    let w = Double(x1 - x0 + 1) / G, h = Double(y1 - y0 + 1) / G, a = Double(area) / (G * G)
    let weight = 0.7 * a.squareRoot() + 0.3 * (w * h).squareRoot()
    let scale = min(fitTarget / weight, fitMaxExtent / max(w, h))
    let cx = (Double(x0 + x1 + 1) / 2 - Double(frame.px)) / G
    let cy = ((Double(y0 + y1 + 1) / 2 + sy / Double(area)) / 2 - Double(frame.pt)) / G
    return Fit(scale: scale, x: (0.5 - cx) * scale, y: (0.5 - cy) * scale)
  }

  /// The sprite's drawn size nearest `wanted` at which each of its `grid` pixels covers whole screen pixels.
  static func crispSize(_ wanted: Double, grid: Int, scale: Double) -> Double {
    let ratio = max(1, jsRound(scale))
    let G = Double(grid)
    return (max(1, jsRound((wanted / G) * ratio)) * G) / ratio
  }
}

/// One shape test in source grid units; `k` is source units per output pixel so thin parts never vanish.
nonisolated struct Part {
  let test: (Double, Double, Double) -> Bool
  let cut: Bool
  let z: Double
  let piv: (Double, Double)?
  let m: Int
  let g: Int
}

/// A body definition made ready to raster (core.ts `define`).
nonisolated struct MascotDef {
  let name: String
  let n: Int
  let float: Bool
  let parts: [Part]
  let eyes: MascotBodies.Eyes
  let eyeX: Double

  static func of(_ name: String) -> MascotDef {
    let d = MascotBodies.defs[name] ?? MascotBodies.defs["kit"]!
    return MascotDef(name: MascotBodies.defs[name] == nil ? "kit" : name, d: d)
  }

  private init(name: String, d: MascotBodies.BodyDef) {
    self.name = name
    n = d.n
    float = d.float
    eyes = d.eyes
    eyeX = Double(d.n) / 2
    let N = Double(d.n)
    var parts: [(Part, Int)] = []
    var groups: [String: Int] = [:]
    var count = 0
    for (i, p) in d.parts.enumerated() {
      let o = p.o
      func mk(_ a: [Double], _ m: Int, _ piv: (Double, Double)?) {
        var g = -1
        if o.q != nil || o.g != nil {
          let key = (o.g ?? "i\(i)") + (m < 0 ? "m" : "")
          if groups[key] == nil { groups[key] = count; count += 1 }
          g = groups[key]!
        }
        parts.append((Part(test: Self.test(p.shape, a), cut: o.cut, z: o.z, piv: piv, m: m, g: g), parts.count))
      }
      mk(p.args, 1, o.piv)
      if o.mir { mk(Self.mirrored(p.shape, p.args, N), -1, o.piv.map { (N - $0.0, $0.1) }) }
    }
    self.parts = parts.sorted { $0.0.z != $1.0.z ? $0.0.z < $1.0.z : $0.1 < $1.1 }.map(\.0)
  }

  private static func mirrored(_ t: MascotBodies.Shape, _ args: [Double], _ N: Double) -> [Double] {
    var a = args
    switch t {
    case .r:
      let x0 = a[0]
      a[0] = N - a[2]
      a[2] = N - x0
    case .l:
      a[0] = N - a[0]
      a[2] = N - a[2]
    case .p:
      for i in stride(from: 0, to: a.count, by: 2) { a[i] = N - a[i] }
    default:
      a[0] = N - a[0]
    }
    return a
  }

  private static func test(_ t: MascotBodies.Shape, _ a: [Double]) -> (Double, Double, Double) -> Bool {
    switch t {
    case .c:
      let x0 = a[0], y0 = a[1], r = a[2]
      return { x, y, _ in (x - x0) * (x - x0) + (y - y0) * (y - y0) < r * r }
    case .e:
      let x0 = a[0], y0 = a[1], rx = a[2], ry = a[3]
      return { x, y, _ in
        let u = (x - x0) / rx, v = (y - y0) / ry
        return u * u + v * v < 1
      }
    case .s:
      let x0 = a[0], y0 = a[1], rx = a[2], ry = a[3], p = a.count > 4 ? a[4] : 4
      return { x, y, _ in pow(abs((x - x0) / rx), p) + pow(abs((y - y0) / ry), p) < 1 }
    case .r:
      let x0 = a[0], y0 = a[1], x1 = a[2], y1 = a[3], r = a.count > 4 ? a[4] : 0
      return { x, y, _ in
        if x < x0 || x > x1 || y < y0 || y > y1 { return false }
        let dx = max(x0 + r - x, 0, x - x1 + r), dy = max(y0 + r - y, 0, y - y1 + r)
        return dx * dx + dy * dy <= r * r
      }
    case .l:
      let ax = a[0], ay = a[1], bx = a[2], by = a[3], th = a.count > 4 ? a[4] : 1
      let dx = bx - ax, dy = by - ay
      let len = dx * dx + dy * dy
      let L = len == 0 ? 1 : len
      return { x, y, k in
        let t = min(max(((x - ax) * dx + (y - ay) * dy) / L, 0), 1)
        let ex = x - ax - t * dx, ey = y - ay - t * dy, h = max(th / 2, k * 0.55)
        return ex * ex + ey * ey < h * h
      }
    case .p:
      let q = a
      return { x, y, _ in
        var inside = false
        var i = 0, j = q.count - 2
        while i < q.count {
          let xi = q[i], yi = q[i + 1], xj = q[j], yj = q[j + 1]
          if (yi > y) != (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi { inside.toggle() }
          j = i
          i += 2
        }
        return inside
      }
    }
  }
}

/// The still frame of a body at one pixel per grid unit: core.ts `stillFrame` (calm, no lean, no squash, every part at
/// rest, eyes open looking ahead).
nonisolated struct StillFrame {
  static let empty: UInt8 = 0, body: UInt8 = 1, eye: UInt8 = 2

  let w: Int, h: Int, px: Int, pt: Int
  var paint: [UInt8]

  init(def: MascotDef) {
    let N = def.n, G = N
    let Nd = Double(N), k = 1.0
    px = Int((Double(G) * 0.35).rounded(.up))
    pt = Int((Double(G) * 0.62).rounded(.up))
    w = G + px * 2
    h = G + pt
    let ax = Double(px) + Double(G) / 2, ay = Double(pt + G)
    let W = w, H = h
    let hov = def.float ? -Nd * 0.1 : 0

    var m = [UInt8](repeating: 0, count: W * H)
    for gy in 0..<H {
      let dy = ((Double(gy) + 0.5 - ay) * k) / 1, y0 = Nd + dy, sh = jsRound((0 * dy) / k) * k
      for gx in 0..<W {
        let x0 = Nd / 2 + ((Double(gx) + 0.5 - ax) * k + sh) / 1
        var v: UInt8 = 0
        for p in def.parts {
          var x = x0, y = y0
          if p.g >= 0, let piv = p.piv {
            let c = 1.0, s = -0.0 * Double(p.m), qx = x - piv.0, qy = y - piv.1
            x = piv.0 + qx * c - qy * s
            y = piv.1 + qx * s + qy * c
          }
          if p.test(x, y, k) { v = p.cut ? 0 : 1 }
        }
        m[gy * W + gx] = v
      }
    }
    // trim 1 or 2 row bumps that stick out a pixel past the rows above and below
    func ext(_ y: Int, _ d: Int) -> Int? {
      if y < 0 || y >= H { return nil }
      if d < 0 {
        for x in 0..<W where m[y * W + x] != 0 { return x }
      } else {
        for x in stride(from: W - 1, through: 0, by: -1) where m[y * W + x] != 0 { return x }
      }
      return nil
    }
    for d in [-1, 1] {
      for y in 1..<(H - 1) {
        for n in [1, 2] {
          guard let e = ext(y, d), let a = ext(y - 1, d), let z = ext(y + n, d) else { continue }
          var same = true
          for j in 1..<max(n, 1) where n > 1 && ext(y + j, d) != e { same = false }
          func out(_ v: Int) -> Bool { d < 0 ? e < v : e > v }
          if same && out(a) && out(z) && abs(e - a) == 1 && abs(e - z) == 1 {
            for j in 0..<n { m[(y + j) * W + e] = 0 }
          }
        }
      }
    }
    // one silhouette: a part that came loose is joined back by its shortest bridge
    var lab = [Int](repeating: -1, count: W * H)
    var comps: [[Int]] = []
    for i in 0..<m.count {
      if m[i] == 0 || lab[i] >= 0 { continue }
      var c: [Int] = []
      var st = [i]
      lab[i] = comps.count
      while let j = st.popLast() {
        let x = j % W, y = j / W
        c.append(j)
        for dy in -1...1 {
          for dx in -1...1 {
            let xx = x + dx, yy = y + dy, q = yy * W + xx
            if xx >= 0 && yy >= 0 && xx < W && yy < H && m[q] != 0 && lab[q] < 0 {
              lab[q] = comps.count
              st.append(q)
            }
          }
        }
      }
      comps.append(c)
    }
    if comps.count > 1 {
      comps = comps.enumerated().sorted { $0.element.count != $1.element.count ? $0.element.count > $1.element.count : $0.offset < $1.offset }.map(\.element)
      var main = comps[0]
      for c in comps.dropFirst() {
        var best = Int.max, A = 0, B = 0
        for i in c {
          for j in main {
            let d = max(abs(i % W - j % W), abs(i / W - j / W))
            if d < best { best = d; A = i; B = j }
          }
        }
        var x = A % W, y = A / W
        let bx = B % W, by = B / W
        while max(abs(bx - x), abs(by - y)) > 1 {
          x += (bx - x).signum()
          y += (by - y).signum()
          m[y * W + x] = 1
          main.append(y * W + x)
        }
        main.append(contentsOf: c)
      }
    }

    var buf = [UInt8](repeating: 0, count: W * H)
    let ox = 0, oy = Int(jsRound(hov / k))
    for y in 0..<H {
      let my = y - oy
      if my < 0 || my >= H { continue }
      for x in 0..<W {
        let mx = x - ox
        if mx >= 0 && mx < W && m[my * W + mx] != 0 { buf[y * W + x] = Self.body }
      }
    }

    // eye geometry in output pixels, kept symmetric (core.ts draw)
    let E = def.eyes
    func F(_ x: Double, _ y: Double) -> (Double, Double) {
      (ax + ((x - Nd / 2) * 1 - 0 * (y - Nd)) / k + Double(ox), ay + ((y - Nd) * 1) / k + Double(oy))
    }
    let ey = E.y + E.h / 2
    let (lx, ly) = F(def.eyeX - E.gap / 2 - E.w / 2, ey)
    let (rx, _) = F(def.eyeX + E.gap / 2 + E.w / 2, ey)
    let ew = max(1, Int(jsRound(E.w / k))), eh = max(1, Int(jsRound((E.h * 1) / k)))
    var gap = max(1, Int(jsRound(abs(rx - lx) - Double(ew))))
    var x0 = jsRound((lx + rx) / 2 - Double(2 * ew + gap) / 2)
    let y0 = Int(jsRound(ly - Double(eh) / 2))
    let row = min(max(Int(jsRound(ly)) - oy, 0), H - 1)
    var a = Int(jsRound(ax)) - 1, z = a
    if m[row * W + a] != 0 {
      while a > 0 && m[row * W + a - 1] != 0 { a -= 1 }
      while z < W - 1 && m[row * W + z + 1] != 0 { z += 1 }
      let bw = z - a + 1
      if (bw - 2 * ew - gap) % 2 != 0 { gap += gap > 1 ? -1 : 1 }
      x0 = Double(a + ox) + Double(bw - 2 * ew - gap) / 2
    }
    let ex0 = Int(x0)

    func at(_ x: Int, _ y: Int) -> Bool {
      let mx = x - ox, my = y - oy
      return mx >= 0 && my >= 0 && mx < W && my < H && m[my * W + mx] != 0
    }
    func inner(_ x: Int, _ y: Int) -> Bool {
      for j in -1...1 { for i in -1...1 where !at(x + i, y + j) { return false } }
      return true
    }
    let sum = 2 * ex0 + 2 * ew + gap - 1
    func pair(_ dx: Int, _ dy: Int, _ ins: Int) -> [MascotCell] {
      var pts: [MascotCell] = []
      for j in 0..<eh { for i in 0..<ew { pts.append(MascotCell(x: ex0 + i + ins + dx, y: y0 + j + dy)) } }
      for j in 0..<eh { for i in 0..<ew { pts.append(MascotCell(x: sum - (ex0 + i) - ins + dx, y: y0 + j + dy)) } }
      return pts
    }
    let tries: [(Int, Int, Int)] = [(0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 1, 1)]
    var placed = false
    for (dx, dy, ins) in tries {
      let pts = pair(dx, dy, ins)
      if !pts.isEmpty && pts.allSatisfy({ inner($0.x, $0.y) }) {
        for p in pts { buf[p.y * W + p.x] = Self.eye }
        placed = true
        break
      }
    }
    if !placed {
      for p in pair(0, 0, 0) where inner(p.x, p.y) { buf[p.y * W + p.x] = Self.eye }
    }
    paint = buf
  }
}
