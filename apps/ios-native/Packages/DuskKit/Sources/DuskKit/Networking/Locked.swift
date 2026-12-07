import Synchronization

/// A shareable lock-protected value, for state that concurrent child tasks of one operation touch.
final class Locked<Value: Sendable>: Sendable {
  private let mutex: Mutex<Value>
  init(_ value: Value) { mutex = Mutex(value) }
  func withLock<R: Sendable>(_ body: (inout sending Value) -> sending R) -> R { mutex.withLock(body) }
  var value: Value { mutex.withLock { $0 } }
}
