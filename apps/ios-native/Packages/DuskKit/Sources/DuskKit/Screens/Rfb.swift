import CommonCrypto
import CoreGraphics
import Foundation

/// The remote screen as opaque pixels `0xFFRRGGBB`, row by row. Reallocated only when the desktop changes size.
public struct Framebuffer: Sendable {
  public private(set) var width: Int
  public private(set) var height: Int
  public internal(set) var pixels: [UInt32]

  static let opaque: UInt32 = 0xFF00_0000
  static let maxSide = 8192
  static let maxPixels = 40_000_000

  public init(width: Int, height: Int) {
    self.width = width
    self.height = height
    pixels = Array(repeating: Self.opaque, count: width * height)
  }

  mutating func resize(_ w: Int, _ h: Int) {
    guard w != width || h != height else { return }
    var next = Array(repeating: Self.opaque, count: w * h)
    let columns = min(w, width)
    for row in 0..<min(h, height) {
      for column in 0..<columns { next[row * w + column] = pixels[row * width + column] }
    }
    width = w
    height = h
    pixels = next
  }

  /// CopyRect: overlapping areas copy as if through a temporary, as RFB requires.
  mutating func copyRect(sx: Int, sy: Int, dx: Int, dy: Int, w: Int, h: Int) {
    let rows = sy < dy ? Array((0..<h).reversed()) : Array(0..<h)
    for row in rows {
      let from = (sy + row) * width + sx, to = (dy + row) * width + dx
      if sx < dx {
        for column in (0..<w).reversed() { pixels[to + column] = pixels[from + column] }
      } else {
        for column in 0..<w { pixels[to + column] = pixels[from + column] }
      }
    }
  }

  /// Refuses a screen too big to hold in memory before anything is allocated for it.
  static func check(_ w: Int, _ h: Int) throws(RfbError) {
    if w > maxSide || h > maxSide || w * h > maxPixels { throw RfbError("The computer's screen is too big to show on this phone.") }
  }

  /// The pixels as an image (they are copied, so the stream may keep drawing).
  public func image() -> CGImage? {
    guard width > 0, height > 0 else { return nil }
    let data = pixels.withUnsafeBufferPointer { Data(buffer: $0) }
    guard let provider = CGDataProvider(data: data as CFData) else { return nil }
    return CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width * 4,
                   space: CGColorSpaceCreateDeviceRGB(),
                   bitmapInfo: CGBitmapInfo(rawValue: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.noneSkipFirst.rawValue),
                   provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
  }
}

public struct RfbError: Error, Sendable, Equatable {
  public var reason: String
  init(_ reason: String) { self.reason = reason }
}

/// What the client says and hears for one `feed`, in order.
public enum RfbOutput: Sendable, Equatable {
  case send(Data)
  case ready(width: Int, height: Int, name: String)
  case resize(width: Int, height: Int)
  /// A whole FramebufferUpdate is applied to `RfbClient.framebuffer`.
  case update
  case clipboard(String)
  /// The session is over: the server's reason, or what was wrong with what it sent.
  case failure(String)
}

/// Client-to-server messages (RFC 6143 7.5), big-endian.
public enum RfbMessages {
  static let raw: Int32 = 0
  static let copyRect: Int32 = 1
  static let desktopSize: Int32 = -223
  static let encodingList: [Int32] = [copyRect, raw, desktopSize]

  /// 32 bits per pixel, depth 24, little-endian true colour: bytes arrive blue, green, red, unused.
  static func pixelFormat() -> Data {
    Data([0, 0, 0, 0, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0])
  }

  static func encodings(_ list: [Int32] = encodingList) -> Data {
    var out = Data([2, 0])
    out.append(u16(list.count))
    for encoding in list { out.append(u32(UInt32(bitPattern: encoding))) }
    return out
  }

  static func updateRequest(incremental: Bool, x: Int, y: Int, w: Int, h: Int) -> Data {
    Data([3, incremental ? 1 : 0]) + u16(x) + u16(y) + u16(w) + u16(h)
  }

  public static func key(down: Bool, keysym: UInt32) -> Data { Data([4, down ? 1 : 0, 0, 0]) + u32(keysym) }

  static func pointer(mask: Int, x: Int, y: Int) -> Data { Data([5, UInt8(mask & 0xFF)]) + u16(x) + u16(y) }

  /// ClientCutText is Latin-1 only; other characters go as `?`.
  static func cutText(_ text: String) -> Data {
    let bytes = Data(text.unicodeScalars.map { $0.value <= 0xFF ? UInt8($0.value) : UInt8(ascii: "?") })
    return Data([6, 0, 0, 0]) + u32(UInt32(bytes.count)) + bytes
  }

  static func u16(_ value: Int) -> Data { Data([UInt8((value >> 8) & 0xFF), UInt8(value & 0xFF)]) }
  static func u32(_ value: UInt32) -> Data { Data([UInt8(value >> 24), UInt8((value >> 16) & 0xFF), UInt8((value >> 8) & 0xFF), UInt8(value & 0xFF)]) }
}

/// The phone's pointer as RFB PointerEvents: the button mask lives here, so a press and its release bracket every move
/// between them. Wheel turns are buttons 4 to 7, pressed and let go once per notch.
public struct RfbPointer: Sendable {
  public static let left = 1, middle = 2, right = 4, wheelUp = 8, wheelDown = 16, wheelLeft = 32, wheelRight = 64
  static let maxNotches = 20

  public private(set) var mask = 0
  let wheelPx: Double

  public init(wheelPx: Double = 80) { self.wheelPx = wheelPx }

  public mutating func reset() { mask = 0 }

  static func bit(_ button: String) -> Int {
    switch button {
    case "left": left
    case "middle": middle
    case "right": right
    default: 0
    }
  }

  public mutating func encode(_ event: RemoteEvent, width: Int, height: Int) -> [Data] {
    guard width > 0, height > 0 else { return [] }
    func x(_ v: Double) -> Int { min(max(Int(v), 0), width - 1) }
    func y(_ v: Double) -> Int { min(max(Int(v), 0), height - 1) }
    switch event {
    case .mouse(let type, let px, let py, let button, _):
      if type == "mousePressed" { mask |= Self.bit(button) }
      if type == "mouseReleased" { mask &= ~Self.bit(button) }
      return [RfbMessages.pointer(mask: mask, x: x(px), y: y(py))]
    case .wheel(let px, let py, let deltaX, let deltaY):
      var out: [Data] = []
      func turn(_ delta: Double, _ less: Int, _ more: Int) {
        guard delta != 0 else { return }
        let notches = min(max(Int((abs(delta) / wheelPx).rounded()), 1), Self.maxNotches)
        let button = delta < 0 ? less : more
        for _ in 0..<notches {
          out.append(RfbMessages.pointer(mask: mask | button, x: x(px), y: y(py)))
          out.append(RfbMessages.pointer(mask: mask, x: x(px), y: y(py)))
        }
      }
      turn(deltaY, Self.wheelUp, Self.wheelDown)
      turn(deltaX, Self.wheelLeft, Self.wheelRight)
      return out
    }
  }
}

/// X11 keysyms, the key names RFB's KeyEvent carries (RFC 6143 7.5.4).
public enum Keysyms {
  public static let backspace: UInt32 = 0xFF08, tab: UInt32 = 0xFF09, returnKey: UInt32 = 0xFF0D, escape: UInt32 = 0xFF1B
  public static let home: UInt32 = 0xFF50, left: UInt32 = 0xFF51, up: UInt32 = 0xFF52, right: UInt32 = 0xFF53, down: UInt32 = 0xFF54
  public static let pageUp: UInt32 = 0xFF55, pageDown: UInt32 = 0xFF56, end: UInt32 = 0xFF57, delete: UInt32 = 0xFFFF

  /// A typed character: Latin-1 is its own keysym, anything else is 0x01000000 plus its code point.
  public static func forScalar(_ scalar: Unicode.Scalar) -> UInt32 {
    let value = scalar.value
    switch value {
    case 0x0A, 0x0D: return returnKey
    case 0x09: return tab
    case 0x08: return backspace
    case 0x7F: return delete
    case 0x1B: return escape
    case 0x20...0x7E, 0xA0...0xFF: return value
    default: return 0x0100_0000 | value
    }
  }
}

/// A minimal RFB 3.8 client (also 3.7 and 3.3) as a byte-stream state machine: `feed` takes whatever bytes the socket
/// delivers, split or joined at any point, and returns what to send and what happened. Security None or VNC
/// authentication, Raw and CopyRect rectangles and the DesktopSize pseudo-encoding. After the first full update, the
/// next one is asked for only through `requestUpdate`, so a slow screen sets the pace.
public final class RfbClient {
  public private(set) var framebuffer = Framebuffer(width: 0, height: 0)
  public private(set) var ready = false
  public private(set) var name = ""

  private enum State { case version, security33, securityTypes, challenge, securityResult, reason, serverInit, message, updateHeader, rectHeader, raw, copyRect, colourMap, cutText }

  private let password: String?
  private var state = State.version
  private var failed = false
  private var minor = 8
  private var buffer: [UInt8] = []
  private var start = 0
  private var rects = 0
  private var rx = 0, ry = 0, rw = 0, rh = 0, done = 0
  private var out: [RfbOutput] = []

  static let none = 1, vncAuth = 2
  static let maxText = 1 << 22

  public init(password: String?) {
    self.password = password
  }

  public func feed(_ bytes: Data) -> [RfbOutput] {
    out = []
    guard !failed else { return [] }
    buffer.append(contentsOf: bytes)
    do throws(RfbError) {
      while !failed, try step() {}
    } catch {
      fail(error.reason)
    }
    if start == buffer.count {
      buffer.removeAll(keepingCapacity: true)
      start = 0
    } else if start > 65_536 {
      buffer.removeFirst(start)
      start = 0
    }
    return out
  }

  /// The next change on the whole screen; nil before the session is up.
  public func requestUpdate(incremental: Bool = true) -> Data? {
    guard ready, !failed else { return nil }
    return RfbMessages.updateRequest(incremental: incremental, x: 0, y: 0, w: framebuffer.width, h: framebuffer.height)
  }

  private func fail(_ reason: String) {
    guard !failed else { return }
    failed = true
    ready = false
    out.append(.failure(reason))
  }

  private var available: Int { buffer.count - start }
  private func u8(_ at: Int) -> Int { Int(buffer[start + at]) }
  private func u16(_ at: Int) -> Int { (u8(at) << 8) | u8(at + 1) }
  private func u32(_ at: Int) -> UInt32 { (UInt32(u8(at)) << 24) | (UInt32(u8(at + 1)) << 16) | (UInt32(u8(at + 2)) << 8) | UInt32(u8(at + 3)) }
  private func s32(_ at: Int) -> Int32 { Int32(bitPattern: u32(at)) }
  private func take(_ n: Int) { start += n }
  private func latin1(_ at: Int, _ n: Int) -> String { String(buffer[(start + at)..<(start + at + n)].map { Character(Unicode.Scalar($0)) }) }
  private func utf8(_ at: Int, _ n: Int) -> String { String(decoding: buffer[(start + at)..<(start + at + n)], as: UTF8.self) }

  private func length(_ at: Int) throws(RfbError) -> Int {
    let n = u32(at)
    if n > UInt32(Self.maxText) { throw RfbError("The computer sent a message too large to read.") }
    return Int(n)
  }

  private func send(_ data: Data) { out.append(.send(data)) }

  private func clientInit() {
    send(Data([1]))
    state = .serverInit
  }

  private func inBounds() throws(RfbError) {
    if rx + rw > framebuffer.width || ry + rh > framebuffer.height { throw RfbError("The computer sent a picture outside its screen.") }
  }

  private func nextRect() {
    rects -= 1
    if rects <= 0 { finishUpdate() } else { state = .rectHeader }
  }

  private func finishUpdate() {
    state = .message
    out.append(.update)
  }

  /// One state's worth of work; false when it needs more bytes.
  private func step() throws(RfbError) -> Bool {
    switch state {
    case .version:
      guard available >= 12 else { return false }
      let line = latin1(0, 12)
      guard let match = line.wholeMatch(of: /RFB (\d{3})\.(\d{3})\n/), let major = Int(match.1), let theirs = Int(match.2) else {
        throw RfbError("This isn't a VNC desktop.")
      }
      guard major == 3 else { throw RfbError("This VNC desktop speaks a version this phone doesn't.") }
      minor = theirs >= 8 ? 8 : theirs == 7 ? 7 : 3
      take(12)
      send(Data("RFB 003.00\(minor)\n".utf8))
      state = minor == 3 ? .security33 : .securityTypes
      return true
    case .security33:
      guard available >= 4 else { return false }
      let type = Int(s32(0))
      take(4)
      switch type {
      case 0: state = .reason
      case Self.none: clientInit()
      case Self.vncAuth: state = .challenge
      default: throw RfbError("This VNC desktop asks for a sign-in this phone doesn't support.")
      }
      return true
    case .securityTypes:
      guard available >= 1 else { return false }
      let n = u8(0)
      if n == 0 {
        take(1)
        state = .reason
        return true
      }
      guard available >= 1 + n else { return false }
      let types = (0..<n).map { u8(1 + $0) }
      take(1 + n)
      let chosen: Int
      if !(password ?? "").isEmpty, types.contains(Self.vncAuth) {
        chosen = Self.vncAuth
      } else if types.contains(Self.none) {
        chosen = Self.none
      } else if types.contains(Self.vncAuth) {
        chosen = Self.vncAuth
      } else {
        throw RfbError("This VNC desktop asks for a sign-in this phone doesn't support.")
      }
      send(Data([UInt8(chosen)]))
      if chosen == Self.vncAuth { state = .challenge } else if minor >= 8 { state = .securityResult } else { clientInit() }
      return true
    case .challenge:
      guard available >= 16 else { return false }
      let challenge = Data(buffer[start..<(start + 16)])
      take(16)
      send(VncAuth.response(password: password ?? "", challenge: challenge))
      state = .securityResult
      return true
    case .securityResult:
      guard available >= 4 else { return false }
      let result = s32(0)
      take(4)
      if result == 0 { clientInit() } else if minor >= 8 { state = .reason } else { throw RfbError("The computer turned down its password.") }
      return true
    case .reason:
      guard available >= 4 else { return false }
      let n = try length(0)
      guard available >= 4 + n else { return false }
      let reason = utf8(4, n).trimmingCharacters(in: .whitespacesAndNewlines)
      take(4 + n)
      throw RfbError(reason.isEmpty ? "The computer refused the connection." : reason)
    case .serverInit:
      guard available >= 24 else { return false }
      let n = try length(20)
      guard available >= 24 + n else { return false }
      let w = u16(0), h = u16(2)
      try Framebuffer.check(w, h)
      name = utf8(24, n)
      take(24 + n)
      framebuffer = Framebuffer(width: w, height: h)
      send(RfbMessages.pixelFormat())
      send(RfbMessages.encodings())
      ready = true
      state = .message
      out.append(.ready(width: w, height: h, name: name))
      send(RfbMessages.updateRequest(incremental: false, x: 0, y: 0, w: w, h: h))
      return true
    case .message:
      guard available >= 1 else { return false }
      switch u8(0) {
      case 0: state = .updateHeader
      case 1: state = .colourMap
      case 2: take(1)
      case 3: state = .cutText
      case let type: throw RfbError("The computer sent message \(type), which this phone can't read.")
      }
      return true
    case .updateHeader:
      guard available >= 4 else { return false }
      rects = u16(2)
      take(4)
      if rects == 0 { finishUpdate() } else { state = .rectHeader }
      return true
    case .rectHeader:
      guard available >= 12 else { return false }
      rx = u16(0); ry = u16(2); rw = u16(4); rh = u16(6)
      let encoding = s32(8)
      take(12)
      switch encoding {
      case RfbMessages.raw:
        try inBounds()
        done = 0
        if rw * rh == 0 { nextRect() } else { state = .raw }
      case RfbMessages.copyRect:
        try inBounds()
        state = .copyRect
      case RfbMessages.desktopSize:
        try Framebuffer.check(rw, rh)
        framebuffer.resize(rw, rh)
        out.append(.resize(width: rw, height: rh))
        nextRect()
      default:
        throw RfbError("The computer sent a picture in a format this phone can't read.")
      }
      return true
    case .raw:
      let total = rw * rh
      let n = min(available / 4, total - done)
      guard n > 0 else { return false }
      let width = framebuffer.width
      buffer.withUnsafeBufferPointer { bytes in
        framebuffer.pixels.withUnsafeMutableBufferPointer { pixels in
          var at = start
          for i in done..<(done + n) {
            let column = i % rw, row = i / rw
            pixels[(ry + row) * width + rx + column] = Framebuffer.opaque | (UInt32(bytes[at + 2]) << 16) | (UInt32(bytes[at + 1]) << 8) | UInt32(bytes[at])
            at += 4
          }
        }
      }
      take(n * 4)
      done += n
      if done == total { nextRect() }
      return true
    case .copyRect:
      guard available >= 4 else { return false }
      let sx = u16(0), sy = u16(2)
      take(4)
      if sx + rw > framebuffer.width || sy + rh > framebuffer.height { throw RfbError("The computer sent a picture outside its screen.") }
      framebuffer.copyRect(sx: sx, sy: sy, dx: rx, dy: ry, w: rw, h: rh)
      nextRect()
      return true
    case .colourMap:
      guard available >= 6 else { return false }
      let n = u16(4)
      guard available >= 6 + n * 6 else { return false }
      take(6 + n * 6)
      state = .message
      return true
    case .cutText:
      guard available >= 8 else { return false }
      let n = try length(4)
      guard available >= 8 + n else { return false }
      let clip = latin1(8, n)
      take(8 + n)
      state = .message
      out.append(.clipboard(clip))
      return true
    }
  }
}

/// VNC authentication's answer to its 16-byte challenge: single DES in ECB with the password's first eight Latin-1
/// bytes as the key, each byte's bits reversed (the RFB quirk). Only for this challenge: never a general-purpose cipher.
enum VncAuth {
  static func response(password: String, challenge: Data) -> Data {
    let raw = password.unicodeScalars.map { $0.value <= 0xFF ? UInt8($0.value) : UInt8(ascii: "?") }
    let key = (0..<8).map { $0 < raw.count ? reversed(raw[$0]) : 0 }
    var output = Data(count: challenge.count + kCCBlockSizeDES)
    var written = 0
    let status = output.withUnsafeMutableBytes { out in
      challenge.withUnsafeBytes { input in
        key.withUnsafeBytes { keyBytes in
          CCCrypt(CCOperation(kCCEncrypt), CCAlgorithm(kCCAlgorithmDES), CCOptions(kCCOptionECBMode), keyBytes.baseAddress, kCCKeySizeDES, nil,
                  input.baseAddress, challenge.count, out.baseAddress, out.count, &written)
        }
      }
    }
    guard status == kCCSuccess else { return Data(count: challenge.count) }
    return output.prefix(challenge.count)
  }

  static func reversed(_ byte: UInt8) -> UInt8 {
    var out: UInt8 = 0
    for bit in 0..<8 where byte & (1 << bit) != 0 { out |= 1 << (7 - bit) }
    return out
  }
}
