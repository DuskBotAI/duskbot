import Foundation

/// What the phone hands the watch so it can talk to the active place on its own: the place record (its routes) and
/// the session token. Sent with `WCSession.updateApplicationContext`, which only the paired watch receives.
public struct WatchHandoff: Codable, Sendable, Hashable {
  public var place: PlaceRecord
  public var token: String
  /// The route that worked last on the phone, tried first on the watch.
  public var lastRoute: String?

  public init(place: PlaceRecord, token: String, lastRoute: String?) {
    self.place = place
    self.token = token
    self.lastRoute = lastRoute
  }

  static let contextKey = "dusk.handoff.v1"

  /// The application-context dictionary carrying this handoff.
  public var context: [String: Any] {
    guard let data = try? JSONEncoder().encode(self) else { return [:] }
    return [Self.contextKey: data]
  }

  /// The handoff in an application context, or nil.
  public init?(context: [String: Any]) {
    guard let data = context[Self.contextKey] as? Data, let handoff = try? JSONDecoder().decode(WatchHandoff.self, from: data) else { return nil }
    self = handoff
  }

  /// Saves the handoff into a place store (watch side) and makes its place active.
  public func save(into store: PlaceStore) throws(DuskError) {
    try store.save(place, token: token)
    if let lastRoute { store.setLastRoute(lastRoute, for: place.id) }
    store.activePlaceId = place.id
  }
}

#if canImport(WatchConnectivity)
import WatchConnectivity

/// The WatchConnectivity link on both sides. The phone calls `send(_:)` whenever its active place connects; the watch
/// gets `onHandoff` (also for the context received while it was not running).
@MainActor
public final class WatchLink: NSObject {
  public static let shared = WatchLink()

  /// Called on the main actor with each handoff the watch receives.
  public var onHandoff: ((WatchHandoff) -> Void)?

  private var pending: WatchHandoff?

  /// Activates the session; safe to call more than once.
  public func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  /// Phone side: hands the active place to the paired watch (latest wins).
  public func send(_ handoff: WatchHandoff) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated else {
      pending = handoff
      activate()
      return
    }
    #if os(iOS)
    guard session.isPaired, session.isWatchAppInstalled else { return }
    #endif
    try? session.updateApplicationContext(handoff.context)
  }

  private func deliver(_ context: [String: Any]) {
    guard let handoff = WatchHandoff(context: context) else { return }
    onHandoff?(handoff)
  }

  fileprivate func activated() {
    if let pending {
      self.pending = nil
      send(pending)
    }
    #if os(watchOS)
    deliver(WCSession.default.receivedApplicationContext)
    #endif
  }

  fileprivate func received(_ data: Data) {
    deliver([WatchHandoff.contextKey: data])
  }
}

extension WatchLink: WCSessionDelegate {
  nonisolated public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?) {
    Task { @MainActor in WatchLink.shared.activated() }
  }

  nonisolated public func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    guard let data = applicationContext[WatchHandoff.contextKey] as? Data else { return }
    Task { @MainActor in WatchLink.shared.received(data) }
  }

  #if os(iOS)
  nonisolated public func sessionDidBecomeInactive(_ session: WCSession) {}
  nonisolated public func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
  #endif
}
#endif
