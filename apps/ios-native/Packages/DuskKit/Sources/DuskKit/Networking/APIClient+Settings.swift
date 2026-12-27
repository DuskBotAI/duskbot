import Foundation

/// One run of a routine (`RoutineRun`, shared/routines.ts).
public struct RoutineRun: Codable, Sendable, Hashable, Identifiable {
  public var id: String
  public var routineId: String
  public var status: String
  public var scheduledFor: Date?
  public var startedAt: Date?
  public var finishedAt: Date?
  public var manual: Bool
  public var threadId: String?
  public var error: String?

  init?(raw: JSONObject) {
    guard let id = raw["id"]?.stringValue, let routineId = raw["routineId"]?.stringValue else { return nil }
    self.id = id
    self.routineId = routineId
    status = raw["status"]?.stringValue ?? "queued"
    scheduledFor = raw["scheduledFor"]?.doubleValue.map(Date.init(millis:))
    startedAt = raw["startedAt"]?.doubleValue.map(Date.init(millis:))
    finishedAt = raw["finishedAt"]?.doubleValue.map(Date.init(millis:))
    manual = raw["manual"]?.boolValue ?? false
    threadId = raw["threadId"]?.stringValue
    error = raw["error"]?.stringValue
  }

  /// When it ran, or was due.
  public var at: Date? { finishedAt ?? startedAt ?? scheduledFor }
}

/// Every routine with the runs since a moment.
public struct RoutineList: Codable, Sendable, Hashable {
  public var routines: [BotRoutine]
  public var runs: [RoutineRun]

  public init(raw: JSONObject) {
    routines = (raw["routines"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(BotRoutine.init(raw:)) }
    runs = (raw["runs"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(RoutineRun.init(raw:)) }
      .sorted { ($0.at ?? .distantPast) > ($1.at ?? .distantPast) }
  }

  public func runs(of routineId: String) -> [RoutineRun] { runs.filter { $0.routineId == routineId } }
}

/// An app a bot can connect to (`ToolkitCard`, server/composio.ts).
public struct ConnectorCard: Codable, Sendable, Hashable, Identifiable {
  public var slug: String
  public var label: String
  public var blurb: String
  public var domain: String?
  public var logo: URL?
  public var categories: [String]
  public var noAuth: Bool
  public var id: String { slug }

  init?(raw: JSONObject) {
    guard let slug = raw["slug"]?.stringValue, !slug.isEmpty else { return nil }
    self.slug = slug
    label = raw["label"]?.stringValue ?? slug
    blurb = raw["blurb"]?.stringValue ?? ""
    domain = raw["domain"]?.stringValue
    logo = raw["logo"]?.stringValue.flatMap(URL.init(string:)).flatMap { $0.scheme == "https" ? $0 : nil }
    categories = (raw["categories"]?.arrayValue ?? []).compactMap(\.stringValue)
    noAuth = raw["noAuth"]?.boolValue ?? false
  }
}

/// The catalog of apps: `configured` is false while the place has no connector service set up.
public struct ConnectorCatalog: Codable, Sendable, Hashable {
  public var configured: Bool
  public var cards: [ConnectorCard]

  public init(raw: JSONObject) {
    configured = raw["configured"]?.boolValue ?? false
    var seen = Set<String>()
    cards = (raw["cards"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(ConnectorCard.init(raw:)) }.filter { seen.insert($0.slug).inserted }
  }
}

/// One app's connection on the place.
public struct ConnectedService: Codable, Sendable, Hashable {
  public struct Account: Codable, Sendable, Hashable, Identifiable {
    public var id: String
    public var alias: String?
    public var status: String
  }

  public var connected: Bool
  public var pending: Bool
  public var accounts: [Account]

  init(raw: JSONObject) {
    connected = raw["connected"]?.boolValue ?? false
    pending = raw["pending"]?.boolValue ?? false
    accounts = (raw["accounts"]?.arrayValue ?? []).compactMap { value in
      guard let object = value.objectValue, let id = object["id"]?.stringValue else { return nil }
      return Account(id: id, alias: object["alias"]?.stringValue, status: object["status"]?.stringValue ?? "")
    }
  }

  /// Accounts that work now.
  public var activeIds: Set<String> { Set(accounts.filter { $0.status.uppercased() == "ACTIVE" }.map(\.id)) }

  public static func parse(_ raw: JSONObject) -> [String: ConnectedService] {
    var services: [String: ConnectedService] = [:]
    for (slug, value) in raw["services"]?.objectValue ?? [:] {
      if let object = value.objectValue { services[slug] = ConnectedService(raw: object) }
    }
    return services
  }
}

/// A login or secret the place keeps for its bots.
public struct VaultItem: Codable, Sendable, Hashable, Identifiable {
  public enum Kind: Codable, Sendable, Hashable { case login, secret }
  public var id: String
  public var kind: Kind
  public var title: String
  public var username: String?
  /// "all", or the ids of the bots that may use it.
  public var bots: [String]?
  /// Kept in 1Password: managed there, not here.
  public var external: Bool

  static func login(_ raw: JSONObject) -> VaultItem? {
    guard let id = raw["id"]?.stringValue else { return nil }
    let site = raw["hosts"]?.arrayValue?.first?.stringValue ?? raw["site"]?.stringValue ?? ""
    let username = raw["username"]?.stringValue.flatMap { $0.isEmpty ? nil : $0 }
    return VaultItem(id: id, kind: .login, title: site.isEmpty ? "Login" : site, username: username, bots: botList(raw["bots"]),
                     external: raw["source"]?.stringValue == "1password")
  }

  static func secret(_ raw: JSONObject) -> VaultItem? {
    guard let id = raw["id"]?.stringValue else { return nil }
    let label = raw["label"]?.stringValue ?? ""
    return VaultItem(id: id, kind: .secret, title: label.isEmpty ? "Secret" : label, username: nil, bots: botList(raw["bots"]), external: false)
  }

  /// nil means every bot.
  private static func botList(_ value: JSONValue?) -> [String]? {
    if value?.stringValue == "all" { return nil }
    return value?.arrayValue?.compactMap(\.stringValue) ?? []
  }
}

/// `GET /api/updates/check`.
public struct ServerUpdate: Sendable, Hashable {
  public var current: String
  public var install: String
  public var latest: String?
  public var available: Bool
  public var releaseURL: URL?
  public var command: String?
  public var pinned: String?
  public var composeSupported: Bool

  public init(raw: JSONObject) {
    current = raw["current"]?.stringValue ?? ""
    install = raw["install"]?.stringValue ?? "unknown"
    latest = raw["latest"]?.stringValue
    available = raw["available"]?.boolValue ?? false
    releaseURL = raw["releaseUrl"]?.stringValue.flatMap(URL.init(string:)).flatMap { $0.scheme == "https" ? $0 : nil }
    command = raw["command"]?.stringValue
    pinned = raw["pinned"]?.stringValue
    composeSupported = raw["compose"]?["supported"]?.boolValue ?? false
  }

  /// What the server row says and offers.
  public enum Line: Sendable, Hashable {
    case upToDate, managed, withDesktop(newer: String?), apply(String), copy(String, command: String), pinned(String, image: String), release(String, URL?)
  }

  public var line: Line {
    if install == "managed" { return .managed }
    if install == "desktop" { return .withDesktop(newer: available ? latest : nil) }
    guard available, let latest, latest != current else { return .upToDate }
    if composeSupported { return .apply(latest) }
    if let pinned { return .pinned(latest, image: pinned) }
    if let command { return .copy(latest, command: command) }
    return .release(latest, releaseURL)
  }
}

/// One release's notes (`Release`, shared/release-notes.ts).
public struct ReleaseNotes: Codable, Sendable, Hashable, Identifiable {
  public struct Item: Codable, Sendable, Hashable {
    public var text: String
    public var area: String
    public var kind: String
  }

  public var version: String
  public var date: String?
  public var title: String?
  public var items: [Item]
  public var id: String { version }

  /// A line about plans, trials or prices. The app sells nothing and names none of them (App Store guideline 3.1.1), so a
  /// note that might be one is left out.
  static func speaksOfMoney(_ text: String) -> Bool {
    text.firstMatch(of: /(?i)\b(plans?|trials?|price[sd]?|pricing|billing|billed|paid|pay|pays|paying|payments?|subscri\w*|upgrad\w*|starter|buy|buys|bought|purchas\w*|refund\w*|invoices?|checkout|discount\w*|coupons?|(?:debit|credit|prepaid) (?:or credit )?cards?)\b|[$€£₹]\s?\d/) != nil
  }

  /// Every release with notes for `areas`, newest first.
  public static func parse(_ raw: JSONObject, areas: Set<String> = ["phone", "server", "all"]) -> [ReleaseNotes] {
    (raw["releases"]?.arrayValue ?? []).compactMap { value in
      guard let object = value.objectValue, let version = object["version"]?.stringValue else { return nil }
      let items: [Item] = (object["items"]?.arrayValue ?? []).compactMap { item in
        guard let text = item["text"]?.stringValue, !text.isEmpty else { return nil }
        let area = item["area"]?.stringValue ?? "all"
        guard areas.contains(area), !speaksOfMoney(text) else { return nil }
        return Item(text: text, area: area, kind: item["kind"]?.stringValue ?? "new")
      }
      guard !items.isEmpty else { return nil }
      return ReleaseNotes(version: version, date: object["date"]?.stringValue, title: object["title"]?.stringValue.flatMap { speaksOfMoney($0) ? nil : $0 }, items: items)
    }
    .sorted { compareVersions($0.version, $1.version) > 0 }
  }

  /// -1, 0 or 1, comparing dotted numbers.
  public static func compareVersions(_ a: String, _ b: String) -> Int {
    let left = a.split(whereSeparator: { !$0.isNumber }).compactMap { Int($0) }
    let right = b.split(whereSeparator: { !$0.isNumber }).compactMap { Int($0) }
    for index in 0..<max(left.count, right.count) {
      let x = index < left.count ? left[index] : 0, y = index < right.count ? right[index] : 0
      if x != y { return x < y ? -1 : 1 }
    }
    return 0
  }
}

/// One AI provider's plan usage (`/api/plan-usage`, server/plan-usage-types.ts).
public struct ProviderUsage: Codable, Sendable, Hashable, Identifiable {
  public struct Window: Codable, Sendable, Hashable {
    public var label: String
    public var usedPercent: Double
    public var resetsAt: Date?
  }

  public var id: String
  public var name: String
  public var plan: String?
  public var ok: Bool
  public var error: String?
  public var windows: [Window]

  public static func parse(_ raw: JSONObject) -> [ProviderUsage] {
    (raw["providers"]?.arrayValue ?? []).compactMap { value in
      guard let object = value.objectValue, let id = object["id"]?.stringValue else { return nil }
      var windows: [Window] = []
      for (key, label) in [("fiveHour", "Next 5 hours"), ("weekly", "This week")] {
        if let window = Self.window(object[key], label: label) { windows.append(window) }
      }
      for extra in object["extra"]?.arrayValue ?? [] {
        if let window = Self.window(extra, label: extra["label"]?.stringValue ?? "") { windows.append(window) }
      }
      return ProviderUsage(id: id, name: object["name"]?.stringValue ?? id, plan: object["plan"]?.stringValue,
                           ok: object["ok"]?.boolValue ?? false, error: object["error"]?.stringValue, windows: windows)
    }
  }

  private static func window(_ value: JSONValue?, label: String) -> Window? {
    guard let value, value["available"]?.boolValue != false, !label.isEmpty else { return nil }
    let used = value["usedPercent"]?.doubleValue ?? value["remainingPercent"]?.doubleValue.map { 100 - $0 }
    guard let used else { return nil }
    let reset = value["resetsAt"].flatMap { $0.doubleValue.map(Date.init(millis:)) ?? $0.stringValue.flatMap(Self.isoDate) }
    return Window(label: label, usedPercent: min(100, max(0, used)), resetsAt: reset)
  }

  private static func isoDate(_ text: String) -> Date? {
    (try? Date(text, strategy: .iso8601)) ?? (try? Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)))
  }
}

extension Date {
  init(millis: Double) { self.init(timeIntervalSince1970: millis / 1000) }
}

extension APIClient {
  /// `GET /api/routines?since=`: every routine with its runs since `since`.
  public func routineList(since: Date) async throws(DuskError) -> RoutineList {
    let millis = String(Int(since.timeIntervalSince1970 * 1000))
    return RoutineList(raw: try await decode(JSONObject.self, APIRequest("GET", "/api/routines", query: [URLQueryItem(name: "since", value: millis)])))
  }

  /// `GET /api/connectors/catalog`.
  public func connectorCatalog() async throws(DuskError) -> ConnectorCatalog {
    ConnectorCatalog(raw: try await decode(JSONObject.self, APIRequest("GET", "/api/connectors/catalog", timeout: 20)))
  }

  /// `GET /api/connectors/connected`: each app's connection by slug.
  public func connectedServices() async throws(DuskError) -> [String: ConnectedService] {
    ConnectedService.parse(try await decode(JSONObject.self, APIRequest("GET", "/api/connectors/connected", timeout: 20)))
  }

  /// `GET /api/connectors?services=slug`: one app's connection, for watching a sign-in finish.
  public func connectorStatus(_ slug: String) async throws(DuskError) -> ConnectedService? {
    let answer = try await decode(JSONObject.self, APIRequest("GET", "/api/connectors", query: [URLQueryItem(name: "services", value: try pathId(slug))], background: true))
    return ConnectedService.parse(answer)[slug]
  }

  /// `POST /api/connectors/:slug/authorize`: the https page where the person signs in to the app.
  public func authorizeConnector(_ slug: String) async throws(DuskError) -> URL {
    let answer = try await decode(JSONObject.self, .json("POST", "/api/connectors/\(try pathId(slug))/authorize", [:]))
    guard let text = answer["url"]?.stringValue, let url = URL(string: text), url.scheme == "https" else { throw .decoding("no sign-in page") }
    return url
  }

  /// `DELETE /api/connectors/:slug/accounts/:id`, or the whole app when `accountId` is nil.
  public func disconnectConnector(_ slug: String, accountId: String?) async throws(DuskError) {
    let path = accountId.map { "/api/connectors/\(slug)/accounts/\($0)" } ?? "/api/connectors/\(slug)"
    _ = try pathId(slug)
    if let accountId { _ = try pathId(accountId) }
    _ = try await data(APIRequest("DELETE", path))
  }

  /// `GET /api/logins` and `GET /api/saved-secrets`, logins first. A place without a secret store answers its logins only.
  public func vault() async throws(DuskError) -> [VaultItem] {
    async let loginRead = decode(JSONObject.self, APIRequest("GET", "/api/logins"))
    async let secretRead = decode(JSONObject.self, APIRequest("GET", "/api/saved-secrets"))
    let logins: JSONObject
    do { logins = try await loginRead } catch { throw Self.map(error) }
    let secrets = try? await secretRead
    return (logins["logins"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(VaultItem.login) }
      + (secrets?["secrets"]?.arrayValue ?? []).compactMap { $0.objectValue.flatMap(VaultItem.secret) }
  }

  /// `DELETE /api/logins/:id` or `DELETE /api/saved-secrets/:id`.
  public func deleteVaultItem(_ item: VaultItem) async throws(DuskError) {
    let base = item.kind == .login ? "/api/logins/" : "/api/saved-secrets/"
    _ = try await data(APIRequest("DELETE", base + (try pathId(item.id))))
  }

  /// `PATCH /api/config {features}`: the answer's features, to check the place kept each one.
  public func setFeatures(_ features: [String: Bool]) async throws(DuskError) -> JSONObject {
    try await decode(.json("PATCH", "/api/config", ["features": .object(features.mapValues(JSONValue.bool))]))
  }

  /// `GET /api/updates/check`.
  public func serverUpdate() async throws(DuskError) -> ServerUpdate {
    ServerUpdate(raw: try await decode(JSONObject.self, APIRequest("GET", "/api/updates/check", timeout: 20)))
  }

  /// `POST /api/updates/apply`: starts a Docker Compose server's own update.
  public func applyServerUpdate() async throws(DuskError) {
    _ = try await data(.json("POST", "/api/updates/apply", [:]))
  }

  /// `GET /api/updates/changelog`.
  public func changelog() async throws(DuskError) -> JSONObject {
    try await decode(APIRequest("GET", "/api/updates/changelog", background: true, timeout: 15))
  }

  /// `POST /api/feedback {text, images, email}`: images as raw base64 PNG or JPEG, at most three.
  public func sendFeedback(text: String, images: [Data]) async throws(DuskError) {
    var request = APIRequest.json("POST", "/api/feedback", [
      "text": .string(String(text.prefix(5000))),
      "images": .array(images.prefix(3).map { .string($0.base64EncodedString()) }),
    ])
    request.timeout = 60
    _ = try await data(request)
  }

  /// `GET /api/plan-usage`: each AI's plan windows.
  public func planUsage(refresh: Bool = false) async throws(DuskError) -> [ProviderUsage] {
    let query = refresh ? [URLQueryItem(name: "refresh", value: "1")] : []
    return ProviderUsage.parse(try await decode(JSONObject.self, APIRequest("GET", "/api/plan-usage", query: query, timeout: 20)))
  }
}

extension APIClient {
  /// `POST /api/groups/:id/read`.
  public func readRoom(groupId: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/groups/\(try pathId(groupId))/read", [:], background: true))
  }

  /// `POST /api/groups/:id/interrupt`: stops the bot answering in a room.
  public func stopRoom(groupId: String, threadId: String) async throws(DuskError) {
    _ = try await data(.json("POST", "/api/groups/\(try pathId(groupId))/interrupt", ["threadId": .string(try pathId(threadId))]))
  }
}
