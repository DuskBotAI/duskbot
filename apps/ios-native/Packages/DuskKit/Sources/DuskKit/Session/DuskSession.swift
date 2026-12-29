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

  public private(set) var phase: Phase = .connecting { didSet { recover() } }
  /// Where typed pairing codes are looked up. Debug runs against a test server point this away from production.
  @ObservationIgnored public var linkService = PairingLink.defaultLinkService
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
  /// Saved places that are a paused dusk cloud, by place id, as the accounts signed in here last said.
  public private(set) var pausedPlaces: [String: PausedCloud] = [:]
  /// The accounts are being asked whether the open place, which didn't answer, is a paused dusk cloud.
  public private(set) var checkingPaused = false

  /// The open place is a paused dusk cloud that isn't answering: say so in place of "can't reach".
  public var paused: PausedCloud? {
    guard phase != .connected, phase != .unpaired, let place else { return nil }
    return pausedPlaces[place.id]
  }

  public let home = HomeStore()
  public let live = LiveTurnsStore()
  public let chat: ChatStore
  public let inbox = NotificationInbox()
  public let models = ModelStore()
  public let settings = SettingsStore()
  /// The dusk account: sign-in, the cloud and computer picker.
  public let account: AccountStore

  /// The route in use; nil until connected.
  public private(set) var client: APIClient?

  @ObservationIgnored public let store: PlaceStore
  @ObservationIgnored public let device: DeviceDescription
  /// Carries every place and account request (tests stub it).
  @ObservationIgnored let network: URLSession
  @ObservationIgnored private var streamTask: Task<Void, Never>?
  @ObservationIgnored private var presenceTask: Task<Void, Never>?
  @ObservationIgnored private var cursor: String?
  /// The open live stream; a redial resumes from its newest delivered frame, not the hello.
  @ObservationIgnored private var stream: EventStream?
  /// Bumped by every connect and disconnect: work that awaited across one stops rather than writing to the newer place.
  @ObservationIgnored private var generation = 0
  /// Runs for each place this phone forgets, with the bots and threads it had, so the app can clear what it keeps per
  /// bot (drafts, read marks, widgets, Spotlight).
  @ObservationIgnored public var onForgetPlace: ((ForgottenPlace) -> Void)?
  @ObservationIgnored private var inForeground = true
  /// Whether the person allowed their words and files to go to the AI of the place in use. Nothing is allowed until the app
  /// says so; the watch goes by what the phone handed over.
  @ObservationIgnored public var aiAllowed: () -> Bool = { false }
  /// Something in the app (a voice call) still needs live updates in the background; otherwise the stream closes there.
  @ObservationIgnored public var needsStreamInBackground: () -> Bool = { false }
  /// The open stream said hello and has not dropped since.
  @ObservationIgnored private var streamReady = false
  @ObservationIgnored private var recoverTask: Task<Void, Never>?
  /// Walks since the stream last said hello; the wait before the next one grows with it.
  @ObservationIgnored private var recoverTries = 0
  @ObservationIgnored var recoverWaits: [Duration] = [.seconds(3), .seconds(5), .seconds(10), .seconds(20), .seconds(40), .seconds(60)]
  @ObservationIgnored private var networkWatch: NetworkWatch?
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
  /// `accountOrigin` replaces the service's address (debug runs against a local account service).
  public init(store: PlaceStore = PlaceStore(), deviceName: String, appVersion: String, migrate: Bool = true, accountService: AccountService? = nil, accountOrigin: URL? = nil, network: URLSession = .dusk) {
    self.store = store
    self.network = network
    if migrate { migration = try? CapacitorMigration(store: store).runIfNeeded() }
    device = DeviceDescription(name: deviceName, platform: "ios", app: appVersion, install: store.installId)
    let service = accountService ?? (store.local("account.service") == "preview" ? .preview : .production)
    account = AccountStore(client: AccountClient(service: service, device: AccountDevice(name: deviceName, appVersion: appVersion), secrets: store.secrets, session: network, origin: accountOrigin), store: store)
    chat = ChatStore(live: live)
    chat.home = home
    models.home = home
    #if os(watchOS)
    goByHandoff()
    #endif
    settings.onPrefs = { [home] prefs in home.applyPrefs(prefs) }
    places = store.places()
  }

  /// The watch: what the phone last handed over says whether anything may go to the AI, read each time it is asked.
  func goByHandoff() {
    aiAllowed = { [weak self] in
      #if DEBUG
      if UserDefaults.standard.bool(forKey: "duskAIAllowed") { return true }
      #endif
      guard let self, let id = place?.id else { return false }
      return WatchHandoff.aiAllowed(placeId: id, in: store)
    }
  }

  // MARK: connect

  /// Opens the active (or most recent) saved place; `.unpaired` when there is none.
  public func start() async {
    if migration == nil { migration = try? CapacitorMigration(store: store).runIfNeeded() }
    if store.local("keychain.thisDevice.v1") == nil, let keychain = store.secrets as? KeychainStore, (try? keychain.keepOnThisDeviceOnly()) != nil {
      store.setLocal("keychain.thisDevice.v1", "1")
    }
    watchNetwork()
    account.readSaved()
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

  /// Renames a saved place on this phone, and on the account when it is one of the account's computers.
  /// The phone keeps the new name even when the account can't be reached; that failure is thrown after.
  public func renamePlace(_ id: String, to name: String) async throws(AccountError) {
    let label = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60))
    guard !label.isEmpty, var record = places.first(where: { $0.id == id }) ?? (place?.id == id ? place : nil) else { return }
    record.label = label
    if record.id != "direct" { try? store.save(record, token: nil) }
    places = store.places()
    if place?.id == id { place?.label = label }
    guard account.profile != nil else { return }
    if account.places == nil { try? await account.loadPlaces() }
    if let computer = account.places?.computers.first(where: { $0.environmentId != nil && $0.environmentId == record.environmentId }) {
      try await account.renameComputer(computer.id, name: label)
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
    let turn = generation
    direct = nil
    if let current = place, current.id != target.id { leave() }
    place = target
    cachedPlaceId = nil
    useCache(scope: target.id)
    // set before the place answers: what waits to be sent shows, and what is written now is kept, with no connection
    chat.outbox = Outbox(store: store, placeId: target.id)
    phase = .connecting
    checkingPaused = false
    do throws(DuskError) {
      let connector = Connector(store: store, session: network)
      let connection = try await connector.connect(target)
      guard turn == generation else { return Self.close(connection.client) }
      await use(connection, connector: connector, turn: turn)
    } catch {
      guard turn == generation else { return }
      let asking = !account.accounts.isEmpty
      if asking { checkingPaused = true }
      switch error {
      case .unauthorized, .gone: phase = .refused
      default: phase = .unreachable(error)
      }
      guard asking else { return }
      await refreshPausedClouds()
      if turn == generation { checkingPaused = false }
    }
  }

  private func use(_ connection: Connection, connector: Connector, turn: Int) async {
    place = connection.place
    identity = connection.session
    cloudPower = connection.cloudPower
    guard await attach(connection.client, turn: turn) else { return }
    Task { [weak self] in
      if let learned = await connector.learnRoutes(connection) {
        self?.places = connector.store.places()
        if self?.place?.id == learned.id { self?.place = learned }
      }
      await self?.enrollIfSignedIn(connection.place, client: connection.client)
    }
  }

  // MARK: finding the place again

  /// The open place is out of reach and nothing else is already looking for it.
  private var needsRecovery: Bool {
    guard inForeground, wakeTask == nil, paused == nil, place != nil || direct != nil else { return false }
    switch phase {
    case .connected: return !streamReady
    case .unreachable, .refused: return true
    case .connecting, .unpaired: return false
    }
  }

  /// Walks the place's routes again on its own while it is out of reach: the stream redials only the route it had, which
  /// is gone once the phone leaves the Wi-Fi it was on. What is on screen stays as it is until a route answers.
  private func recover() {
    guard recoverTask == nil, needsRecovery else { return }
    recoverTask = Task { [weak self] in
      while let wait = self?.recoverWait {
        try? await Task.sleep(for: wait)
        guard !Task.isCancelled, let self else { return }
        guard needsRecovery else { return recoverTask = nil }
        if phase == .connected { isLive = false }
        recoverTries += 1
        if await walkAgain() { return }
      }
    }
  }

  /// A sleeping cloud can be woken from anywhere (a message from here, another device, a routine), and only a new walk
  /// hears of it, so its walks stay close together.
  private var recoverWait: Duration {
    let wait = recoverWaits[min(recoverTries, recoverWaits.count - 1)]
    return cloudPower == nil ? wait : min(wait, .seconds(10))
  }

  private func stopRecovering() {
    recoverTask?.cancel()
    recoverTask = nil
  }

  /// One quiet walk. True when it settled what happens next (a route answered, the place refused), so the loop ends.
  private func walkAgain() async -> Bool {
    let turn = generation
    if let direct {
      guard let client = try? APIClient(baseURL: direct.url, token: direct.token, session: directURLSession),
            (try? await client.authSession()) != nil, turn == generation, needsRecovery else { return false }
      recoverTask = nil
      Task { await useDirect(url: direct.url, token: direct.token) }
      return true
    }
    guard let place else { return false }
    // two readers of one relay channel take each other's frames, so a relay's own redials get their chance first and
    // its channel closes before the walk
    if phase == .connected, client?.relay != nil {
      guard recoverTries > 2 else { return false }
      recoverTask = nil
      Task { if turn == generation { await connect(to: place) } }
      return true
    }
    let connector = Connector(store: store, session: network)
    do throws(DuskError) {
      let connection = try await connector.connect(place)
      guard turn == generation, needsRecovery else {
        Self.close(connection.client)
        return false
      }
      recoverTask = nil
      if let power = connection.cloudPower {
        Self.close(connection.client)
        cloudPower = power
        return false
      }
      Task {
        guard turn == generation else { return Self.close(connection.client) }
        disconnect()
        await use(connection, connector: connector, turn: generation)
      }
      return true
    } catch {
      guard turn == generation, needsRecovery, phase != .refused, error == .unauthorized || error == .gone else { return false }
      recoverTask = nil
      phase = .refused
      return true
    }
  }

  private func watchNetwork() {
    guard networkWatch == nil else { return }
    networkWatch = NetworkWatch { [weak self] in Task { @MainActor in self?.networkChanged() } }
  }

  /// The phone moved to another network: the route in use may be gone, and one that failed may work now.
  func networkChanged() {
    guard inForeground else { return }
    recoverTries = 0
    if phase == .connected, streamReady { return openStream() }
    lookNow()
  }

  /// Walks the routes now rather than when the current wait ends.
  private func lookNow() {
    stopRecovering()
    guard needsRecovery else { return }
    recoverTask = Task { [weak self] in
      guard let self, await !walkAgain(), !Task.isCancelled else { return }
      recoverTask = nil
      recover()
    }
  }

  /// Asks every account signed in here which saved places are its paused dusk clouds, and remembers on each place the
  /// cloud it matched. An account that doesn't answer keeps what it said last.
  public func refreshPausedClouds() async {
    let ids = account.accounts.map(\.id)
    guard !ids.isEmpty else {
      pausedPlaces = [:]
      return
    }
    let client = account.client
    var answers: [String: AccountPlaces] = [:]
    await withTaskGroup(of: (String, AccountPlaces?).self) { group in
      for id in ids { group.addTask { (id, try? await client.places(accountId: id)) } }
      for await (id, places) in group { if let places { answers[id] = places } }
    }
    guard !answers.isEmpty else { return }
    var next: [String: PausedCloud] = [:]
    for record in store.places() {
      guard let found = PausedCloud.cloud(of: record, in: answers) else {
        if answers.count < ids.count, let kept = pausedPlaces[record.id] { next[record.id] = kept }
        continue
      }
      if record.cloud != found.ref {
        var learned = record
        learned.cloud = found.ref
        try? store.save(learned, token: nil)
        if place?.id == record.id { place?.cloud = found.ref }
      }
      if let paused = PausedCloud(found.cloud) { next[record.id] = paused }
    }
    places = store.places()
    pausedPlaces = next
  }

  /// The open chat and list belong to the place being left: its open thread is kept in its own cache first.
  private func leave() {
    chat.forget()
    inbox.forget()
    home.forget()
    live.forgetAll()
  }

  private static func close(_ client: APIClient) {
    if let relay = client.relay { Task { await relay.close() } }
  }

  /// Shows the list kept for the place the app is about to open (`directURL` for a debug launch), synchronously, so the
  /// first frame is the home list rather than a spinner. Call before the first view is drawn; `start()` or
  /// `useDirect(url:token:)` then connects.
  public func showCachedHome(directURL: URL? = nil) {
    if let directURL {
      useCache(scope: Self.directScope(directURL))
    } else if let active = store.activePlaceId.flatMap({ id in places.first { $0.id == id } }) ?? places.first {
      useCache(scope: active.id)
      if home.loaded { cachedPlaceId = active.id }
    }
  }

  /// The place whose list is on screen: the one in use, or before it is opened the one the kept list belongs to.
  public var shownPlaceId: String? { place?.id ?? (direct == nil ? cachedPlaceId : nil) }
  private var cachedPlaceId: String?

  private static func directScope(_ url: URL) -> String { "direct-\(url.host() ?? "")-\(url.port ?? 0)" }

  /// Uses a place by URL and token without pairing (debug launch arguments `-duskURL` / `-duskToken`, simulator tests).
  /// Nothing is saved.
  public func useDirect(url: URL, token: String) async {
    disconnect()
    watchNetwork()
    let turn = generation
    direct = (url, token)
    useCache(scope: Self.directScope(url))
    phase = .connecting
    do throws(DuskError) {
      let client = try APIClient(baseURL: url, token: token, session: directURLSession)
      let session = try await client.authSession()
      guard turn == generation else { return Self.close(client) }
      identity = session
      let now = EpochMillis(Date().timeIntervalSince1970 * 1000)
      let route: MobileTransport = url.scheme == "https" ? .https(url: url) : .companion(url: url, net: "lan", priority: 0)
      cloudPower = nil
      place = PlaceRecord(id: "direct", environmentId: session.environmentId ?? "direct", label: session.label ?? url.host() ?? "",
                          transport: route.kind, via: [route], scopes: session.scopes, addedAt: now, lastUsedAt: now)
      await attach(client, turn: turn)
    } catch {
      guard turn == generation else { return }
      phase = error == .unauthorized ? .refused : .unreachable(error)
    }
  }

  /// Shows the place's last home list at once while it connects; a later snapshot replaces it.
  private func useCache(scope: String) {
    let cache = DiskCache(scope: scope)
    chat.remember()
    chat.cache = cache
    home.onPreviews = { cache.savePreviews($0) }
    if !home.loaded, let cached = cache.loadHome() {
      home.apply(cached)
      DuskPerf.mark("home.cache bots=\(cached.bots.count)")
      if let previews = cache.loadPreviews() { home.usePreviews(previews) }
    }
  }

  /// Returns false when a newer connect or disconnect took over while the snapshot loaded.
  @discardableResult
  private func attach(_ ungated: APIClient, turn: Int) async -> Bool {
    let client = ungated.gated(by: AIGate { [weak self] in self?.aiAllowed() ?? false })
    self.client = client
    home.client = client
    chat.client = client
    inbox.client = client
    chat.outbox = place.flatMap { $0.id == "direct" ? nil : Outbox(store: store, placeId: $0.id) }
    models.client = client
    settings.client = client
    do throws(DuskError) {
      let snapshot = try await client.bots(messages: 0)
      guard turn == generation else {
        Self.close(client)
        return false
      }
      home.apply(snapshot)
      chat.cache?.saveHome(snapshot)
      cursor = snapshot.cursor
      phase = .connected
      DuskPerf.mark("home.network bots=\(snapshot.bots.count)")
      // the list may have shown from the cache before there was a place to ask for its previews
      Task { try? await home.reloadPreviews() }
    } catch {
      guard turn == generation else { return false }
      phase = error == .unauthorized ? .refused : .unreachable(error)
      return false
    }
    if inForeground || needsStreamInBackground() { openStream() }
    if inForeground { startPresence() }
    async let settingsLoad: Void = settings.load()
    async let modelsLoad: Void = models.load()
    _ = await (settingsLoad, modelsLoad)
    return turn == generation
  }

  private func disconnect() {
    generation += 1
    streamTask?.cancel()
    streamTask = nil
    stream = nil
    streamReady = false
    stopRecovering()
    presenceTask?.cancel()
    presenceTask = nil
    isLive = false
    if let relay = client?.relay { Task { await relay.close() } }
    client = nil
    chat.outbox = nil
    home.client = nil
    chat.client = nil
    inbox.client = nil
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
      await refreshPausedClouds()
      try? await Task.sleep(for: interval)
    }
  }

  // MARK: pairing

  /// Pairs with whatever the scanner or code field produced (QR link, deep link, typed code), then opens that place.
  public func pair(_ input: String) async throws(DuskError) {
    let payload: PairingPayload
    switch try PairingLink.parse(input) {
    case .pairing(let parsed): payload = parsed
    case .typedCode(let code): payload = try await PairingLink.lookup(code: code, linkService: linkService)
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
      var record = try await Pairing(store: store, device: device).pairLegacy(origin: grant.origin, code: grant.code, name: cloud.name)
      if let owner = account.profile?.id {
        record.cloud = PlaceCloud(id: cloud.id, accountId: owner)
        try? store.save(record, token: nil)
      }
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

  /// Unpairs the active place.
  public func forgetPlace() async {
    if let place { await unpair(placeIds: [place.id]) }
  }

  /// Unpairs places: each drops this phone (best effort, 5 s), so its session ends and it sends no more notifications,
  /// and is forgotten here.
  public func unpair(placeIds: [String]) async {
    let ids = Set(placeIds)
    let leaving = store.places().filter { ids.contains($0.id) }
    await withTaskGroup(of: Void.self) { group in
      for record in leaving {
        guard let deviceId = record.deviceId else { continue }
        if record.id == place?.id, let client {
          group.addTask { try? await client.removeDevice(id: deviceId) }
        } else if let token = try? store.token(for: record.id) {
          let clients = record.via.compactMap { route -> APIClient? in
            guard let url = route.directURL, url.scheme == "https" else { return nil }
            return try? APIClient(baseURL: url, token: token, session: network)
          }
          group.addTask {
            for client in clients {
              do throws(DuskError) { return try await client.removeDevice(id: deviceId) } catch {
                if [401, 404].contains(error.status) { return }
              }
            }
          }
        }
      }
    }
    await forget(placeIds: placeIds)
  }

  /// Forgets saved places on this phone only: record, token and relay keys (the old app's copies too), unsent
  /// messages, the cached lists and transcripts, the enrollment mark, and the watch's copy. Leaving the active one
  /// opens the next place, or first run.
  public func forget(placeIds: [String]) async {
    let ids = Set(placeIds)
    guard !ids.isEmpty else { return }
    let leavingActive = place.map { ids.contains($0.id) } ?? false
    if leavingActive {
      disconnect()
      chat.forget()
      inbox.forget()
    }
    for record in store.places() where ids.contains(record.id) {
      let cache = DiskCache(scope: record.id)
      let bots = leavingActive && record.id == place?.id ? home.bots : cache.cachedBots()
      let rooms = leavingActive && record.id == place?.id ? home.groups : cache.loadHome()?.groups ?? []
      onForgetPlace?(ForgottenPlace(record: record, botIds: bots.map(\.id), threadIds: bots.flatMap { [$0.threadId] + $0.tasks.map(\.threadId) }.filter { !$0.isEmpty },
                                    roomIds: rooms.map(\.id)))
      try? store.remove(record.id)
      store.setLocal("account.enrolled.\(record.id)", nil)
      CapacitorLeftovers.forget(placeId: record.id)
      cache.remove()
      #if os(iOS)
      WatchLink.shared.forget(placeId: record.id)
      #endif
    }
    places = store.places()
    guard leavingActive else { return }
    home.forget()
    live.forgetAll()
    place = nil
    cachedPlaceId = nil
    await start()
  }

  /// The account's dusk clouds among saved places: places reached at one of its clouds' addresses.
  public static func accountCloudPlaceIds(_ account: AccountPlaces, in places: [PlaceRecord]) -> [String] {
    let hosts = Set((account.clouds + account.teams).compactMap { $0.origin?.host()?.lowercased() })
    return places.filter { record in
      record.via.contains { (route: MobileTransport) -> Bool in
        guard let host = route.directURL?.host()?.lowercased() else { return false }
        return hosts.contains(host)
      }
    }.map(\.id)
  }

  /// Signs the account in use out and forgets its dusk clouds here, as the sign-out confirmation says. Computers
  /// linked with a QR or code stay.
  public func signOutAccount() async {
    let clouds = await accountCloudsHere()
    await account.signOut()
    await unpair(placeIds: clouds)
  }

  /// Deletes the account and forgets its dusk clouds here.
  public func deleteAccount() async throws(AccountError) {
    let clouds = await accountCloudsHere()
    try await account.deleteAccount()
    await unpair(placeIds: clouds)
  }

  private func accountCloudsHere() async -> [String] {
    if account.places == nil { try? await account.loadPlaces() }
    let owner = account.profile?.id
    let theirs = places.filter { $0.cloud != nil && $0.cloud?.accountId == owner }.map(\.id)
    if let known = account.places { return Array(Set(Self.accountCloudPlaceIds(known, in: places) + theirs)) }
    // the account's list could not be read: dusk clouds are the places served from dusk.bot
    return places.filter { record in record.via.contains { $0.directURL?.host()?.lowercased().hasSuffix(".dusk.bot") ?? false } }.map(\.id) + theirs
  }

  // MARK: live stream

  private func openStream() {
    guard let client else { return }
    streamTask?.cancel()
    streamReady = false
    let stream = EventStream(client: client, cursor: self.stream?.cursor ?? cursor)
    self.stream = stream
    streamTask = Task { [weak self] in
      for await event in stream.events() {
        guard let self, !Task.isCancelled else { return }
        await self.handle(event, from: stream)
      }
    }
    recover()
  }

  private func handle(_ event: StreamEvent, from stream: EventStream) async {
    switch event {
    case .connected(let hello, let resumed):
      isLive = true
      streamReady = true
      cloudPower = nil
      recoverTries = 0
      stopRecovering()
      if resumed {
        cursor = hello
      } else {
        live.forgetAll()
        let turn = generation
        if let client, let snapshot = try? await client.bots(messages: 0), turn == generation {
          home.apply(snapshot)
          chat.cache?.saveHome(snapshot)
          cursor = hello
          stream.commitSnapshot(cursor: hello)
        }
        await chat.reload()
      }
      // sends and a missing history load must not hold up the frames behind this hello
      Task { [chat] in
        if await knowsRecipients() { await chat.flushOutbox() }
        await chat.loadHistoryIfMissing()
      }
    case .frame(let frame):
      apply(frame)
    case .disconnected(let error):
      isLive = false
      streamReady = false
      if case .asleep(let state) = error { cloudPower = state }
      if error == .unauthorized || error == .gone { phase = .refused }
      recover()
    }
  }

  /// What waits to be sent goes only where the person said yes to, and the yes names the AIs: which ones the bots use now
  /// is read again first.
  private func knowsRecipients() async -> Bool {
    guard chat.hasWaiting, home.bots.contains(where: { $0.modelSelection != nil }) else { return true }
    await models.load()
    return !models.instances.isEmpty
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
    case .notify(let value):
      inbox.apply(notify: value)
    case .other(let kind, let raw) where kind == "notifications.read":
      inbox.apply(read: raw)
    default:
      home.apply(frame)
    }
  }

  // MARK: app lifecycle and presence

  /// The system started the app in the background (a notification's Reply): nobody is looking at it, so the place must not
  /// hear that this phone is here. Call before connecting.
  public func launchedInBackground() {
    inForeground = false
  }

  /// The app went to the background: report away and close the live stream, so nothing runs until it comes back.
  public func didEnterBackground() {
    inForeground = false
    presenceTask?.cancel()
    presenceTask = nil
    stopRecovering()
    if !needsStreamInBackground() {
      streamTask?.cancel()
      streamTask = nil
      streamReady = false
    }
    if let client { Task { try? await client.presence(away: true, threadId: nil) } }
  }

  /// The app came back: redial the stream at once with the cursor and resume presence, or look for the place again.
  public func willEnterForeground() {
    // inactive to active (a pulled-down Notification Center, an alert) is not a return from the background
    guard !inForeground else { return }
    inForeground = true
    recoverTries = 0
    switch phase {
    case .connected:
      openStream()
      startPresence()
    case .unreachable, .refused:
      lookNow()
    case .unpaired:
      // a launch before the first unlock could not read the saved places
      Task { await start() }
    case .connecting:
      break
    }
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

  /// Hears the watch's copy now and each time it goes out of date: another place in use, a sign-out, another account, or
  /// sharing with the AI allowed or turned off. Nil when no place is left (a forgotten one is told apart on its own).
  public func followWatchHandoff(_ send: @escaping @MainActor (WatchHandoff) -> Void) -> Task<Void, Never> {
    Task { [weak self] in
      let copies = Observations { [weak self] () -> WatchHandoff? in
        guard let self else { return nil }
        _ = account.profile?.id
        return watchHandoff(aiAllowed: aiAllowed())
      }
      var last: WatchHandoff?
      for await copy in copies {
        guard let copy, copy.isNews(after: last) else { continue }
        last = copy
        send(copy)
      }
    }
  }

  /// The active place and its token for the watch (`WatchLink.shared.send`); nil for a direct debug session.
  public func watchHandoff(aiAllowed: Bool) -> WatchHandoff? {
    guard let place, place.id != "direct", let token = try? store.token(for: place.id) else { return nil }
    return WatchHandoff(place: place, token: token, lastRoute: store.lastRoute(for: place.id), aiAllowed: aiAllowed)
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
