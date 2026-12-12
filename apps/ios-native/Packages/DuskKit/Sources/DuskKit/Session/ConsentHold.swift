import Observation

/// Sends that wait on the person's answer to "Before you chat": nothing typed or spoken goes to the AI before Allow.
/// A send made without consent is held and `asking` turns on; Allow runs what was held, in order, once.
@MainActor
@Observable
public final class ConsentHold {
  /// The consent sheet should be up.
  public var asking = false
  @ObservationIgnored private var held: [(run: () -> Void, declined: () -> Void)] = []

  public init() {}

  /// Runs `action` now when `allowed`; otherwise holds it and asks. `declined` runs if the answer is not Allow.
  public func run(allowed: Bool, _ action: @escaping () -> Void, declined: @escaping () -> Void = {}) {
    if allowed {
      action()
    } else {
      held.append((action, declined))
      asking = true
    }
  }

  /// The question closed with `allowed` as the answer now on record.
  public func answered(allowed: Bool) {
    asking = false
    let waiting = held
    held = []
    for entry in waiting {
      if allowed { entry.run() } else { entry.declined() }
    }
  }

  public var isHolding: Bool { !held.isEmpty }
}
