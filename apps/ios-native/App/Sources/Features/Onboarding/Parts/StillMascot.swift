import SwiftUI

/// One still mascot drawn cell by cell from its body grid. The eyes are white.
struct StillMascotView: View {
  var shape: String = "kit"
  var color: Color
  var size: CGFloat
  var happy = false

  var body: some View {
    let frames = StillMascotFrames.frames[StillMascotFrames.migration[shape] ?? shape] ?? StillMascotFrames.frames["kit"]!
    let grid = happy ? frames.happy : frames.idle
    Canvas { context, canvasSize in
      let n = CGFloat(grid.count)
      let cell = canvasSize.width / n
      for (y, row) in grid.enumerated() {
        for (x, char) in row.enumerated() where char != "." {
          let rect = CGRect(x: CGFloat(x) * cell, y: CGFloat(y) * cell, width: cell + 0.35, height: cell + 0.35)
          context.fill(Path(rect), with: .color(char == "o" ? .white : color))
        }
      }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

/// Welcome art (design-spec 5, `MascotTrio`): orange, a raised blue and green, each floating on its own 6.4s loop.
/// A tap pokes one.
struct MascotTrio: View {
  var scale: CGFloat = 1.4

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var shown = false

  var body: some View {
    HStack(alignment: .bottom, spacing: 4 * scale) {
      TrioMascot(color: MascotInk.body("orange"), size: 36 * scale, delay: 0)
      TrioMascot(color: MascotInk.body("blue"), size: 48 * scale, delay: -2.1)
        .padding(.bottom, 12 * scale)
      TrioMascot(color: MascotInk.body("green"), size: 36 * scale, delay: -4.2)
    }
    .opacity(shown ? 1 : 0)
    .offset(y: shown || reduceMotion ? 0 : 6)
    .onAppear {
      withAnimation(reduceMotion ? .easeOut(duration: 0.16) : FirstRunMotion.settle) { shown = true }
    }
    .accessibilityHidden(true)
  }
}

private struct TrioMascot: View {
  let color: Color
  let size: CGFloat
  let delay: Double

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var poked = false

  var body: some View {
    TimelineView(.animation(paused: reduceMotion)) { context in
      let t = context.date.timeIntervalSinceReferenceDate - delay
      let phase = (t.truncatingRemainder(dividingBy: 6.4)) / 6.4
      let lift = reduceMotion ? 0 : -4.5 * sin(phase * 2 * .pi) - 0.5
      StillMascotView(color: color, size: size, happy: poked)
        .offset(y: lift)
    }
    .scaleEffect(poked ? 1.1 : 1)
    .contentShape(Rectangle())
    .onTapGesture {
      FirstRunHaptics.play(.light)
      withAnimation(FirstRunMotion.lively) { poked = true }
      Task {
        try? await Task.sleep(for: .milliseconds(420))
        withAnimation(FirstRunMotion.settle) { poked = false }
      }
    }
  }
}
