import Foundation

/// The account dusk cloud a saved place is, remembered on the place so it is still known once the account stops giving
/// the cloud's address (an ended cloud is listed with `origin: null`).
public struct PlaceCloud: Sendable, Hashable, Codable {
  public var id: String
  /// The signed-in account that owns it, which may not be the one in use.
  public var accountId: String

  public init(id: String, accountId: String) {
    self.id = id
    self.accountId = accountId
  }
}

/// A dusk cloud stopped for its plan: it ended, its card failed, or its trial ended unpaid (`pausedOf`,
/// src/mobile/connection/PausedPlace.tsx).
public struct PausedCloud: Sendable, Hashable {
  public enum Kind: String, Sendable { case ended, payment, trial }

  public var kind: Kind
  /// When its bots and chats are deleted; nil when the account did not say.
  public var keptUntil: Date?

  public init(kind: Kind, keptUntil: Date?) {
    self.kind = kind
    self.keptUntil = keptUntil
  }

  /// Nil for a cloud that is not paused.
  public init?(_ cloud: AccountCloud) {
    switch cloud.status {
    case "ended":
      kind = .ended
      keptUntil = cloud.deleteAfter.map(Self.date)
    case "payment_problem":
      kind = cloud.trial ? .trial : .payment
      keptUntil = cloud.paymentFixBy.map(Self.date)
    default:
      return nil
    }
  }

  private static func date(_ millis: EpochMillis) -> Date { Date(timeIntervalSince1970: Double(millis) / 1000) }

  /// The account cloud `record` is: the one it remembers (by id, on its owning account), else the one at its address.
  public static func cloud(of record: PlaceRecord, in accounts: [String: AccountPlaces]) -> (cloud: AccountCloud, ref: PlaceCloud)? {
    if let ref = record.cloud, let cloud = accounts[ref.accountId].flatMap({ ($0.clouds + $0.teams).first { $0.id == ref.id } }) {
      return (cloud, ref)
    }
    let hosts = Set(record.via.compactMap { $0.directURL?.host()?.lowercased() })
    guard !hosts.isEmpty else { return nil }
    for (accountId, places) in accounts.sorted(by: { $0.key < $1.key }) {
      if let cloud = (places.clouds + places.teams).first(where: { cloud in cloud.origin?.host().map { hosts.contains($0.lowercased()) } ?? false }) {
        return (cloud, PlaceCloud(id: cloud.id, accountId: accountId))
      }
    }
    return nil
  }
}
