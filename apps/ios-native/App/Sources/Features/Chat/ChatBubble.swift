import DuskKit
import SwiftUI
import UIKit

/// One transcript row: a bubble from either side or a status notice. Equatable, so a screen update that leaves a row as
/// it was does not draw it again: a send's status changes land several times in its first frames.
struct ChatRowView: View, Equatable {
  let row: ChatRow
  let look: ChatBotLook

  static func == (a: ChatRowView, b: ChatRowView) -> Bool {
    a.row == b.row && a.look == b.look
  }
  @Environment(DuskSession.self) private var session
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    Group {
      switch row.content {
      case .message(let message):
        if message.isUser {
          // only a message still on its way reads the send states: a read ties the row to every send's changes
          let sending = message.id.hasPrefix(ChatStore.localPrefix)
          UserBubble(message: message, look: look, sendState: sending ? message.sendId.flatMap { session.chat.sendStates[$0] } : nil)
        } else {
          let text = ChatAttachmentTags.strip(message.text ?? "")
          BotBubble(message: message, text: text, look: look, lands: row.lands)
        }
      case .notice(let notice):
        ChatNoticeView(notice: notice)
      case .ask(let ask):
        ChatAskRow(ask: ask, name: look.name)
      case .wait(let card):
        ChatWaitRow(card: card, name: look.name)
      case .standIn(let standIn):
        StandInView(standIn: standIn)
      }
    }
    .environment(\.cardRowId, row.id)
    .padding(.horizontal, DuskMetric.sideInset)
    .background(alignment: .trailing) { RowTime(at: row.message?.at) }
    .padding(.top, row.opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
    // a sent row rides in with the column's lift, or flies from the field; a landed reply fades in as the column rises;
    // with Reduce Motion a sent row fades in where it lands
    .modifier(ArrivalFade(active: row.lands || (row.arrives && reduceMotion)))
    .transition(.identity)
    .accessibilityElement(children: .contain)
    .accessibilityLabel(row.isUser ? "You" : look.name)
  }
}

/// A card in a bot's own chat, answered in the open conversation.
private struct ChatAskRow: View {
  let ask: AskCard
  let name: String
  @Environment(DuskSession.self) private var session
  @Environment(ConsentHold.self) private var consent
  @Environment(AskDesk.self) private var desk

  var body: some View {
    AskCardView(ask: ask, name: name, desk: desk, threadId: session.chat.threadId, botId: session.chat.botId, consent: consent) {
      Task { await session.chat.reload() }
    }
  }
}

/// A step the bot waits on the person for, in its own chat.
private struct ChatWaitRow: View {
  let card: WaitCard
  let name: String
  @Environment(DuskSession.self) private var session
  @Environment(WaitDesk.self) private var desk

  var body: some View {
    WaitCardView(card: card, name: name, desk: desk, threadId: session.chat.threadId, botId: session.chat.botId) {
      Task { await session.chat.reload() }
    }
  }
}

/// How far the transcript is pulled left to show each message's time, 0 at rest.
@MainActor @Observable
final class TimeReveal {
  var pull: CGFloat = 0
}

struct TimeRevealShift: ViewModifier {
  @Environment(TimeReveal.self) private var reveal

  func body(content: Content) -> some View {
    content.offset(x: -reveal.pull)
  }
}

/// A row's time, waiting past the trailing edge until the transcript is pulled left.
private struct RowTime: View {
  let at: EpochMillis?
  @Environment(TimeReveal.self) private var reveal

  var body: some View {
    let pull = reveal.pull
    if pull > 0, let at {
      Text(Date(timeIntervalSince1970: Double(at) / 1000).formatted(date: .omitted, time: .shortened))
        .font(DuskFont.geist(12, relativeTo: .caption))
        .monospacedDigit()
        .foregroundStyle(DuskColor.inkTertiary)
        .fixedSize()
        .padding(.trailing, DuskMetric.sideInset)
        .offset(x: ChatMotion.timeReveal)
        .opacity(Double(min(1, pull / ChatMotion.timeReveal)))
        .accessibilityHidden(true)
    }
  }
}

/// A reply that landed while the chat was open fades in over the column's glide.
private struct ArrivalFade: ViewModifier {
  let active: Bool
  @State private var shown: Bool
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  init(active: Bool) {
    self.active = active
    _shown = State(initialValue: !active)
  }

  func body(content: Content) -> some View {
    content
      .opacity(shown ? 1 : 0)
      .onAppear {
        guard !shown else { return }
        withAnimation(reduceMotion ? .easeOut(duration: 0.16) : ChatMotion.replyFade) { shown = true }
      }
  }
}

// MARK: bubbles

/// The bot's words: a tonal bubble with a faint top gloss, markdown inside.
private struct BotBubble: View {
  let message: WireMessage
  let text: String
  let look: ChatBotLook
  let lands: Bool
  @Environment(ChatReplyState.self) private var reply

  var body: some View {
    let attachments = ChatAttachmentTags.names(message.text ?? "") + ChatAttachmentTags.attached(message)
    VStack(alignment: .leading, spacing: 4) {
      if let pieces = CardReply.pieces(of: message) {
        let plain = CardReply.plain(text)
        if !attachments.isEmpty { bubble("", of: plain, attachments) }
        ForEach(Array(pieces.enumerated()), id: \.offset) { index, piece in
          let first = index == 0 && attachments.isEmpty
          switch piece {
          case .markdown(let words): bubble(words, of: plain, [], asks: first)
          case .card(let card, let source): cardBubble(CardMemory.live(card, source: source, message: message.id), of: plain, asks: first)
          }
        }
      } else {
        bubble(text, of: text, attachments)
      }
      ReactionChips(message: message)
    }
  }

  /// Some of the message's words, held and swiped as the whole message.
  private func bubble(_ words: String, of whole: String, _ attachments: [ChatAttachmentTags.File], asks: Bool = true) -> some View {
    HStack(spacing: 0) {
      BubbleContent(text: words, attachments: attachments, media: ChatMedia.sizes(message), isUser: false, message: message)
        .modifier(BotBubbleShape())
        .modifier(FocusRing(messageId: message.id))
        .modifier(MessageHold(message: message, text: whole, isUser: false, asks: asks) {
          AnyView(BubbleContent(text: words, attachments: attachments, media: ChatMedia.sizes(message), isUser: false, message: message)
            .modifier(BotBubbleShape()))
        })
        .modifier(SwipeToReply(isUser: false) { reply.target = message })
      Spacer(minLength: DuskMetric.botBubbleRoom)
    }
  }

  @ViewBuilder private func cardBubble(_ live: CardLive, of whole: String, asks: Bool) -> some View {
    CardBubble(live: live, look: look, arrives: lands)
      .modifier(FocusRing(messageId: message.id))
      .modifier(MessageHold(message: message, text: whole, isUser: false, asks: asks) { AnyView(CardBubble(live: live, look: look)) })
      .modifier(SwipeToReply(isUser: false) { reply.target = message })
    ChatCardKeys(live: live, look: look)
  }
}

private struct BotBubbleShape: ViewModifier {
  @Environment(\.colorScheme) private var scheme

  func body(content: Content) -> some View {
    content
      .padding(.vertical, DuskMetric.bubblePadV)
      .padding(.horizontal, DuskMetric.bubblePadH)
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
struct UserBubble: View {
  let message: WireMessage
  let look: ChatBotLook
  let sendState: SendState?
  @Environment(DuskSession.self) private var session
  @Environment(ChatReplyState.self) private var reply
  @Environment(ConsentHold.self) private var consent
  @Environment(SendFlight.self) private var flight: SendFlight?
  @Environment(\.colorScheme) private var scheme
  @ScaledMetric(relativeTo: .body) private var emojiSize: CGFloat = 40
  @State private var expanded = false
  @State private var slow = false

  var body: some View {
    let text = ChatAttachmentTags.strip(message.text ?? "")
    let attachments = ChatAttachmentTags.names(message.text ?? "")
    let long = Self.folds(text)
    let emojiOnly = attachments.isEmpty && Self.isEmojiOnly(text)
    let sending = sendState == .sending && slow
    // the outbox sends it again when the live link comes back; the working line says it is waiting
    let waiting = if case .failed(let error) = sendState { error.isTransient && !session.isLive } else { false }
    VStack(alignment: .trailing, spacing: 2) {
      HStack(spacing: 0) {
        Spacer(minLength: DuskMetric.userBubbleRoom)
        Group {
          if emojiOnly {
            Text(text)
              .font(.system(size: emojiSize))
              .lineSpacing(emojiSize * (48 / 40 - 1.19))
          } else {
            BubbleContent(text: text, attachments: attachments, media: ChatMedia.sizes(message), isUser: true, message: message)
              .frame(maxHeight: long && !expanded ? 160 : nil, alignment: .top)
              .mask {
                if long && !expanded {
                  LinearGradient(stops: [.init(color: .black, location: 0.6), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom)
                } else {
                  Rectangle()
                }
              }
              .padding(.vertical, DuskMetric.bubblePadV)
              .padding(.horizontal, DuskMetric.bubblePadH)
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
        .modifier(FocusRing(messageId: message.id))
        .modifier(SendFlightRide(row: ChatTranscript.rowId(message)))
        .modifier(MessageHold(message: message, text: text, isUser: true))
        .modifier(SwipeToReply(isUser: true) { reply.target = message })
      }
      ReactionChips(message: message)
      if long {
        Button {
          withAnimation(.timingCurve(0.25, 0.85, 0.3, 1, duration: 0.308)) { expanded.toggle() }
        } label: {
          Text(expanded ? "Show less" : "Show full message")
            .font(DuskFont.caption)
            .foregroundStyle(DuskColor.inkSecondary)
            .frame(minHeight: 32)
            .contentShape(.rect.inset(by: -(DuskMetric.touch - 32) / 2))
        }
        .buttonStyle(.plain)
        // it comes with its bubble, not ahead of it
        .opacity(flight?.riders.contains(ChatTranscript.rowId(message)) == true ? 0 : 1)
      }
      if sending {
        Text("Sending…")
          .font(DuskFont.geist(12))
          .foregroundStyle(DuskColor.inkSecondary)
          .transition(.opacity)
      }
      if case .failed = sendState, !waiting, let sendId = message.sendId {
        HStack(spacing: 10) {
          Label("Message not sent", systemImage: "exclamationmark.circle")
            .font(DuskFont.geist(13, .medium))
            .foregroundStyle(DuskColor.danger)
          Button {
            consent.run(allowed: AIConsentStore.shared.allows(session)) { Task { await session.chat.retry(sendId: sendId) } }
          } label: {
            Text("Try again")
              .font(DuskFont.geist(13, .medium))
              .foregroundStyle(DuskColor.ink)
              .padding(.horizontal, 12)
              .frame(minHeight: 32)
              .background(DuskColor.ink.opacity(0.06), in: .capsule)
              .contentShape(.rect.inset(by: -(DuskMetric.touch - 32) / 2))
          }
          .buttonStyle(.plain)
        }
        .padding(.top, 4)
      }
    }
    .animation(.easeOut(duration: 0.22), value: waiting)
    .task(id: sendState == .sending) {
      guard sendState == .sending else { slow = false; return }
      try? await Task.sleep(for: ChatMotion.sendingAfter)
      if !Task.isCancelled { slow = true }
    }
  }

  /// A message this long shows folded at 160pt until it is opened.
  static func folds(_ text: String) -> Bool {
    text.count > 600 || text.reduce(0) { $1 == "\n" ? $0 + 1 : $0 } >= 8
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
/// Pictures show as themselves, other files as a named chip.
private struct BubbleContent: View {
  let text: String
  let attachments: [ChatAttachmentTags.File]
  let media: [String: MediaSize]
  let isUser: Bool
  var live = false
  /// The stored message the files belong to; their bytes are read through it.
  var message: WireMessage?
  @Environment(DuskSession.self) private var session

  var body: some View {
    let pictures = attachments.filter(\.isImage)
    let files = attachments.filter { !$0.isImage }
    VStack(alignment: .leading, spacing: 8) {
      if !pictures.isEmpty {
        ChatPictures(pictures: pictures, media: media)
      }
      if !files.isEmpty {
        VStack(alignment: .leading, spacing: 6) {
          ForEach(Array(files.enumerated()), id: \.offset) { _, file in
            if let message, let threadId = session.chat.threadId {
              let attached = message.attachments.first { $0.path == file.path }
              ChatFileChip(file: ChatFile(name: file.name, path: file.path, mime: attached?.mime, bytes: attached?.bytes,
                                          messageId: message.id, threadId: threadId), isUser: isUser)
            } else {
              Label(file.name, systemImage: "doc")
              .font(DuskFont.geist(13, .medium))
              .lineLimit(1)
              .truncationMode(.middle)
              .padding(.horizontal, 10)
              .frame(minHeight: 32)
              .background((isUser ? Color.white : DuskColor.ink).opacity(isUser ? 0.18 : 0.06), in: .rect(cornerRadius: 10, style: .continuous))
            }
          }
        }
        .foregroundStyle(isUser ? DuskColor.onFill : DuskColor.ink)
      }
      if !text.isEmpty {
        if isUser {
          Text(text)
            .font(DuskFont.bubble)
            .lineSpacing(DuskFont.lineSpacing(DuskFont.bubbleLeading, size: DuskFont.bubbleSize))
            .foregroundStyle(DuskColor.onFill)
            .fixedSize(horizontal: false, vertical: true)
        } else {
          MessageMarkdown(text: text, live: live)
        }
      }
    }
    .frame(minWidth: 8)
  }
}

/// The `media` map a message carries: picture basename to its stored size.
enum ChatMedia {
  static func sizes(_ message: WireMessage) -> [String: MediaSize] {
    (try? message.raw["media"]?.decode([String: MediaSize].self)) ?? [:]
  }
}

/// A message's pictures, sized from their stored dimensions before the bytes arrive so nothing shifts. One picture keeps
/// its own shape at its natural size, up to 240 wide and 320 tall, never enlarged; a panorama or a sliver sits letterboxed
/// in a box at least 80 on its short side. Several sit two to a row as squares. Tapping one zooms it out to full screen.
private struct ChatPictures: View {
  let pictures: [ChatAttachmentTags.File]
  let media: [String: MediaSize]
  @State private var opened: ChatAttachmentTags.File?
  @Namespace private var zoom

  var body: some View {
    Group {
      if pictures.count == 1, let picture = pictures.first {
        let box = Self.box(for: media[picture.basename])
        tile(picture, size: box.size, natural: box.natural, fit: box.fit)
      } else {
        LazyVGrid(columns: Array(repeating: GridItem(.fixed(118), spacing: 4), count: 2), alignment: .leading, spacing: 4) {
          ForEach(Array(pictures.enumerated()), id: \.offset) { _, picture in
            tile(picture, size: CGSize(width: 118, height: 118), natural: nil, fit: false)
          }
        }
      }
    }
    .fullScreenCover(item: $opened) { picture in
      ChatPictureViewer(basename: picture.basename, name: picture.name)
        .navigationTransition(.zoom(sourceID: picture.path, in: zoom))
    }
  }

  private func tile(_ picture: ChatAttachmentTags.File, size: CGSize, natural: CGSize?, fit: Bool) -> some View {
    ChatPicture(basename: picture.basename, natural: natural, fit: fit)
      .frame(width: size.width, height: size.height)
      .clipShape(.rect(cornerRadius: 12, style: .continuous))
      .contentShape(.rect(cornerRadius: 12))
      .matchedTransitionSource(id: picture.path, in: zoom)
      .onTapGesture { opened = picture }
      .accessibilityLabel(picture.name)
      .accessibilityHint("Open image full screen")
      .accessibilityAddTraits(.isButton)
  }

  /// The box one picture takes: stored pixels drawn at 2x, capped at 240 by 320, at least 44 square, and at least 80 on
  /// the short side when the shape is extreme. `fit` letterboxes a picture whose box is not its own shape.
  static func box(for size: MediaSize?) -> (size: CGSize, natural: CGSize?, fit: Bool) {
    guard let size, size.w > 0, size.h > 0 else { return (CGSize(width: 240, height: 180), nil, false) }
    let ratio = size.w / size.h
    let natural = CGSize(width: size.w / 2, height: size.h / 2)
    var width = min(240, natural.width)
    var height = width / ratio
    if height > 320 {
      height = 320
      width = height * ratio
    }
    let box = CGSize(width: max(44, max(width, ratio < 0.25 ? 80 : 0)), height: max(44, max(height, ratio > 4 ? 80 : 0)))
    let fit = abs(box.width / box.height - ratio) > 0.01 || width < 44 || height < 44
    return (box, natural, fit)
  }
}

extension ChatAttachmentTags.File: Identifiable {
  var id: String { path }
}

/// One picture's bytes from the place, kept in memory for the launch.
private struct ChatPicture: View {
  let basename: String
  /// The picture's own size in points; a letterboxed picture is never drawn larger.
  var natural: CGSize?
  var fit = false
  @Environment(DuskSession.self) private var session
  @State private var image: UIImage?

  var body: some View {
    ZStack {
      DuskColor.ink.opacity(0.06)
      if let image {
        if fit {
          Image(uiImage: image)
            .resizable()
            .scaledToFit()
            .frame(maxWidth: natural?.width, maxHeight: natural?.height)
            .transition(.opacity)
        } else {
          Image(uiImage: image)
            .resizable()
            .scaledToFill()
            .transition(.opacity)
        }
      }
    }
    .animation(.easeOut(duration: 0.2), value: image != nil)
    .task(id: basename) {
      image = await ChatPictureCache.shared.image(basename, client: session.client)
    }
  }
}

@MainActor
final class ChatPictureCache {
  static let shared = ChatPictureCache()
  private let cache = NSCache<NSString, UIImage>()

  func image(_ basename: String, client: APIClient?) async -> UIImage? {
    if let hit = cache.object(forKey: basename as NSString) { return hit }
    guard let client, let data = try? await client.attachment(basename: basename) else { return nil }
    let decoded = await Task.detached(priority: .userInitiated) { UIImage(data: data)?.preparingForDisplay() }.value
    if let decoded { cache.setObject(decoded, forKey: basename as NSString) }
    return decoded
  }
}

/// A picture on black, filling the screen; pinch to zoom, swipe down or the close key to leave.
private struct ChatPictureViewer: View {
  let basename: String
  let name: String
  @Environment(\.dismiss) private var dismiss
  @Environment(DuskSession.self) private var session
  @State private var image: UIImage?
  @State private var failed = false
  @State private var attempt = 0
  @State private var zoom: CGFloat = 1
  @State private var drag: CGFloat = 0

  var body: some View {
    ZStack(alignment: .topLeading) {
      Color.black.ignoresSafeArea()
        .opacity(1 - min(0.6, abs(drag) / 400))
      if let image {
        Image(uiImage: image)
          .resizable()
          .scaledToFit()
          .scaleEffect(zoom)
          .offset(y: drag)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .gesture(MagnifyGesture()
            .onChanged { zoom = max(1, min(4, $0.magnification)) }
            .onEnded { _ in withAnimation(.spring(duration: 0.3)) { zoom = 1 } })
          .simultaneousGesture(DragGesture()
            .onChanged { if zoom == 1 { drag = $0.translation.height } }
            .onEnded { value in
              if abs(value.translation.height) > 120 || abs(value.predictedEndTranslation.height) > 300 { dismiss() }
              else { withAnimation(.interpolatingSpring(stiffness: 380, damping: 34)) { drag = 0 } }
            })
          .accessibilityLabel(name)
      } else if failed {
        VStack(spacing: 6) {
          Text("Couldn't open this picture")
            .font(DuskFont.title)
          Text("Your bot's computer didn't send it. Check that it's online, then try again.")
            .font(DuskFont.geist(15, relativeTo: .subheadline))
            .foregroundStyle(.white.opacity(0.7))
            .multilineTextAlignment(.center)
          Button {
            failed = false
            attempt += 1
          } label: {
            Text("Try again")
              .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
              .padding(.horizontal, 18)
              .frame(minHeight: DuskMetric.touch)
              .background(.white.opacity(0.14), in: .capsule)
          }
          .buttonStyle(PressStyle())
          .padding(.top, 12)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        ProgressView().tint(.white).frame(maxWidth: .infinity, maxHeight: .infinity)
      }
      Button { dismiss() } label: {
        Image(systemName: "xmark")
          .font(.system(size: 17, weight: .semibold))
          .foregroundStyle(.white)
          .frame(width: DuskMetric.touch, height: DuskMetric.touch)
          .glassEffect(.regular.interactive(), in: .circle)
      }
      .buttonStyle(.plain)
      .padding(.leading, 16)
      .accessibilityLabel("Close")
    }
    .task(id: attempt) {
      image = await ChatPictureCache.shared.image(basename, client: session.client)
      failed = image == nil
    }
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

/// The system context menu with the bubble lifted as its preview (design-spec 2.11). The menu is its own view, so its
/// items are worked out when it opens, not each time the row draws.
private struct MessageHold: ViewModifier {
  let message: WireMessage
  let text: String
  let isUser: Bool
  /// Shows the question before a delete: once per message, on the first of its bubbles.
  var asks = true
  /// A fresh copy of a long bubble to lift instead of the bubble itself, cut to `previewHeight`.
  var preview: (() -> AnyView)?
  @Environment(ChatReplyState.self) private var reply
  @Environment(ChatActions.self) private var actions
  @Environment(DuskSession.self) private var session
  @State private var size = CGSize.zero

  func body(content: Content) -> some View {
    Group {
      if let preview {
        content
          .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
          .contextMenu {
            MessageMenu(message: message, text: text, isUser: isUser)
          } preview: {
            preview()
              .environment(session)
              .environment(actions)
              .environment(reply)
              .frame(width: size.width, height: min(size.height, Self.previewHeight), alignment: .top)
              .clipped()
          }
      } else {
        content.contextMenu { MessageMenu(message: message, text: text, isUser: isUser) }
      }
    }
    // iOS 26 draws a confirmation dialog as a popover pointing at the view it is attached to
    .confirmationDialog("Delete from here down?", isPresented: asks ? truncating : .constant(false), titleVisibility: .visible) {
      Button("Delete", role: .destructive) { actions.truncate(from: message, chat: session.chat) }
    } message: {
      Text("This message and everything after it leave the chat, and the bot won't see them when it next replies.")
    }
    .accessibilityAction(named: "Reply to message") { reply.target = message }
    .accessibilityAction(named: "Copy message") { UIPasteboard.general.string = text }
  }

  private var truncating: Binding<Bool> {
    Binding(get: { actions.truncating?.id == message.id }, set: { if !$0, actions.truncating?.id == message.id { actions.truncating = nil } })
  }

  /// A long reply's lifted copy stops here, so the whole menu fits under it on a phone.
  static let previewHeight: CGFloat = 280
}

private struct MessageMenu: View {
  let message: WireMessage
  let text: String
  let isUser: Bool
  @Environment(ChatReplyState.self) private var reply
  @Environment(ChatActions.self) private var actions
  @Environment(ConsentHold.self) private var consent
  @Environment(DuskSession.self) private var session

  /// Asks "Before you chat" first when this place has no Allow yet: these send words to the AI again.
  private func withConsent(_ action: @escaping () -> Void) {
    let allowed = AIConsentStore.shared.allows(session)
    if allowed { action() } else { TopPresenter.whenSettled { consent.run(allowed: false, action) } }
  }

  var body: some View {
    let link = Self.firstLink(in: text)
    if !isUser, message.kind == "text", !message.id.hasPrefix(ChatStore.localPrefix), !message.id.hasPrefix("live-") {
      let own = session.chat.ownReaction(message)
      ControlGroup {
        ForEach(Reactions.all, id: \.self) { emoji in
          Button {
            actions.react(message, emoji: emoji, chat: session.chat)
          } label: {
            // the menu reads a label's title to VoiceOver and shows only its icon; it drops an accessibilityLabel (iOS 27.2)
            Label { Text(Reactions.label(emoji)) } icon: { Image(uiImage: EmojiImage.make(emoji, chosen: emoji == own)) }
          }
          .accessibilityAddTraits(emoji == own ? .isSelected : [])
        }
      }
      .controlGroupStyle(.palette)
      .menuActionDismissBehavior(.enabled)
    }
    Button("Reply to message", systemImage: "arrowshape.turn.up.left") { reply.target = message }
    Button("Copy message", systemImage: "doc.on.doc") { UIPasteboard.general.string = text }
    if !text.isEmpty {
      Button("Select text", systemImage: "selection.pin.in.out") { TopPresenter.whenSettled { actions.selecting = SelectableText(text: text) } }
      ShareLink(item: text) { Label("Share", systemImage: "square.and.arrow.up") }
    }
    Section {
      if !isUser, !text.isEmpty {
        Button(actions.speakingId == message.id ? "Stop reading" : "Read aloud",
               systemImage: actions.speakingId == message.id ? "stop.circle" : "speaker.wave.2") {
          actions.toggleSpeech(message, text: text, client: session.client, botId: session.chat.botId)
        }
      }
      if session.chat.regenerateSource(for: message) != nil {
        Button("Regenerate response", systemImage: "arrow.clockwise") { withConsent { actions.regenerate(message, chat: session.chat) } }
      }
      if session.chat.canEdit(message) {
        Button("Edit message", systemImage: "pencil") { TopPresenter.whenSettled { actions.editing = message } }
      }
      if message.kind == "text", !message.id.hasPrefix(ChatStore.localPrefix), !message.id.hasPrefix("live-") {
        let pinned = session.chat.pinnedMessageId == message.id
        Button(pinned ? "Unpin message" : "Pin message", systemImage: pinned ? "pin.slash" : "pin") {
          actions.setPinned(pinned ? nil : message.id, chat: session.chat)
        }
      }
      Button("Continue in new chat", systemImage: "arrow.triangle.branch") {
        let botName = session.chat.botId.flatMap { session.home.bot($0)?.name } ?? ""
        withConsent { Task { await actions.continueInNewChat(from: message, chat: session.chat, botName: botName) } }
      }
      if !isUser, !text.isEmpty {
        Button("Report this reply", systemImage: "exclamationmark.bubble") { actions.report(messageId: message.id, text: text) }
      }
    }
    if let link {
      Section {
        Link(destination: link) { Label("Open link", systemImage: "safari") }
        Button("Copy link", systemImage: "link") { UIPasteboard.general.url = link }
        ShareLink(item: link) { Label("Share link", systemImage: "square.and.arrow.up") }
      }
    }
    if session.chat.canTruncate(from: message) {
      Section {
        Button("Delete from here down", systemImage: "trash", role: .destructive) { TopPresenter.whenSettled { actions.truncating = message } }
      }
    }
  }

  static func firstLink(in text: String) -> URL? {
    guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return nil }
    let range = NSRange(text.startIndex..., in: text)
    return detector.firstMatch(in: text, range: range)?.url
  }
}

struct SelectTextSheet: View {
  let text: String
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      ScrollView {
        Text(text)
          .font(DuskFont.bubble)
          .lineSpacing(DuskFont.lineSpacing(DuskFont.bubbleLeading, size: DuskFont.bubbleSize))
          .foregroundStyle(DuskColor.ink)
          .textSelection(.enabled)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(20)
          .readableColumn()
      }
      .background(DuskColor.profilePage.ignoresSafeArea())
      .navigationTitle("Select text")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("Done", systemImage: "checkmark") { dismiss() }
        }
      }
    }
    .presentationDetents([.medium, .large])
    .presentationBackground(DuskColor.profilePage)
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
  @State private var size: CGSize?
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    let arm = isUser ? ChatMotion.replyArmOutgoing : ChatMotion.replyArmIncoming
    let progress = min(1, offset / arm)
    content
      .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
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
      .gesture(HorizontalPan(startsWithin: size) { phase in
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

/// A sideways pan (toward the trailing side, or toward the leading side with `leftward`) that only begins when the
/// finger moves mostly sideways, so vertical scrolling keeps working. Its distance is in reading direction: positive
/// toward the trailing side in either language. With `startsWithin`, only a touch that lands inside that size of the
/// view it is attached to can start it: SwiftUI hands a recognizer touches from a little outside a view's shape.
struct HorizontalPan: UIGestureRecognizerRepresentable {
  enum Phase { case changed(CGFloat), ended }
  var leftward = false
  var startsWithin: CGSize?
  let onChange: (Phase) -> Void

  func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
    Coordinator(leftward: leftward, converter: converter)
  }

  func updateUIGestureRecognizer(_ recognizer: ContentSidewaysPan, context: Context) {
    context.coordinator.region = startsWithin
  }

  func makeUIGestureRecognizer(context: Context) -> ContentSidewaysPan {
    let pan = ContentSidewaysPan()
    pan.delegate = context.coordinator
    pan.maximumNumberOfTouches = 1
    return pan
  }

  func handleUIGestureRecognizerAction(_ recognizer: ContentSidewaysPan, context: Context) {
    switch recognizer.state {
    case .changed: onChange(.changed(Coordinator.reading(recognizer.translation(in: recognizer.view).x, in: recognizer.view)))
    case .ended, .cancelled, .failed: onChange(.ended)
    default: break
    }
  }

  final class Coordinator: NSObject, UIGestureRecognizerDelegate {
    /// A touch that lands this close to the leading edge belongs to the system's swipe back.
    static let backEdge: CGFloat = 28
    let leftward: Bool
    let converter: CoordinateSpaceConverter
    var region: CGSize?

    init(leftward: Bool, converter: CoordinateSpaceConverter) {
      self.leftward = leftward
      self.converter = converter
    }

    func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
      guard let window = touch.window else { return true }
      let x = touch.location(in: window).x
      let fromLeading = window.effectiveUserInterfaceLayoutDirection == .rightToLeft ? window.bounds.width - x : x
      guard fromLeading >= Self.backEdge else { return false }
      guard let region else { return true }
      return CGRect(origin: .zero, size: region).contains(converter.convert(globalPoint: touch.location(in: nil)))
    }

    func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
      guard let pan = recognizer as? UIPanGestureRecognizer, let view = pan.view else { return false }
      let v = pan.velocity(in: view)
      let x = Self.reading(v.x, in: view)
      return (leftward ? x < 0 : x > 0) && abs(v.x) > 2 * abs(v.y)
    }

    static func reading(_ x: CGFloat, in view: UIView?) -> CGFloat {
      view?.effectiveUserInterfaceLayoutDirection == .rightToLeft ? -x : x
    }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
      false
    }
  }
}

// MARK: reactions

/// The reactions under a bubble, one chip per emoji with its count; the person's own is filled, and tapping a chip
/// sets or clears theirs.
private struct ReactionChips: View {
  let message: WireMessage
  @Environment(DuskSession.self) private var session
  @Environment(ChatActions.self) private var actions
  @ScaledMetric(relativeTo: .caption) private var emojiSize: CGFloat = 14

  var body: some View {
    let counts = Self.counts(message)
    if !counts.isEmpty {
      let own = session.chat.ownReaction(message)
      HStack(spacing: 6) {
        ForEach(counts, id: \.emoji) { entry in
          let mine = entry.emoji == own
          Button {
            Haptics.play(.selection)
            actions.react(message, emoji: entry.emoji, chat: session.chat)
          } label: {
            HStack(spacing: 4) {
              Text(entry.emoji).font(.system(size: emojiSize))
              if entry.count > 1 {
                Text("\(entry.count)")
                  .font(DuskFont.geist(12, .medium, relativeTo: .caption))
                  .monospacedDigit()
                  .foregroundStyle(DuskColor.inkSecondary)
              }
            }
            .padding(.horizontal, 8)
            .frame(minHeight: 28)
            .background(DuskColor.ink.opacity(mine ? 0.1 : 0.06), in: .capsule)
            .frame(minHeight: 36)
            .contentShape(.rect.inset(by: -(DuskMetric.touch - 36) / 2))
          }
          .buttonStyle(.plain)
          .accessibilityLabel("\(Reactions.label(entry.emoji)), \(entry.count)")
          .accessibilityValue(mine ? "Yours" : "")
          .accessibilityHint(mine ? "Remove your reaction" : "React with this")
        }
      }
      .padding(.top, -2)
      .transition(.opacity.combined(with: .scale(scale: 0.9, anchor: .top)))
    }
  }

  static func counts(_ message: WireMessage) -> [(emoji: String, count: Int)] {
    var order: [String] = []
    var counts: [String: Int] = [:]
    for entry in message.reactions?.arrayValue ?? [] {
      guard let emoji = entry.objectValue?["emoji"]?.stringValue else { continue }
      if counts[emoji] == nil { order.append(emoji) }
      counts[emoji, default: 0] += 1
    }
    return order.map { ($0, counts[$0] ?? 0) }
  }
}

extension Reactions {
  static func label(_ emoji: String) -> String {
    switch emoji {
    case "👍": "Thumbs up: yes, go ahead"
    case "👎": "Thumbs down: no, not that"
    case "❤️": "Heart"
    case "😂": "Laughing"
    case "🎉": "Celebrate"
    case "👀": "Eyes"
    default: emoji
    }
  }
}

/// An emoji drawn as an image, for menu palettes that only show images.
enum EmojiImage {
  @MainActor private static var cache: [String: UIImage] = [:]

  /// The person's own reaction sits on a soft grey disc.
  @MainActor
  static func make(_ emoji: String, chosen: Bool = false) -> UIImage {
    let key = "\(emoji)|\(chosen)"
    if let hit = cache[key] { return hit }
    let font = UIFont.systemFont(ofSize: 26)
    let text = emoji as NSString
    let glyph = text.size(withAttributes: [.font: font])
    let side = max(glyph.width, glyph.height) + 10
    let image = UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { _ in
      if chosen {
        UIColor.label.withAlphaComponent(0.12).setFill()
        UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: side, height: side)).fill()
      }
      text.draw(at: CGPoint(x: (side - glyph.width) / 2, y: (side - glyph.height) / 2), withAttributes: [.font: font])
    }
    .withRenderingMode(.alwaysOriginal)
    cache[key] = image
    return image
  }
}
