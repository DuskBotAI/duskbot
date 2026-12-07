import Foundation
import Observation

/// The app's connection to its active place and every store the screens read. One per app.
///
/// Lifecycle: `start()` at launch; `pair(_:)` from onboarding; `didEnterBackground()` / `willEnterForeground()` from the
/// scene phase; `registerPush(deviceToken:environment:)` once APNs answers.
@MainActor
@Observable
public final class DuskSession {
  /// Where the app stands with its place.
  public enum Phase: Sendable, Equatable {
    /// No saved place: show onboarding.
    case unpaired
    case connecting
    case connected
    /// The place refused this phone's session: show re-pair (the place stays saved).
    case refused
    /// Could not reach the place; `retry()` tries again.
    case unreachable(DuskError)
  }

  public private(set) var phase: Phase = .connecting
  /// The active place.
  public private(set) var place: PlaceRecord?
  /// Every saved place.
  public private(set) var places: [PlaceRecord] = []
  /// Who this phone is to the place.
  public private(set) var identity: AuthSession?
  /// The live stream is open (hello received).
  public private(set) var isLive = false
  /// The place is a sleeping dusk cloud (`asleep`/`waking`).
  public private(set) var cloudPower: String?
  /// When `wakeCloud()` started on the active place; nil while no wake runs.
  public private(set) var wakingSince: Date?

  public let home = HomeStore()
  public let live = LiveTurnsStore()
  public let chat: ChatStore
  public let models = ModelStore()
  public let settings = SettingsStore()
  /// The dusk account: sign-in, the cloud and computer picker.
  public let account: AccountStore

  /// The route in use; nil until connected.
  public private(set) var client: APIClient?

  @ObservationIgnored public let store: PlaceStore
  @ObservationIgnored public let device: DeviceDescription
  @ObservationIgnored private var streamTask: Task<Void, Never>?
  @ObservationIgnored private var presenceTask: Task<Void, Never>?
  @ObservationIgnored private var cursor: String?
  @ObservationIgnored private var inForeground = true
  /// The address and token a debug launch used, so `retry()` can use them again (that place is never saved).
  @ObservationIgnored private var direct: (url: URL, token: String)?
  @ObservationIgnored private var wakeTask: Task<Bool, Never>?
  /// How often a wake walks the connection again, and how many times (3 s for up to 10 minutes).
  @ObservationIgnored var wakePoll: Duration = .seconds(3)
  @ObservationIgnored var wakeTries = 200
  /// Requests of a debug launch go through this session when set (tests).
  @ObservationIgnored var directURLSession: URLSession?

  /// What the first-launch move from the Capacitor app did; nil when it could not run yet (locked Keychain).
  @ObservationIgnored public private(set) var migration: CapacitorMigration.Outcome?

  /// `appVersion` is sent with pairings; the install id comes from `store`. On first launch after the Capacitor app,
  /// its saved places, sign-in and unsent messages move over first (`migrate: false` skips that, for tests).
  public init(store: PlaceStore = PlaceStore(), deviceName: String, appVersion: String, migrate: Bool = true, accountService: AccountService? = nil) {
    self.store = store
    if migrate { migration = try? CapacitorMigration(store: store).runIfNeeded() }
    device = DeviceDescription(name: deviceName, platform: "ios", app: appVersion, install: store.installId)
    let service = accountService ?? (store.local("account.service") == "preview" ? .preview : .production)
    account = AccountStore(client: AccountClient(service: service, device: AccountDevice(name: deviceName, appVersion: appVersion), secrets: store.secrets), store: store)
    chat = ChatStore(live: live)
    chat.home = home
    models.home = home
    settings.onPrefs = { [home] prefs in home.applyPrefs(prefs) }
    places = store.places()
  }

  // MARK: connect

  /// Opens the active (or most recent) saved place; `.unpaired` when there is none.
  public func start() async {
    if migration == nil { migration = try? CapacitorMigration(store: store).runIfNeeded() }
    places = store.places()
    let active = store.activePlaceId.flatMap { id in places.first { $0.id == id } } ?? places.first
    guard let active else {
      phase = .unpaired
      return
    }
    await connect(to: active)
  }

  /// Tries the active place again after `.unreachable`.
  public func retry() async {
    if let direct {
      await useDirect(url: direct.url, token: direct.token)
    } else if let place {
      await connect(to: place)
    } else {
      await start()
    }
  }

  /// Switches to another saved place.
  public func switchPlace(_ id: String) async {
    guard let target = places.first(where: { $0.id == id }) else { return }
    direct = nil
    store.activePlaceId = id
    await connect(to: target)
  }

  private func connect(to target: PlaceRecord) async {
    disconnect()
    direct = nil
    if let current = place, current.id != target.id { home.forget() }
    place = target
    useCache(scope: target.id)
    phase = .connecting
    do throws(DuskError) {
      let connector = Connector(store: store)
      let connection = try await connector.connect(target)
      place = connection.place
      identity = connection.session
      cloudPower = connection.cloudPower
      await attach(connection.client)
      Task { [weak self] in
        if let learned = await connector.learnRoutes(connection) {
          self?.places = connector.store.places()
          if self?.place?.id == learned.id { self?.place = learned }
        }
        await self?.enrollIfSignedIn(connection.place, client: connection.client)
      }
    } catch {
      switch error {
      case .unauthorized, .gone: phase = .refused
      default: phase = .unreachable(error)
      }
    }
  }

  /// Shows the list kept for the place the app is about to open (`directURL` for a debug launch), synchronously, so the
  /// first frame is the home list rather than a spinner. Call before the first view is drawn; `start()` or
  /// `useDirect(url:token:)` then connects.
  public func showCachedHome(directURL: URL? = nil) {
    if let directURL {
      useCache(scope: Self.directScope(directURL))
    } else if let active = store.activePlaceId.flatMap({ id in places.first { $0.id == id } }) ?? places.first {
      useCache(scope: active.id)
    }
  }

  private static func directScope(_ url: URL) -> String { "direct-\(url.host() ?? "")-\(url.port ?? 0)" }

  /// Uses a place by URL and token without pairing (debug launch arguments `-duskURL` / `-duskToken`, simulator tests).
  /// Nothing is saved.
  public func useDirect(url: URL, token: String) async {
    disconnect()
    direct = (url, token)
    useCache(scope: Self.directScope(url))
    phase = .connecting
    do throws(DuskError) {
      let client = try APIClient(baseURL: url, token: token, session: directURLSession)
      let session = try await client.authSession()
      identity = session
      let now = EpochMillis(Date().timeIntervalSince1970 * 1000)
      let route: MobileTransport = url.scheme == "https" ? .https(url: url) : .companion(url: url, net: "lan", priority: 0)
      cloudPower = nil
      place = PlaceRecord(id: "direct", environmentId: session.environmentId ?? "direct", label: session.label ?? url.host() ?? "",
                          transport: route.kind, via: [route], scopes: session.scopes, addedAt: now, lastUsedAt: now)
      await attach(client)
    } catch {
      phase = error == .unauthorized ? .refused : .unreachable(error)
    }
  }

  /// Shows the place's last home list at once while it connects; a later snapshot replaces it.
  private func useCache(scope: String) {
    let cache = DiskCache(scope: scope)
    chat.cache = cache
    home.onPreviews = { cache.savePreviews($0) }
    if !home.loaded, let cached = cache.loadHome() {
      home.apply(cached)
      DuskPerf.mark("home.cache bots=\(cached.bots.count)")
      if let previews = cache.loadPreviews() { home.usePreviews(previews) }
    }
  }

  private func attach(_ client: APIClient) async {
    self.client = client
    home.client = client
    chat.client = client
    chat.outbox = place.flatMap { $0.id == "direct" ? nil : Outbox(store: store, placeId: $0.id) }
    models.client = client
    settings.client = client
    do throws(DuskError) {
      let snapshot = try await client.bots(messages: 0)
      home.apply(snapshot)
      chat.cache?.saveHome(snapshot)
      cursor = snapshot.cursor
      phase = .connected
      DuskPerf.mark("home.network bots=\(snapshot.bots.count)")
      // the list may have shown from the cache before there was a place to ask for its previews
      Task { try? await home.reloadPreviews() }
    } catch {
      phase = error == .unauthorized ? .refused : .unreachable(error)
      return
    }
    openStream()
    startPresence()
    async let settingsLoad: Void = settings.load()
    async let modelsLoad: Void = models.load()
    _ = await (settingsLoad, modelsLoad)
  }

  private func disconnect() {
    streamTask?.cancel()
    streamTask = nil
    presenceTask?.cancel()
    presenceTask = nil
    isLive = false
    if let relay = client?.relay { Task { await relay.close() } }
    client = nil
    chat.outbox = nil
    home.client = nil
    chat.client = nil
    models.client = nil
    settings.client = nil
  }

  // MARK: waking a cloud and presence

  /// Wakes the active dusk cloud and walks the connection again every 3 s until it answers, for up to 10 minutes
  /// (protocol.md 49fa9b015a: a wake is never a failure while it runs). A second call while one runs joins it.
  /// Returns true once the place answers awake; false when it gave up or the active place changed.
  @discardableResult
  public func wakeCloud() async -> Bool {
    if let wakeTask { return await wakeTask.value }
    guard let placeId = place?.id else { return false }
    wakingSince = Date()
    let task = Task { await runWake(placeId: placeId) }
    wakeTask = task
    let woke = await task.value
    wakeTask = nil
    wakingSince = nil
    return woke
  }

  private func runWake(placeId: String) async -> Bool {
    if let client {
      _ = try? await client.data(.json("POST", "/api/cloud/wake", ["intent": .string("click")]))
    } else if account.profile != nil {
      _ = await account.client.wakeCloud()
    }
    for _ in 0..<wakeTries {
      try? await Task.sleep(for: wakePoll)
      guard !Task.isCancelled, place?.id == placeId else { return false }
      if !awake { await retry() }
      if awake { return true }
    }
    return false
  }

  private var awake: Bool { phase == .connected && cloudPower == nil }

  /// Keeps the account's view of every place (computers' presence, clouds' power) fresh while the caller's task runs:
  /// now, then every 20 s, only while signed in. Run it from a screen's `.task`; it ends with the task.
  public func watchPresence(every interval: Duration = .seconds(20)) async {
    while !Task.isCancelled, account.profile != nil {
      try? await account.loadPlaces()
      try? await Task.sleep(for: interval)
    }
  }

  // MARK: pairing

  /// Pairs with whatever the scanner or code field produced (QR link, deep link, typed code), then opens that place.
  public func pair(_ input: String) async throws(DuskError) {
    let payload: PairingPayload
    switch try PairingLink.parse(input) {
    case .pairing(let parsed): payload = parsed
    case .typedCode(let code): payload = try await PairingLink.lookup(code: code)
    case .storeLink: throw .pairing(.notAPairingLink("store"))
    case .signIn: throw .pairing(.notAPairingLink("signin"))
    case .open: throw .pairing(.notAPairingLink("open"))
    case .legacy(let origin, let code, let credential):
      let record = try await Pairing(store: store, device: device).pairLegacy(origin: origin, code: code, credential: credential)
      places = store.places()
      await connect(to: record)
      return
    }
    let record = try await Pairing(store: store, device: device).redeem(payload)
    places = store.places()
    // a pairing QR may carry the desktop's account sign-in code (`a=`): signing in is a bonus, never in the way
    if let code = payload.signInCode, account.profile == nil { _ = try? await account.phoneCode(code) }
    await connect(to: record)
  }

  /// Pairs with one of the account's dusk clouds (protocol.md 1.5): a pairing code from the account (waking an asleep
  /// primary cloud first; `onWaking` runs when that starts), redeemed at the cloud's `/api/pair`, then opens it.
  public func pairCloud(_ cloud: AccountCloud, onWaking: (@Sendable () -> Void)? = nil) async throws(AccountError) {
    let grant = try await account.client.pairCloud(cloud, onWaking: onWaking)
    do throws(DuskError) {
      let record = try await Pairing(store: store, device: device).pairLegacy(origin: grant.origin, code: grant.code, name: cloud.name)
      places = store.places()
      await connect(to: record)
    } catch {
      throw .failed("cloud pair \(error)")
    }
  }

  /// Pairs with one of the account's computers while it is online, then opens it.
  public func pairComputer(_ computer: AccountComputer) async throws(AccountError) {
    let link = try await account.client.pairComputer(computer)
    do throws(DuskError) {
      try await pair(link)
    } catch {
      throw .failed("computer pair \(error)")
    }
  }

  /// Once per place, a signed-in phone enrolls the place it linked into the account's dashboard
  /// (enroll-workspace.ts): a one-time grant from the account, handed to the place.
  private func enrollIfSignedIn(_ place: PlaceRecord, client: APIClient) async {
    let key = "account.enrolled.\(place.id)"
    guard account.profile != nil, store.local(key) == nil, place.canWriteSettings,
          let grant = await account.client.enrollGrant() else { return }
    let body: JSONObject = ["url": .string(grant.dashboardUrl), "enrollToken": .string(grant.enrollToken)]
    if (try? await client.data(.json("POST", "/api/dashboard/link", body, background: true))) != nil { store.setLocal(key, "1") }
  }

  /// Unpairs the active place: removes this phone on the place (best effort, 5 s) and forgets it here.
  public func forgetPlace() async {
    guard let place else { return }
    if let client, let deviceId = place.deviceId { try? await client.removeDevice(id: deviceId) }
    disconnect()
    try? store.remove(place.id)
    self.place = nil
    places = store.places()
    await start()
  }

  // MARK: live stream

  private func openStream() {
    guard let client else { return }
    streamTask?.cancel()
    let stream = EventStream(client: client, cursor: cursor)
    streamTask = Task { [weak self] in
      for await event in stream.events() {
        guard let self, !Task.isCancelled else { return }
        await self.handle(event)
      }
    }
  }

  private func handle(_ event: StreamEvent) async {
    switch event {
    case .connected(let cursor, let resumed):
      self.cursor = cursor
      isLive = true
      if !resumed {
        live.forgetAll()
        if let client, let snapshot = try? await client.bots(messages: 0) {
          home.apply(snapshot)
          chat.cache?.saveHome(snapshot)
        }
        await chat.reload()
      }
      await chat.flushOutbox()
      await chat.loadHistoryIfMissing()
    case .frame(let frame):
      apply(frame)
    case .disconnected(let error):
      isLive = false
      if error == .unauthorized || error == .gone { phase = .refused }
      if case .asleep(let state) = error { cloudPower = state }
    }
  }

  /// Applies one live frame to every store (also usable from tests and previews).
  public func apply(_ frame: ServerFrame) {
    switch frame {
    case .runtime(let event):
      live.apply(event)
    case .message(let threadId, let message):
      if message.isBot && message.kind == "text" { live.replyLanded(threadId: threadId) }
      chat.apply(frame)
    case .messagePatch, .thread:
      chat.apply(frame)
    case .bot(let bot):
      home.apply(frame)
      if bot.id == chat.botId, bot.unread, let threadId = chat.threadId, inForeground, let client {
        Task { try? await client.markRead(botId: bot.id, threadId: threadId) }
      }
    default:
      home.apply(frame)
    }
  }

  // MARK: app lifecycle and presence

  /// The app went to the background: report away, stop polling (the stream ends with the process suspension).
  public func didEnterBackground() {
    inForeground = false
    presenceTask?.cancel()
    presenceTask = nil
    if let client { Task { try? await client.presence(away: true, threadId: nil) } }
  }

  /// The app came back: redial the stream at once with the cursor and resume presence.
  public func willEnterForeground() {
    inForeground = true
    guard phase == .connected else { return }
    openStream()
    startPresence()
  }

  /// Reports the chat on screen at once (on chat change); the 25 s loop keeps it fresh.
  public func reportPresence() {
    guard let client, inForeground else { return }
    let threadId = chat.threadId
    Task { try? await client.presence(away: false, threadId: threadId) }
  }

  private func startPresence() {
    presenceTask?.cancel()
    presenceTask = Task { [weak self] in
      while !Task.isCancelled {
        self?.reportPresence()
        try? await Task.sleep(for: .seconds(25))
      }
    }
  }

  /// The active place and its token for the watch (`WatchLink.shared.send`); nil for a direct debug session.
  public func watchHandoff() -> WatchHandoff? {
    guard let place, place.id != "direct", let token = try? store.token(for: place.id) else { return nil }
    return WatchHandoff(place: place, token: token, lastRoute: store.lastRoute(for: place.id))
  }

  // MARK: push

  /// Registers the APNs token with the active place (protocol.md 2.12): adopts the session as a paired phone if needed,
  /// and re-sends only when the registration changed. Returns whether the place delivers to it.
  /// `registerPush` with this phone's sealed-preview key (made on first use, kept where the notification extension reads it).
  @discardableResult
  public func registerPush(deviceToken: Data, environment: String, preview: PushPreviewKey) async throws(DuskError) -> Bool {
    try await registerPush(deviceToken: deviceToken, environment: environment, previewKey: preview.publicKey())
  }

  @discardableResult
  public func registerPush(deviceToken: Data, environment: String, previewKey: String? = nil) async throws(DuskError) -> Bool {
    guard let client, let place else { throw .network(code: -1, description: "not connected") }
    let registration = PushRegistration(apnsToken: deviceToken, environment: environment, previewKey: previewKey)
    let status = try await client.deviceStatus()
    if status == nil { try await client.adoptDevice(device) }
    let json = (try? JSONEncoder().encode(registration)).map { String(decoding: $0, as: UTF8.self) }
    let key = "push.\(place.id)"
    let changedOnPlace = status.map { $0.previewKey == false && previewKey != nil } ?? true
    if json == store.local(key) && !changedOnPlace { return status?.delivering ?? false }
    let delivering = try await client.registerPush(registration)
    store.setLocal(key, json)
    return delivering
  }
}
