import DuskKit
import SwiftUI

/// The chat's bar (design-spec 2.8) is the system navigation bar's, so opening and closing a chat crossfades it with
/// Home's in step with the slide: the system back key, the bot's name pill on the centre line, and the computer key.
struct ChatBarItems: ToolbarContent {
  let look: ChatBotLook
  let onProfile: (() -> Void)?
  let onComputer: (() -> Void)?

  var body: some ToolbarContent {
    ToolbarItem(placement: .principal) {
      ChatNamePill(look: look, onProfile: onProfile)
    }
    .sharedBackgroundVisibility(.hidden)
    if let onComputer {
      ToolbarItem(placement: .topBarTrailing) {
        Button {
          Haptics.play(.light)
          onComputer()
        } label: {
          Image(systemName: "display")
        }
        .accessibilityLabel("Computer")
      }
    }
  }
}

/// Puts the chat's items in the system bar, inline, with the swipe back kept.
struct ChatBar: ViewModifier {
  let look: ChatBotLook
  let onProfile: (() -> Void)?
  let onComputer: (() -> Void)?

  func body(content: Content) -> some View {
    content
      .toolbar { ChatBarItems(look: look, onProfile: onProfile, onComputer: onComputer) }
      .navigationBarTitleDisplayMode(.inline)
      .keepsSwipeBack()
  }
}

/// Under the bar: the connection pill when the place is not reachable. It also tells push which thread is on screen.
struct ChatTopBar: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    ConnectionPill()
      .frame(maxWidth: .infinity)
      .padding(.bottom, 4)
      .onChange(of: session.chat.threadId, initial: true) { _, thread in PushCenter.shared.viewing(thread) }
      .onDisappear { PushCenter.shared.viewing(nil) }
  }
}

private struct ChatNamePill: View {
  let look: ChatBotLook
  let onProfile: (() -> Void)?
  @Environment(DuskSession.self) private var session
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  var body: some View {
    let status = ChatPresence.status(session: session)
    Button {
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
