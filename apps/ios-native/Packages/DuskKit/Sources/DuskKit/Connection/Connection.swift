import Foundation

/// A working route to a place.
public struct Connection: Sendable {
  public var place: PlaceRecord
  public var route: MobileTransport
  public var client: APIClient
  /// Who the bearer is; nil when a companion hid the session route (403/404) or the place sleeps.
  public var session: AuthSession?
  /// The place is a sleeping dusk cloud (`asleep` or `waking`); open on it anyway and wake it.
  public var cloudPower: String?
}

/// The connect walk (protocol.md 1.2, connections.ts:67-114): races the place's direct routes with
/// `GET /api/auth/session` and keeps the first that answers.
///
/// TODO(relay): relay routes are skipped until the sealed relay transport exists (protocol.md 3.2).
public struct Connector: Sendable {
  public var store: PlaceStore
  public var session: URLSession

  public init(store: PlaceStore, session: URLSession = .dusk) {
    self.store = store
    self.session = session
  }

  /// Connects to `place`. Throws `.unauthorized` when the place refused the session (show re-pair, keep the record),
  /// `.gone` for a deleted cloud, `.keychain` when the token cannot be read yet.
  public func connect(_ place: PlaceRecord) async throws(DuskError) -> Connection {
    guard let token = try store.token(for: place.id) else { throw .unauthorized }
    let routes = routeOrder(place.via, last: store.lastRoute(for: place.id)).filter { $0.directURL != nil }
    guard !routes.isEmpty else { throw .network(code: -1, description: "no direct route; relay not implemented") }
    let session = self.session
    let hasRelay = place.via.contains { $0.kind == "relay" }
    let all = place.via

    let (route, value) = try await raceRoutes(routes, headStart: routeHeadStart) { route -> RouteOutcome<(APIClient, AuthSession?, String?)> in
      guard let url = route.directURL, let client = try? APIClient(baseURL: url, token: token, session: session) else {
        return .failed(.invalidInput("bad route"))
      }
      var request = APIRequest("GET", "/api/auth/session", background: true)
      request.timeout = routeTimeout(route, in: all)
      do throws(DuskError) {
        return .ok((client, try await client.decode(AuthSession.self, request), nil))
      } catch {
        switch error {
        case .unauthorized where route.kind == "companion" && hasRelay: return .failed(error)
        case .unauthorized, .gone: return .final(error)
        case .asleep(let state): return .ok((client, nil, state))
        case .http(let status, _, _) where route.kind == "companion" && (status == 403 || status == 404): return .ok((client, nil, nil))
        default: return .failed(error)
        }
      }
    }
    store.setLastRoute(route.key, for: place.id)
    var used = place
    used.lastUsedAt = EpochMillis(Date().timeIntervalSince1970 * 1000)
    try? store.save(used, token: nil)
    return Connection(place: used, route: route, client: value.0, session: value.1, cloudPower: value.2)
  }
}
