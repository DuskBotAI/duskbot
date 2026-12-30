import Foundation

/// Desktop input in remote (page css) pixels, as the browser view's `input_mouse` takes it.
public enum RemoteEvent: Sendable, Hashable {
  case mouse(type: String, x: Double, y: Double, button: String = "none", clickCount: Int = 0)
  case wheel(x: Double, y: Double, deltaX: Double, deltaY: Double)
}

public enum PadFeedback: Sendable, Hashable { case light, medium }

/// What one touch event asks of the viewer: input for the remote, and a haptic to play.
public struct PadOutput: Sendable, Hashable {
  public var events: [RemoteEvent]
  public var feedback: PadFeedback?

  public init(_ events: [RemoteEvent] = [], feedback: PadFeedback? = nil) {
    self.events = events
    self.feedback = feedback
  }

  public static let none = PadOutput()
}

public enum PadMode: Sendable, Hashable { case direct, trackpad }

/// Touch thresholds in points; times in milliseconds.
public struct PadTuning: Sendable, Hashable {
  public var tapSlop = 10.0
  public var scrollSlop = 10.0
  public var wheelStep = 18.0
  public var followMargin = 36.0
  public var holdMs: Int64 = 420
  public var doubleTapMs: Int64 = 320
  public var twoTapMs: Int64 = 300
  public var pinchRatio = 0.08
  public var doubleClickMs: Int64 = 400
  public var doubleClickSlop = 16.0
  public var wheelPx = 80.0

  public init() {}
}

/// The phone's hand on a remote screen. Direct: a tap clicks where touched, one finger drags from where it went down,
/// a still hold or a two-finger tap right-clicks, two fingers scroll (or pan once zoomed) and pinch zooms. Trackpad: a
/// drawn cursor moves exactly with the finger, taps click at the cursor, a hold presses and drags. Pure: feed it
/// touches with their times (one clock), call `hold(at:)` at `holdDueAt`, send what comes back.
public struct ScreenPad: Sendable {
  public private(set) var mode: PadMode = .direct
  public private(set) var view: ScreenView = .fit
  /// The trackpad cursor in remote px; nil until there is a remote size.
  public private(set) var cursor: ScreenPoint?
  public private(set) var remote: Extent = .zero
  public private(set) var frame: Extent = .zero
  public var fit: Fit { ScreenGeometry.fit(remote, in: frame) }

  private struct Touch: Sendable {
    var x: Double, y: Double
    let startX: Double, startY: Double
  }

  private enum Phase: Sendable { case idle, one, move, hold, two, scroll, pinch, done }

  private let tuning: PadTuning
  private var touches: [Int: Touch] = [:]
  private var order: [Int] = []
  private var phase: Phase = .idle
  private var startAt: Int64 = 0
  private var twoAt: Int64 = 0
  private var twoMoved = false
  private var center = ScreenPoint(0, 0)
  private var startCenter = ScreenPoint(0, 0)
  private var spread = 1.0
  private var startSpread = 1.0
  private var holdId: Int?
  private var lastTap: (at: Int64, count: Int)?
  private var lastClick: (at: Int64, point: ScreenPoint, count: Int)?
  private var buttonDown = false
  private var dragAt: ScreenPoint?
  private var wheelRest = ScreenPoint(0, 0)

  public init(tuning: PadTuning = PadTuning()) {
    self.tuning = tuning
  }

  public mutating func setRemote(_ size: Extent) {
    guard size != remote, !size.isEmpty else { return }
    remote = size
    cursor = cursor.map { ScreenPoint($0.x.clamped(0, size.width - 1), $0.y.clamped(0, size.height - 1)) } ?? ScreenPoint(size.width / 2, size.height / 2)
    view = ScreenGeometry.clamp(view, fit: fit, frame: frame)
  }

  public mutating func setFrame(_ size: Extent) {
    guard size != frame, !size.isEmpty else { return }
    let from = frame
    frame = size
    view = ScreenGeometry.resize(view, from: from, to: size, fit: fit)
  }

  /// Switching modes lets go of anything held, so no button stays down on the remote.
  public mutating func setMode(_ next: PadMode) -> PadOutput {
    guard next != mode else { return .none }
    let out = cancel()
    mode = next
    return out
  }

  public mutating func recenter() {
    view = .fit
    if !remote.isEmpty { cursor = ScreenPoint(remote.width / 2, remote.height / 2) }
  }

  /// A still finger is due to become a hold at this time; nil when none is waiting.
  public var holdDueAt: Int64? { phase == .one ? startAt + tuning.holdMs : nil }

  private var activeTouches: [Touch] { order.compactMap { touches[$0] } }

  public mutating func down(_ id: Int, _ x: Double, _ y: Double, at: Int64) -> PadOutput {
    touches[id] = Touch(x: x, y: y, startX: x, startY: y)
    order.append(id)
    switch touches.count {
    case 1:
      phase = .one
      startAt = at
    case 2:
      if phase == .one || phase == .move {
        // a second finger ends a direct drag: the button lets go where the first finger is
        let out = mode == .direct && phase == .move ? endDrag() : []
        phase = .two
        twoAt = at
        twoMoved = false
        lastTap = nil
        let pair = activeTouches
        center = mid(pair[0], pair[1])
        startCenter = center
        spread = max(1, dist(pair[0], pair[1]))
        startSpread = spread
        return PadOutput(out)
      } else if phase != .hold {
        phase = .done
      }
    default:
      if phase != .hold {
        let out = mode == .direct && phase == .move ? endDrag() : []
        phase = .done
        return PadOutput(out)
      }
    }
    return .none
  }

  public mutating func move(_ id: Int, _ x: Double, _ y: Double, at: Int64) -> PadOutput {
    guard var t = touches[id] else { return .none }
    let px = t.x, py = t.y
    t.x = x
    t.y = y
    touches[id] = t
    switch phase {
    case .one:
      if hypot(x - t.startX, y - t.startY) <= tuning.tapSlop { return .none }
      phase = .move
      lastTap = nil
      return mode == .direct ? startDrag(t) : moveCursor(x - t.startX, y - t.startY)
    case .move, .hold:
      if phase == .hold && id != holdId { return .none }
      if x == px && y == py { return .none }
      if mode == .direct {
        if phase == .hold { return .none }
        guard let pt = ScreenGeometry.toRemote(x, y, fit: fit, view: view, remote: remote) else { return .none }
        dragAt = pt
        return PadOutput([.mouse(type: "mouseMoved", x: pt.x, y: pt.y, button: "left")])
      }
      return moveCursor(x - px, y - py)
    case .two, .scroll, .pinch:
      return twoFingers()
    default:
      return .none
    }
  }

  public mutating func up(_ id: Int, at: Int64) -> PadOutput {
    guard let t = touches.removeValue(forKey: id) else { return .none }
    order.removeAll { $0 == id }
    let left = touches.count
    var out = PadOutput.none
    switch phase {
    case .one:
      if mode == .direct {
        if let pt = ScreenGeometry.toRemote(t.x, t.y, fit: fit, view: view, remote: remote, clamp: false) {
          out = PadOutput(click(pt, "left", directCount(pt, at)), feedback: .light)
        }
      } else {
        let count = lastTap.map { $0.count == 1 && at - $0.at <= tuning.doubleTapMs ? 2 : 1 } ?? 1
        lastTap = (at, count)
        if let c = cursor { out = PadOutput(click(c, "left", count), feedback: .light) }
      }
    case .move:
      if mode == .direct { out = PadOutput(endDrag()) }
    case .hold:
      if id == holdId || left == 0 {
        if mode == .trackpad, let c = cursor {
          buttonDown = false
          out = PadOutput([.mouse(type: "mouseReleased", x: c.x, y: c.y, button: "left", clickCount: 1)])
        }
        phase = left > 0 ? .done : .idle
      }
    case .two:
      if left == 0 && !twoMoved && at - twoAt <= tuning.twoTapMs {
        let pt = mode == .trackpad ? cursor : ScreenGeometry.toRemote(center.x, center.y, fit: fit, view: view, remote: remote, clamp: false)
        if let pt { out = PadOutput(click(pt, "right", 1), feedback: .light) }
      } else if left == 1 {
        twoMoved = twoMoved || at - twoAt > tuning.twoTapMs
      }
    case .scroll, .pinch:
      phase = .done
    default:
      break
    }
    if left == 0 { phase = .idle }
    return out
  }

  /// Call at `holdDueAt`: direct mode right-clicks where the finger rests; trackpad mode presses for a drag.
  public mutating func hold(at: Int64) -> PadOutput {
    guard phase == .one, at >= startAt + tuning.holdMs else { return .none }
    phase = .hold
    holdId = order.first
    lastTap = nil
    if mode == .direct {
      guard let t = activeTouches.first,
            let pt = ScreenGeometry.toRemote(t.startX, t.startY, fit: fit, view: view, remote: remote, clamp: false) else { return .none }
      return PadOutput(click(pt, "right", 1), feedback: .medium)
    }
    guard let c = cursor else { return .none }
    buttonDown = true
    return PadOutput([.mouse(type: "mouseMoved", x: c.x, y: c.y), .mouse(type: "mousePressed", x: c.x, y: c.y, button: "left", clickCount: 1)], feedback: .medium)
  }

  /// The system took the touches: a held button lets go.
  public mutating func cancel() -> PadOutput {
    var out: [RemoteEvent] = []
    if buttonDown, let at = mode == .trackpad ? cursor : dragAt {
      out.append(.mouse(type: "mouseReleased", x: at.x, y: at.y, button: "left", clickCount: 1))
    }
    buttonDown = false
    dragAt = nil
    touches.removeAll()
    order.removeAll()
    phase = .idle
    lastTap = nil
    return PadOutput(out)
  }

  private func click(_ pt: ScreenPoint, _ button: String, _ count: Int) -> [RemoteEvent] {
    [
      .mouse(type: "mouseMoved", x: pt.x, y: pt.y),
      .mouse(type: "mousePressed", x: pt.x, y: pt.y, button: button, clickCount: count),
      .mouse(type: "mouseReleased", x: pt.x, y: pt.y, button: button, clickCount: count),
    ]
  }

  private mutating func directCount(_ pt: ScreenPoint, _ at: Int64) -> Int {
    var count = 1
    if let last = lastClick, at - last.at <= tuning.doubleClickMs, hypot(pt.x - last.point.x, pt.y - last.point.y) <= tuning.doubleClickSlop {
      count = min(3, last.count + 1)
    }
    lastClick = (at, pt, count)
    return count
  }

  private mutating func startDrag(_ t: Touch) -> PadOutput {
    guard let start = ScreenGeometry.toRemote(t.startX, t.startY, fit: fit, view: view, remote: remote, clamp: false) else {
      phase = .done
      return .none
    }
    let now = ScreenGeometry.toRemote(t.x, t.y, fit: fit, view: view, remote: remote) ?? start
    buttonDown = true
    dragAt = now
    lastClick = nil
    return PadOutput([
      .mouse(type: "mouseMoved", x: start.x, y: start.y),
      .mouse(type: "mousePressed", x: start.x, y: start.y, button: "left", clickCount: 1),
      .mouse(type: "mouseMoved", x: now.x, y: now.y, button: "left"),
    ])
  }

  private mutating func endDrag() -> [RemoteEvent] {
    let at = dragAt, wasDown = buttonDown
    buttonDown = false
    dragAt = nil
    guard wasDown, let at else { return [] }
    return [.mouse(type: "mouseReleased", x: at.x, y: at.y, button: "left", clickCount: 1)]
  }

  private mutating func moveCursor(_ dx: Double, _ dy: Double) -> PadOutput {
    guard let c = cursor else { return .none }
    let next = ScreenGeometry.moveCursor(c, dx: dx, dy: dy, fit: fit, view: view, remote: remote)
    cursor = next
    view = ScreenGeometry.follow(view, cursor: next, fit: fit, frame: frame, margin: tuning.followMargin)
    return PadOutput([.mouse(type: "mouseMoved", x: next.x, y: next.y, button: buttonDown ? "left" : "none")])
  }

  private mutating func twoFingers() -> PadOutput {
    let pair = activeTouches
    guard pair.count == 2 else { return .none }
    let now = mid(pair[0], pair[1])
    let nowSpread = max(1, dist(pair[0], pair[1]))
    let previous = center, previousSpread = spread
    center = now
    spread = nowSpread
    switch phase {
    case .two:
      if abs(nowSpread / startSpread - 1) > tuning.pinchRatio {
        phase = .pinch
        twoMoved = true
        view = ScreenGeometry.zoom(view, factor: nowSpread / startSpread, cx: now.x, cy: now.y, dx: now.x - startCenter.x, dy: now.y - startCenter.y, fit: fit, frame: frame)
        return .none
      }
      if hypot(now.x - startCenter.x, now.y - startCenter.y) <= tuning.scrollSlop { return .none }
      phase = .scroll
      twoMoved = true
      return scroll(now.x - startCenter.x, now.y - startCenter.y, at: now)
    case .scroll:
      return scroll(now.x - previous.x, now.y - previous.y, at: now)
    default:
      view = ScreenGeometry.zoom(view, factor: nowSpread / previousSpread, cx: now.x, cy: now.y, dx: now.x - previous.x, dy: now.y - previous.y, fit: fit, frame: frame)
      return .none
    }
  }

  /// Zoomed in, two fingers pan; otherwise they turn the wheel, natural direction, at the cursor or under the fingers.
  private mutating func scroll(_ dx: Double, _ dy: Double, at: ScreenPoint) -> PadOutput {
    if view.scale > 1.01 {
      view = ScreenGeometry.pan(view, dx: dx, dy: dy, fit: fit, frame: frame)
      return .none
    }
    guard let pt = mode == .trackpad ? cursor : ScreenGeometry.toRemote(at.x, at.y, fit: fit, view: view, remote: remote) else { return .none }
    let v = Self.wheelSteps(rest: wheelRest.y, fingerDelta: dy, step: tuning.wheelStep)
    let h = Self.wheelSteps(rest: wheelRest.x, fingerDelta: dx, step: tuning.wheelStep)
    wheelRest = ScreenPoint(h.rest, v.rest)
    if v.steps == 0 && h.steps == 0 { return .none }
    return PadOutput([.wheel(x: pt.x, y: pt.y, deltaX: Double(h.steps) * tuning.wheelPx, deltaY: Double(v.steps) * tuning.wheelPx)])
  }

  /// Wheel notches from finger travel, natural scrolling: fingers moving up turn the wheel down. The remainder carries.
  public static func wheelSteps(rest: Double, fingerDelta: Double, step: Double) -> (steps: Int, rest: Double) {
    let total = rest - fingerDelta
    let steps = Int(total / step)
    return (steps, total - Double(steps) * step)
  }

  private func mid(_ a: Touch, _ b: Touch) -> ScreenPoint { ScreenPoint((a.x + b.x) / 2, (a.y + b.y) / 2) }
  private func dist(_ a: Touch, _ b: Touch) -> Double { hypot(a.x - b.x, a.y - b.y) }
}
