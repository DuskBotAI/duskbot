import Foundation

/// What the phone hands the watch so it can talk to the active place on its own: the place record (its routes) and
/// the session token. Sent with `WCSession.updateApplicationContext`, which only the paired watch receives.
public struct WatchHandoff: Codable, Sendable, Hashable {
  public var place: PlaceRecord
  public var token: String
  /// The route that worked last on the phone, tried first on the watch.
  public var lastRoute: String?
  /// The person allowed sharing with this place's AI on the phone ("Before you chat"); the watch sends nothing before.
  public var aiAllowed: Bool?

  public init(place: PlaceRecord, token: String, lastRoute: String?, aiAllowed: Bool) {
    self.place = place
    self.token = token
    self.lastRoute = lastRoute
    self.aiAllowed = aiAllowed
  }

  static let contextKey = "dusk.handoff.v1"
  /// The id of a place the phone forgot: the watch forgets it too (its token copy included).
  static let forgetKey = "dusk.handoff.forget.v1"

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
    store.setLocal(Self.aiAllowedKey(place.id), aiAllowed == true ? "1" : nil)
  }

  static func aiAllowedKey(_ placeId: String) -> String { "watch.aiAllowed.\(placeId)" }

  /// Watch side: whether the phone last said sharing with `placeId`'s AI is allowed.
  public static func aiAllowed(placeId: String, in store: PlaceStore) -> Bool {
    store.local(aiAllowedKey(placeId)) == "1"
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
  /// Called on the main actor with the id of a place the phone forgot.
  public var onForget: ((String) -> Void)?

  private var pending: [String: Any]?

  /// Activates the session; safe to call more than once.
  public func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  /// Phone side: hands the active place to the paired watch (latest wins).
  public func send(_ handoff: WatchHandoff) {
    update(handoff.context)
  }

  /// Phone side: the watch forgets a place the phone forgot, token and all. A later handoff replaces this.
  public func forget(placeId: String) {
    update([WatchHandoff.forgetKey: placeId])
  }

  private func update(_ context: [String: Any]) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated else {
      pending = context
      activate()
      return
    }
    #if os(iOS)
    guard session.isPaired, session.isWatchAppInstalled else { return }
    #endif
    try? session.updateApplicationContext(context)
  }

  private func deliver(_ context: [String: Any]) {
    if let placeId = context[WatchHandoff.forgetKey] as? String {
      onForget?(placeId)
      return
    }
    guard let handoff = WatchHandoff(context: context) else { return }
    onHandoff?(handoff)
  }

  fileprivate func activated() {
    if let pending {
      self.pending = nil
      update(pending)
    }
    #if os(watchOS)
    deliver(WCSession.default.receivedApplicationContext)
    #endif
  }

  fileprivate func received(_ context: [String: Any]) {
    deliver(context)
  }
}

extension WatchLink: WCSessionDelegate {
  nonisolated public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?) {
    Task { @MainActor in WatchLink.shared.activated() }
  }

  nonisolated public func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    if let placeId = applicationContext[WatchHandoff.forgetKey] as? String {
      Task { @MainActor in WatchLink.shared.received([WatchHandoff.forgetKey: placeId]) }
    } else if let data = applicationContext[WatchHandoff.contextKey] as? Data {
      Task { @MainActor in WatchLink.shared.received([WatchHandoff.contextKey: data]) }
    }
  }

  #if os(iOS)
  nonisolated public func sessionDidBecomeInactive(_ session: WCSession) {}
  nonisolated public func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
  #endif
}
#endif
