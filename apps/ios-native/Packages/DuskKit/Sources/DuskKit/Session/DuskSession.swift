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

  public let home = HomeStore()
  public let live = LiveTurnsStore()
  public let chat: ChatStore
  public let models = ModelStore()
  public let settings = SettingsStore()

  /// The route in use; nil until connected.
  public private(set) var client: APIClient?

  @ObservationIgnored public let store: PlaceStore
  @ObservationIgnored public let device: DeviceDescription
  @ObservationIgnored private var streamTask: Task<Void, Never>?
  @ObservationIgnored private var presenceTask: Task<Void, Never>?
  @ObservationIgnored private var cursor: String?
  @ObservationIgnored private var inForeground = true

  /// `appVersion` is sent with pairings; the install id comes from `store`.
  public init(store: PlaceStore = PlaceStore(), deviceName: String, appVersion: String) {
    self.store = store
    device = DeviceDescription(name: deviceName, platform: "ios", app: appVersion, install: store.installId)
    chat = ChatStore(live: live)
    chat.home = home
    models.home = home
    settings.onPrefs = { [home] prefs in home.applyPrefs(prefs) }
    places = store.places()
  }

  // MARK: connect

  /// Opens the active (or most recent) saved place; `.unpaired` when there is none.
  public func start() async {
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
    if let place { await connect(to: place) } else { await start() }
  }

  /// Switches to another saved place.
  public func switchPlace(_ id: String) async {
    guard let target = places.first(where: { $0.id == id }) else { return }
    store.activePlaceId = id
    await connect(to: target)
  }

  private func connect(to target: PlaceRecord) async {
    disconnect()
    place = target
    phase = .connecting
    do throws(DuskError) {
      let connection = try await Connector(store: store).connect(target)
      place = connection.place
      identity = connection.session
      cloudPower = connection.cloudPower
      await attach(connection.client)
    } catch {
      switch error {
      case .unauthorized, .gone: phase = .refused
      default: phase = .unreachable(error)
      }
    }
  }

  /// Uses a place by URL and token without pairing (debug launch arguments `-duskURL` / `-duskToken`, simulator tests).
  /// Nothing is saved.
  public func useDirect(url: URL, token: String) async {
    disconnect()
    phase = .connecting
    do throws(DuskError) {
      let client = try APIClient(baseURL: url, token: token)
      let session = try await client.authSession()
      identity = session
      let now = EpochMillis(Date().timeIntervalSince1970 * 1000)
      let route: MobileTransport = url.scheme == "https" ? .https(url: url) : .companion(url: url, net: "lan", priority: 0)
      place = PlaceRecord(id: "direct", environmentId: session.environmentId ?? "direct", label: session.label ?? url.host() ?? "",
                          transport: route.kind, via: [route], scopes: session.scopes, addedAt: now, lastUsedAt: now)
      await attach(client)
    } catch {
      phase = error == .unauthorized ? .refused : .unreachable(error)
    }
  }

  private func attach(_ client: APIClient) async {
    self.client = client
    home.client = client
    chat.client = client
    models.client = client
    settings.client = client
    do throws(DuskError) {
      let snapshot = try await client.bots(messages: 0)
      home.apply(snapshot)
      cursor = snapshot.cursor
      phase = .connected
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
    client = nil
    home.client = nil
    chat.client = nil
    models.client = nil
    settings.client = nil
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
    case .legacy:
      // TODO(legacy-pair): `POST /api/pair {code|credential, deviceName, pairRequestId}` then adopt the device (protocol.md 1.5).
      throw .pairing(.notAPairingLink("legacy"))
    }
    let record = try await Pairing(store: store, device: device).redeem(payload)
    places = store.places()
    await connect(to: record)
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
        }
        await chat.reload()
      }
      await chat.flushOutbox()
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
