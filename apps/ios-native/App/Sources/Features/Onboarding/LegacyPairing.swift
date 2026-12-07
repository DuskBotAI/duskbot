import DuskKit
import Foundation

/// `POST {origin}/api/pair` (protocol.md 1.5): dusk clouds, a server's own QR and typed `host CODE`. DuskKit does not
/// do this pairing yet, so first run does it here and hands the saved place to the session.
enum LegacyPairing {
  static func pair(origin: URL, code: String?, credential: String?, session: DuskSession) async throws(DuskError) {
    let store = session.store
    let requestKey = "pairRequest.\(origin.absoluteString).\(code ?? credential ?? "")"
    let pairRequestId = store.local(requestKey) ?? UUID().uuidString
    store.setLocal(requestKey, pairRequestId)

    var body: JSONObject = ["deviceName": .string(session.device.name), "pairRequestId": .string(pairRequestId)]
    if let credential { body["credential"] = .string(credential) } else if let code { body["code"] = .string(PairingLink.normalizeCode(code)) }
    let open = try APIClient(baseURL: origin, token: nil)
    var request = APIRequest.json("POST", "/api/pair", body)
    request.timeout = 15
    let answer: JSONObject
    do throws(DuskError) {
      answer = try await open.decode(JSONObject.self, request)
    } catch {
      throw mapped(error)
    }
    guard let token = answer["token"]?.stringValue else { throw .pairing(.malformed) }

    let client = try APIClient(baseURL: origin, token: token)
    let identity = try await client.authSession()
    if try await client.deviceStatus() == nil { try await client.adoptDevice(session.device) }

    let now = EpochMillis(Date().timeIntervalSince1970 * 1000)
    let route: MobileTransport = origin.scheme == "https" ? .https(url: origin) : .companion(url: origin, net: "lan", priority: 0)
    let record = PlaceRecord(
      id: pairRequestId,
      environmentId: identity.environmentId ?? pairRequestId,
      label: answer["serverName"]?.stringValue ?? identity.label ?? origin.host() ?? "",
      transport: route.kind,
      via: [route],
      deviceId: answer["device"]?["id"]?.stringValue,
      scopes: identity.scopes,
      addedAt: now,
      lastUsedAt: now
    )
    try store.save(record, token: token)
    store.setLastRoute(route.key, for: record.id)
    store.activePlaceId = record.id
    store.setLocal(requestKey, nil)
    await session.start()
  }

  private static func mapped(_ error: DuskError) -> DuskError {
    switch error {
    case .unauthorized: .pairing(.refused)
    case .http(let status, let code, _):
      if status == 410 || code == "expired" { .pairing(.expired) }
      else if status == 404 { .pairing(.unknownCode) }
      else if status == 409 { .pairing(.alreadyUsed) }
      else if status == 429 { .pairing(.rateLimited) }
      else if status >= 500 { .pairing(.unreachable) }
      else { .pairing(.refused) }
    case .network, .asleep: .pairing(.unreachable)
    default: error
    }
  }
}
