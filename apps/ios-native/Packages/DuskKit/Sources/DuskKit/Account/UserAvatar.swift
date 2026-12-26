import Foundation

/// The drawn head for a seed, identical to `drawUserAvatar` in `shared/user-avatar.ts`.
public enum UserAvatar {
  public struct Traits: Sendable, Hashable {
    public let shape: String
    public let skin: String
    public let mood: String
    public let gear: String
    public let tile: String
    public let mirrored: Bool
  }

  public struct Drawing: Sendable, Hashable {
    public let size: Int
    /// 0xRRGGBB per cell, row by row
    public let cells: [UInt32]
    public let tile: UInt32
    public let traits: Traits
  }

  public enum Face: Sendable, Hashable {
    case drawn(seed: String)
    case photo(URL)
  }

  public static func newSeed() -> String {
    var seed = ""
    for _ in 0..<8 { seed += String(Int.random(in: 0..<36), radix: 36) }
    return seed
  }

  public static func parseChoice(_ value: String?) -> String? {
    guard let value else { return nil }
    if value == "photo" || value == "drawn" { return value }
    guard value.hasPrefix("g:") else { return nil }
    let seed = value.dropFirst(2)
    let ok = (1...16).contains(seed.utf8.count)
      && seed.utf8.allSatisfy { ($0 >= 0x30 && $0 <= 0x39) || ($0 >= 0x61 && $0 <= 0x7a) }
    return ok ? value : nil
  }

  public static func face(accountId: String, avatarUrl: String?, avatar: String?) -> Face {
    let choice = parseChoice(avatar)
    if let choice, choice.hasPrefix("g:") { return .drawn(seed: String(choice.dropFirst(2))) }
    if choice != "drawn", let avatarUrl, !avatarUrl.isEmpty, let url = URL(string: avatarUrl) {
      return .photo(url)
    }
    return .drawn(seed: accountId)
  }

  public static func draw(seed: String) -> Drawing {
    var random = SeededRandom(seed: "heads:\(seed)")
    let shapeName = HEAD_ORDER[random.pick(count: HEAD_ORDER.count)]
    let shape = HEADS[shapeName]!
    let top = shape.top
    let head = random.weighted(skins)
    let mood = random.weighted(MOODS)
    var gear = random.weighted(GEAR)
    if shapeName == "pointy" && ["cap", "beanie", "headphones", "crown"].contains(gear) { gear = "earring" }
    let fits = tiles.filter { isReadable(head, $0) }
    let tile = fits.isEmpty ? tiles[6] : fits[random.pick(count: fits.count)]

    let n = 16
    var g = [[UInt32?]](repeating: [UInt32?](repeating: nil, count: n), count: n)
    func set(_ x: Int, _ y: Int, _ c: UInt32) { if x >= 0 && y >= 0 && x < n && y < n { g[y][x] = c } }
    func paint(_ x: Int, _ y: Int, _ c: UInt32) { if x >= 0 && y >= 0 && x < n && y < n && g[y][x] != nil { g[y][x] = c } }

    for (i, hw) in shape.widths.enumerated() {
      let s = i < shape.shift.count ? shape.shift[i] : 0
      for x in stride(from: 8 - hw + s, to: 8 + hw + s, by: 1) { set(x, top + i, head.fill) }
    }
    for y in stride(from: top + 2, to: n, by: 1) {
      if let last = g[y].lastIndex(where: { $0 != nil }) { g[y][last] = head.side }
    }

    let ey = max(top + 3, 7)
    let shiftIndex = ey - top
    let mid = 8 + (shiftIndex < shape.shift.count ? shape.shift[shiftIndex] : 0)
    let f = shapeName == "pointy"
      ? (lx: mid - 3, rx: mid + 1, ey: 8, my: 12, cx: mid)
      : (lx: mid - 4, rx: mid + 2, ey: ey, my: ey + 4, cx: mid)
    let ink = head.ink

    enum Eye { case dot, tall, line, lid, white }
    func eye(_ x: Int, _ kind: Eye) {
      switch kind {
      case .dot: paint(x, f.ey, ink); paint(x + 1, f.ey, ink)
      case .tall: for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1)] { paint(x + dx, f.ey + dy, ink) }
      case .line: paint(x, f.ey + 1, ink); paint(x + 1, f.ey + 1, ink)
      case .lid:
        paint(x, f.ey, ink); paint(x + 1, f.ey, ink); paint(x, f.ey + 1, WHITE); paint(x + 1, f.ey + 1, ink)
      case .white: for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1)] { paint(x + dx, f.ey + dy, WHITE) }
      }
    }
    func brow(_ x: Int, _ slope: Int) {
      paint(x, f.ey - 2 + (slope > 0 ? 1 : 0), ink)
      paint(x + 1, f.ey - 2 + (slope < 0 ? 1 : 0), ink)
    }
    func mouth(_ kind: String) {
      let y = f.my, c = f.cx
      switch kind {
      case "flat": paint(c - 1, y, ink); paint(c, y, ink)
      case "smirk": paint(c - 1, y, ink); paint(c, y, ink); paint(c + 1, y - 1, ink)
      case "grin":
        for x in stride(from: c - 2, to: c + 2, by: 1) { paint(x, y, WHITE) }
        paint(c - 3, y - 1, ink); paint(c + 2, y - 1, ink)
      case "o": for (dx, dy) in [(-1, 0), (0, 0), (-1, 1), (0, 1)] { paint(c + dx, y + dy, ink) }
      case "tongue": paint(c - 1, y, ink); paint(c, y, ink); paint(c + 1, y, ink); paint(c, y + 1, RED)
      default: break
      }
    }
    func pickOf(_ items: [String], _ random: inout SeededRandom) -> String { items[random.pick(count: items.count)] }

    let side = random.next() < 0.5 ? 0 : 1
    switch mood {
    case "chill": eye(f.lx, .dot); eye(f.rx, .dot); mouth(pickOf(["flat", "smirk"], &random))
    case "smirk": eye(f.lx, .tall); eye(f.rx, .tall); mouth("smirk")
    case "side-eye":
      for x in [f.lx, f.rx] { eye(x, .white); paint(x + side, f.ey, ink); paint(x + side, f.ey + 1, ink) }
      mouth(pickOf(["flat", "smirk"], &random))
    case "determined": eye(f.lx, .tall); eye(f.rx, .tall); brow(f.lx, 1); brow(f.rx, -1); mouth("flat")
    case "sleepy": eye(f.lx, .line); eye(f.rx, .line); mouth(pickOf(["o", "flat"], &random))
    case "mischief": eye(f.lx, .lid); eye(f.rx, .lid); brow(f.rx, -1); mouth("grin")
    case "shades":
      for x in stride(from: f.lx - 1, through: f.rx + 2, by: 1) { paint(x, f.ey, INK) }
      for x in [f.lx, f.lx + 1, f.rx, f.rx + 1] { paint(x, f.ey + 1, INK) }
      paint(f.lx, f.ey, WHITE)
      mouth(pickOf(["smirk", "flat", "grin"], &random))
    case "unimpressed": eye(f.lx, .lid); eye(f.rx, .lid); mouth("flat")
    case "wink": eye(f.lx, .tall); eye(f.rx, .line); mouth(pickOf(["tongue", "smirk"], &random))
    case "shout": eye(f.lx, .tall); eye(f.rx, .tall); brow(f.lx, 1); brow(f.rx, -1); mouth("o")
    case "monocle":
      eye(f.lx, .dot); eye(f.rx, .white); paint(f.rx, f.ey + 1, ink)
      for (dx, dy) in [(-1, 0), (-1, 1), (2, 0), (2, 1), (0, -1), (1, -1), (0, 2), (1, 2)] {
        paint(f.rx + dx, f.ey + dy, GOLD)
      }
      paint(f.rx + 2, f.ey + 3, GOLD); paint(f.rx + 2, f.ey + 4, GOLD); mouth("flat")
    default: break
    }

    let span = g[top + 1].enumerated().compactMap { $0.element != nil ? $0.offset : nil }
    let left = span.first ?? 4, right = span.last ?? 11, w = right - left + 1, earY = ey + 1
    let tone = skins[random.pick(count: 6)].0.fill
    let dark = oklch(oklab(tone).0 - 0.22, 0.12, hue(tone))
    switch gear {
    case "headphones":
      for x in stride(from: left, through: right, by: 1) { set(x, top - 1, INK) }
      set(left - 1, top, INK); set(right + 1, top, INK)
      for y in stride(from: top + 1, to: earY - 1, by: 1) { set(left - 1, y, INK); set(right + 1, y, INK) }
      for y in stride(from: earY - 1, through: earY + 1, by: 1) {
        for x in [left - 2, left - 1, right + 1, right + 2] { set(x, y, tone) }
      }
    case "cap":
      for y in stride(from: top - 1, through: top + 1, by: 1) {
        for x in stride(from: left, through: right, by: 1) { set(x, y, y == top + 1 ? dark : tone) }
      }
      if random.next() < 0.6 {
        set(right + 1, top, dark); set(right + 2, top, dark); set(right + 2, top + 1, dark)
      } else {
        for x in stride(from: left - 3, to: left + 2, by: 1) { set(x, top + 1, dark) }
      }
    case "visor":
      for x in stride(from: left, through: right, by: 1) { set(x, top + 2, tone) }
      for x in stride(from: left - 2, to: left + 3, by: 1) { set(x, top + 3, dark) }
    case "bandana":
      for x in stride(from: left, through: right, by: 1) {
        set(x, top + 1, RED); set(x, top + 2, x % 2 != 0 ? RED : WHITE)
      }
      set(right + 1, top + 2, RED); set(right + 1, top + 3, RED); set(right + 2, top + 3, RED)
    case "antenna":
      let x = left + w / 2
      set(x, top - 1, INK); set(x, top - 2, INK)
      for (dx, dy) in [(0, -3), (1, -3), (0, -4), (1, -4)] { set(x + dx, top + dy, tone) }
    case "earring":
      set(right + 1, earY + 1, GOLD); set(right + 1, earY + 2, GOLD)
    case "beanie":
      for y in stride(from: top - 2, through: top + 1, by: 1) {
        for x in stride(from: left, through: right, by: 1) { set(x, y, y == top + 1 ? dark : tone) }
      }
      set(left + w / 2, top - 3, WHITE)
    case "crown":
      let x0 = left + w / 2 - 2
      for x in x0..<(x0 + 5) {
        set(x, top - 1, GOLD); set(x, top - 2, GOLD)
        if (x - x0) % 2 == 0 { set(x, top - 3, GOLD) }
      }
    case "halo":
      for x in stride(from: left + 1, to: right, by: 1) { set(x, top - 2, GOLD) }
    default: break
    }

    let mirrored = random.next() < 0.35
    let rows = mirrored ? g.map { Array($0.reversed()) } : g
    return Drawing(
      size: n, cells: rows.flatMap { $0.map { $0 ?? tile.color } }, tile: tile.color,
      traits: Traits(shape: shapeName, skin: head.name, mood: mood, gear: gear, tile: tile.name, mirrored: mirrored))
  }

  // MARK: seeded generator

  private static func fnv1a(_ text: String) -> UInt32 {
    var h: UInt32 = 2_166_136_261
    for unit in text.utf16 { h ^= UInt32(unit); h = h &* 16_777_619 }
    return h
  }

  /// mulberry32 over the FNV-1a hash of the seed; every operation wraps at 32 bits like Math.imul and `| 0`
  private struct SeededRandom {
    var a: UInt32

    init(seed: String) {
      let h = UserAvatar.fnv1a(seed)
      a = h == 0 ? 1 : h
    }

    mutating func next() -> Double {
      a = a &+ 0x6d2b_79f5
      var t = (a ^ (a >> 15)) &* (1 | a)
      t = (t &+ ((t ^ (t >> 7)) &* (61 | t))) ^ t
      return Double(t ^ (t >> 14)) / 4_294_967_296
    }

    mutating func pick(count: Int) -> Int { Int((next() * Double(count)).rounded(.down)) }

    mutating func weighted<T>(_ items: [(T, Double)]) -> T {
      var roll = next() * items.reduce(0) { $0 + $1.1 }
      for (item, w) in items {
        roll -= w
        if roll < 0 { return item }
      }
      return items[items.count - 1].0
    }
  }

  // MARK: colour

  private static let INK: UInt32 = 0x1f1a2b
  private static let WHITE: UInt32 = 0xfbf7f0
  private static let GOLD: UInt32 = 0xf2c14e
  private static let RED: UInt32 = 0xef6f6c

  private static func toLinear(_ c: Double) -> Double { c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
  private static func toGamma(_ c: Double) -> Double { c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055 }

  private static func oklab(_ hex: UInt32) -> (Double, Double, Double) {
    let r = toLinear(Double((hex >> 16) & 0xff) / 255)
    let g = toLinear(Double((hex >> 8) & 0xff) / 255)
    let b = toLinear(Double(hex & 0xff) / 255)
    let l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    let m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    let s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return (
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    )
  }

  private static func oklch(_ L: Double, _ C: Double, _ h: Double) -> UInt32 {
    var c = C
    while c >= 0 {
      let A = c * cos(h), B = c * sin(h)
      let l = pow(L + 0.3963377774 * A + 0.2158037573 * B, 3)
      let m = pow(L - 0.1055613458 * A - 0.0638541728 * B, 3)
      let s = pow(L - 0.0894841775 * A - 1.291485548 * B, 3)
      let rgb = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
      ]
      if rgb.allSatisfy({ $0 >= -0.0005 && $0 <= 1.0005 }) {
        return rgb.reduce(UInt32(0)) { acc, v in
          let byte = (min(1, max(0, toGamma(v))) * 255).rounded(.toNearestOrAwayFromZero)
          return acc << 8 | UInt32(byte)
        }
      }
      c -= 0.004
    }
    return 0x808080
  }

  private static func hue(_ hex: UInt32) -> Double {
    let lab = oklab(hex)
    return atan2(lab.2, lab.1)
  }

  private static func distance(_ x: UInt32, _ y: UInt32) -> Double {
    let p = oklab(x), q = oklab(y)
    let d0 = p.0 - q.0, d1 = p.1 - q.1, d2 = p.2 - q.2
    return (d0 * d0 + d1 * d1 + d2 * d2).squareRoot()
  }

  // MARK: palette

  private struct Skin: Sendable {
    let name: String
    let family: String
    let fill: UInt32
    let side: UInt32
    let ink: UInt32
  }

  private struct Tile: Sendable {
    let name: String
    let family: String
    let color: UInt32
  }

  private static func skin(_ name: String, _ family: String, _ fill: UInt32, _ ink: UInt32 = INK) -> Skin {
    Skin(name: name, family: family, fill: fill, side: oklch(oklab(fill).0 - 0.07, 0.11, hue(fill)), ink: ink)
  }

  private static func lightTile(_ name: String, _ from: UInt32) -> Tile {
    Tile(name: name, family: name, color: oklch(0.94, 0.035, hue(from)))
  }

  private static func deepTile(_ name: String, _ family: String, _ from: UInt32) -> Tile {
    Tile(name: name, family: "deep-\(family)", color: oklch(0.36, 0.08, hue(from)))
  }

  private static let skins: [(Skin, Double)] = [
    (skin("lilac", "lilac", 0xb99af2), 10), (skin("peach", "peach", 0xf6b183), 10), (skin("lime", "lime", 0xa6dd6c), 10),
    (skin("sky", "sky", 0x7cc6f2), 10), (skin("rose", "rose", 0xf4a0c4), 10), (skin("lemon", "lemon", 0xf6dc62), 6),
    (skin("mint", "mint", 0x86dcc0), 2), (skin("chalk", "chalk", 0xece7f4), 2), (skin("ink", "night", 0x3a3760, WHITE), 1.5),
    (skin("ember", "rose", 0xef7f6a), 1.5), (skin("gold", "lemon", 0xe9b949), 1),
  ]

  private static let tiles: [Tile] = [
    lightTile("lilac", 0xb99af2), lightTile("sky", 0x7cc6f2), lightTile("lime", 0xa6dd6c),
    lightTile("peach", 0xf6b183), lightTile("rose", 0xf4a0c4), lightTile("lemon", 0xf6dc62),
    deepTile("dusk", "lilac", 0xb99af2), deepTile("sea", "sky", 0x7cc6f2),
    deepTile("moss", "lime", 0xa6dd6c), deepTile("plum", "rose", 0xf4a0c4),
  ]

  private static func isReadable(_ h: Skin, _ tile: Tile) -> Bool {
    h.family != tile.family && "deep-\(h.family)" != tile.family && distance(h.fill, tile.color) >= 0.14
      && abs(oklab(h.ink).0 - oklab(h.fill).0) >= 0.4
  }

  private struct Head: Sendable {
    let top: Int
    let widths: [Int]
    var shift: [Int] = []
  }

  private static let HEAD_ORDER = ["round", "tall", "wide", "pointy", "angular", "block", "lean"]
  private static let HEADS: [String: Head] = [
    "round": Head(top: 3, widths: [3, 5, 6, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3]),
    "tall": Head(top: 1, widths: [4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]),
    "wide": Head(top: 5, widths: [6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7]),
    "pointy": Head(top: 1, widths: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 6, 6]),
    "angular": Head(top: 3, widths: [3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3]),
    "block": Head(top: 3, widths: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6]),
    "lean": Head(top: 2, widths: [4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5], shift: [2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]),
  ]

  private static let MOODS: [(String, Double)] = [
    ("chill", 4), ("smirk", 4), ("side-eye", 4), ("determined", 3), ("sleepy", 3), ("mischief", 3), ("shades", 3),
    ("unimpressed", 3), ("wink", 2), ("shout", 1.5), ("monocle", 1),
  ]
  private static let GEAR: [(String, Double)] = [
    ("none", 6), ("headphones", 2), ("cap", 2), ("visor", 1.5), ("bandana", 2), ("antenna", 1.5), ("earring", 2),
    ("beanie", 1.5), ("crown", 0.4), ("halo", 0.4),
  ]
}
