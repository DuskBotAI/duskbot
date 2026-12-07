import DuskKit
import SwiftUI

/// Success (design-spec 2.5): up to eight bots fly into an ellipse around "Linked to {name}", over Home already
/// mounted underneath. It can appear while the place is still opening; the bots fly in once they load. Shows for at
/// least 1.9s, waits at most 3.2s for the bots once the place is ready, then fades out over .42s.
struct SuccessOverlay: View {
  let name: String
  /// The link finished and the place answered.
  var ready: Bool
  var onFinish: () -> Void

  @Environment(DuskSession.self) private var session
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var arrived = false
  @State private var textShown = false
  @State private var leaving = false
  @State private var readySince: ContinuousClock.Instant?

  private var bots: [WireBot] { Array(session.home.visibleBots.prefix(8)) }

  var body: some View {
    GeometryReader { proxy in
      let size = proxy.size
      let rx = min(size.width * 0.36, 150), ry = rx * 0.9
      let center = CGPoint(x: size.width / 2, y: size.height * 0.44)
      ZStack {
        DuskColor.app.ignoresSafeArea()
        ForEach(Array(bots.enumerated()), id: \.element.id) { index, bot in
          let angle = -Double.pi / 2 + Double(index) / Double(max(bots.count, 1)) * 2 * .pi
          let home = CGPoint(x: center.x + rx * cos(angle), y: center.y + ry * sin(angle))
          let away = CGPoint(x: center.x + 2.4 * size.width * cos(angle), y: center.y + 2.4 * size.height * sin(angle))
          FloatingBot(bot: bot, seed: index)
            .scaleEffect(arrived ? 1 : 0.7)
            .rotationEffect(.degrees(arrived ? 0 : (index.isMultiple(of: 2) ? 1 : -1) * 3 * 120))
            .position(arrived || reduceMotion ? home : away)
            .opacity(reduceMotion && !arrived ? 0 : 1)
            .animation(reduceMotion ? .easeOut(duration: 0.2) : FirstRunSuccessMotion.fly.delay(Double(index) * 0.06), value: arrived)
        }
        VStack(spacing: 4) {
          Text("Linked to").font(DuskFont.geist(15, .medium, relativeTo: .subheadline)).foregroundStyle(DuskColor.inkSecondary)
          Text(name)
            .font(FirstRunType.successName)
            .tracking(-0.75)
            .foregroundStyle(DuskColor.ink)
            .multilineTextAlignment(.center)
            .lineLimit(2)
          Text(readyLine)
            .font(DuskFont.geist(16, relativeTo: .body))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.numericText())
            .opacity(bots.isEmpty ? 0 : 1)
            .animation(.easeOut(duration: 0.22), value: bots.isEmpty)
        }
        .frame(maxWidth: rx * 1.5)
        .position(center)
        .scaleEffect(textShown || reduceMotion ? 1 : 0.94)
        .opacity(textShown ? 1 : 0)
        .accessibilityElement(children: .combine)
      }
    }
    .opacity(leaving ? 0 : 1)
    .allowsHitTesting(!leaving)
    .onTapGesture { finish() }
    .onChange(of: ready, initial: true) { _, ready in
      if ready, readySince == nil { readySince = .now }
    }
    .onChange(of: bots.isEmpty, initial: true) { _, empty in
      guard !empty, !arrived else { return }
      arrived = true
      Task {
        try? await Task.sleep(for: .milliseconds(380))
        Haptics.play(.success)
      }
    }
    .task {
      withAnimation(FirstRunMotion.modal.delay(0.28)) { textShown = true }
      let start = ContinuousClock.now
      while !Task.isCancelled {
        let now = ContinuousClock.now
        if let readySince, start.duration(to: now) >= .milliseconds(1900),
           !bots.isEmpty || readySince.duration(to: now) >= .milliseconds(3200) { break }
        try? await Task.sleep(for: .milliseconds(100))
      }
      finish()
    }
  }

  private var readyLine: String {
    let count = session.home.visibleBots.count
    return count == 1 ? "1 bot ready" : "\(count) bots ready"
  }

  private func finish() {
    guard !leaving, readySince != nil else { return }
    withAnimation(.easeOut(duration: 0.42)) { leaving = true }
    Task {
      try? await Task.sleep(for: .milliseconds(420))
      onFinish()
    }
  }
}

enum FirstRunSuccessMotion {
  /// The fly-in spring k260 c22, paced (design-spec 2.5, 3.1).
  static let fly = Animation.interpolatingSpring(mass: 1, stiffness: 132.7, damping: 17)
}

/// One bot on the ring, happy, drifting 4 to 5pt over 5 to 7s.
private struct FloatingBot: View {
  let bot: WireBot
  let seed: Int
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let period = 5 + Double(seed % 3)
    let amplitude = 4 + Double(seed % 2)
    TimelineView(.animation(paused: reduceMotion)) { context in
      let t = context.date.timeIntervalSinceReferenceDate + Double(seed) * 0.9
      StillMascotView(shape: bot.raw["mascotBody"]?.stringValue ?? "kit", color: MascotInk.body(bot.color), size: 72, happy: true)
        .offset(y: reduceMotion ? 0 : amplitude * sin(t / period * 2 * .pi))
    }
    .accessibilityHidden(true)
  }
}
