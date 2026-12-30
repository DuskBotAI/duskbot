import Foundation

/// Inline markdown (one paragraph, one table cell) parsed once per text: a row drawn again, or a page parsed ahead off
/// the main thread, finds its text already parsed.
public enum InlineMarkdown {
  static let limit = 1200
  private static let cache = Locked(RecentValues<AttributedString>(limit: limit))

  /// The text parsed as inline markdown, whitespace kept. A streaming reply's text passes `keep: false`: each of its
  /// partial texts is drawn once, so keeping them would only push finished ones out.
  public static func parsed(_ source: String, keep: Bool = true) -> AttributedString {
    if let hit = cache.withLock({ $0[source] }) { return hit }
    let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
    let value = (try? AttributedString(markdown: source, options: options)) ?? AttributedString(source)
    if keep { cache.withLock { $0[source] = value } }
    return value
  }

  static func isKept(_ source: String) -> Bool {
    cache.withLock { $0.contains(source) }
  }
}

/// The values set or read last, about `limit` of them at most: two generations, the older one dropped whole once the
/// newer fills, and a value read from the older one moved into the newer.
public struct RecentValues<Value> {
  public let limit: Int
  private var newer: [String: Value] = [:]
  private var older: [String: Value] = [:]

  public init(limit: Int) {
    self.limit = max(2, limit)
  }

  public var count: Int { newer.count + older.count }

  public func contains(_ key: String) -> Bool {
    newer[key] != nil || older[key] != nil
  }

  public subscript(key: String) -> Value? {
    mutating get {
      if let value = newer[key] { return value }
      guard let value = older.removeValue(forKey: key) else { return nil }
      insert(value, for: key)
      return value
    }
    set {
      guard let newValue else {
        newer[key] = nil
        older[key] = nil
        return
      }
      older[key] = nil
      insert(newValue, for: key)
    }
  }

  private mutating func insert(_ value: Value, for key: String) {
    if newer[key] == nil, newer.count >= limit / 2 {
      older = newer
      newer = [:]
    }
    newer[key] = value
  }
}

extension RecentValues: Sendable where Value: Sendable {}
