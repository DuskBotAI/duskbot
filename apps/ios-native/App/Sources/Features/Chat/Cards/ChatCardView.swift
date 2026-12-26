import DuskKit
import SwiftUI

/// The card's own bubble (docs/chat-cards.md): full width, led by the thing its template is about. The buttons under it
/// are `CardKeys`, on the person's side.
struct CardBubble: View {
  let live: CardLive
  let look: ChatBotLook
  /// The reply landed while the chat was open: its parts come in one after another and its bars grow.
  var arrives = false

  var body: some View {
    let parts = CardPart.layOut(live)
    let slim = live.card.template == .choices
    if !parts.isEmpty {
      HStack(spacing: 0) {
        VStack(alignment: .leading, spacing: 14) {
          ForEach(Array(parts.enumerated()), id: \.offset) { index, part in
            CardPartView(part: part, live: live, color: look.cardMark, words: look.cardWords, arrives: arrives)
              .padding(.top, index > 0 && part.isTitle ? 4 : 0)
              .modifier(CardArrival(index: index, active: arrives))
          }
        }
        .frame(maxWidth: slim ? nil : .infinity, alignment: .leading)
        .padding(.horizontal, DuskMetric.bubblePadH)
        .padding(.top, 11)
        .padding(.bottom, slim ? 11 : 13)
        .background(DuskColor.botBubble, in: .rect(cornerRadius: DuskMetric.bubbleRadius, style: .continuous))
        .contentShape(.contextMenuPreview, .rect(cornerRadius: DuskMetric.bubbleRadius, style: .continuous))
        .environment(\.layoutDirection, live.direction)
        .accessibilityElement(children: .contain)
        if slim { Spacer(minLength: DuskMetric.botBubbleRoom) }
      }
      .font(DuskFont.bubble)
      .foregroundStyle(DuskColor.ink)
    }
  }
}

/// What the person could say back, waiting on their side of the chat. A press says the words as their next message.
struct CardKeys: View {
  let live: CardLive
  let look: ChatBotLook
  /// Says the words, then calls back once they went (true) or were held back (false).
  let send: (String, @escaping (Bool) -> Void) -> Void

  /// One press rests this long, so an eager thumb says it once.
  private static let rest: Duration = .milliseconds(1600)

  var body: some View {
    let keys = live.card.items.compactMap { if case .button(let text) = $0 { text } else { nil } }
    if !keys.isEmpty {
      CardFlow(spacing: 6) {
        ForEach(Array(keys.enumerated()), id: \.offset) { index, text in
          let sent = live.resting.contains(index)
          Button { say(text, index) } label: {
            Text(text)
              .font(DuskFont.geist(DuskFont.bubbleSize, .medium))
              .multilineTextAlignment(.leading)
              .fixedSize(horizontal: false, vertical: true)
              .foregroundStyle(sent ? look.cardOnMark : look.cardWords)
              .padding(.horizontal, 16)
              .padding(.vertical, 10)
              .frame(minHeight: DuskMetric.touch)
              .background(look.cardMark.opacity(sent ? 1 : 0.24), in: .rect(cornerRadius: DuskMetric.touch / 2, style: .continuous))
              .contentShape(.rect)
              .animation(.easeOut(duration: 0.15), value: sent)
          }
          .buttonStyle(PressStyle())
          .accessibilityHint("Sends this as your message")
        }
      }
      .frame(maxWidth: .infinity)
      .padding(.top, 2)
    }
  }

  private func say(_ text: String, _ index: Int) {
    guard live.press(index) else { return }
    Haptics.play(.light)
    send(text) { went in
      guard went else { return live.rested(index) }
      Task {
        try? await Task.sleep(for: Self.rest)
        live.rested(index)
      }
    }
  }
}

/// A card's buttons in a bot's own chat: the words go out as a typed message does, after "Before you chat" when this
/// place has no Allow yet.
struct ChatCardKeys: View {
  let live: CardLive
  let look: ChatBotLook
  @Environment(DuskSession.self) private var session
  @Environment(ConsentHold.self) private var consent

  var body: some View {
    CardKeys(live: live, look: look) { text, went in
      let chat = session.chat, thread = chat.threadId
      consent.run(allowed: AIConsentStore.shared.allows(session)) {
        // the answer to the question may come after the person moved on to another chat
        guard chat.threadId == thread, thread != nil else { return went(false) }
        went(true)
        Task { await chat.send(text, followUp: chat.isWorking ? .queue : nil) }
      } declined: {
        went(false)
      }
    }
  }
}

/// A room's reply that holds a card: the words around it in the room's own bubble, the card, and its buttons, whose
/// words go to the room.
struct RoomCardReply<Bubble: View, Menu: View>: View {
  let message: WireMessage
  let pieces: [CardReply.Piece]
  let look: ChatBotLook
  let say: (String, @escaping (Bool) -> Void) -> Void
  @ViewBuilder let bubble: (String) -> Bubble
  @ViewBuilder let menu: () -> Menu

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      ForEach(Array(pieces.enumerated()), id: \.offset) { _, piece in
        switch piece {
        case .markdown(let words): bubble(words)
        case .card(let card, let source):
          let live = CardMemory.live(card, source: source, message: message.id)
          CardBubble(live: live, look: look).contextMenu { if !live.touched { menu() } }
          CardKeys(live: live, look: look, send: say)
        }
      }
    }
  }
}

extension ChatBotLook {
  private var isNeutral: Bool { color == "silver" || color == "chrome" }

  /// The bot's colour as a card's marks and bars wear it; a grey bot's are ink, which shows on a dark card where its
  /// bubble's grey would not.
  var cardMark: Color { isNeutral ? DuskColor.ink : fill }
  var cardOnMark: Color { isNeutral ? DuskColor.app : DuskColor.onFill }

  /// The bot's colour as words that read on its own tint, at 4.5 to 1 (cardHue in src/components/card/card-host.tsx).
  var cardWords: Color {
    switch color {
    case "green", "emerald": DuskColor.dynamic(0x095E37, 0x03C06D)
    case "blue": DuskColor.dynamic(0x0542BB, 0x709FFB)
    case "red": DuskColor.dynamic(0x9B0D11, 0xF47C7F)
    case "orange", "tangerine": DuskColor.dynamic(0x823F00, 0xFF8713)
    case "purple", "violet": DuskColor.dynamic(0x5912D5, 0xB28CF5)
    case "cyan", "sky": DuskColor.dynamic(0x005680, 0x09B1FF)
    case "pink": DuskColor.dynamic(0x940A53, 0xF572B7)
    case "yellow", "sun": DuskColor.dynamic(0x6C4E00, 0xDA9E00)
    case "teal", "mint": DuskColor.dynamic(0x005D44, 0x00BE89)
    case "coral": DuskColor.dynamic(0xA11407, 0xF6877C)
    case "brown": DuskColor.dynamic(0x6F441F, 0xD2955F)
    default: DuskColor.ink
    }
  }
}

/// A new card's parts rise 8pt into place, 40ms apart; with Reduce Motion the row's own fade is all there is.
private struct CardArrival: ViewModifier {
  let index: Int
  let active: Bool
  @State private var shown = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    let waits = active && !shown && !reduceMotion
    content
      .opacity(waits ? 0 : 1)
      .offset(y: waits ? 8 : 0)
      .onAppear {
        guard active, !shown else { return }
        withAnimation(DuskMotion.outB(0.3).delay(Double(min(index, 6)) * 0.04)) { shown = true }
      }
  }
}

/// Lays its views from the trailing side, wrapping to more lines as they need.
struct CardFlow: Layout {
  var spacing: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width ?? .infinity
    let rows = rows(width, subviews)
    let height = rows.map(\.height).reduce(0, +) + spacing * CGFloat(max(0, rows.count - 1))
    return CGSize(width: width.isFinite ? width : rows.map(\.width).max() ?? 0, height: height)
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    var y = bounds.minY
    for row in rows(bounds.width, subviews) {
      var x = bounds.maxX - row.width
      for (index, size) in row.items {
        subviews[index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
        x += size.width + spacing
      }
      y += row.height + spacing
    }
  }

  private struct Row {
    var items: [(Int, CGSize)] = []
    var width: CGFloat = 0
    var height: CGFloat = 0
  }

  private func rows(_ width: CGFloat, _ subviews: Subviews) -> [Row] {
    var rows = [Row()]
    for index in subviews.indices {
      let size = subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil))
      if let last = rows.last, !last.items.isEmpty, last.width + spacing + size.width > width { rows.append(Row()) }
      let gap = rows[rows.count - 1].items.isEmpty ? 0 : spacing
      rows[rows.count - 1].items.append((index, size))
      rows[rows.count - 1].width += gap + size.width
      rows[rows.count - 1].height = max(rows[rows.count - 1].height, size.height)
    }
    return rows
  }
}
