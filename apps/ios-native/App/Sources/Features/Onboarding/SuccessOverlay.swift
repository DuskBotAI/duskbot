import DuskKit
import SwiftUI

/// Success (design-spec 2.5): up to eight bots fly into an ellipse around "Linked to {name}", over Home already
/// mounted underneath. Shows for at least 1.9s and at most 3.2s, then fades out over .42s.
struct SuccessOverlay: View {
  let linked: FirstRunFlow.Linked
  var onFinish: () -> Void

  @Environment(DuskSession.self) private var session
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var arrived = false
  @State private var textShown = false
  @State private var leaving = false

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
          Text(linked.name)
            .font(FirstRunType.successName)
            .tracking(-0.75)
            .foregroundStyle(DuskColor.ink)
            .multilineTextAlignment(.center)
            .lineLimit(2)
          Text("\(session.home.visibleBots.count) bots ready")
            .font(DuskFont.geist(16, relativeTo: .body))
            .foregroundStyle(DuskColor.inkSecondary)
            .contentTransition(.numericText())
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
    .task {
      arrived = true
      withAnimation(FirstRunMotion.modal.delay(0.28)) { textShown = true }
      try? await Task.sleep(for: .milliseconds(380))
      FirstRunHaptics.play(.success)
      try? await Task.sleep(for: .milliseconds(1520))
      var waited = 1.9
      while waited < 3.2 && session.home.visibleBots.isEmpty {
        try? await Task.sleep(for: .milliseconds(200))
        waited += 0.2
      }
      finish()
    }
  }

  private func finish() {
    guard !leaving else { return }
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
