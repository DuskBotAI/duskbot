import DuskKit
import SwiftUI
import UIKit

/// One transcript row: a bubble from either side, the streaming reply, or a status notice.
struct ChatRowView: View {
  let row: ChatRow
  let look: ChatBotLook
  @Environment(DuskSession.self) private var session

  var body: some View {
    Group {
      switch row.content {
      case .message(let message):
        if message.isUser {
          UserBubble(message: message, look: look, sendState: message.sendId.flatMap { session.chat.sendStates[$0] })
        } else {
          BotBubble(message: message, text: ChatAttachmentTags.strip(message.text ?? ""))
        }
      case .live:
        LiveBubble()
      case .notice(let notice):
        ChatNoticeView(notice: notice)
      }
    }
    .padding(.top, row.opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
    .padding(.horizontal, DuskMetric.sideInset)
    .transition(row.arrives ? .chatSent : row.content == .live ? .chatReply : .identity)
  }
}

extension AnyTransition {
  /// Opacity 0 to 1, scale 0.9 to 1 and a 16pt rise from the bubble's bottom trailing corner.
  static var chatSent: AnyTransition {
    .asymmetric(
      insertion: .modifier(active: ChatEnter(scale: ChatMotion.sendScale, rise: ChatMotion.sendRise, anchor: .bottomTrailing, opacity: 0),
                           identity: ChatEnter(scale: 1, rise: 0, anchor: .bottomTrailing, opacity: 1)),
      removal: .identity)
  }

  /// The reply bubble grows from 0.94 at its top leading corner, its words with it.
  static var chatReply: AnyTransition {
    .asymmetric(
      insertion: .modifier(active: ChatEnter(scale: ChatMotion.replyScale, rise: 0, anchor: .topLeading, opacity: 0),
                           identity: ChatEnter(scale: 1, rise: 0, anchor: .topLeading, opacity: 1)),
      removal: .identity)
  }
}

private struct ChatEnter: ViewModifier {
  let scale: CGFloat
  let rise: CGFloat
  let anchor: UnitPoint
  let opacity: Double
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    content
      .scaleEffect(reduceMotion ? 1 : scale, anchor: anchor)
      .offset(y: reduceMotion ? 0 : rise)
      .opacity(opacity)
  }
}

// MARK: bubbles

/// The bot's words: a tonal bubble with a faint top gloss, markdown inside.
private struct BotBubble: View {
  let message: WireMessage
  let text: String
  @Environment(ChatReplyState.self) private var reply

  var body: some View {
    let attachments = ChatAttachmentTags.names(message.text ?? "")
    HStack(spacing: 0) {
      BubbleContent(text: text, attachments: attachments, isUser: false)
        .modifier(BotBubbleShape())
        .modifier(MessageHold(message: message, text: text, isUser: false))
        .modifier(SwipeToReply(isUser: false) { reply.target = message })
      Spacer(minLength: 44)
    }
  }
}

/// The reply as it streams: the same bubble, reading the live words so only this row redraws per word.
private struct LiveBubble: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    let text = session.chat.streamingReply?.text ?? ""
    HStack(spacing: 0) {
      BubbleContent(text: text, attachments: [], isUser: false)
        .modifier(BotBubbleShape())
      Spacer(minLength: 44)
    }
  }
}

private struct BotBubbleShape: ViewModifier {
  @Environment(\.colorScheme) private var scheme

  func body(content: Content) -> some View {
    content
      .padding(.vertical, 8)
      .padding(.horizontal, 16)
      .background {
        RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
          .fill(DuskColor.botBubble)
          .overlay {
            RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
              .fill(LinearGradient(colors: [.white.opacity(scheme == .dark ? 0.03 : 0.16), .clear], startPoint: .top, endPoint: .bottom))
          }
      }
      .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous))
  }
}

/// The person's words: the bot's colour, white text, a long message folded at 160pt.
private struct UserBubble: View {
  let message: WireMessage
  let look: ChatBotLook
  let sendState: SendState?
  @Environment(DuskSession.self) private var session
  @Environment(ChatReplyState.self) private var reply
  @Environment(\.colorScheme) private var scheme
  @State private var expanded = false
  @State private var slow = false

  var body: some View {
    let text = ChatAttachmentTags.strip(message.text ?? "")
    let attachments = ChatAttachmentTags.names(message.text ?? "")
    let long = text.count > 600 || text.reduce(0) { $1 == "\n" ? $0 + 1 : $0 } >= 8
    let emojiOnly = attachments.isEmpty && Self.isEmojiOnly(text)
    let sending = sendState == .sending && slow
    VStack(alignment: .trailing, spacing: 2) {
      HStack(spacing: 0) {
        Spacer(minLength: 44)
        Group {
          if emojiOnly {
            Text(text)
              .font(.system(size: 40))
              .lineSpacing(48 - 40 * 1.19)
          } else {
            BubbleContent(text: text, attachments: attachments, isUser: true)
              .frame(maxHeight: long && !expanded ? 160 : nil, alignment: .top)
              .mask {
                if long && !expanded {
                  LinearGradient(stops: [.init(color: .black, location: 0.6), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom)
                } else {
                  Rectangle()
                }
              }
              .padding(.vertical, 8)
              .padding(.horizontal, 14)
              .background {
                RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
                  .fill(look.fill)
                  .overlay {
                    RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous)
                      .fill(LinearGradient(colors: [.white.opacity(scheme == .dark ? 0.01 : 0.06), .clear], startPoint: .top, endPoint: .bottom))
                  }
              }
              .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: DuskMetric.bubbleRadius, style: .continuous))
          }
        }
        .opacity(sending ? 0.6 : 1)
        .animation(.easeOut(duration: 0.22), value: sending)
        .modifier(MessageHold(message: message, text: text, isUser: true))
        .modifier(SwipeToReply(isUser: true) { reply.target = message })
      }
      if long {
        Button(expanded ? "Show less" : "Show full message") {
          withAnimation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.308)) { expanded.toggle() }
        }
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkSecondary)
        .buttonStyle(.plain)
        .frame(minHeight: 32)
      }
      if sending {
        Text("Sending…")
          .font(DuskFont.geist(12))
          .foregroundStyle(DuskColor.inkSecondary)
          .transition(.opacity)
      }
      if case .failed = sendState, let sendId = message.sendId {
        HStack(spacing: 10) {
          Label("Message not sent", systemImage: "exclamationmark.circle")
            .font(DuskFont.geist(13, .medium))
            .foregroundStyle(DuskColor.danger)
          Button("Try again") { Task { await session.chat.retry(sendId: sendId) } }
            .font(DuskFont.geist(13, .medium))
            .foregroundStyle(DuskColor.ink)
            .buttonStyle(.plain)
            .padding(.horizontal, 12)
            .frame(minHeight: 32)
            .background(DuskColor.ink.opacity(0.06), in: .capsule)
        }
        .padding(.top, 4)
      }
    }
    .task(id: sendState == .sending) {
      guard sendState == .sending else { slow = false; return }
      try? await Task.sleep(for: ChatMotion.sendingAfter)
      if !Task.isCancelled { slow = true }
    }
  }

  /// One to three emoji and nothing else: drawn large with no bubble.
  static func isEmojiOnly(_ text: String) -> Bool {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard (1...3).contains(trimmed.count) else { return false }
    return trimmed.allSatisfy { character in
      character.unicodeScalars.contains { $0.properties.isEmojiPresentation || ($0.properties.isEmoji && character.unicodeScalars.count > 1) }
    }
  }
}

/// A bubble's words and any attached files; the user's side is plain text that wraps anywhere, the bot's is markdown.
private struct BubbleContent: View {
  let text: String
  let attachments: [(name: String, isImage: Bool)]
  let isUser: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      if !attachments.isEmpty {
        VStack(alignment: .leading, spacing: 6) {
          ForEach(Array(attachments.enumerated()), id: \.offset) { _, file in
            Label(file.name, systemImage: file.isImage ? "photo" : "doc")
              .font(DuskFont.geist(13, .medium))
              .lineLimit(1)
              .truncationMode(.middle)
              .padding(.horizontal, 10)
              .frame(minHeight: 32)
              .background((isUser ? Color.white : DuskColor.ink).opacity(isUser ? 0.18 : 0.06), in: .rect(cornerRadius: 10, style: .continuous))
          }
        }
        .foregroundStyle(isUser ? DuskColor.onFill : DuskColor.ink)
      }
      if !text.isEmpty {
        if isUser {
          Text(text)
            .font(DuskFont.bubble)
            .tracking(0.17)
            .lineSpacing(24 - 17 * 1.19)
            .foregroundStyle(DuskColor.onFill)
            .fixedSize(horizontal: false, vertical: true)
        } else {
          MessageMarkdown(text: text)
        }
      }
    }
    .frame(minWidth: 8)
  }
}

// MARK: notices

private struct ChatNoticeView: View {
  let notice: ChatNotice

  var body: some View {
    switch notice {
    case .stopped:
      Text("Stopped")
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkTertiary)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.leading, 8)
    case .info(let text):
      Text(text)
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkTertiary)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.leading, 8)
    case .failed(let title, let sentence):
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        Image(systemName: "exclamationmark.circle")
          .font(.system(size: 13, weight: .medium))
          .foregroundStyle(DuskColor.danger)
        VStack(alignment: .leading, spacing: 2) {
          Text(title).font(DuskFont.geist(13, .medium)).foregroundStyle(DuskColor.ink)
          Text(sentence).font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary)
        }
        Spacer(minLength: 0)
      }
      .padding(.horizontal, 12)
      .padding(.vertical, 10)
      .background(DuskColor.botBubble, in: .rect(cornerRadius: 14, style: .continuous))
      .accessibilityElement(children: .combine)
    }
  }
}

// MARK: hold menu

/// The system context menu with the bubble lifted as its preview (design-spec 2.11).
private struct MessageHold: ViewModifier {
  let message: WireMessage
  let text: String
  let isUser: Bool
  @Environment(ChatReplyState.self) private var reply
  @State private var selecting = false

  func body(content: Content) -> some View {
    let link = Self.firstLink(in: text)
    content
      .contextMenu {
        Button("Reply to message", systemImage: "arrowshape.turn.up.left") { reply.target = message }
        Button("Copy message", systemImage: "doc.on.doc") { UIPasteboard.general.string = text }
        if !text.isEmpty {
          Button("Select text", systemImage: "selection.pin.in.out") { selecting = true }
          ShareLink(item: text) { Label("Share", systemImage: "square.and.arrow.up") }
        }
        if let link {
          Section {
            Link(destination: link) { Label("Open link", systemImage: "safari") }
            Button("Copy link", systemImage: "link") { UIPasteboard.general.url = link }
            ShareLink(item: link) { Label("Share link", systemImage: "square.and.arrow.up") }
          }
        }
      }
      .accessibilityAction(named: "Reply to message") { reply.target = message }
      .accessibilityAction(named: "Copy message") { UIPasteboard.general.string = text }
      .sheet(isPresented: $selecting) { SelectTextSheet(text: text) }
  }

  static func firstLink(in text: String) -> URL? {
    guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return nil }
    let range = NSRange(text.startIndex..., in: text)
    return detector.firstMatch(in: text, range: range)?.url
  }
}

private struct SelectTextSheet: View {
  let text: String
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      ScrollView {
        Text(text)
          .font(DuskFont.bubble)
          .lineSpacing(24 - 17 * 1.19)
          .foregroundStyle(DuskColor.ink)
          .textSelection(.enabled)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(20)
      }
      .navigationTitle("Select text")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("Done", systemImage: "checkmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
  }
}

// MARK: swipe to reply

/// Drag a bubble right to answer it (swipe-reply.ts): it decides at 10pt with |dx| > 2|dy|, ignores the left 24pt edge
/// (the system's back swipe), follows the finger 1:1 to the arm point and rubber-bands past it, arms with a medium
/// haptic, and springs home on release.
private struct SwipeToReply: ViewModifier {
  let isUser: Bool
  let onReply: () -> Void
  @State private var offset: CGFloat = 0
  @State private var armed = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    let arm = isUser ? ChatMotion.replyArmOutgoing : ChatMotion.replyArmIncoming
    let progress = min(1, offset / arm)
    content
      .offset(x: offset)
      .background(alignment: .leading) {
        Image(systemName: "arrowshape.turn.up.left.fill")
          .font(.system(size: 15, weight: .semibold))
          .foregroundStyle(armed ? DuskColor.app : DuskColor.inkSecondary)
          .frame(width: 36, height: 36)
          .background(armed ? DuskColor.ink : DuskColor.ink.opacity(0.08), in: .circle)
          .scaleEffect(0.6 + 0.4 * progress)
          .opacity(progress)
          .offset(x: min(offset, arm) - 44)
          .animation(.easeOut(duration: 0.16), value: armed)
          .accessibilityHidden(true)
      }
      .gesture(HorizontalPan { phase in
        switch phase {
        case .changed(let dx):
          let raw = max(0, dx)
          offset = raw <= arm ? raw : min(ChatMotion.replyMax, arm + Self.rubber(raw - arm))
          let nowArmed = raw >= arm
          if nowArmed != armed {
            armed = nowArmed
            if nowArmed { Haptics.play(.medium) }
          }
        case .ended:
          if armed { onReply() }
          armed = false
          withAnimation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.replyRelease) { offset = 0 }
        }
      })
  }

  /// `(1 - 1 / (x * c / limit + 1)) * limit`, limit 100, c 0.4.
  private static func rubber(_ x: CGFloat) -> CGFloat {
    (1 - 1 / (x * 0.4 / 100 + 1)) * 100
  }
}

/// A rightward pan that only begins when the finger moves mostly sideways, so vertical scrolling keeps working.
private struct HorizontalPan: UIGestureRecognizerRepresentable {
  enum Phase { case changed(CGFloat), ended }
  let onChange: (Phase) -> Void

  func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator { Coordinator() }

  func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
    let pan = UIPanGestureRecognizer()
    pan.delegate = context.coordinator
    pan.maximumNumberOfTouches = 1
    return pan
  }

  func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
    switch recognizer.state {
    case .changed: onChange(.changed(recognizer.translation(in: recognizer.view).x))
    case .ended, .cancelled, .failed: onChange(.ended)
    default: break
    }
  }

  final class Coordinator: NSObject, UIGestureRecognizerDelegate {
    /// A touch that lands this close to the leading edge belongs to the system's swipe back.
    static let backEdge: CGFloat = 28

    func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
      guard let window = touch.window else { return true }
      let x = touch.location(in: window).x
      let fromLeading = window.effectiveUserInterfaceLayoutDirection == .rightToLeft ? window.bounds.width - x : x
      return fromLeading >= Self.backEdge
    }

    func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
      guard let pan = recognizer as? UIPanGestureRecognizer, let view = pan.view else { return false }
      let v = pan.velocity(in: view)
      return v.x > 0 && abs(v.x) > 2 * abs(v.y)
    }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
      false
    }
  }
}
