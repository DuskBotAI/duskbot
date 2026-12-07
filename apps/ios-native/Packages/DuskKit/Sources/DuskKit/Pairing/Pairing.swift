import Foundation

/// The redeem answer (`shared/mobile-link.ts:99-107`).
public struct RedeemAnswer: Decodable, Sendable, Hashable {
  public var token: String
  public var device: PairedDevice
  public var workspace: PairingWorkspace
  public var scopes: [String]
  public var relay: RelayRoute?
}

/// Pairs this phone with a place from a v2 payload (protocol.md 1.4).
public struct Pairing: Sendable {
  public var store: PlaceStore
  public var device: DeviceDescription
  public var session: URLSession

  /// `device.install` should be `store.installId`, so re-pairing replaces this phone instead of adding one.
  public init(store: PlaceStore, device: DeviceDescription, session: URLSession = .dusk) {
    self.store = store
    self.device = device
    self.session = session
  }

  /// Redeems the grant over its direct routes (raced, same body on each), saves the place and its token, and makes it
  /// the active place. Idempotent: a retry reuses the grant's stored `attemptId` and gets the same device back.
  ///
  /// The relay route is not implemented yet: a payload that only has a relay throws `.pairing(.unreachable)`.
  /// TODO(relay): seal `req` frames to `{base}/v1/channels/{channel}/to-vps` (protocol.md 3.2) and race it here.
  public func redeem(_ payload: PairingPayload, now: Date = Date()) async throws(DuskError) -> PlaceRecord {
    let firstSeen = store.firstSeen(grant: payload.grant.id, now: now)
    if payload.isExpired(now: now, firstSeen: firstSeen) { throw .pairing(.expired) }

    let attemptId = store.attemptId(forGrant: payload.grant.id)
    let body: JSONObject = [
      "secret": .string(payload.grant.secret),
      "attemptId": .string(attemptId),
      "device": .object(device.json),
    ]
    let routes = routeOrder(payload.via, last: nil).filter { $0.directURL != nil }
    guard !routes.isEmpty else { throw .pairing(.unreachable) }
    let session = self.session
    let all = payload.via

    let (route, answer) = try await raceRoutes(routes, headStart: routeHeadStart) { route -> RouteOutcome<RedeemAnswer> in
      guard let url = route.directURL, let client = try? APIClient(baseURL: url, token: nil, session: session) else {
        return .failed(.pairing(.unreachable))
      }
      var request = APIRequest.json("POST", "/api/mobile/redeem", body)
      request.timeout = routeTimeout(route, in: all)
      do throws(DuskError) {
        return .ok(try await client.decode(RedeemAnswer.self, request))
      } catch {
        return Self.outcome(error)
      }
    }

    if let expected = payload.workspace.environmentId, let got = answer.workspace.environmentId, expected != got {
      throw .pairing(.environmentMismatch)
    }
    let nowMs = EpochMillis(now.timeIntervalSince1970 * 1000)
    let record = PlaceRecord(
      id: attemptId,
      environmentId: answer.workspace.environmentId ?? payload.workspace.environmentId ?? attemptId,
      label: answer.workspace.name,
      transport: route.kind,
      via: payload.via,
      relay: answer.relay,
      deviceId: answer.device.id,
      scopes: answer.scopes,
      addedAt: nowMs,
      lastUsedAt: nowMs
    )
    try store.save(record, token: answer.token)
    store.setLastRoute(route.key, for: record.id)
    store.activePlaceId = record.id
    return record
  }

  /// Maps a redeem failure (pair.ts:152-160): 5xx and network failures try the next route, 4xx settle the attempt.
  static func outcome(_ error: DuskError) -> RouteOutcome<RedeemAnswer> {
    switch error {
    case .network, .asleep: return .failed(.pairing(.unreachable))
    case .unauthorized: return .final(.pairing(.refused))
    case .gone: return .final(.pairing(.refused))
    case .http(let status, let code, _):
      if status >= 500 { return .failed(.pairing(.unreachable)) }
      if status == 410 || code == "expired" { return .final(.pairing(.expired)) }
      if status == 403 && code == "sign_in_instead" { return .final(.pairing(.signInInstead)) }
      if status == 409 { return .final(.pairing(.alreadyUsed)) }
      if status == 429 { return .final(.pairing(.rateLimited)) }
      if status == 401 || status == 403 { return .final(.pairing(.refused)) }
      return .final(.pairing(.malformed))
    case .cancelled: return .final(.cancelled)
    default: return .failed(error)
    }
  }
}
