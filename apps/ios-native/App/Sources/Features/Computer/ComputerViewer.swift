import DuskKit
import SwiftUI
import UIKit

/// The takeover's own glass (design-spec 2.17): rgb(38 38 40), as a tint on Liquid Glass, or near solid when glass
/// effects are reduced.
private let takeoverTint = Color(red: 38 / 255, green: 38 / 255, blue: 40 / 255)
private let alertInk = Color(red: 1, green: 0x69 / 255, blue: 0x61 / 255)

/// A bot's browser full screen on black (design-spec 2.17): watch it, take it over with a direct touch or a trackpad
/// pointer, type, copy and paste, and hand it back. Opening takes control; I'm done and Back hand it back to the bot.
struct ComputerViewer: View {
  let bot: WireBot
  let onClose: () -> Void
  @Environment(DuskSession.self) private var dusk
  @State private var session: ComputerSession?
  @State private var help = false
  @State private var askingUrl = false
  @State private var address = ""
  /// Closer than the keys' 8pt gaps, so neighbouring keys share one glass pass without melting into each other.
  private static let glassMergeDistance: CGFloat = 4

  var body: some View {
    GeometryReader { proxy in
      let landscape = proxy.size.width > proxy.size.height
      ZStack {
        Color.black.ignoresSafeArea()
        if let session {
          if landscape {
            landscapeLayout(session)
          } else {
            portraitLayout(session)
          }
        }
      }
    }
    .environment(\.colorScheme, .dark)
    .preferredColorScheme(.dark)
    .statusBarHidden(false)
    .accessibilityElement(children: .contain)
    .accessibilityLabel("\(bot.name)’s browser")
    .onAppear {
      OrientationGate.allowLandscape(true)
      let next = ComputerSession(botId: bot.id, client: dusk.client)
      session = next
      next.open()
    }
    .onDisappear {
      session?.close()
      OrientationGate.allowLandscape(false)
    }
    .sheet(isPresented: $help) { ComputerHelpSheet() }
    .alert("Go to URL…", isPresented: $askingUrl) {
      TextField("https://example.com", text: $address)
        .keyboardType(.URL)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .accessibilityLabel("Browser address")
      Button("Cancel", role: .cancel) {}
      Button("Open") { openAddress() }
    }
  }

  private func leave() {
    guard let session else { return onClose() }
    session.handBack(then: onClose)
  }

  private func openAddress() {
    guard let url = ComputerSession.resolveAddress(address) else {
      session?.say("Enter a web address or something to search for.")
      return
    }
    session?.navigate(url)
  }

  private func portraitLayout(_ session: ComputerSession) -> some View {
    VStack(spacing: 0) {
      ZStack {
        identity
          .padding(.horizontal, 112)
        GlassEffectContainer(spacing: Self.glassMergeDistance) {
          HStack(spacing: 10) {
            GlassKey(symbol: "chevron.left", size: 20, label: "Back", action: leave)
            Spacer(minLength: 0)
            GlassKey(symbol: "questionmark", size: 17, label: "Using the computer") { help = true }
            moreMenu(session)
          }
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 6)
      .padding(.bottom, 8)
      frame(session)
      GlassEffectContainer(spacing: Self.glassMergeDistance) {
        HStack(spacing: 10) {
          clipboardMenu(session)
          Spacer(minLength: 0)
          ControlCapsule(session: session, compact: false, leave: leave)
          GlassKey(symbol: "keyboard", size: 17, label: session.typing ? "Hide keyboard" : "Keyboard") { session.toggleKeyboard() }
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 8)
      .padding(.bottom, 16)
    }
  }

  private func landscapeLayout(_ session: ComputerSession) -> some View {
    ZStack {
      frame(session).ignoresSafeArea(.container)
      HStack(alignment: .top) {
        GlassKey(symbol: "chevron.left", size: 20, label: "Back", action: leave)
        Spacer(minLength: 0)
        GlassEffectContainer(spacing: Self.glassMergeDistance) {
          VStack(alignment: .trailing) {
            HStack(spacing: 8) {
              GlassKey(symbol: "questionmark", size: 17, label: "Using the computer") { help = true }
              moreMenu(session)
              clipboardMenu(session)
              GlassKey(symbol: "keyboard", size: 17, label: session.typing ? "Hide keyboard" : "Keyboard") { session.toggleKeyboard() }
            }
            Spacer(minLength: 0)
            ControlCapsule(session: session, compact: true, leave: leave)
          }
        }
      }
      .padding(8)
    }
  }

  private var identity: some View {
    HStack(spacing: 8) {
      ChatAvatar(look: ChatBotLook(bot: bot), size: 24)
      Text(bot.name)
        .font(DuskFont.geist(17, .semibold, relativeTo: .headline))
        .tracking(-0.015 * 17)
        .foregroundStyle(.white)
        .lineLimit(1)
    }
    .frame(height: DuskMetric.touch)
    .accessibilityElement(children: .combine)
  }

  private func frame(_ session: ComputerSession) -> some View {
    ScreenCanvas(session: session)
      .overlay { ComputerStates(session: session) }
      .overlay(alignment: .bottom) { ComputerPill(session: session).padding(.bottom, 12).padding(.horizontal, 16) }
  }

  private func moreMenu(_ session: ComputerSession) -> some View {
    Menu {
      Toggle(isOn: Binding(get: { session.trackpad }, set: { session.useTrackpad($0) })) {
        Label("Trackpad mode", systemImage: "cursorarrow")
      }
      Button("Recenter pointer", systemImage: "scope") { session.recenter() }
        .disabled(!session.trackpad)
      Divider()
      Button("Reload", systemImage: "arrow.clockwise") { session.command("reload") }
      Button("Back", systemImage: "chevron.backward") { session.command("back") }
      Button("Forward", systemImage: "chevron.forward") { session.command("forward") }
      Button("Go to URL…", systemImage: "globe") {
        address = session.url
        askingUrl = true
      }
      Button("New tab", systemImage: "plus") { session.command("tab-new", ["url": .string("https://www.google.com/")]) }
      if session.tabs.count > 1 {
        Divider()
        ForEach(session.tabs) { tab in
          Toggle(isOn: Binding(get: { tab.active }, set: { _ in session.command("tab-select", ["tabId": .string(tab.tabId)]) })) {
            Text(tab.title.isEmpty ? tab.url : tab.title)
          }
        }
      }
    } label: {
      GlassKeyLabel(symbol: "ellipsis", size: 17)
    }
    .menuStyle(.button)
    .buttonStyle(.plain)
    .takeoverSurface(Circle())
    .accessibilityLabel("More options")
    .simultaneousGesture(TapGesture().onEnded { Haptics.play(.light) })
  }

  private func clipboardMenu(_ session: ComputerSession) -> some View {
    Menu {
      Button("Paste from phone", systemImage: "doc.on.clipboard") { session.pasteFromPhone() }
      Button("Copy to phone", systemImage: "doc.on.doc") { session.copyFromRemote() }
    } label: {
      GlassKeyLabel(symbol: "doc.on.clipboard", size: 16)
    }
    .menuStyle(.button)
    .buttonStyle(.plain)
    .takeoverSurface(Circle())
    .accessibilityLabel("Clipboard")
    .simultaneousGesture(TapGesture().onEnded { Haptics.play(.light) })
  }
}

/// I'm done while this phone holds the browser (or nobody does); Take control while the bot or another view does.
private struct ControlCapsule: View {
  let session: ComputerSession
  let compact: Bool
  let leave: () -> Void

  var body: some View {
    let done = session.controller == .you || session.controller == .unclaimed
    Button {
      Haptics.play(.light)
      if done { leave() } else { session.takeControl() }
    } label: {
      Text(done ? "I'm done" : "Take control")
        .font(DuskFont.geist(compact ? 13 : 15, .medium, relativeTo: .subheadline))
        .foregroundStyle(.white.opacity(session.finishing ? 0.55 : 1))
        .padding(.horizontal, compact ? 12 : 18)
        .frame(height: compact ? 36 : DuskMetric.touch)
        .contentShape(.capsule)
        .contentTransition(.opacity)
        .animation(.easeOut(duration: 0.16), value: done)
    }
    .buttonStyle(TakeoverPress())
    .takeoverSurface(Capsule())
    .disabled(session.finishing)
  }
}

/// Connecting, or gone with a way back.
private struct ComputerStates: View {
  let session: ComputerSession

  var body: some View {
    if session.gone {
      VStack(spacing: 12) {
        Text(session.goneReason ?? "Browser disconnected")
          .font(DuskFont.geist(15, relativeTo: .body))
          .foregroundStyle(.white.opacity(0.7))
          .multilineTextAlignment(.center)
          .frame(maxWidth: 280)
        if session.canReconnect {
          Button {
            Haptics.play(.light)
            session.reconnect()
          } label: {
            Text("Reconnect")
              .font(DuskFont.geist(15, .medium, relativeTo: .body))
              .foregroundStyle(.white)
              .padding(.horizontal, 20)
              .frame(height: DuskMetric.touch)
              .contentShape(.capsule)
          }
          .buttonStyle(TakeoverPress())
          .takeoverSurface(Capsule())
        }
      }
      .padding(24)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(.black)
    } else if !session.painted {
      VStack(spacing: 12) {
        ProgressView().tint(.white)
        Text("Connecting…")
          .font(DuskFont.geist(15, relativeTo: .body))
          .foregroundStyle(.white.opacity(0.85))
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(.black)
      .allowsHitTesting(false)
      .accessibilityElement(children: .combine)
    }
  }
}

/// The alert or the last short note, as one pill over the bottom of the page.
private struct ComputerPill: View {
  let session: ComputerSession

  var body: some View {
    let text = session.alert ?? session.toast
    ZStack {
      if let text {
        Button { session.dismissAlert() } label: {
          Text(text)
            .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
            .foregroundStyle(session.alert != nil ? alertInk : .white.opacity(0.95))
            .multilineTextAlignment(.center)
            .padding(.horizontal, 14)
            .padding(.vertical, 6)
            .frame(maxWidth: 320)
        }
        .buttonStyle(.plain)
        .takeoverSurface(Capsule())
        .transition(.opacity)
        .accessibilityAddTraits(.updatesFrequently)
        .onAppear { AccessibilityNotification.Announcement(text).post() }
      }
    }
    .animation(.easeOut(duration: 0.2), value: text)
  }
}

/// A 44pt round key with one symbol and its spoken label.
private struct GlassKey: View {
  let symbol: String
  let size: CGFloat
  let label: String
  let action: () -> Void

  var body: some View {
    Button {
      Haptics.play(.light)
      action()
    } label: {
      GlassKeyLabel(symbol: symbol, size: size)
    }
    .buttonStyle(TakeoverPress())
    .takeoverSurface(Circle())
    .accessibilityLabel(label)
  }
}

private struct GlassKeyLabel: View {
  let symbol: String
  let size: CGFloat

  var body: some View {
    Image(systemName: symbol)
      .font(.system(size: size, weight: .semibold))
      .foregroundStyle(.white)
      .frame(width: DuskMetric.touch, height: DuskMetric.touch)
      .contentShape(.circle)
  }
}

/// Sinks to .94 under the finger over 150ms and settles back on the press spring (design-spec 2.17).
private struct TakeoverPress: ButtonStyle {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed && !reduceMotion ? 0.94 : 1)
      .animation(configuration.isPressed ? DuskMotion.outB(0.15) : DuskMotion.pressRelease, value: configuration.isPressed)
  }
}

private struct TakeoverSurface<S: Shape>: ViewModifier {
  let shape: S
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  func body(content: Content) -> some View {
    let edged = content.overlay { if contrast == .increased { shape.stroke(.white.opacity(0.5), lineWidth: 1) } }
    if GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency) {
      edged.background(takeoverTint.opacity(0.92), in: shape)
    } else {
      edged.glassEffect(.regular.tint(takeoverTint.opacity(0.5)).interactive(), in: shape)
    }
  }
}

private extension View {
  func takeoverSurface<S: Shape>(_ shape: S) -> some View { modifier(TakeoverSurface(shape: shape)) }
}

/// "Using the computer" (design-spec 2.17).
private struct ComputerHelpSheet: View {
  @Environment(\.dismiss) private var dismiss

  private let sections: [(String, [(String, String)])] = [
    ("Moving around", [
      ("Take control", "You start out watching. Tap Take control in the bottom bar to click and type. When the bot asks for help, you start in control."),
      ("Scroll", "Drag with two fingers."),
      ("Click and drag", "Tap to click where you tapped. One finger drags."),
      ("Right-click", "Tap with two fingers, or press and hold."),
      ("Zoom in", "Pinch to zoom. Zoomed in, two fingers pan instead of scrolling."),
    ]),
    ("Typing and the clipboard", [
      ("Type", "Tap the keyboard button in the bottom bar."),
      ("Copy and paste", "Tap the clipboard button in the bottom bar to copy to your phone or paste from your phone."),
    ]),
    ("When a pointer is easier", [
      ("Trackpad mode", "Turn on from the ••• menu. Your finger moves the pointer; tap to click there, press and hold to drag. Recenter pointer if it drifts."),
    ]),
    ("Handing it back", [
      ("I'm done", "Tap I'm done when the bot is waiting. Going back leaves it waiting."),
    ]),
  ]

  var body: some View {
    NavigationStack {
      List {
        ForEach(sections, id: \.0) { heading, rows in
          Section(heading) {
            ForEach(rows, id: \.0) { title, text in
              VStack(alignment: .leading, spacing: 2) {
                Text(title).font(DuskFont.geist(17, relativeTo: .body)).foregroundStyle(DuskColor.ink)
                Text(text).font(DuskFont.geist(15, relativeTo: .subheadline)).foregroundStyle(DuskColor.inkSecondary)
              }
              .padding(.vertical, 2)
            }
          }
        }
      }
      .navigationTitle("Using the computer")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("Done") { dismiss() }
        }
      }
    }
    .presentationDetents([.large])
  }
}

/// The app is portrait; the computer viewer alone may turn the phone.
enum OrientationGate {
  private(set) static var landscapeAllowed = false

  static var mask: UIInterfaceOrientationMask { landscapeAllowed ? .allButUpsideDown : .portrait }

  static func allowLandscape(_ on: Bool) {
    guard on != landscapeAllowed else { return }
    landscapeAllowed = on
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    for scene in scenes {
      scene.keyWindow?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
      if !on { scene.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait)) }
    }
  }
}
