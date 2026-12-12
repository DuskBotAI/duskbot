import Foundation

/// Any JSON value. Wire types keep the whole object they were decoded from so fields DuskKit does not model yet stay
/// readable by the UI and survive a round trip.
public enum JSONValue: Sendable, Hashable, Codable {
  case null
  case bool(Bool)
  case number(Double)
  case string(String)
  case array([JSONValue])
  case object([String: JSONValue])

  public init(from decoder: any Decoder) throws {
    let container = try decoder.singleValueContainer()
    if container.decodeNil() { self = .null }
    else if let value = try? container.decode(Bool.self) { self = .bool(value) }
    else if let value = try? container.decode(Double.self) { self = .number(value) }
    else if let value = try? container.decode(String.self) { self = .string(value) }
    else if let value = try? container.decode([JSONValue].self) { self = .array(value) }
    else { self = .object(try container.decode([String: JSONValue].self)) }
  }

  public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()
    switch self {
    case .null: try container.encodeNil()
    case .bool(let value): try container.encode(value)
    case .number(let value): try container.encode(value)
    case .string(let value): try container.encode(value)
    case .array(let value): try container.encode(value)
    case .object(let value): try container.encode(value)
    }
  }

  /// The member `key` of an object, else nil.
  public subscript(key: String) -> JSONValue? {
    if case .object(let object) = self { return object[key] }
    return nil
  }

  public var stringValue: String? { if case .string(let v) = self { return v }; return nil }
  public var doubleValue: Double? { if case .number(let v) = self { return v }; return nil }
  public var intValue: Int? { doubleValue.map { Int($0) } }
  public var boolValue: Bool? { if case .bool(let v) = self { return v }; return nil }
  public var arrayValue: [JSONValue]? { if case .array(let v) = self { return v }; return nil }
  public var objectValue: [String: JSONValue]? { if case .object(let v) = self { return v }; return nil }
  public var isNull: Bool { if case .null = self { return true }; return false }

  /// JavaScript truthiness, which the ported web filters rely on (`Boolean(message.x)`).
  public var isTruthy: Bool {
    switch self {
    case .null: false
    case .bool(let v): v
    case .number(let v): v != 0 && !v.isNaN
    case .string(let v): !v.isEmpty
    case .array, .object: true
    }
  }

  /// Decodes this value as `T` through JSON.
  public func decode<T: Decodable>(_ type: T.Type = T.self) throws -> T {
    try JSONDecoder().decode(T.self, from: JSONEncoder().encode(self))
  }
}

public typealias JSONObject = [String: JSONValue]

extension Optional where Wrapped == JSONValue {
  /// JavaScript truthiness of an optional member: a missing key is falsy.
  public var isTruthy: Bool { self?.isTruthy ?? false }
}

/// A Codable struct that keeps the raw object next to its typed fields.
protocol RawBacked {
  var raw: JSONObject { get }
}

extension KeyedDecodingContainer {
  func lenient<T: Decodable>(_ type: T.Type, _ key: Key) -> T? {
    (try? decodeIfPresent(T.self, forKey: key)) ?? nil
  }
}

struct AnyKey: CodingKey {
  var stringValue: String
  var intValue: Int? { nil }
  init(_ string: String) { stringValue = string }
  init?(stringValue: String) { self.stringValue = stringValue }
  init?(intValue: Int) { nil }
}
