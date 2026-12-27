import DuskKit
import SwiftUI

/// The place can't be reached and nothing is cached (design-spec 2.14 Unreachable and Gone). Retries on its own after
/// 5, 10, 20, 40, then every 60 seconds, and at once when the app comes back to the front.
struct UnreachableView: View {
  let error: DuskError
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  @State private var nextTry: Date?
  @State private var attempt = 0
  @State private var trying = false
  @State private var linkingAnother = false
  @State private var confirmRemove = false

  private var name: String { session.place?.label ?? "your computer" }

  var body: some View {
    Group {
      if error == .gone {
        FirstRunScreen(
          art: { PixelArtView(art: .cloud, size: 84) },
          title: "\(name) was deleted",
          message: "This dusk cloud no longer exists, so there is nothing to reconnect to. Remove it from this phone, or open another place."
        ) {
          OtherPlacesList().padding(.top, 24)
        } actions: {
          Button("Remove from this phone") { confirmRemove = true }.buttonStyle(.firstRunPrimary)
          Button("Open another place") { linkingAnother = true }.buttonStyle(.firstRunQuiet)
        }
      } else {
        FirstRunScreen(
          art: { PixelArtView(art: .computer, size: 84) },
          title: "Can't reach \(name)",
          message: "It may be restarting or offline. This phone is still linked, so there's no need to pair again."
        ) {
          VStack(spacing: 24) {
            status
            OtherPlacesList()
          }
          .padding(.top, 20)
        } actions: {
          Button { Task { await tryNow() } } label: { FirstRunLabel(title: "Try again", busy: trying) }
            .buttonStyle(.firstRunPrimary)
            .disabled(trying)
          Button("Open another place") { linkingAnother = true }.buttonStyle(.firstRunTonal)
          Button("Remove from this phone") { confirmRemove = true }.buttonStyle(.firstRunQuietDanger)
        }
      }
    }
    .confirmRemovePlace(isPresented: $confirmRemove)
    .sheet(isPresented: $linkingAnother) { LinkAnotherComputerSheet() }
    .task(id: attempt) { await waitAndRetry() }
    .onChange(of: scenePhase) { _, phase in
      if phase == .active { Task { await tryNow() } }
    }
  }

  private var status: some View {
    TimelineView(.periodic(from: .now, by: 1)) { context in
      HStack(spacing: 8) {
        if trying {
          StillMascotView(color: MascotInk.body("green"), size: 22)
          Text("Trying again…")
        } else if let nextTry {
          Text("Trying again in \(max(1, Int(nextTry.timeIntervalSince(context.date).rounded(.up)))) s")
            .monospacedDigit()
            .contentTransition(.numericText(countsDown: true))
        }
      }
      .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
      .foregroundStyle(DuskColor.inkSecondary)
      .frame(minHeight: 24)
    }
  }

  private func waitAndRetry() async {
    guard error != .gone else { return }
    let delays: [Double] = [5, 10, 20, 40]
    let delay = attempt < delays.count ? delays[attempt] : 60
    nextTry = Date().addingTimeInterval(delay)
    try? await Task.sleep(for: .seconds(delay))
    guard !Task.isCancelled else { return }
    await tryNow()
  }

  private func tryNow() async {
    guard !trying else { return }
    trying = true
    nextTry = nil
    await session.retry()
    trying = false
    attempt += 1
  }
}

/// A dusk cloud paused for its plan (design-spec 2.14 Paused). No buy button in the native apps (App Store 3.1.1). Looks
/// again when the app comes back to the front, so a cloud bought back meanwhile opens.
struct PausedPlaceView: View {
  let paused: PausedCloud
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  @State private var linkingAnother = false
  @State private var confirmRemove = false

  var body: some View {
    FirstRunScreen(
      art: { PixelArtView(art: .cloud, size: 84) },
      title: "Your cloud is paused",
      message: paused.keptLine
    ) {
      OtherPlacesList().padding(.top, 24)
    } actions: {
      Button("Open another place") { linkingAnother = true }.buttonStyle(.firstRunTonal)
      Button("Remove from this phone") { confirmRemove = true }.buttonStyle(.firstRunQuietDanger)
    }
    .confirmRemovePlace(isPresented: $confirmRemove)
    .sheet(isPresented: $linkingAnother) { LinkAnotherComputerSheet() }
    .onChange(of: scenePhase) { _, phase in
      if phase == .active { Task { await session.retry() } }
    }
  }
}

extension PausedCloud {
  /// How long its bots and chats are kept: "December 20", with the year once it isn't this one.
  var keptLine: String {
    guard let keptUntil else { return "Your bots and their chats are kept for now." }
    let thisYear = Calendar.current.isDate(keptUntil, equalTo: .now, toGranularity: .year)
    let day = keptUntil.formatted(thisYear ? .dateTime.month(.wide).day() : .dateTime.month(.wide).day().year())
    return "Your bots and their chats are kept until \(day)."
  }
}

extension View {
  /// "Remove from this phone" asks first, in the words Settings › Places uses: the chats saved here go with it.
  func confirmRemovePlace(isPresented: Binding<Bool>) -> some View {
    modifier(ConfirmRemovePlace(isPresented: isPresented))
  }
}

private struct ConfirmRemovePlace: ViewModifier {
  @Binding var isPresented: Bool
  @Environment(DuskSession.self) private var session

  func body(content: Content) -> some View {
    content.alert("Remove \(session.place?.label ?? "this place") from this phone?", isPresented: $isPresented) {
      Button("Remove", role: .destructive) { Task { await session.forgetPlace() } }
      Button("Cancel", role: .cancel) {}
    } message: {
      Text(session.place?.transport == "https"
           ? "The chats saved here are cleared. Your dusk cloud stays on your account and can be opened again anytime."
           : "The chats saved here are cleared. You can link it again with its QR or code.")
    }
  }
}

/// The other places saved on this phone, one tap to switch ("Other computers").
struct OtherPlacesList: View {
  @Environment(DuskSession.self) private var session

  private var others: [PlaceRecord] { session.places.filter { $0.id != session.place?.id } }

  var body: some View {
    if !others.isEmpty {
      VStack(alignment: .leading, spacing: 8) {
        Text("Other computers")
          .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.inkSecondary)
          .padding(.leading, 4)
        ForEach(others) { place in
          Button { Task { await session.switchPlace(place.id) } } label: {
            HStack(spacing: 12) {
              Image(systemName: place.transport == "https" ? "cloud" : "laptopcomputer").font(.system(size: 20)).frame(width: 24)
              Text(place.label).font(DuskFont.geist(17, .semibold, relativeTo: .body))
              Spacer()
              Image(systemName: "chevron.right").font(.system(size: 15, weight: .semibold)).foregroundStyle(DuskColor.inkTertiary)
            }
            .foregroundStyle(DuskColor.ink)
            .padding(.horizontal, 16)
            .frame(minHeight: 56)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Open \(place.label)")
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

/// How long the open place has been out of reach, timed once for Home and the chat so moving between them never
/// restarts the wait: nothing shows for the first moments, then one quiet line, then the problem with its fix.
@MainActor @Observable
final class ConnectionGrace {
  static let shared = ConnectionGrace()

  enum Stage: Equatable {
    case fine
    /// Still trying: one quiet line.
    case waiting
    /// Not coming back by itself soon: the problem and its fix.
    case stuck
  }

  static let quiet: TimeInterval = 2.5
  static let stuckAfter: TimeInterval = 15

  private(set) var downSince: Date?
  /// The place answered at least once since launch, so a wait now is a reconnect rather than the first connect.
  private(set) var answeredOnce = false

  /// Another place opened: its wait starts now, as a first connect.
  func restart(down: Bool) {
    downSince = down ? .now : nil
    answeredOnce = !down
  }

  func update(down: Bool) {
    if down {
      if downSince == nil { downSince = .now }
    } else {
      downSince = nil
      answeredOnce = true
    }
  }

  /// A walk that gave up is stuck as soon as the quiet moment passes; a slow one only after `stuckAfter`.
  func stage(at date: Date, gaveUp: Bool) -> Stage {
    guard let downSince else { return .fine }
    let elapsed = date.timeIntervalSince(downSince)
    if elapsed < Self.quiet { return .fine }
    return gaveUp || elapsed >= Self.stuckAfter ? .stuck : .waiting
  }

  var waitingWords: String { answeredOnce ? "Reconnecting…" : "Connecting…" }
}

extension DuskSession {
  /// The open place isn't answering, or its live updates have dropped.
  var placeIsDown: Bool {
    switch phase {
    case .connected: !isLive
    case .unreachable, .connecting: true
    default: false
    }
  }

  var placeGaveUp: Bool {
    if case .unreachable = phase { return true }
    return false
  }
}

/// The card Home shows once the place is stuck (design-spec 2.14 Problem card). A sleeping cloud says so and
/// offers the wake; one being woken says that, and that it is slow after 90s. Until then the place pill's own glyph is the only sign.
struct ConnectionProblemCard: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  @State private var trying = false
  private var grace: ConnectionGrace { .shared }

  private var isCloud: Bool { session.place?.transport == "https" || session.cloudPower != nil }
  private var name: String { session.place?.label ?? (isCloud ? "your dusk cloud" : "your computer") }

  private enum Trouble: Equatable {
    case unreachable, asleep, waking, slowWake
  }

  private func trouble(at date: Date) -> Trouble {
    if let since = session.wakingSince { return date.timeIntervalSince(since) >= 90 ? .slowWake : .waking }
    switch session.cloudPower {
    case "waking": return date.timeIntervalSince(grace.downSince ?? date) >= 90 ? .slowWake : .waking
    case .some: return .asleep
    case nil: return .unreachable
    }
  }

  private func title(_ trouble: Trouble) -> String {
    switch trouble {
    case .unreachable: "Can't reach \(name)"
    case .asleep: "\(name) is asleep"
    case .waking: "\(name) is waking up"
    case .slowWake: "\(name) is taking a while to wake"
    }
  }

  private func detail(_ trouble: Trouble) -> String {
    switch trouble {
    case .unreachable:
      isCloud ? "Your dusk cloud isn't answering, so new messages can't arrive yet."
        : "Check that it's on and online, and new messages will arrive once it answers."
    case .asleep: "Your cloud sleeps while nobody's using it. Waking it takes under a minute."
    case .waking: "Usually under a minute."
    case .slowWake: "It usually wakes in under a minute. Try again, or check back in a moment."
    }
  }

  var body: some View {
    Group {
      if grace.downSince != nil, scenePhase != .background {
        TimelineView(.periodic(from: .now, by: 1)) { context in
          let stage = session.checkingPaused ? .fine : grace.stage(at: context.date, gaveUp: session.placeGaveUp)
          Group {
            switch stage {
            case .stuck:
              card(trouble(at: context.date))
                .transition(.opacity.combined(with: .offset(y: -6)))
            case .waiting, .fine:
              EmptyView()
            }
          }
          .animation(FirstRunMotion.step, value: stage)
        }
      }
    }
  }

  private func card(_ trouble: Trouble) -> some View {
    HStack(alignment: .top, spacing: 12) {
      PixelArtView(art: isCloud ? .cloud : .computer, size: 44)
      VStack(alignment: .leading, spacing: 4) {
        Text(title(trouble))
          .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink)
        Text(detail(trouble))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
        if trouble != .waking {
          Button {
            if trouble == .asleep { return PlaceWatch.shared.wake(session) }
            Task {
              trying = true
              await session.retry()
              trying = false
            }
          } label: {
            Text(trouble == .asleep ? "Wake it up" : trying ? "Trying…" : "Try again")
              .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.app)
              .padding(.horizontal, 4)
              .frame(minHeight: 28)
          }
          .buttonStyle(.borderedProminent)
          .buttonBorderShape(.capsule)
          .tint(DuskColor.ink)
          .disabled(trying)
          .padding(.top, 6)
        }
      }
      Spacer(minLength: 0)
    }
    .padding(14)
    .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
  }
}
