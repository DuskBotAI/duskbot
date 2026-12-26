import DuskKit
import SwiftUI

// MARK: what a place is

/// What a place runs on, for its icon and its one-word name.
enum PlaceKind: Equatable {
  case cloud, server, mac, windows, computer

  /// The account's `kind` for a computer it linked (`vps`, `mac`, `linux`, `windows`).
  init(accountKind: String) {
    switch accountKind {
    case "vps", "linux", "server": self = .server
    case "mac": self = .mac
    case "windows": self = .windows
    default: self = .computer
    }
  }

  /// The place's own `platform` from `GET /api/environment` (Node's `process.platform`).
  init?(platform: String?) {
    switch platform {
    case "darwin": self = .mac
    case "linux": self = .server
    case "win32": self = .windows
    default: return nil
    }
  }

  var symbol: String {
    switch self {
    case .cloud: "cloud"
    case .server: "server.rack"
    case .mac, .computer: "laptopcomputer"
    case .windows: "pc"
    }
  }

  var label: String {
    switch self {
    case .cloud: "dusk cloud"
    case .server: "Server"
    case .mac: "Mac"
    case .windows: "Windows PC"
    case .computer: "Computer"
    }
  }
}

/// How a place is doing right now. `unknown` is a saved place this phone has no live word on.
enum PlaceState: String, Equatable {
  case online, connecting, waking, asleep, paused, offline, unknown

  var word: String? {
    switch self {
    case .online: "Online"
    case .connecting: "Connecting"
    case .waking: "Waking up"
    case .asleep: "Asleep"
    case .paused: "Paused"
    case .offline: "Not connected"
    case .unknown: nil
    }
  }
}

extension PlaceState {
  /// Why opening `name` didn't work, never against what its own row says: a computer listed as online is not "off".
  static func cantOpen(_ name: String, was state: PlaceState) -> String {
    state == .online ? "\(name) is on, but your phone can't reach it right now. Try again in a moment."
      : "\(name) is asleep or not running right now. Try again in a moment."
  }
}

/// One row's worth of facts about a place.
struct PlaceFacts: Identifiable, Equatable {
  var id: String
  var name: String
  var kind: PlaceKind
  var state: PlaceState
  var isActive: Bool
  /// A row drawn by the `-duskDemoPlaces` launch argument; it opens nothing.
  var isDemo = false

  /// "Server, online" or just "Server".
  var line: String {
    guard let word = state.word else { return kind.label }
    if name.localizedCaseInsensitiveCompare(kind.label) == .orderedSame { return word }
    return "\(kind.label), \(word.lowercased())"
  }
}

// MARK: live watch

/// Live facts about places the session alone doesn't hold: the active place's platform and version, a wake in
/// progress, and the account's presence for every other place (polled while a place screen is open).
@MainActor
@Observable
final class PlaceWatch {
  static let shared = PlaceWatch()

  private(set) var environments: [String: EnvironmentInfo] = [:]
  private(set) var wakingSince: Date?
  /// A wake finished, so a debug `-duskPlaceState` no longer applies.
  private var debugWoke = false
  private var wakeTask: Task<Void, Never>?
  private var watchers = 0

  /// Reads the active place's platform once per place.
  func learn(_ session: DuskSession) async {
    guard let place = session.place, environments[place.id] == nil, session.phase == .connected,
          let client = session.client, let info = try? await client.environment() else { return }
    environments[place.id] = info
  }

  /// Keeps the account's presence fresh while a place screen is on screen; every 20 s, only when signed in.
  func watch(_ session: DuskSession) async {
    watchers += 1
    defer { watchers -= 1 }
    await learn(session)
    await session.watchPresence()
  }

  /// Wakes the active dusk cloud and walks the connection again every 3 s until it answers, for up to 10 minutes
  /// (protocol.md 49fa9b015a: a wake is never a failure while it runs).
  func wake(_ session: DuskSession) {
    guard wakeTask == nil, session.place != nil else { return }
    wakingSince = Date()
    Haptics.play(.light)
    wakeTask = Task { [weak self] in
      if await session.wakeCloud() {
        self?.debugWoke = true
        Haptics.play(.success)
      }
      self?.wakingSince = nil
      self?.wakeTask = nil
    }
  }

  // MARK: facts

  func kind(of place: PlaceRecord, in session: DuskSession) -> PlaceKind {
    if place.id == session.place?.id, let override = PlaceDebug.kind { return override }
    if place.transport == "https" || place.cloud != nil || (place.id == session.place?.id && session.cloudPower != nil) { return .cloud }
    if let computer = session.account.places?.computers.first(where: { $0.environmentId == place.environmentId }) {
      return PlaceKind(accountKind: computer.kind)
    }
    if let kind = PlaceKind(platform: environments[place.id]?.platform) { return kind }
    return place.label.localizedCaseInsensitiveContains("cloud") ? .cloud : .computer
  }

  func state(of place: PlaceRecord, in session: DuskSession) -> PlaceState {
    if place.id == session.place?.id {
      if wakingSince != nil || session.cloudPower == "waking" { return .waking }
      if let override = PlaceDebug.state, !debugWoke { return override }
      if session.cloudPower == "asleep" { return .asleep }
      if session.paused != nil { return .paused }
      switch session.phase {
      case .connected: return session.isLive ? .online : .connecting
      case .connecting: return .connecting
      default: return .offline
      }
    }
    if session.pausedPlaces[place.id] != nil { return .paused }
    if let computer = session.account.places?.computers.first(where: { $0.environmentId == place.environmentId }) {
      return PlaceState(rawValue: computer.presence) ?? .offline
    }
    let clouds = (session.account.places?.clouds ?? []) + (session.account.places?.teams ?? [])
    if let cloud = clouds.first(where: { cloud in place.via.contains { $0.directURL == cloud.origin } }) {
      return cloud.asleep ? .asleep : (cloud.status == "ready" ? .online : .offline)
    }
    return .unknown
  }

  func facts(_ place: PlaceRecord, in session: DuskSession) -> PlaceFacts {
    let active = place.id == session.place?.id
    return PlaceFacts(id: place.id, name: active ? (PlaceDebug.name ?? place.label) : place.label,
                      kind: kind(of: place, in: session), state: state(of: place, in: session), isActive: active)
  }

  /// Every saved place, the open one first.
  func all(in session: DuskSession) -> [PlaceFacts] {
    let saved = session.places.map { facts($0, in: session) }
    var list = saved.filter(\.isActive) + saved.filter { !$0.isActive }
    if list.isEmpty, let place = session.place { list = [facts(place, in: session)] }
    return list + PlaceDebug.demoPlaces
  }

  /// The open place's facts, or nil before there is one.
  func active(in session: DuskSession) -> PlaceFacts? {
    session.place.map { facts($0, in: session) }
  }

  /// How this phone reaches the open place right now, in words.
  func route(in session: DuskSession) -> String? {
    guard let client = session.client else { return nil }
    if client.relay != nil { return "dusk relay" }
    let host = client.baseURL.host() ?? ""
    if host.hasSuffix("ts.net") || host.hasPrefix("100.") { return "Tailscale" }
    if client.baseURL.scheme == "https" { return "The internet" }
    return "Wi-Fi"
  }
}

// MARK: debug launch arguments

/// Debug-only launch arguments for screenshots: `-duskPlaceVariant a|b|c`, `-duskPlaceState online|asleep|waking|
/// offline|connecting`, `-duskPlaceKind server|mac|cloud|windows`, `-duskPlaceName <name>`, `-duskDemoPlaces 1`.
enum PlaceDebug {
  static var variant: PlaceButton.Variant {
    #if DEBUG
    if let raw = UserDefaults.standard.string(forKey: "duskPlaceVariant"), let variant = PlaceButton.Variant(rawValue: raw) { return variant }
    #endif
    return .name
  }

  static var state: PlaceState? {
    #if DEBUG
    return UserDefaults.standard.string(forKey: "duskPlaceState").flatMap(PlaceState.init(rawValue:))
    #else
    return nil
    #endif
  }

  static var kind: PlaceKind? {
    #if DEBUG
    switch UserDefaults.standard.string(forKey: "duskPlaceKind") {
    case "server": return .server
    case "mac": return .mac
    case "cloud": return .cloud
    case "windows": return .windows
    default: return nil
    }
    #else
    return nil
    #endif
  }

  static var name: String? {
    #if DEBUG
    return UserDefaults.standard.string(forKey: "duskPlaceName")
    #else
    return nil
    #endif
  }

  static var demoPlaces: [PlaceFacts] {
    #if DEBUG
    guard UserDefaults.standard.bool(forKey: "duskDemoPlaces") else { return [] }
    return [
      PlaceFacts(id: "demo-mac", name: "Studio MacBook", kind: .mac, state: .online, isActive: false, isDemo: true),
      PlaceFacts(id: "demo-cloud", name: "Team cloud", kind: .cloud, state: .asleep, isActive: false, isDemo: true),
      PlaceFacts(id: "demo-pc", name: "Office PC", kind: .windows, state: .offline, isActive: false, isDemo: true),
    ]
    #else
    return []
    #endif
  }
}

// MARK: status dot

/// A place's state drawn as its own light, so it reads without colour (design-spec 2.12): online a green dot with a
/// soft 3pt halo, waking a grey dot that breathes, asleep a grey dot, connecting a dashed ring, not connected a hollow
/// ring.
struct StatusDot: View {
  let state: PlaceState
  var size: CGFloat = 8
  var halo = true
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    ZStack {
      switch state {
      case .online:
        if halo { Circle().fill(DuskColor.online.opacity(0.22)).frame(width: size + 6, height: size + 6) }
        Circle().fill(DuskColor.online).frame(width: size, height: size)
      case .waking:
        if reduceMotion {
          Circle().fill(DuskColor.ink.opacity(0.4)).frame(width: size, height: size)
        } else {
          TimelineView(.animation(minimumInterval: 1 / 30)) { context in
            let phase = (sin(context.date.timeIntervalSinceReferenceDate * .pi / 0.9) + 1) / 2
            Circle().fill(DuskColor.ink.opacity(0.22 + 0.36 * phase)).frame(width: size, height: size)
          }
        }
      case .asleep:
        Circle().fill(DuskColor.ink.opacity(halo ? 0.28 : 0.38)).frame(width: size, height: size)
      case .connecting:
        Circle().strokeBorder(DuskColor.ink.opacity(0.4), style: StrokeStyle(lineWidth: 1.5, dash: [1.6, 1.9]))
          .frame(width: size, height: size)
      case .paused, .offline, .unknown:
        Circle().strokeBorder(DuskColor.ink.opacity(0.34), lineWidth: 1.5).frame(width: size, height: size)
      }
    }
    .frame(width: halo ? size + 6 : size, height: halo ? size + 6 : size)
    .animation(.easeOut(duration: 0.22), value: state)
    .accessibilityHidden(true)
  }
}

extension DuskColor {
  /// The online light (#34c759, design-spec 2.12).
  static let online = dynamic(0x34C759, 0x30D158)
}

/// The kind's glyph with the status light set into its lower corner, the glyph cut away around the light.
struct PlaceGlyph: View {
  let kind: PlaceKind
  let state: PlaceState
  var size: CGFloat = 17

  var body: some View {
    let dot: CGFloat = size >= 20 ? 8 : 7
    let cut = dot + 4
    Image(systemName: kind.symbol)
      .font(.system(size: size, weight: .medium))
      .foregroundStyle(DuskColor.ink)
      .mask {
        Rectangle()
          .overlay(alignment: .bottomTrailing) {
            Circle().frame(width: cut, height: cut).offset(x: cut / 2 - 1, y: cut / 2 - 1).blendMode(.destinationOut)
          }
          .compositingGroup()
      }
      .overlay(alignment: .bottomTrailing) {
        StatusDot(state: state == .unknown ? .offline : state, size: dot, halo: false)
          .frame(width: dot, height: dot)
          .offset(x: dot / 2 - 1, y: dot / 2 - 1)
      }
      .padding(.trailing, dot / 2)
      .padding(.bottom, dot / 2 - 1)
  }
}

// MARK: top-right control

/// Home's top-right control: the place this phone is showing, with its kind and live light. Three looks behind the
/// debug `-duskPlaceVariant` argument: `a` a name pill that opens the place sheet (ships), `b` a disc that grows a word
/// only when the place isn't online, `c` a name pill that opens in place as a glass menu of places.
struct PlaceButton: View {
  enum Variant: String { case name = "a", speaks = "b", menu = "c" }

  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""
  @State private var linking = false
  var variant = PlaceDebug.variant
  private var watch: PlaceWatch { .shared }

  private var solid: Bool { GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency) }

  var body: some View {
    let facts = watch.active(in: session) ?? PlaceFacts(id: "", name: "dusk bot", kind: .computer, state: .connecting, isActive: true)
    Group {
      if variant == .menu {
        menu(facts)
      } else {
        Button {
          navigator.showPlace = true
        } label: {
          label(facts)
        }
        .buttonStyle(PlaceButtonStyle())
      }
    }
    .accessibilityLabel(facts.state.word.map { "\(facts.name), \($0)" } ?? facts.name)
    .accessibilityHint("Shows how it's doing and lets you switch places")
    .sheet(isPresented: $linking) { LinkAnotherComputerSheet() }
    .task(id: session.place?.id) { await watch.learn(session) }
    .task(id: session.phase) { await watch.learn(session) }
  }

  @ViewBuilder
  private func label(_ facts: PlaceFacts) -> some View {
    switch variant {
    case .name:
      namePill(facts).surface(Capsule(), solid: solid, outline: contrast == .increased)
    case .menu:
      namePill(facts)
    case .speaks:
      let speaking = facts.state != .online
      HStack(spacing: 6) {
        PlaceGlyph(kind: facts.kind, state: facts.state, size: 17)
        if speaking, let word = facts.state.word {
          Text(word)
            .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.ink)
            .lineLimit(1)
            .fixedSize()
            .transition(.opacity.animation(.easeOut(duration: 0.16).delay(0.12)))
            .id(word)
        }
      }
      .padding(.horizontal, speaking ? 13 : 0)
      .frame(minWidth: DuskMetric.touch, minHeight: DuskMetric.touch)
      .surface(Capsule(), solid: solid, outline: contrast == .increased)
      .animation(reduceMotion ? nil : DuskMotion.morph, value: speaking)
      .animation(reduceMotion ? nil : DuskMotion.morph, value: facts.state)
    }
  }

  private func namePill(_ facts: PlaceFacts) -> some View {
    HStack(spacing: 8) {
      PlaceGlyph(kind: facts.kind, state: facts.state, size: 15)
      Text(facts.name)
        .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.ink)
        .lineLimit(1)
        .frame(maxWidth: 128, alignment: .leading)
        .fixedSize(horizontal: true, vertical: false)
    }
    .padding(.leading, 12)
    .padding(.trailing, 15)
    .frame(minHeight: DuskMetric.touch)
    .dynamicTypeSize(...DynamicTypeSize.xxLarge)
  }

  /// Variant c: the system menu morphs out of the toolbar glass; each place carries its status words.
  private func menu(_ facts: PlaceFacts) -> some View {
    let all = watch.all(in: session)
    return Menu {
      Section {
        ForEach(all) { place in
          Button {
            guard !place.isActive, !place.isDemo else { return }
            Haptics.play(.selection)
            Task { await session.switchPlace(place.id) }
          } label: {
            Label {
              Text(place.name)
              Text(place.isActive ? "\(place.state.word ?? place.kind.label), open now" : place.line)
            } icon: {
              Image(systemName: place.kind.symbol)
            }
          }
        }
      }
      if facts.state == .asleep {
        Button("Wake it up", systemImage: "power") { watch.wake(session) }
      } else if facts.state == .offline {
        Button("Try again", systemImage: "arrow.clockwise") { Task { await session.retry() } }
      }
      Section {
        Button("Link another computer", systemImage: "plus") { linking = true }
        Button("Place settings", systemImage: "slider.horizontal.3") { navigator.showPlace = true }
      }
    } label: {
      namePill(facts)
    }
    .menuOrder(.fixed)
  }
}

/// The app's "Reduce glass effects" choice (`dusk.mobile.reduceGlass`): empty follows Reduce Transparency, "on" or
/// "off" is the person's own pick.
enum GlassPrefs {
  static let key = "dusk.mobile.reduceGlass"

  static func reduced(_ stored: String, system: Bool) -> Bool {
    switch stored {
    case "on": true
    case "off": false
    default: system
    }
  }
}

extension View {
  /// Interactive glass, or an opaque tonal fill when glass effects are reduced; a 1pt solid outline under Increase
  /// Contrast either way.
  @ViewBuilder
  func surface<S: Shape>(_ shape: S, solid: Bool, outline: Bool) -> some View {
    let edged = overlay { if outline { shape.stroke(DuskColor.ink.opacity(0.5), lineWidth: 1) } }
    if solid {
      edged.background(DuskColor.composer, in: shape).background(DuskColor.tonal, in: shape)
    } else {
      edged.glassEffect(.regular.interactive(), in: shape)
    }
  }
}

/// The glass answers the press itself; this only removes the plain style's dimming.
private struct PlaceButtonStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(configuration.isPressed ? DuskMotion.pressIn : DuskMotion.pressRelease, value: configuration.isPressed)
  }
}

// MARK: place sheet

/// The place sheet: how the open place is doing (and the one thing to do about it), the other places to switch to,
/// link another computer, and the place's own settings.
struct PlaceSheet: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @State private var switching: String?
  @State private var problem: (id: String, text: String)?
  @State private var linking = false
  private var watch: PlaceWatch { .shared }

  var body: some View {
    NavigationStack {
      Form {
        if let active = watch.active(in: session) {
          Section {
            VStack(alignment: .leading, spacing: 10) {
              HStack(alignment: .top) {
                PlaceHeader(facts: active)
                Button { dismiss() } label: {
                  Image(systemName: "xmark")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(DuskColor.inkSecondary)
                    .frame(width: 30, height: 30)
                    .background(DuskColor.tonal, in: Circle())
                    .frame(width: DuskMetric.touch, height: DuskMetric.touch)
                    .contentShape(Circle())
                }
                .buttonStyle(.borderless)
                .padding(.top, -6)
                .padding(.trailing, -10)
                .accessibilityLabel("Close")
              }
              PlaceStatusAction(facts: active)
            }
          }
        }
        let others = watch.all(in: session).filter { !$0.isActive }
        if !others.isEmpty {
          Section {
            ForEach(others) { place in
              switchRow(place)
              if let problem, problem.id == place.id {
                Text(problem.text)
                  .font(DuskFont.geist(14, relativeTo: .footnote))
                  .foregroundStyle(DuskColor.danger)
              }
            }
          } header: { SettingsSectionTitle("Switch to") }
        }
        Section {
          Button { linking = true } label: {
            Label { Text("Link another computer").foregroundStyle(DuskColor.ink) } icon: {
              Image(systemName: "plus").foregroundStyle(DuskColor.ink)
            }
            .labelStyle(.row)
          }
          if let place = session.place {
            NavigationLink {
              PlaceDetailPane(placeId: place.id)
            } label: {
              Label { Text("Settings for this place").foregroundStyle(DuskColor.ink) } icon: {
                Image(systemName: "slider.horizontal.3").foregroundStyle(DuskColor.ink)
              }
              .labelStyle(.row)
            }
          }
        }
      }
      .contentMargins(.top, 16, for: .scrollContent)
      .scrollContentBackground(.hidden)
      .readableColumn()
      .toolbar(.hidden, for: .navigationBar)
      .animation(DuskMotion.contentMove, value: problem?.id)
    }
    .presentationDetents([.medium, .large])
    .presentationDragIndicator(.visible)
    .sheet(isPresented: $linking) { LinkAnotherComputerSheet() }
    .task { await watch.watch(session) }
    .duskPhonePrefs()
  }

  private func switchRow(_ place: PlaceFacts) -> some View {
    Button {
      Task { await open(place) }
    } label: {
      HStack(spacing: 12) {
        PlaceGlyph(kind: place.kind, state: place.state, size: 17)
          .frame(width: 28)
        VStack(alignment: .leading, spacing: 2) {
          Text(place.name).foregroundStyle(DuskColor.ink).lineLimit(1)
          Text(switching == place.id ? "Opening…" : place.line)
            .font(DuskFont.geist(14, relativeTo: .footnote))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.opacity)
        }
        Spacer(minLength: 8)
        if switching == place.id {
          WorkingDots().foregroundStyle(DuskColor.inkSecondary)
        }
      }
      .contentShape(.rect)
    }
    .disabled(switching != nil)
    .accessibilityLabel("Open \(place.name)")
    .accessibilityValue(place.state.word ?? "")
  }

  private func open(_ place: PlaceFacts) async {
    guard switching == nil, !place.isDemo else { Haptics.play(.selection); return }
    Haptics.play(.selection)
    problem = nil
    withAnimation(.easeOut(duration: 0.16)) { switching = place.id }
    await session.switchPlace(place.id)
    withAnimation(.easeOut(duration: 0.16)) { switching = nil }
    if case .unreachable = session.phase {
      Haptics.play(.error)
      problem = (place.id, PlaceState.cantOpen(place.name, was: place.state))
    } else {
      dismiss()
    }
  }
}

/// A place's tile, name and how it's doing, as the top of the sheet and of its settings.
struct PlaceHeader: View {
  let facts: PlaceFacts

  var body: some View {
    HStack(spacing: 14) {
      Image(systemName: facts.kind.symbol)
        .font(.system(size: 22, weight: .medium))
        .foregroundStyle(DuskColor.ink)
        .frame(width: 52, height: 52)
        .background(DuskColor.tonal, in: .rect(cornerRadius: 14))
      VStack(alignment: .leading, spacing: 3) {
        Text(facts.name)
          .font(DuskFont.geist(19, .semibold, relativeTo: .title3))
          .tracking(-0.19)
          .foregroundStyle(DuskColor.ink)
          .lineLimit(2)
        HStack(spacing: 6) {
          StatusDot(state: facts.state, size: 7)
          Text(facts.line)
            .font(DuskFont.geist(15, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.opacity)
        }
      }
      Spacer(minLength: 0)
    }
    .padding(.vertical, 4)
    .accessibilityElement(children: .combine)
  }
}

/// The one sentence and button the open place's state calls for; nothing when it's online.
struct PlaceStatusAction: View {
  @Environment(DuskSession.self) private var session
  let facts: PlaceFacts
  @State private var trying = false
  private var watch: PlaceWatch { .shared }

  var body: some View {
    switch facts.state {
    case .asleep:
      action(facts.kind == .cloud ? "Your cloud sleeps while nobody's using it. Waking it takes under a minute."
             : "It's asleep right now. Waking it takes under a minute.", button: "Wake it up") {
        watch.wake(session)
      }
    case .waking:
      TimelineView(.periodic(from: .now, by: 5)) { context in
        let slow = (watch.wakingSince.map { context.date.timeIntervalSince($0) } ?? 0) > 60
        HStack(spacing: 10) {
          WorkingDots().foregroundStyle(DuskColor.inkSecondary)
          Text(slow ? "Taking longer than usual." : "Usually under a minute.")
            .font(DuskFont.geist(15, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.opacity)
        }
        .padding(.vertical, 4)
      }
    case .offline:
      action(facts.kind == .cloud ? "Your dusk cloud isn't answering. It may be restarting."
             : "Can't reach it right now. Check that it's on and online.",
             button: trying ? "Trying…" : "Try again") {
        Task {
          trying = true
          await session.retry()
          trying = false
        }
      }
    case .paused:
      if let paused = session.paused {
        Text(paused.keptLine)
          .font(DuskFont.geist(15, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.inkSecondary)
          .fixedSize(horizontal: false, vertical: true)
          .padding(.vertical, 6)
      }
    case .online, .connecting, .unknown:
      EmptyView()
    }
  }

  private func action(_ sentence: String, button: String, run: @escaping () -> Void) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(sentence)
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
        .fixedSize(horizontal: false, vertical: true)
      Button(action: run) {
        Text(button)
          .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.app)
          .padding(.horizontal, 6)
          .frame(minHeight: 30)
          .contentTransition(.opacity)
      }
      .buttonStyle(.borderedProminent)
      .buttonBorderShape(.capsule)
      .tint(DuskColor.ink)
      .disabled(trying)
    }
    .padding(.vertical, 6)
  }
}
