import DuskKit
import SwiftUI
import UIKit

/// An AI engine's logo in a square box, sized with the text beside it. The words beside it name the engine.
struct EngineLogo: View {
  let instance: EngineInstance
  @ScaledMetric private var size: CGFloat

  init(instance: EngineInstance, size: CGFloat) {
    self.instance = instance
    _size = ScaledMetric(wrappedValue: size, relativeTo: .body)
  }

  var body: some View {
    logo
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }

  @ViewBuilder private var logo: some View {
    if case .picture(let data) = instance.mark, let picture = UIImage(data: data) {
      Image(uiImage: picture).resizable().scaledToFill()
        .frame(width: size, height: size)
        .clipShape(.rect(cornerRadius: size * 0.25, style: .continuous))
    } else {
      mark(instance.mark)
    }
  }

  @ViewBuilder private func mark(_ mark: EngineMark) -> some View {
    switch mark {
    case .named(let name): named(name)
    case .letter(let letter): tile(letter)
    case .picture:
      switch instance.engineMark {
      case .named(let name): named(name)
      case .letter(let letter): tile(letter)
      case .picture: EmptyView()
      }
    }
  }

  private func named(_ name: String) -> some View {
    Image("ProviderMarks/\(name)").resizable().scaledToFit().foregroundStyle(DuskColor.ink)
  }

  private func tile(_ letter: String) -> some View {
    RoundedRectangle(cornerRadius: size * 0.25, style: .continuous)
      .fill(DuskColor.ink.opacity(0.07))
      .overlay {
        Text(letter)
          .font(.custom(DuskFont.face("Geist", .semibold), fixedSize: size * 0.55))
          .foregroundStyle(DuskColor.inkSecondary)
      }
  }
}
