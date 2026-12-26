import DuskKit
import SwiftUI
import UIKit

/// What the chat bar's ⋯ menu does.
struct ChatMoreActions {
  var find: () -> Void
  var transcript: () -> String?
  var model: () -> Void
  var newConversation: () -> Void
  let botId: String
  /// Offered while this chat's bot works.
  var stop: () -> Void
}

/// The chat's bar (design-spec 2.8) is the system navigation bar's, so opening and closing a chat crossfades it with
/// Home's in step with the slide: the system back key, the bot's name pill on the centre line, the ⋯ menu and the
/// computer key.
struct ChatBarItems: ToolbarContent {
  let look: ChatBotLook
  /// The open conversation's name, for a bot with two or more.
  let crumb: String?
  /// The working line is saying what the bot does, so the pill does not say it too.
  let statusQuiet: Bool
  let onProfile: (() -> Void)?
  let onConversations: () -> Void
  let onComputer: (() -> Void)?
  let more: ChatMoreActions

  var body: some ToolbarContent {
    ToolbarItem(placement: .principal) {
      ChatNamePill(look: look, crumb: crumb, statusQuiet: statusQuiet, onProfile: onProfile, onConversations: onConversations)
    }
    .sharedBackgroundVisibility(.hidden)
    ToolbarItem(placement: .topBarTrailing) {
      ChatMoreMenu(actions: more)
    }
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

/// Find in chat, Copy chat, Share chat, Model and New conversation.
private struct ChatMoreMenu: View {
  let actions: ChatMoreActions
  @Environment(DuskSession.self) private var session

  var body: some View {
    Menu {
      if session.chat.botId == actions.botId && session.chat.isWorking {
        Button("Stop", systemImage: "stop.circle") { actions.stop() }
        Divider()
      }
      Button("Find in chat", systemImage: "magnifyingglass") { actions.find() }
      if hasTranscript {
        Button("Copy chat", systemImage: "doc.on.doc") {
          guard let transcript = actions.transcript() else { return }
          UIPasteboard.general.string = transcript
          Haptics.play(.success)
        }
        Button("Share chat", systemImage: "square.and.arrow.up") {
          guard let transcript = actions.transcript() else { return }
          TopPresenter.present(UIActivityViewController(activityItems: [transcript], applicationActivities: nil))
        }
      }
      Section {
        Button("Model", systemImage: "cpu") { TopPresenter.whenSettled { actions.model() } }
        Button("New conversation", systemImage: "square.and.pencil") { actions.newConversation() }
      }
    } label: {
      Image(systemName: "ellipsis")
    }
    .accessibilityLabel("More")
  }

  private var hasTranscript: Bool { session.chat.botId == actions.botId && !session.chat.messages.isEmpty }
}

/// Puts the chat's items in the system bar, inline, with the swipe back kept.
struct ChatBar: ViewModifier {
  let look: ChatBotLook
  let crumb: String?
  let statusQuiet: Bool
  let onProfile: (() -> Void)?
  let onConversations: () -> Void
  let onComputer: (() -> Void)?
  let more: ChatMoreActions

  func body(content: Content) -> some View {
    content
      .toolbar {
        ChatBarItems(look: look, crumb: crumb, statusQuiet: statusQuiet, onProfile: onProfile, onConversations: onConversations, onComputer: onComputer, more: more)
      }
      .navigationBarTitleDisplayMode(.inline)
      .keepsSwipeBack()
  }
}

/// The open chat as Markdown: who said each line, in order.
enum ChatTranscriptText {
  static func markdown(_ chat: ChatStore, botName: String) -> String? {
    let lines = chat.visibleMessages.compactMap { message -> String? in
      guard let text = message.text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
      return "**\(message.isUser ? "You" : botName):** \(text)"
    }
    return lines.isEmpty ? nil : lines.joined(separator: "\n\n")
  }
}

/// Under the bar: the connection pill when the place is not reachable, the find bar, and the pinned message. It also
/// tells push which thread is on screen.
struct ChatTopBar: View {
  let botName: String
  /// The working line is showing, so the connection's waiting words are left to it.
  let lineSpeaks: Bool
  @Environment(DuskSession.self) private var session
  @Environment(ChatFocus.self) private var focus
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    VStack(spacing: 8) {
      ConnectionPill(lineSpeaks: lineSpeaks)
        .frame(maxWidth: .infinity)
      if focus.finding {
        ChatFindBar()
          .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: -6)))
      }
      ChatPinnedStrip(botName: botName)
    }
    .padding(.bottom, 4)
    .animation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28), value: focus.finding)
      .onChange(of: session.chat.threadId, initial: true) { _, thread in PushCenter.shared.viewing(thread) }
      .onDisappear { PushCenter.shared.viewing(nil) }
  }
}

private struct ChatNamePill: View {
  let look: ChatBotLook
  let crumb: String?
  let statusQuiet: Bool
  let onProfile: (() -> Void)?
  let onConversations: () -> Void
  @Environment(DuskSession.self) private var session
  @Environment(\.colorSchemeContrast) private var contrast
  @Environment(\.accessibilityReduceTransparency) private var systemReduceTransparency
  @AppStorage(GlassPrefs.key) private var reduceGlass = ""

  var body: some View {
    let status = statusQuiet && session.chat.isWorking ? nil : ChatPresence.status(session: session)
    HStack(spacing: 0) {
      Button {
        Haptics.play(.light)
        onProfile?()
      } label: {
        NamePillLabel(look: look, status: status, trailing: crumb == nil ? 14 : 2)
      }
      .buttonStyle(.plain)
      .accessibilityLabel(status.map { "\(look.name), \($0)" } ?? look.name)
      .accessibilityHint("Opens \(look.name)'s profile")
      .layoutPriority(1)
      if let crumb {
        Image(systemName: "chevron.right")
          .font(.system(size: 9, weight: .semibold))
          .foregroundStyle(DuskColor.ink.opacity(0.56))
          .accessibilityHidden(true)
        Button {
          Haptics.play(.light)
          onConversations()
        } label: {
          Text(crumb)
            .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.inkSecondary)
            .lineLimit(1)
            .truncationMode(.tail)
            .padding(.leading, 4)
            .padding(.trailing, 14)
            .frame(minHeight: 44)
            .contentShape(.capsule)
            .contentTransition(.opacity)
        }
        .buttonStyle(.plain)
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityLabel("Conversations, \(crumb)")
        .accessibilityHint("Switch conversation")
      }
    }
    .surface(Capsule(), solid: GlassPrefs.reduced(reduceGlass, system: systemReduceTransparency), outline: contrast == .increased)
    .animation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28), value: crumb)
  }
}

/// The avatar and name, with what the bot is doing under the name when there is something to say. The line swaps its
/// words with a blur crossfade and the pill eases to its new width.
private struct NamePillLabel: View {
  let look: ChatBotLook
  let status: String?
  var trailing: CGFloat = 14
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
    .padding(.trailing, trailing)
    .frame(minHeight: 44)
    .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    .contentShape(.capsule)
  }
}

/// What the bot is doing, for the header: its step while it works, that it waits on the person, or that it is away.
/// Nothing while it is simply idle; the place being out of reach is the pill's to say.
enum ChatPresence {
  static func status(session: DuskSession) -> String? {
    let chat = session.chat
    if chat.waitsOnPerson { return "Waiting on you" }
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

/// The open place's connection, 8 under the bar, on the same clock as Home: nothing at first, then one quiet line
/// while the phone looks for the place, then "Not connected" with its retry key. Live updates that drop and come
/// back say nothing here unless they stay gone.
private struct ConnectionPill: View {
  let lineSpeaks: Bool
  @Environment(DuskSession.self) private var session
  @Environment(\.scenePhase) private var scenePhase
  private var grace: ConnectionGrace { .shared }

  var body: some View {
    Group {
      if grace.downSince != nil, scenePhase != .background {
        TimelineView(.periodic(from: .now, by: 1)) { context in
          let stage = grace.stage(at: context.date, gaveUp: session.placeGaveUp)
          Group {
            switch stage {
            case .stuck:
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
            case .waiting where session.phase != .connected && !(lineSpeaks && session.chat.waitsForNetwork(live: session.isLive)):
              Text(grace.waitingWords)
                .foregroundStyle(DuskColor.inkSecondary)
                .pillShape()
            case .waiting, .fine:
              EmptyView()
            }
          }
          .transition(.opacity.combined(with: .offset(y: -6)))
          .animation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28), value: stage)
        }
      }
    }
  }
}

private extension View {
  func pillShape() -> some View {
    font(DuskFont.pill)
      .foregroundStyle(DuskColor.ink)
      .padding(.horizontal, 12)
      .frame(minHeight: 32)
      .glassEffect(.regular, in: .capsule)
  }
}

/// The open thread's pinned message, one line under the bar: tap to land on it, the cross to unpin.
private struct ChatPinnedStrip: View {
  let botName: String
  @Environment(DuskSession.self) private var session
  @Environment(ChatFocus.self) private var focus
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var failed = false

  var body: some View {
    let chat = session.chat
    let pinned = chat.pinnedMessageId.flatMap { id in chat.visibleMessages.first { $0.id == id && $0.kind == "text" } }
    let text = pinned.map { ChatAttachmentTags.strip($0.text ?? "").replacing(/\s+/, with: " ").trimmingCharacters(in: .whitespaces) } ?? ""
    Group {
      if let pinned, !text.isEmpty {
        HStack(spacing: 8) {
          Image(systemName: "pin.fill")
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
            .accessibilityHidden(true)
          Button {
            Haptics.play(.light)
            focus.request = pinned.id
          } label: {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
              Text(pinned.isUser ? "You" : botName)
                .font(DuskFont.geist(12, .medium, relativeTo: .caption))
                .foregroundStyle(DuskColor.ink)
              Text(text)
                .font(DuskFont.geist(13, relativeTo: .footnote))
                .foregroundStyle(failed ? DuskColor.danger : DuskColor.inkSecondary)
                .lineLimit(1)
                .truncationMode(.tail)
              Spacer(minLength: 0)
            }
            .frame(minHeight: 36)
            .contentShape(.rect)
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Pinned: \(text)")
          .accessibilityHint("Jump to the pinned message")
          Button {
            Haptics.play(.light)
            unpin()
          } label: {
            Image(systemName: "xmark")
              .font(.system(size: 11, weight: .semibold))
              .foregroundStyle(DuskColor.inkTertiary)
              .frame(width: 36, height: 36)
              .contentShape(.circle)
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Unpin message")
        }
        .padding(.leading, 12)
        .padding(.trailing, 2)
        .background(DuskColor.composer, in: .rect(cornerRadius: 14, style: .continuous))
        .overlay { RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(DuskColor.edge, lineWidth: 0.5) }
        .padding(.horizontal, DuskMetric.sideInset)
        .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: -6)))
      }
    }
    .animation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.28), value: pinned?.id)
  }

  private func unpin() {
    failed = false
    Task {
      do throws(DuskError) { try await session.chat.setPinned(nil) } catch {
        Haptics.play(.error)
        failed = true
      }
    }
  }
}
