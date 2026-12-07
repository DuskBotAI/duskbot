import UIKit

/// The phone's haptic kinds (design-spec 3.3).
enum Haptic: Hashable {
  case light, soft, medium, selection, success, error
}

/// Plays a haptic kind. Repeats of one kind within 40ms collapse; the "Haptics" switch (`dusk.mobile.haptics`) turns
/// them all off.
enum Haptics {
  private static var lastPlayed: [Haptic: Date] = [:]
  private static let lightImpact = UIImpactFeedbackGenerator(style: .light)
  private static let softImpact = UIImpactFeedbackGenerator(style: .soft)
  private static let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
  private static let selectionTick = UISelectionFeedbackGenerator()
  private static let notification = UINotificationFeedbackGenerator()

  static var enabled: Bool { UserDefaults.standard.string(forKey: "dusk.mobile.haptics") != "off" }

  static func play(_ kind: Haptic) {
    guard enabled else { return }
    let now = Date()
    if let last = lastPlayed[kind], now.timeIntervalSince(last) < 0.04 { return }
    lastPlayed[kind] = now
    switch kind {
    case .light: lightImpact.impactOccurred(intensity: 0.7)
    case .soft: softImpact.impactOccurred(intensity: 0.6)
    case .medium: mediumImpact.impactOccurred()
    case .selection: selectionTick.selectionChanged()
    case .success: notification.notificationOccurred(.success)
    case .error: notification.notificationOccurred(.warning)
    }
  }

  /// Warms the generators a gesture is about to use.
  static func prepare(_ kinds: Haptic...) {
    for kind in kinds {
      switch kind {
      case .light: lightImpact.prepare()
      case .soft: softImpact.prepare()
      case .medium: mediumImpact.prepare()
      case .selection: selectionTick.prepare()
      case .success, .error: notification.prepare()
      }
    }
  }
}
