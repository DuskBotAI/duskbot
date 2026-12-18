import SwiftUI

/// The dictation level strip that stands where the mic was: 48 by 20, 2pt bars 2pt apart, newest on the right.
struct VoiceStrip: View {
  var levels: [Double]

  var body: some View {
    Canvas { context, size in
      let bar: CGFloat = 2
      let step: CGFloat = 4
      let start = size.width - CGFloat(levels.count) * step + (step - bar)
      for (index, level) in levels.enumerated() {
        let height = max(bar, level * size.height)
        let rect = CGRect(x: start + CGFloat(index) * step, y: (size.height - height) / 2, width: bar, height: height)
        context.fill(Path(roundedRect: rect, cornerRadius: bar / 2), with: .color(DuskColor.ink.opacity(0.7)))
      }
    }
    .frame(width: ComposerMetric.stripWidth, height: ComposerMetric.stripHeight)
    .accessibilityHidden(true)
  }
}
