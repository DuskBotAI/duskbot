import Foundation

/// A width and height, in whatever unit the caller works in (points on the phone, css px on the remote page).
public struct Extent: Sendable, Hashable {
  public var width: Double
  public var height: Double

  public init(_ width: Double, _ height: Double) {
    self.width = width
    self.height = height
  }

  public static let zero = Extent(0, 0)
  public var isEmpty: Bool { width <= 0 || height <= 0 }
}

public struct ScreenPoint: Sendable, Hashable {
  public var x: Double
  public var y: Double

  public init(_ x: Double, _ y: Double) {
    self.x = x
    self.y = y
  }
}

/// Where the remote picture sits in the unzoomed frame: aspect-fit and centred, so the letterbox bars are `left` and
/// `top`. `scale` is frame points per remote pixel, the same on both axes.
public struct Fit: Sendable, Hashable {
  public var left: Double
  public var top: Double
  public var scale: Double
  public var width: Double
  public var height: Double
}

/// The zoom over the frame: a frame point q is drawn at `(x, y) + q * scale`.
public struct ScreenView: Sendable, Hashable {
  public var scale: Double
  public var x: Double
  public var y: Double

  public init(scale: Double = 1, x: Double = 0, y: Double = 0) {
    self.scale = scale
    self.x = x
    self.y = y
  }

  public static let fit = ScreenView()
}

/// One geometry for drawing and for touch: the picture, the cursor and every touch go through the same fit and view,
/// so a tap lands on the remote pixel drawn under the finger, letterbox and zoom included.
public enum ScreenGeometry {
  public static let maxZoom = 4.0

  public static func fit(_ remote: Extent, in frame: Extent) -> Fit {
    if remote.isEmpty || frame.isEmpty { return Fit(left: 0, top: 0, scale: 1, width: 0, height: 0) }
    let k = min(frame.width / remote.width, frame.height / remote.height)
    let w = remote.width * k, h = remote.height * k
    return Fit(left: (frame.width - w) / 2, top: (frame.height - h) / 2, scale: k, width: w, height: h)
  }

  /// A screen (zoomed frame) point as a remote pixel; nil when it falls outside the picture and `clamp` is off.
  public static func toRemote(_ x: Double, _ y: Double, fit: Fit, view: ScreenView, remote: Extent, clamp: Bool = true) -> ScreenPoint? {
    guard fit.scale > 0, !remote.isEmpty else { return nil }
    let rx = ((x - view.x) / view.scale - fit.left) / fit.scale
    let ry = ((y - view.y) / view.scale - fit.top) / fit.scale
    if !clamp && (rx < 0 || ry < 0 || rx > remote.width || ry > remote.height) { return nil }
    return ScreenPoint(rx.clamped(0, max(0, remote.width - 1)), ry.clamped(0, max(0, remote.height - 1)))
  }

  /// Where a remote pixel is drawn on the screen: the inverse of `toRemote`.
  public static func toScreen(_ rx: Double, _ ry: Double, fit: Fit, view: ScreenView) -> ScreenPoint {
    ScreenPoint(view.x + (fit.left + rx * fit.scale) * view.scale, view.y + (fit.top + ry * fit.scale) * view.scale)
  }

  /// Keeps the zoom in 1...maxZoom and the picture over the frame: an axis the zoomed picture overfills never shows
  /// past the picture's edge; an axis it does not fill stays centred.
  public static func clamp(_ view: ScreenView, fit: Fit, frame: Extent) -> ScreenView {
    let s = view.scale.clamped(1, maxZoom)
    func axis(_ offset: Double, _ start: Double, _ size: Double, _ extent: Double) -> Double {
      let shown = size * s
      if shown <= extent { return (extent - shown) / 2 - start * s }
      return offset.clamped(extent - (start + size) * s, -start * s)
    }
    return ScreenView(scale: s, x: axis(view.x, fit.left, fit.width, frame.width), y: axis(view.y, fit.top, fit.height, frame.height))
  }

  /// A pinch step: what was under the fingers' midpoint (before it moved by dx, dy) stays under it.
  public static func zoom(_ view: ScreenView, factor: Double, cx: Double, cy: Double, dx: Double, dy: Double, fit: Fit, frame: Extent) -> ScreenView {
    let s = (view.scale * factor).clamped(1, maxZoom)
    let ratio = s / view.scale
    let fromX = cx - dx, fromY = cy - dy
    return clamp(ScreenView(scale: s, x: cx - (fromX - view.x) * ratio, y: cy - (fromY - view.y) * ratio), fit: fit, frame: frame)
  }

  public static func pan(_ view: ScreenView, dx: Double, dy: Double, fit: Fit, frame: Extent) -> ScreenView {
    clamp(ScreenView(scale: view.scale, x: view.x + dx, y: view.y + dy), fit: fit, frame: frame)
  }

  /// Zoomed in, the view slides so the remote cursor stays `margin` inside the frame.
  public static func follow(_ view: ScreenView, cursor: ScreenPoint, fit: Fit, frame: Extent, margin: Double) -> ScreenView {
    guard view.scale > 1 else { return view }
    let qx = fit.left + cursor.x * fit.scale, qy = fit.top + cursor.y * fit.scale
    let onX = view.x + qx * view.scale, onY = view.y + qy * view.scale
    let x = onX < margin ? margin - qx * view.scale : onX > frame.width - margin ? frame.width - margin - qx * view.scale : view.x
    let y = onY < margin ? margin - qy * view.scale : onY > frame.height - margin ? frame.height - margin - qy * view.scale : view.y
    if x == view.x && y == view.y { return view }
    return clamp(ScreenView(scale: view.scale, x: x, y: y), fit: fit, frame: frame)
  }

  /// The same view in a frame that changed size (the phone turned): the same share of the frame stays in view.
  public static func resize(_ view: ScreenView, from: Extent, to: Extent, fit: Fit) -> ScreenView {
    if from.isEmpty { return clamp(view, fit: fit, frame: to) }
    return clamp(ScreenView(scale: view.scale, x: view.x * (to.width / from.width), y: view.y * (to.height / from.height)), fit: fit, frame: to)
  }

  /// Trackpad travel: the cursor moves exactly as far as the finger did on the glass, no acceleration.
  public static func moveCursor(_ cursor: ScreenPoint, dx: Double, dy: Double, fit: Fit, view: ScreenView, remote: Extent) -> ScreenPoint {
    let k = fit.scale * view.scale
    guard k > 0 else { return cursor }
    return ScreenPoint((cursor.x + dx / k).clamped(0, max(0, remote.width - 1)), (cursor.y + dy / k).clamped(0, max(0, remote.height - 1)))
  }

  /// Headless Chrome's frame metadata can describe the window, not the page (1280x720 for a 1280x577 page): the
  /// picture's own aspect decides the page height.
  public static func browserFrameSize(imageWidth: Int, imageHeight: Int, width: Int, height: Int) -> Extent {
    guard imageWidth > 0 else { return Extent(Double(width), Double(height)) }
    let depicted = Double(imageHeight) * Double(width) / Double(imageWidth)
    if abs(depicted - Double(height)) <= max(1, Double(width) / Double(imageWidth)) { return Extent(Double(width), Double(height)) }
    return Extent(Double(width), depicted.rounded())
  }

  /// Width and height from a JPEG's start-of-frame segment.
  public static func jpegSize(_ bytes: Data) -> (width: Int, height: Int)? {
    let b = [UInt8](bytes.prefix(64 * 1024))
    var at = 2
    func u16(_ i: Int) -> Int { Int(b[i]) << 8 | Int(b[i + 1]) }
    while at + 9 < b.count {
      guard b[at] == 0xFF else { return nil }
      let marker = b[at + 1]
      if (0xC0...0xC2).contains(marker) { return (u16(at + 7), u16(at + 5)) }
      at += 2 + u16(at + 2)
    }
    return nil
  }
}

extension Double {
  func clamped(_ low: Double, _ high: Double) -> Double { Swift.min(Swift.max(self, low), high) }
}
