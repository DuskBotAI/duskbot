/// Where a slider's handle stands while a finger drags it, 0 to 1. A drag is only known to be one after the finger has
/// gone some way (far, when it flicks), so the handle starts from rest and takes that distance up over the next stretch
/// of travel: it never leaps, and from then on it is exactly as far along as the finger.
public struct SliderDrag: Sendable {
  /// The travel, in points, over which the handle catches up.
  static let catchUp = 48.0

  private let from: Double
  private let late: Double
  private var caught = 0.0

  /// `from` is the handle's place when the drag was known, `distance` how far the finger had gone by then.
  public init(from: Double, distance: Double) {
    self.from = from
    late = distance
  }

  /// The handle's place with the finger `distance` points from where it came down, on a strip `width` points long.
  public mutating func place(_ distance: Double, width: Double) -> Double {
    caught = max(caught, min(1, abs(distance - late) / Self.catchUp))
    return Self.clamped(from + (distance - late * (1 - caught)) / max(1, width))
  }

  /// Where the handle belongs once the finger lifts there, caught up or not.
  public func end(_ distance: Double, width: Double) -> Double {
    Self.clamped(from + distance / max(1, width))
  }

  private static func clamped(_ place: Double) -> Double { min(1, max(0, place)) }
}
