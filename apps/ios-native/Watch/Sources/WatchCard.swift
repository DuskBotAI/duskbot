import DuskKit
import SwiftUI

/// A reply that holds a card, on the wrist: the words around it, the card to read, and its buttons to tap. Sliders and
/// steps are read here and moved on the phone.
struct WatchCardReply: View {
  let pieces: [CardReply.Piece]
  let fill: Color
  /// The reply on the talk screen is set larger than a bubble in the chat.
  var large = false

  /// The pieces of the message whose words are on screen, when it holds a card.
  static func pieces(saying text: String, in messages: [WireMessage]) -> [CardReply.Piece]? {
    messages.last { $0.isBot && $0.text == text }.flatMap(CardReply.pieces(of:))
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      ForEach(Array(pieces.enumerated()), id: \.offset) { _, piece in
        switch piece {
        case .markdown(let words):
          let said = Text(WatchTalkView.markdown(words.trimmingCharacters(in: .whitespacesAndNewlines)))
            .hiddenWhenDimmed()
            .foregroundStyle(WatchColor.ink)
          if large {
            said.font(.body.weight(.medium))
          } else {
            said.font(.footnote)
              .padding(.horizontal, 10)
              .padding(.vertical, 7)
              .background(WatchColor.card, in: .rect(cornerRadius: 14, style: .continuous))
              .padding(.trailing, 18)
          }
        case .card(let card, _):
          WatchCard(card: card, fill: fill)
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

private struct WatchCard: View {
  let card: ChatCard
  let fill: Color
  @Environment(WatchTalk.self) private var talk
  /// The button just pressed: one press is one message.
  @State private var sent: Int?

  /// The bot's colour, or ink for a grey bot, whose own grey is lost on the card.
  private var mark: Color { fill == WatchColor.identity(nil) ? WatchColor.ink : fill }

  var body: some View {
    let values = card.values()
    let answer = card.items.lazy.reversed().compactMap { if case .result(let one) = $0, !one.working { one } else { nil } }.first
    let shown = card.items.filter { item in
      switch item {
      case .button: false
      case .result(let one): !one.working && one != answer
      default: true
      }
    }
    let keys = card.items.compactMap { if case .button(let text) = $0 { text } else { nil } }
    let titled = if case .title = shown.first { true } else { false }
    if !shown.isEmpty || answer != nil {
      VStack(alignment: .leading, spacing: 7) {
        if titled { line(shown[0]) }
        if let answer { figure(answer.label, answer.shown(values)) }
        ForEach(Array(shown.enumerated()).dropFirst(titled ? 1 : 0), id: \.offset) { _, item in
          if case .result(let one) = item { pair(one.label, one.shown(values)) } else { line(item) }
        }
      }
      .font(.footnote)
      .foregroundStyle(WatchColor.ink)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 10)
      .padding(.vertical, 9)
      .background(WatchColor.card, in: .rect(cornerRadius: 14, style: .continuous))
      .hiddenWhenDimmed()
    }
    ForEach(Array(keys.enumerated()), id: \.offset) { index, text in
      Button { say(text, index) } label: {
        Text(text).font(.footnote).multilineTextAlignment(.center).frame(maxWidth: .infinity)
      }
      .buttonStyle(.glass)
      .tint(mark)
      .disabled(sent != nil)
    }
  }

  private func say(_ text: String, _ index: Int) {
    guard sent == nil else { return }
    sent = index
    Haptic.play(.click)
    Task { await talk.send(text) }
    Task {
      try? await Task.sleep(for: .milliseconds(1600))
      sent = nil
    }
  }

  @ViewBuilder private func line(_ item: ChatCard.Item) -> some View {
    switch item {
    case .title(let text), .section(let text):
      Text(text).font(.footnote.weight(.semibold)).accessibilityAddTraits(.isHeader)
    case .text(let text):
      Text(WatchTalkView.markdown(text))
    case .fact(let label, let value):
      if card.template == .stat { figure(label, value) } else { pair(label, value) }
    case .slider(let slider):
      pair(slider.label, slider.shown(slider.start))
    case .progress(let label, let value, let ratio):
      VStack(alignment: .leading, spacing: 4) {
        pair(label, value)
        GeometryReader { space in
          Capsule().fill(WatchColor.ink.opacity(0.16))
          Capsule().fill(mark).frame(width: max(5, space.size.width * ratio))
        }
        .frame(height: 5)
        .accessibilityHidden(true)
      }
    case .step(let text, let done):
      HStack(alignment: .firstTextBaseline, spacing: 6) {
        Image(systemName: done ? "checkmark.circle.fill" : "circle").foregroundStyle(done ? mark : WatchColor.inkTertiary)
        Text(WatchTalkView.markdown(text)).foregroundStyle(done ? WatchColor.inkSecondary : WatchColor.ink)
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(ChatCard.plainWords(text))
      .accessibilityValue(done ? "Done" : "Not done")
    case .event(let when, let text):
      VStack(alignment: .leading, spacing: 0) {
        Text(when).font(.caption2.weight(.medium)).foregroundStyle(WatchColor.inkSecondary)
        Text(WatchTalkView.markdown(text))
      }
      .accessibilityElement(children: .combine)
    case .day(let day):
      pair(day.label, ChatCard.plainWords(day.value))
    case .score(let label, let home, let away):
      VStack(alignment: .leading, spacing: 2) {
        if !label.isEmpty { Text(label).font(.caption2).foregroundStyle(WatchColor.inkSecondary) }
        ForEach([home, away], id: \.name) { side in
          HStack {
            Text(side.name).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 6)
            Text("\(side.score)").font(.title3.weight(.medium)).monospacedDigit()
          }
          .font(.body.weight(.medium))
          .foregroundStyle(side.score < max(home.score, away.score) ? WatchColor.inkSecondary : WatchColor.ink)
          .accessibilityElement(children: .combine)
        }
      }
    case .chart(let label, let points):
      chart(label, points)
    case .table(let rows, let head):
      table(rows, head)
    case .button, .result:
      EmptyView()
    }
  }

  private func figure(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(ChatCard.plainWords(value)).font(.title2.weight(.medium)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
      Text(label).font(.caption2).foregroundStyle(WatchColor.inkSecondary)
    }
    .accessibilityElement(children: .combine)
  }

  /// The value beside its label while both fit, under it when not.
  private func pair(_ label: String, _ value: String) -> some View {
    let name = Text(label).foregroundStyle(WatchColor.inkSecondary), said = Text(WatchTalkView.markdown(value)).monospacedDigit()
    return ViewThatFits(in: .horizontal) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        name.lineLimit(1)
        Spacer(minLength: 0)
        said.lineLimit(1)
      }
      VStack(alignment: .leading, spacing: 0) {
        name.font(.caption2)
        said
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .accessibilityElement(children: .combine)
  }

  private func chart(_ label: String, _ points: [ChatCard.Point]) -> some View {
    let top = points.max { $0.value < $1.value }
    let low = min(0, points.map(\.value).min() ?? 0), high = max(0, top?.value ?? 0)
    let words = points.map { "\($0.label) \($0.text)".trimmingCharacters(in: .whitespaces) }.joined(separator: ", ")
    let best = top.map { "\($0.label) \($0.text)".trimmingCharacters(in: .whitespaces) } ?? ""
    return VStack(alignment: .leading, spacing: 4) {
      pair(label.isEmpty ? "Highest" : label, best)
      HStack(alignment: .bottom, spacing: points.count > 12 ? 1 : 3) {
        ForEach(Array(points.enumerated()), id: \.offset) { _, point in
          RoundedRectangle(cornerRadius: 2, style: .continuous)
            .fill(mark.opacity(point.value == top?.value ? 1 : 0.4))
            .frame(height: max(2, high > low ? 44 * (point.value - low) / (high - low) : 2))
            .frame(maxWidth: .infinity)
        }
      }
      .frame(height: 44, alignment: .bottom)
      .environment(\.layoutDirection, .leftToRight)
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(label.isEmpty ? "Chart" : label). Highest \(best). \(words)")
  }

  private func table(_ rows: [[String]], _ head: Bool) -> some View {
    let titles = head ? rows[0].map(ChatCard.plainWords) : []
    return VStack(alignment: .leading, spacing: 8) {
      ForEach(Array(rows.enumerated()).dropFirst(head ? 1 : 0), id: \.offset) { _, row in
        if row.count == 2 {
          pair(ChatCard.plainWords(row[0]), row[1])
        } else {
          VStack(alignment: .leading, spacing: 1) {
            Text(ChatCard.plainWords(row[0])).font(.footnote.weight(.semibold))
            ForEach(1..<row.count, id: \.self) { column in
              if head { pair(titles[column], row[column]) } else { Text(WatchTalkView.markdown(row[column])) }
            }
          }
        }
      }
    }
  }
}
