import CryptoKit
import Foundation
import Synchronization

/// One frame of the sealed relay tunnel (protocol.md 3.2, src/mobile/transport/relay.ts `RelayFrame`).
public struct RelayFrame: Sendable, Hashable {
  /// `req`, `body`, `cancel`, `ctl`, `ping` (to the place); `head`, `data`, `bytes`, `end`, `err`, `ctl` (to the phone).
  public var t: String
  /// The request id: 12 chars `[a-z2-7]`.
  public var r: String
  /// Link service time, ms.
  public var ts: Double?
  public var method: String?
  public var path: String?
  /// Header names lowercased, as the Fetch `Headers` of the TypeScript client gives them.
  public var headers: [String: String]?
  public var status: Int?
  public var end: Bool?
  /// A base64url body chunk.
  public var d: String?
  /// A binary body chunk (`bytes` frames).
  public var b: Data?
  public var message: String?
  /// On `head`: when the place's link agent started, in link service time.
  public var since: Double?
  public var op: String?
  public var data: JSONValue?
  public var ok: Bool?
  public var error: String?
  public var n: Int?

  public init(t: String, r: String, method: String? = nil, path: String? = nil, headers: [String: String]? = nil, end: Bool? = nil, d: String? = nil, op: String? = nil, data: JSONValue? = nil) {
    self.t = t
    self.r = r
    self.method = method
    self.path = path
    self.headers = headers
    self.end = end
    self.d = d
    self.op = op
    self.data = data
  }

  /// The frame's JSON text with `ts` appended, in the key order `JSON.stringify` gives the TypeScript client's frames.
  func json(ts: Double) -> String {
    var out = "{"
    var first = true
    func key(_ name: String) {
      if !first { out += "," }
      first = false
      out += JSText.quoted(name) + ":"
    }
    key("t"); out += JSText.quoted(t)
    key("r"); out += JSText.quoted(r)
    if let method { key("method"); out += JSText.quoted(method) }
    if let path { key("path"); out += JSText.quoted(path) }
    if let headers {
      key("headers")
      out += "{" + headers.sorted { $0.key < $1.key }.map { JSText.quoted($0.key) + ":" + JSText.quoted($0.value) }.joined(separator: ",") + "}"
    }
    if let d { key("d"); out += JSText.quoted(d) }
    if let end { key("end"); out += end ? "true" : "false" }
    if let op { key("op"); out += JSText.quoted(op) }
    if let data { key("data"); out += JSText.value(data) }
    key("ts"); out += JSText.number(ts)
    out += "}"
    return out
  }

  /// A decoded plaintext: JSON, or the binary `bytes` form `0x01 | r (12 latin1) | ts (float64 BE) | bytes`.
  static func decode(_ plain: Data) -> RelayFrame? {
    let bytes = [UInt8](plain)
    if bytes.first == 1 && bytes.count >= 21 {
      let r = String(decoding: bytes[1..<13], as: Unicode.ASCII.self)
      let bits = bytes[13..<21].reduce(UInt64(0)) { $0 << 8 | UInt64($1) }
      var frame = RelayFrame(t: "bytes", r: r)
      frame.ts = Double(bitPattern: bits)
      frame.b = Data(bytes[21...])
      return frame
    }
    guard let object = try? JSONDecoder().decode(JSONObject.self, from: plain), let t = object["t"]?.stringValue else { return nil }
    var frame = RelayFrame(t: t, r: object["r"]?.stringValue ?? "")
    frame.ts = object["ts"]?.doubleValue
    frame.method = object["method"]?.stringValue
    frame.path = object["path"]?.stringValue
    frame.headers = object["headers"]?.objectValue?.compactMapValues(\.stringValue)
    frame.status = object["status"]?.intValue
    frame.end = object["end"]?.boolValue
    frame.d = object["d"]?.stringValue
    frame.message = object["message"]?.stringValue
    frame.since = object["since"]?.doubleValue
    frame.op = object["op"]?.stringValue
    frame.data = object["data"]
    frame.ok = object["ok"]?.boolValue
    frame.error = object["error"]?.stringValue
    frame.n = object["n"]?.intValue
    return frame
  }
}

/// JSON text the way JavaScript's `JSON.stringify` writes it (no `\/`, control characters as `\u00xx`).
enum JSText {
  static func quoted(_ text: String) -> String {
    var out = "\""
    for scalar in text.unicodeScalars {
      switch scalar {
      case "\"": out += "\\\""
      case "\\": out += "\\\\"
      case "\u{08}": out += "\\b"
      case "\u{0C}": out += "\\f"
      case "\n": out += "\\n"
      case "\r": out += "\\r"
      case "\t": out += "\\t"
      case _ where scalar.value < 0x20: out += String(format: "\\u%04x", scalar.value)
      default: out.unicodeScalars.append(scalar)
      }
    }
    return out + "\""
  }

  static func number(_ value: Double) -> String {
    guard value.isFinite else { return "null" }
    if value == value.rounded(), abs(value) < 9.007_199_254_740_992e15 { return String(Int64(value)) }
    return String(value)
  }

  static func value(_ value: JSONValue) -> String {
    switch value {
    case .null: "null"
    case .bool(let flag): flag ? "true" : "false"
    case .number(let n): number(n)
    case .string(let text): quoted(text)
    case .array(let items): "[" + items.map(Self.value).joined(separator: ",") + "]"
    case .object(let members): "{" + members.sorted { $0.key < $1.key }.map { quoted($0.key) + ":" + Self.value($0.value) }.joined(separator: ",") + "}"
    }
  }
}

/// Link service time: the phone's clock, corrected by the link service's `Date` header once they are 3 s or more apart,
/// so a phone whose clock is off still passes the place's 5-minute frame check (relay.ts:30-40).
public final class RelayClock: Sendable {
  private let offset = Mutex<Double>(0)
  private let system: @Sendable () -> Double

  public init(system: @escaping @Sendable () -> Double = { Date().timeIntervalSince1970 * 1000 }) {
    self.system = system
  }

  public var now: Double { system() + offset.withLock { $0 } }

  /// Takes the `Date` header of a link service answer.
  public func note(dateHeader: String?) {
    guard let dateHeader, let at = Self.httpDate(dateHeader) else { return }
    let measured = at.timeIntervalSince1970 * 1000 + 500 - system()
    offset.withLock { $0 = abs(measured) < 3000 ? 0 : measured }
  }

  static func httpDate(_ text: String) -> Date? {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = TimeZone(identifier: "GMT")
    formatter.dateFormat = "EEE, dd MMM yyyy HH:mm:ss zzz"
    return formatter.date(from: text)
  }
}

/// The replay guard: refuses a frame whose time is more than 5 minutes from link service time, or whose iv was seen in
/// the last 10 minutes (relay.ts `frameGuard`). One guard per channel.
public final class FrameGuard: Sendable {
  private struct State { var seen: [String: Double] = [:]; var order: [String] = [] }
  private let state = Mutex(State())
  private let now: @Sendable () -> Double
  static let skew: Double = 5 * 60_000

  public init(now: @escaping @Sendable () -> Double) {
    self.now = now
  }

  /// `iv`: the first 16 base64url chars of a relay frame, or base64url of the 12 iv bytes on the direct path.
  public func admit(iv: String, ts: Double?) -> Bool {
    let time = now()
    guard let ts, ts.isFinite, abs(time - ts) <= Self.skew else { return false }
    return state.withLock { state in
      guard state.seen[iv] == nil else { return false }
      state.seen[iv] = time
      state.order.append(iv)
      while let oldest = state.order.first, let at = state.seen[oldest], time - at > 2 * Self.skew {
        state.seen[oldest] = nil
        state.order.removeFirst()
      }
      return true
    }
  }
}

extension RelayFrame {
  /// base64url of `iv | ciphertext | tag` of this frame (with `ts`) for one direction of `channel`.
  func sealed(key: SymmetricKey, channel: String, direction: String, ts: Double, iv: Data? = nil) throws(DuskError) -> String {
    try LinkCrypto.seal(Data(json(ts: ts).utf8), key: key, aad: "\(channel)|\(direction)", iv: iv).base64URLEncoded
  }

  /// Opens a sealed relay frame; nil when the replay guard refuses it. Throws when it does not open.
  static func open(_ sealed: String, key: SymmetricKey, channel: String, direction: String, guard frameGuard: FrameGuard) throws(DuskError) -> RelayFrame? {
    guard let raw = Data(base64URL: sealed) else { throw .decoding("relay frame is not base64url") }
    let plain = try LinkCrypto.open(raw, key: key, aad: "\(channel)|\(direction)")
    guard let frame = decode(plain) else { throw .decoding("relay frame is not a frame") }
    return frameGuard.admit(iv: String(sealed.prefix(16)), ts: frame.ts) ? frame : nil
  }
}
