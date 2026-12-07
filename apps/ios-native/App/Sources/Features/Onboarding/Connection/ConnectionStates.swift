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

/// A dusk cloud paused for payment (design-spec 2.14 Paused). No buy button in the native apps (App Store 3.1.1).
struct PausedPlaceView: View {
  let keptUntil: Date
  @Environment(DuskSession.self) private var session
  @State private var linkingAnother = false
  @State private var confirmRemove = false

  var body: some View {
    FirstRunScreen(
      art: { PixelArtView(art: .cloud, size: 84) },
      title: "Your cloud is paused",
      message: "Your bots and their chats are kept until \(keptUntil.formatted(date: .long, time: .omitted))."
    ) {
      OtherPlacesList().padding(.top, 24)
    } actions: {
      Button("Open another place") { linkingAnother = true }.buttonStyle(.firstRunTonal)
      Button("Remove from this phone") { confirmRemove = true }.buttonStyle(.firstRunQuietDanger)
    }
    .confirmRemovePlace(isPresented: $confirmRemove)
    .sheet(isPresented: $linkingAnother) { LinkAnotherComputerSheet() }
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

/// The card Home shows while the place isn't answering (design-spec 2.14 Problem card): nothing for 2.5s, then a
/// "Reconnecting" pill, the card once stuck for 15s, the wake-slow card after 90s for a sleeping cloud.
struct ConnectionProblemCard: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""
  @State private var downSince: Date?
  @State private var trying = false

  private var down: Bool {
    switch session.phase {
    case .connected: !session.isLive
    case .unreachable, .connecting: true
    default: false
    }
  }

  private var isCloud: Bool { session.place?.transport == "https" || session.cloudPower != nil }
  private var name: String { session.place?.label ?? (isCloud ? "your dusk cloud" : "your computer") }

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { context in
      let elapsed = downSince.map { context.date.timeIntervalSince($0) } ?? 0
      Group {
        if downSince != nil && elapsed >= 15 {
          card(slowWake: session.cloudPower != nil && elapsed >= 90)
            .transition(.opacity.combined(with: .offset(y: -6)))
        } else if downSince != nil && elapsed >= 2.5 {
          Text("Reconnecting")
            .font(DuskFont.pill)
            .foregroundStyle(DuskColor.inkSecondary)
            .padding(.horizontal, 12)
            .frame(minHeight: 32)
            .surface(Capsule(), solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency), outline: contrast == .increased)
            .transition(.opacity)
        }
      }
      .animation(FirstRunMotion.step, value: elapsed >= 15)
      .animation(.easeOut(duration: 0.22), value: elapsed >= 2.5)
    }
    .onChange(of: down, initial: true) { _, isDown in
      downSince = isDown ? (downSince ?? Date()) : nil
    }
  }

  private func card(slowWake: Bool) -> some View {
    HStack(alignment: .top, spacing: 12) {
      PixelArtView(art: isCloud ? .cloud : .computer, size: 44)
      VStack(alignment: .leading, spacing: 4) {
        Text(slowWake ? "\(name) is taking a while to wake" : "Can't reach \(name)")
          .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink)
        Text(slowWake ? "It usually wakes in under a minute. Try again, or check back in a moment."
             : (isCloud ? "Your dusk cloud isn't answering, so new messages won't show up here yet."
                : "Check that it's on and online. New messages won't show up here until it answers."))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
        Button {
          Task {
            trying = true
            await session.retry()
            trying = false
          }
        } label: {
          Text(trying ? "Trying…" : "Try again")
            .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.app)
            .padding(.horizontal, 4)
            .frame(minHeight: 28)
        }
        .buttonStyle(.glassProminent)
        .tint(DuskColor.ink)
        .disabled(trying)
        .padding(.top, 6)
      }
      Spacer(minLength: 0)
    }
    .padding(14)
    .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
  }
}
