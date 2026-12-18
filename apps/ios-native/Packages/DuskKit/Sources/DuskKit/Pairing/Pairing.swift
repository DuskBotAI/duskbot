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

  /// Redeems the grant over its routes (raced, same body on each; the relay route through the grant's one-time sealed
  /// channel), saves the place, its token and relay keys, and makes it the active place. Idempotent: a retry reuses the
  /// grant's stored `attemptId` and relay keys and gets the same device back.
  public func redeem(_ payload: PairingPayload, now: Date = Date()) async throws(DuskError) -> PlaceRecord {
    let firstSeen = store.firstSeen(grant: payload.grant.id, now: now)
    if payload.isExpired(now: now, firstSeen: firstSeen) { throw .pairing(.expired) }

    let attemptId = store.attemptId(forGrant: payload.grant.id)
    var body: JSONObject = [
      "secret": .string(payload.grant.secret),
      "attemptId": .string(attemptId),
      "device": .object(device.json),
    ]
    if payload.via.contains(where: { $0.kind == "relay" }) {
      body["relay"] = .object(try store.relaySecretsOrNew(for: attemptId).announcement)
    }
    let routes = routeOrder(payload.via, last: nil)
    guard !routes.isEmpty else { throw .pairing(.unreachable) }
    let session = self.session
    let all = payload.via
    let redeemBody = body

    let (route, answer) = try await raceRoutes(routes, headStart: routeHeadStart) { route -> RouteOutcome<RedeemAnswer> in
      if route.kind == "relay" { return await Self.redeemOverRelay(route, body: redeemBody, session: session) }
      guard let url = route.directURL, let client = try? APIClient(baseURL: url, token: nil, session: session) else {
        return .failed(.pairing(.unreachable))
      }
      var request = APIRequest.json("POST", "/api/mobile/redeem", redeemBody)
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
    var relay = answer.relay
    if relay == nil, case .relay(let base, let channel, _, _) = route { relay = RelayRoute(base: base.absoluteString, channel: channel, agentPub: nil) }
    let record = PlaceRecord(
      id: attemptId,
      environmentId: answer.workspace.environmentId ?? payload.workspace.environmentId ?? attemptId,
      label: answer.workspace.name,
      transport: route.kind,
      via: payload.via,
      relay: relay,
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

  /// Redeems through the grant's relay channel; an answer without the phone's own channel is asked once more on the same
  /// attempt, since the place's link agent may have opened it by then (pair.ts:301-306).
  static func redeemOverRelay(_ route: MobileTransport, body: JSONObject, session: URLSession) async -> RouteOutcome<RedeemAnswer> {
    let channel: RelayChannel
    do throws(DuskError) {
      channel = try route.grantChannel(session: session)
    } catch {
      return .failed(.pairing(.unreachable))
    }
    let client = APIClient(relay: channel, token: nil)
    defer { Task { await channel.close() } }
    var request = APIRequest.json("POST", "/api/mobile/redeem", body)
    request.timeout = 12
    do throws(DuskError) {
      let answer = try await client.decode(RedeemAnswer.self, request)
      if answer.relay == nil, let again = try? await client.decode(RedeemAnswer.self, request), again.relay != nil { return .ok(again) }
      return .ok(answer)
    } catch {
      return outcome(error)
    }
  }

  /// Pairs over `POST {origin}/api/pair` (protocol.md 1.5): a v1 link, a server's typed `host CODE` or QR, or a dusk
  /// cloud's pairing code. Saves the place and makes it active. `code`: 12 characters (server, cloud; dashes allowed) or 6
  /// digits (companion); `credential`: `dusk_pair_…`. Retrying the same code reuses its `pairRequestId`.
  public func pairLegacy(origin: URL, code: String? = nil, credential: String? = nil, name: String? = nil, now: Date = Date()) async throws(DuskError) -> PlaceRecord {
    let cleanCode = code.map(PairingLink.normalizeCode)
    let companion = origin.scheme == "http" || cleanCode?.wholeMatch(of: /\d{6}/) != nil
    if let credential {
      guard credential.wholeMatch(of: /(?:dusk|omb)_pair_[A-Za-z0-9_-]{43}/) != nil else { throw .pairing(.malformed) }
    } else {
      guard let cleanCode, cleanCode.wholeMatch(of: companion ? /\d{6}|[A-Za-z0-9]{12}/ : /[A-Za-z0-9]{12}/) != nil else { throw .pairing(.malformed) }
    }
    let client: APIClient
    do throws(DuskError) {
      client = try APIClient(baseURL: origin, token: nil, session: session)
    } catch {
      throw .pairing(.malformed)
    }
    let pairRequestId = store.attemptId(forGrant: "legacy." + LinkCrypto.sha256hex("\(origin.absoluteString)|\(credential ?? cleanCode ?? "")"))
    var body: JSONObject = ["deviceName": .string(device.name), "pairRequestId": .string(pairRequestId)]
    if let credential { body["credential"] = .string(credential) }
    if let cleanCode { body["code"] = .string(cleanCode) }
    var request = APIRequest.json("POST", "/api/pair", body)
    request.timeout = 15
    let paired: JSONObject
    do throws(DuskError) {
      paired = try await client.decode(JSONObject.self, request)
    } catch {
      throw Self.legacyFailure(error)
    }
    guard let token = paired["token"]?.stringValue, !token.isEmpty else { throw .pairing(.malformed) }
    let authed = try APIClient(baseURL: origin, token: token, session: session)
    var identity: AuthSession?
    do throws(DuskError) {
      identity = try await authed.authSession()
    } catch {
      guard companion, let status = error.status, status == 403 || status == 404 else { throw Self.legacyFailure(error) }
    }
    let route: MobileTransport = companion ? .companion(url: origin, net: "lan", priority: 0) : .https(url: origin)
    let nowMs = EpochMillis(now.timeIntervalSince1970 * 1000)
    var record = PlaceRecord(
      id: UUID().uuidString.lowercased(),
      environmentId: identity?.environmentId ?? origin.absoluteString,
      label: name.flatMap { $0.isEmpty ? nil : $0 } ?? paired["serverName"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 } ?? origin.host() ?? origin.absoluteString,
      transport: route.kind,
      via: [route],
      scopes: identity?.scopes ?? [],
      addedAt: nowMs,
      lastUsedAt: nowMs
    )
    for old in store.places() where old.environmentId == record.environmentId && identity?.environmentId != nil {
      try? store.remove(old.id)
    }
    try store.save(record, token: token)
    store.setLastRoute(route.key, for: record.id)
    store.activePlaceId = record.id
    // a session from /api/pair is not a paired phone yet: adopt it so push and presence work (push.ts:46-75)
    if (try? await authed.deviceStatus()) == nil { try? await authed.adoptDevice(device) }
    if let status = try? await authed.deviceStatus() {
      record.deviceId = status.device.id
      try? store.save(record, token: nil)
    }
    return record
  }

  static func legacyFailure(_ error: DuskError) -> DuskError {
    switch outcome(error) {
    case .final(let mapped), .failed(let mapped): mapped
    case .ok: error
    }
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
