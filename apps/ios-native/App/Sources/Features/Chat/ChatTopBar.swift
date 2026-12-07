import DuskKit
import SwiftUI

/// The chat's top bar (design-spec 2.8): back with the bot's name pill beside it, and the computer key at the far side, as
/// real Liquid Glass grouped in one container, with the connection pill under it when the place is not reachable.
struct ChatTopBar: View {
  let look: ChatBotLook
  /// Nil where the chat is not pushed (the side of a split), so there is nothing to go back to.
  let onBack: (() -> Void)?
  let onProfile: (() -> Void)?
  let onComputer: (() -> Void)?
  @Environment(DuskSession.self) private var session
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  var body: some View {
    VStack(spacing: 8) {
      GlassEffectContainer(spacing: 8) {
        HStack(spacing: 8) {
          if let onBack {
            GlassDisc(symbol: "chevron.left", size: 19, label: "Back", action: onBack)
          }
          namePill
          Spacer(minLength: 0)
          if let onComputer {
            GlassDisc(symbol: "display", size: 17, label: "Computer", action: onComputer)
          }
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 4)
      ConnectionPill()
    }
    .padding(.bottom, 8)
    .onChange(of: session.chat.threadId, initial: true) { _, thread in PushCenter.shared.viewing(thread) }
    .onDisappear { PushCenter.shared.viewing(nil) }
  }

  private var namePill: some View {
    let status = ChatPresence.status(session: session)
    return Button {
      Haptics.play(.light)
      onProfile?()
    } label: {
      NamePillLabel(look: look, status: status)
    }
    .buttonStyle(.plain)
    .surface(Capsule(), solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency), outline: contrast == .increased)
    .accessibilityLabel(status.map { "\(look.name), \($0)" } ?? look.name)
    .accessibilityHint("Opens \(look.name)'s profile")
  }
}

/// The avatar and name, with what the bot is doing under the name when there is something to say. The line swaps its
/// words with a blur crossfade and the pill eases to its new width.
private struct NamePillLabel: View {
  let look: ChatBotLook
  let status: String?
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    HStack(spacing: 8) {
      ChatAvatar(look: look, size: 24)
      VStack(alignment: .leading, spacing: 0) {
        Text(look.name)
          .font(DuskFont.titlePill)
          .foregroundStyle(DuskColor.ink)
          .lineLimit(1)
          .truncationMode(.tail)
        if let status {
          Text(status)
            .font(DuskFont.geist(12, relativeTo: .caption))
            .foregroundStyle(DuskColor.inkSecondary)
            .lineLimit(1)
            .truncationMode(.tail)
            .id(status)
            .transition(reduceMotion ? AnyTransition.opacity : AnyTransition(.blurReplace))
        }
      }
      .animation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.statusSwap, value: status)
    }
    .padding(.leading, 10)
    .padding(.trailing, 14)
    .frame(minHeight: 44)
    .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    .contentShape(.capsule)
  }
}

/// What the bot is doing, for the header: its step while it works, that it waits on the person, or that its computer
/// is out of reach. Nothing while it is simply idle.
enum ChatPresence {
  static func status(session: DuskSession) -> String? {
    if case .unreachable = session.phase { return "Away" }
    let chat = session.chat
    if chat.isWorking {
      if let line = StatusWords.line(for: chat.turn), line.specific || chat.turn?.label != nil { return line.text }
      return chat.turn?.status == .reply ? "Writing" : "Working"
    }
    switch chat.botId.flatMap({ session.home.bot($0) })?.activity {
    case "waiting-on-you": return "Waiting on you"
    case "no-signal", "dead", "parked.computer": return "Away"
    default: return nil
    }
  }
}

/// A 44pt glass disc with one symbol, swelling under the finger like the system's glass controls.
struct GlassDisc: View {
  let symbol: String
  let size: CGFloat
  let label: String
  let action: () -> Void
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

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
    .surface(Circle(), solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency), outline: contrast == .increased)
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
