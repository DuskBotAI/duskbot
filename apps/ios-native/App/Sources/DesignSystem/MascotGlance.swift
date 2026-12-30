import Foundation

/// How the chat's working mascot carries itself for what the bot is doing now (src/lib/working-mood.ts).
nonisolated enum WorkingMood: String, CaseIterable, Sendable {
  case thinking, writing, replying, searching, browsing, running, reading, waiting, error, done
}

/// What the glance mascot shows at one moment (src/lib/working-glance.ts). Its face does the acting: where the eyes look
/// (whole sprite pixels), their shape and lids, how far each ear turns out (degrees; negative perks it in), a small
/// lift and a sink. Lids from different sources are kept apart and the most shut one wins.
nonisolated struct GlanceState: Sendable, Equatable {
  var gx: Double = 0, gy: Double = 0
  var holdX: Double?, holdY: Double?
  var kind: EyeKind = .open
  var lid: Double = 0, lidOver: Double?
  var blinkA: Double = 0, blinkB: Double = 0, slow: Double = 0, wake: Double = 0
  var bias: Double = 0, sideL: Double = 0, sideR: Double = 0, flickL: Double = 0, flickR: Double = 0
  /// lift in sprite pixels and how long the move to it takes
  var rise: Double = 0, riseMs: Double = 200
  /// 0 upright, 1 sunk a little lower and wider
  var sink: Double = 0

  var lidShut: Double { max(lidOver ?? lid, blinkA, blinkB, slow, wake) }
  var gaze: (Double, Double) { (holdX ?? gx, holdY ?? gy) }
  var ears: (Double, Double) { (bias + sideL + flickL, bias + sideR + flickR) }

  mutating func apply(_ set: [GlanceSet]) {
    for s in set { apply(s) }
  }

  mutating func apply(_ s: GlanceSet) {
    switch s {
    case .gx(let v): gx = v
    case .gy(let v): gy = v
    case .holdX(let v): holdX = v
    case .holdY(let v): holdY = v
    case .kind(let v): kind = v
    case .lid(let v): lid = v
    case .lidOver(let v): lidOver = v
    case .blinkA(let v): blinkA = v
    case .blinkB(let v): blinkB = v
    case .slow(let v): slow = v
    case .wake(let v): wake = v
    case .bias(let v): bias = v
    case .sideL(let v): sideL = v
    case .sideR(let v): sideR = v
    case .flickL(let v): flickL = v
    case .flickR(let v): flickR = v
    case .rise(let v): rise = v
    case .riseMs(let v): riseMs = v
    case .sink(let v): sink = v
    }
  }

  /// The one face a step holds under reduced motion, and where a step's face starts.
  static func still(_ mood: WorkingMood) -> GlanceState {
    var s = GlanceState()
    s.apply(stillSet(mood))
    return s
  }

  static func stillSet(_ mood: WorkingMood) -> [GlanceSet] {
    switch mood {
    case .thinking: [.kind(.open), .gx(1), .gy(-1), .bias(3)]
    case .searching: [.kind(.wide), .bias(-4)]
    case .browsing: [.kind(.open), .gy(1)]
    case .reading: [.kind(.open), .lid(0.34), .gy(1)]
    case .writing: [.kind(.open), .lid(0.34), .gy(1)]
    case .running: [.kind(.open), .lid(0.34), .gx(1), .gy(1), .bias(-2)]
    case .replying: [.kind(.open), .gy(1), .bias(-2)]
    case .waiting: [.kind(.open), .gx(1), .gy(-1), .bias(4)]
    case .error: [.kind(.sad), .gx(-1), .gy(1), .bias(16)]
    case .done: [.kind(.happy), .bias(-7)]
    }
  }
}

/// One field change of a glance event.
nonisolated enum GlanceSet: Sendable, Equatable {
  case gx(Double), gy(Double), holdX(Double?), holdY(Double?), kind(EyeKind), lid(Double), lidOver(Double?)
  case blinkA(Double), blinkB(Double), slow(Double), wake(Double), bias(Double), sideL(Double), sideR(Double)
  case flickL(Double), flickR(Double), rise(Double), riseMs(Double), sink(Double)
}

nonisolated struct GlanceEvent: Sendable {
  var at: Double
  var set: [GlanceSet]
}

/// The JS `rngOf` (FNV-1a seed, mulberry32), bit for bit.
nonisolated struct GlanceRandom {
  private var a: UInt32

  init(_ seed: String) {
    var h: UInt32 = 2166136261
    for unit in seed.utf16 { h = (h ^ UInt32(unit)) &* 16777619 }
    a = h
  }

  static func hash(_ seed: String) -> UInt32 {
    var h: UInt32 = 2166136261
    for unit in seed.utf16 { h = (h ^ UInt32(unit)) &* 16777619 }
    return h
  }

  mutating func next() -> Double {
    a = a &+ 0x6d2b79f5
    var t = (a ^ (a >> 15)) &* (1 | a)
    t = (t &+ ((t ^ (t >> 7)) &* (61 | t))) ^ t
    return Double(t ^ (t >> 14)) / 4294967296
  }

  mutating func between(_ lo: Double, _ hi: Double) -> Double { lo + (hi - lo) * next() }
  mutating func soon(_ first: Double) -> Double { first * (0.6 + 0.4 * next()) }
}

/// One lazily produced stream of events (a JS generator): `fill` appends the next batch whenever the queue runs dry.
nonisolated final class GlanceChannel {
  private var queue: [GlanceEvent] = []
  private var head = 0
  private let fill: (inout [GlanceEvent]) -> Bool
  private var finished = false

  init(_ fill: @escaping (inout [GlanceEvent]) -> Bool) { self.fill = fill }

  func next() -> GlanceEvent? {
    while head >= queue.count {
      if finished { return nil }
      queue.removeAll(keepingCapacity: true)
      head = 0
      if !fill(&queue) { finished = true }
    }
    defer { head += 1 }
    return queue[head]
  }
}

nonisolated enum GlanceChannels {
  /// a lid closing fast, held, opening a touch slower
  static func blinkFrames(_ at: Double, _ key: (Double) -> GlanceSet, dur: Double = 0.17) -> [GlanceEvent] {
    [GlanceEvent(at: at, set: [key(0.5)]), GlanceEvent(at: at + dur * 0.24, set: [key(1)]),
     GlanceEvent(at: at + dur * 0.65, set: [key(0.5)]), GlanceEvent(at: at + dur, set: [key(0)])]
  }

  static func blinks(_ seed: String, _ key: @escaping (Double) -> GlanceSet, first: Double, min: Double, max: Double, dur: Double = 0.17) -> GlanceChannel {
    var r = GlanceRandom(seed)
    var at: Double?
    return GlanceChannel { out in
      if let last = at { at = last + r.between(min, max) } else { at = r.soon(first) }
      out += blinkFrames(at!, key, dur: dur)
      return true
    }
  }

  /// an ear flicking out and settling back now and then
  static func flicks(_ seed: String) -> GlanceChannel {
    var r = GlanceRandom(seed)
    var at: Double?
    return GlanceChannel { out in
      if let last = at { at = last + r.between(4.5, 9) } else { at = r.soon(3) }
      let left = r.next() < 0.5
      for (dt, deg) in [(0.0, 6.0), (0.03, 12), (0.1, 9), (0.16, 6), (0.22, 3), (0.3, 0)] {
        out.append(GlanceEvent(at: at! + dt, set: [left ? .flickL(deg) : .flickR(deg)]))
      }
      return true
    }
  }

  /// spots picked one at a time at irregular gaps, never the same twice running
  static func looks(_ seed: String, _ spots: [(Double, Double)], first: Double, min: Double, max: Double, also: ((Double, (Double, Double)) -> [GlanceEvent])? = nil) -> GlanceChannel {
    var r = GlanceRandom(seed)
    var at: Double?
    var last = -1
    return GlanceChannel { out in
      if let prev = at { at = prev + r.between(min, max) } else { at = r.soon(first) }
      var pick = Int((r.next() * Double(spots.count)).rounded(.down))
      if pick == last { pick = (pick + 1) % spots.count }
      last = pick
      let spot = spots[pick]
      out.append(GlanceEvent(at: at!, set: [.gx(spot.0), .gy(spot.1)]))
      if let also { out += also(at!, spot) }
      return true
    }
  }

  /// a held look away (or a narrowing) every so often
  static func holds(_ seed: String, first: Double, min: Double, max: Double, on: [GlanceSet], length: Double, off: [GlanceSet]) -> GlanceChannel {
    var r = GlanceRandom(seed)
    var at: Double?
    return GlanceChannel { out in
      if let prev = at { at = prev + r.between(min, max) } else { at = r.soon(first) }
      out.append(GlanceEvent(at: at!, set: on))
      out.append(GlanceEvent(at: at! + length, set: off))
      return true
    }
  }

  static func cycle(step: Double, start: Double, _ each: @escaping (Int) -> [GlanceSet]) -> GlanceChannel {
    var n = 0
    return GlanceChannel { out in
      out.append(GlanceEvent(at: start + Double(n) * step, set: each(n)))
      n += 1
      return true
    }
  }

  static func once(_ events: [GlanceEvent]) -> GlanceChannel {
    var done = false
    return GlanceChannel { out in
      if done { return false }
      done = true
      out += events
      return true
    }
  }

  static func of(_ mood: WorkingMood, seed: String) -> [GlanceChannel] {
    let r = { (name: String) in "\(seed)|\(mood.rawValue)|\(name)" }
    var still = GlanceState.stillSet(mood)
    if !still.contains(where: { if case .gx = $0 { true } else { false } }) { still.append(.gx(0)) }
    if !still.contains(where: { if case .gy = $0 { true } else { false } }) { still.append(.gy(0)) }
    let start = once([GlanceEvent(at: 0, set: still)])
    let common = [start, flicks(r("flick"))]
    let normal = { blinks(r("blink"), GlanceSet.blinkA, first: 1.6, min: 3.2, max: 6) }
    switch mood {
    case .thinking:
      var rb = GlanceRandom(r("saccade"))
      // looks up one way, then the other; blinks as the eyes move more often than not; now and then narrows to think hard
      return common + [
        normal(),
        looks(r("look"), [(-1, -1), (1, -1), (0, -1), (1, -1), (-1, -1)], first: 0.25, min: 1.6, max: 3) { at, _ in
          rb.next() < 0.55 ? blinkFrames(at + 0.02, GlanceSet.blinkB) : []
        },
        holds(r("hard"), first: 5.5, min: 7, max: 10, on: [.lidOver(0.34)], length: 1.3, off: [.lidOver(nil)]),
      ]
    case .searching:
      return common + [
        normal(),
        looks(r("look"), [(-1, 0), (1, 0), (-1, -1), (1, -1), (0, -1), (1, 1), (-1, 1)], first: 0.12, min: 0.5, max: 0.85) { at, spot in
          [GlanceEvent(at: at, set: [.sideL(spot.0 < 0 ? -5 : 0), .sideR(spot.0 > 0 ? -5 : 0)])]
        },
      ]
    case .browsing:
      return common + [
        normal(),
        looks(r("look"), [(-1, 0), (1, 1), (0, 1), (1, 0), (-1, 1), (0, 0)], first: 0.2, min: 1, max: 1.6) { at, _ in
          [GlanceEvent(at: at + 0.46, set: [.lidOver(0.34)]), GlanceEvent(at: at + 0.62, set: [.lidOver(nil)])]
        },
      ]
    case .reading:
      // three stops along a line, a quick sweep back and down; at the end of a paragraph it looks up and blinks
      var n = 0
      let line = GlanceChannel { out in
        let at = Double(n) * 1.15
        if n % 4 == 3 {
          out.append(GlanceEvent(at: at, set: [.gx(0), .gy(0)]))
          out += blinkFrames(at + 0.2, GlanceSet.blinkB)
        } else {
          out.append(GlanceEvent(at: at, set: [.gx(-1), .gy(Double(n % 2))]))
          out.append(GlanceEvent(at: at + 0.36, set: [.gx(0)]))
          out.append(GlanceEvent(at: at + 0.72, set: [.gx(1)]))
        }
        n += 1
        return true
      }
      return common + [normal(), line]
    case .writing:
      // eyes on the words, stepping along with them; every few seconds a look up, on a word's beat
      var ru = GlanceRandom(r("up"))
      var at: Double?
      let up = GlanceChannel { out in
        if let prev = at { at = prev + ru.between(5, 7.5) } else { at = ru.soon(4) }
        let on = (at! / 0.42).rounded(.up) * 0.42
        out.append(GlanceEvent(at: on, set: [.holdX(1), .holdY(-1), .lidOver(0)]))
        out += blinkFrames(on, GlanceSet.blinkB)
        out.append(GlanceEvent(at: on + 0.84, set: [.holdX(nil), .holdY(nil), .lidOver(nil)]))
        return true
      }
      return common + [normal(), cycle(step: 0.42, start: 0) { [.gx([-1, 0, 1, 1][$0 % 4])] }, up]
    case .running:
      // watches the command: one spot, slow patient blinks, now and then a look up to check
      return common + [
        blinks(r("slow"), GlanceSet.slow, first: 2, min: 3.4, max: 5, dur: 0.36),
        holds(r("peek"), first: 4.5, min: 6, max: 9, on: [.holdX(0), .holdY(0)], length: 1, off: [.holdX(nil), .holdY(nil)]),
      ]
    case .replying:
      // a pleased beat with a small lift, then the eyes follow the words out
      return common + [
        normal(),
        once([
          GlanceEvent(at: 0, set: [.kind(.happy), .bias(-6), .rise(0.8), .riseMs(120)]),
          GlanceEvent(at: 0.24, set: [.rise(0), .riseMs(400)]),
          GlanceEvent(at: 0.9, set: [.kind(.open), .bias(-2)]),
        ]),
        cycle(step: 0.38, start: 0.9) { [.gx([-1, 0, 1, 1, 0][$0 % 5]), .gy(1)] },
      ]
    case .waiting:
      // looks up at you: slow blinks, the lids sinking a little between them; now and then a look away
      var rs = GlanceRandom(r("slow"))
      var at: Double?
      var rest = 0.0
      let slow = GlanceChannel { out in
        if let prev = at { at = prev + rs.between(3.6, 5.2) } else { at = rs.soon(2.4) }
        if rest + 2.1 < at! { out.append(GlanceEvent(at: rest + 2.1, set: [.lid(0.34)])) }
        out.append(GlanceEvent(at: at!, set: [.lid(0)]))
        out += blinkFrames(at!, GlanceSet.slow, dur: 0.42)
        rest = at! + 0.42
        return true
      }
      return common + [slow, holds(r("away"), first: 6, min: 7, max: 10, on: [.holdX(-1), .holdY(0)], length: 1.6, off: [.holdX(nil), .holdY(nil)])]
    case .error:
      // a flinch, then sad eyes, ears down and a little lower
      return common + [once([GlanceEvent(at: 0, set: [.kind(.closed), .sink(1)]), GlanceEvent(at: 0.16, set: [.kind(.sad)])])]
    case .done:
      return common + [once([GlanceEvent(at: 0, set: [.rise(1), .riseMs(140)]), GlanceEvent(at: 0.24, set: [.rise(0), .riseMs(350)])])]
    }
  }
}

/// Every change in a step, in time order (seconds since the step began), from all its channels at once.
nonisolated final class GlanceEvents {
  private let channels: [GlanceChannel]
  private var heads: [GlanceEvent?]

  init(mood: WorkingMood, seed: String) {
    channels = GlanceChannels.of(mood, seed: seed)
    heads = channels.map { $0.next() }
  }

  func next() -> GlanceEvent? {
    var first = -1
    for (i, head) in heads.enumerated() {
      guard let head else { continue }
      if first < 0 || head.at < heads[first]!.at { first = i }
    }
    guard first >= 0 else { return nil }
    let event = heads[first]
    heads[first] = channels[first].next()
    return event
  }
}

/// Plays one step's changes: each change waits for its moment.
nonisolated final class GlancePlayer {
  var state: GlanceState
  private let events: GlanceEvents
  private var pending: GlanceEvent?
  let began: Double

  init(mood: WorkingMood, seed: String, began: Double) {
    events = GlanceEvents(mood: mood, seed: seed)
    self.began = began
    state = .still(mood)
    _ = advance(began)
  }

  /// Applies every change due by `at` (seconds on the caller's clock) and says when the next one is due.
  @discardableResult
  func advance(_ at: Double) -> Double {
    let t = at - began
    while true {
      guard let next = pending ?? events.next() else { return .infinity }
      if next.at > t {
        pending = next
        return began + next.at
      }
      pending = nil
      state.apply(next.set)
    }
  }
}
