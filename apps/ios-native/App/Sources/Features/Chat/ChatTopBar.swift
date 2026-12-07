import DuskKit
import SwiftUI

/// The chat's top bar (design-spec 2.8): back, the bot's name pill and the computer key, as real Liquid Glass grouped in
/// one container, with the connection pill under it when the place is not reachable.
struct ChatTopBar: View {
  let look: ChatBotLook
  /// Nil where the chat is not pushed (the side of a split), so there is nothing to go back to.
  let onBack: (() -> Void)?
  let onProfile: (() -> Void)?
  let onComputer: (() -> Void)?
  @Environment(DuskSession.self) private var session

  var body: some View {
    VStack(spacing: 8) {
      GlassEffectContainer(spacing: 8) {
        ZStack {
          HStack(spacing: 0) {
            if let onBack {
              GlassDisc(symbol: "chevron.left", size: 19, label: "Back", action: onBack)
            }
            Spacer(minLength: 0)
            if let onComputer {
              GlassDisc(symbol: "display", size: 17, label: "Computer", action: onComputer)
            }
          }
          namePill
            .padding(.horizontal, DuskMetric.touch + 8)
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 4)
      ConnectionPill()
    }
    .padding(.bottom, 8)
  }

  private var namePill: some View {
    Button {
      Haptics.play(.light)
      onProfile?()
    } label: {
      HStack(spacing: 8) {
        ChatAvatar(look: look, size: 24)
        Text(look.name)
          .font(DuskFont.titlePill)
          .foregroundStyle(DuskColor.ink)
          .lineLimit(1)
          .truncationMode(.tail)
      }
      .padding(.leading, 10)
      .padding(.trailing, 16)
      .frame(height: 44)
      .contentShape(.capsule)
    }
    .buttonStyle(.plain)
    .glassEffect(.regular.interactive(), in: .capsule)
    .accessibilityLabel("Open \(look.name)'s profile")
  }
}

/// A 44pt glass disc with one symbol, swelling under the finger like the system's glass controls.
struct GlassDisc: View {
  let symbol: String
  let size: CGFloat
  let label: String
  let action: () -> Void

  var body: some View {
    Button {
      Haptics.play(.light)
      action()
    } label: {
      Image(systemName: symbol)
        .font(.system(size: size, weight: .semibold))
        .foregroundStyle(DuskColor.ink)
        .frame(width: DuskMetric.touch, height: DuskMetric.touch)
        .contentShape(.circle)
    }
    .buttonStyle(.plain)
    .glassEffect(.regular.interactive(), in: .circle)
    .accessibilityLabel(label)
  }
}

/// "Not connected" with a retry key, or "Connecting…", 8 under the bar; reconnecting is not shown in a chat.
private struct ConnectionPill: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    Group {
      switch session.phase {
      case .unreachable:
        Button {
          Haptics.play(.light)
          Task { await session.retry() }
        } label: {
          HStack(spacing: 6) {
            Image(systemName: "wifi.slash").font(.system(size: 12, weight: .semibold))
            Text("Not connected")
            Image(systemName: "arrow.counterclockwise").font(.system(size: 12, weight: .semibold))
          }
          .pillShape()
        }
        .buttonStyle(.plain)
        .accessibilityHint("Try again")
      case .connecting where session.home.loaded:
        HStack(spacing: 6) {
          ProgressView().controlSize(.mini)
          Text("Connecting…")
        }
        .pillShape()
      default:
        EmptyView()
      }
    }
    .transition(.opacity.combined(with: .offset(y: -6)))
    .animation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28), value: session.phase)
  }
}

private extension View {
  func pillShape() -> some View {
    font(DuskFont.pill)
      .foregroundStyle(DuskColor.ink)
      .padding(.horizontal, 12)
      .frame(height: 32)
      .glassEffect(.regular, in: .capsule)
  }
}
