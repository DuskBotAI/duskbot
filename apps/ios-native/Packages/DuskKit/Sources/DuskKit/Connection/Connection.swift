import CryptoKit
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

/// The connect walk (protocol.md 1.2, connections.ts:67-114): races the place's routes (direct and relay) with
/// `GET /api/auth/session` and keeps the first that answers.
public struct Connector: Sendable {
  public var store: PlaceStore
  public var session: URLSession

  public init(store: PlaceStore, session: URLSession = .dusk) {
    self.store = store
    self.session = session
  }

  /// Every route a place is walked over: the saved ones, plus its device relay channel when that was opened after
  /// pairing and `via` has no relay entry (connections.ts `placeRoutes`, `relayLate`).
  public static func routes(of place: PlaceRecord) -> [MobileTransport] {
    var routes = place.via
    if let relay = place.relay, relay.agentPub != nil, !routes.contains(where: { $0.kind == "relay" }), let base = URL(string: relay.base) {
      routes.append(.relay(base: base, channel: relay.channel, token: "", key: ""))
    }
    return routes
  }

  /// Opens a client over one route without asking anything yet; nil when this phone cannot take it (a relay route with no
  /// device channel or keys).
  func client(for route: MobileTransport, place: PlaceRecord, token: String) -> APIClient? {
    switch route {
    case .relay:
      guard let relay = place.relay, relay.agentPub != nil, let secrets = try? store.relaySecrets(for: place.id),
            let channel = try? RelayChannel(route: relay, secrets: secrets, session: session) else { return nil }
      return APIClient(relay: channel, token: token)
    case .https(let url), .companion(let url, _, _):
      return try? APIClient(baseURL: url, token: token, session: session)
    }
  }

  /// Connects to `place`. Throws `.unauthorized` when the place refused the session or the relay dropped this phone's
  /// channel (show re-pair, keep the record), `.gone` for a deleted cloud, `.keychain` when the token cannot be read yet.
  public func connect(_ place: PlaceRecord) async throws(DuskError) -> Connection {
    guard let token = try store.token(for: place.id) else { throw .unauthorized }
    let all = Self.routes(of: place)
    let routes = routeOrder(all, last: store.lastRoute(for: place.id))
    guard !routes.isEmpty else { throw .network(code: -1, description: "no route") }
    let hasRelay = all.contains { $0.kind == "relay" }
    let relayGone = Locked(false)
    let connector = self

    let race: (route: MobileTransport, value: (APIClient, AuthSession?, String?))
    do {
      race = try await raceRoutes(routes, headStart: routeHeadStart) { route -> RouteOutcome<(APIClient, AuthSession?, String?)> in
        guard let client = connector.client(for: route, place: place, token: token) else { return .failed(.network(code: -1, description: "route unavailable")) }
        var request = APIRequest("GET", "/api/auth/session", background: true)
        request.timeout = routeTimeout(route, in: all)
        do throws(DuskError) {
          let session = try await client.decode(AuthSession.self, request)
          if Task.isCancelled { await client.close() }
          return .ok((client, session, nil))
        } catch {
          switch error {
          case .unauthorized where route.kind == "companion" && hasRelay:
            return .failed(error)
          case .unauthorized, .gone:
            await client.close()
            return .final(error)
          case .asleep(let state) where !client.isRelay:
            return .ok((client, nil, state))
          case .http(let status, _, _) where route.kind == "companion" && (status == 403 || status == 404):
            return .ok((client, nil, nil))
          default:
            if error.isRelayGone { relayGone.withLock { $0 = true } }
            await client.close()
            return .failed(error)
          }
        }
      }
    } catch {
      if relayGone.value && error != .gone { throw .unauthorized }
      throw error
    }
    store.setLastRoute(race.route.key, for: place.id)
    var used = place
    used.lastUsedAt = EpochMillis(Date().timeIntervalSince1970 * 1000)
    try? store.save(used, token: nil)
    return Connection(place: used, route: race.route, client: race.value.0, session: race.value.1, cloudPower: race.value.2)
  }

  /// Asks the place it just connected to for its routes now and saves them (learn-routes.ts): its https addresses and
  /// (when the computer said) its Wi-Fi and tailnet addresses replace the old, relay entries stay, the route in use is
  /// never dropped; a place with a relay but no channel for this phone opens one now. Quiet on failure. Returns the
  /// updated record when anything changed.
  @discardableResult
  public func learnRoutes(_ connection: Connection) async -> PlaceRecord? {
    guard connection.cloudPower == nil else { return nil }
    let client = connection.client
    var request = APIRequest("GET", "/api/mobile/routes", background: true)
    request.timeout = 15
    guard let answer = try? await client.decode(JSONObject.self, request), let https = answer["https"]?.arrayValue else { return nil }
    let companion: [JSONValue]?
    switch answer["companion"] {
    case .array(let list): companion = list
    case .null: companion = nil
    default: return nil
    }
    let place = connection.place
    let via = Self.mergedRoutes(saved: place.via, https: https, companion: companion, working: connection.route)
    let relay = await healedRelay(place, said: answer["relay"], client: client)
    guard via != nil || relay != nil else { return nil }
    store.setRoutes(via ?? place.via, relay: relay, for: place.id)
    return store.places().first { $0.id == place.id }
  }

  /// `mergedRoutes` (learn-routes.ts:14-24); nil when nothing changes.
  public static func mergedRoutes(saved: [MobileTransport], https: [JSONValue], companion: [JSONValue]?, working: MobileTransport?) -> [MobileTransport]? {
    let companions: [JSONValue] = companion ?? saved.filter { $0.kind == "companion" }.compactMap(Self.raw)
    let candidates = https + saved.filter { $0.kind == "relay" }.compactMap(Self.raw) + companions
    var seen = Set<String>()
    var fresh: [MobileTransport] = []
    for value in candidates {
      guard let object = value.objectValue, let route = MobileTransport(raw: object) else { continue }
      let identity = route.kind == "relay" ? "relay|\(route.relayChannel ?? "")" : route.key
      if seen.insert(identity).inserted { fresh.append(route) }
    }
    fresh = Array(fresh.prefix(10))
    var merged = fresh
    if let working, let url = working.directURL, let kept = saved.first(where: { $0.directURL == url }), !fresh.contains(where: { $0.directURL == url }) {
      merged = [kept] + fresh
    }
    return merged == saved ? nil : merged
  }

  private static func raw(_ route: MobileTransport) -> JSONValue? {
    (try? JSONEncoder().encode(route)).flatMap { try? JSONDecoder().decode(JSONValue.self, from: $0) }
  }

  private static func relayChannel(_ value: JSONValue?) -> RelayRoute? {
    guard let object = value?.objectValue, let base = object["base"]?.stringValue, base.wholeMatch(of: /https?:\/\/[^\/\s]+/) != nil,
          let channel = object["channel"]?.stringValue, channel.wholeMatch(of: /[a-z2-7]{10}/) != nil,
          let agentPub = object["agentPub"]?.stringValue, agentPub.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil else { return nil }
    return RelayRoute(base: base, channel: channel, agentPub: agentPub)
  }

  /// The phone's relay channel as the place serves it now (learn-routes.ts `healedRelay`); nil when nothing changes.
  private func healedRelay(_ place: PlaceRecord, said: JSONValue?, client: APIClient) async -> RelayRoute? {
    if let said = Self.relayChannel(said) { return said == place.relay ? nil : said }
    guard said?.isNull == true, let secrets = try? store.relaySecretsOrNew(for: place.id) else { return nil }
    var request = APIRequest.json("POST", "/api/mobile/relay", secrets.announcement, background: true)
    request.timeout = 20
    guard let opened = try? await client.decode(JSONValue.self, request), let route = Self.relayChannel(opened), route != place.relay else { return nil }
    return route
  }
}

extension MobileTransport {
  /// A relay route's channel.
  var relayChannel: String? {
    if case .relay(_, let channel, _, _) = self { return channel }
    return nil
  }

  /// The grant channel of a pairing's relay route: its link service, token and 32-byte key.
  func grantChannel(session: URLSession) throws(DuskError) -> RelayChannel {
    guard case .relay(let base, let channel, let token, let key) = self, let raw = Data(base64URL: key), raw.count == 32 else {
      throw .invalidInput("not a relay route")
    }
    return try RelayChannel(base: base, channel: channel, token: token, key: SymmetricKey(data: raw), session: session)
  }
}
