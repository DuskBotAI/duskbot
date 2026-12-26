import DuskKit
import SwiftUI

/// One thing a card draws: its title, its answer, or a run of lines that belong together.
enum CardPart {
  struct Pair {
    var label: String
    var fact: String?
    var result: ChatCard.Result?

    func words(_ live: CardLive) -> String { fact ?? result?.shown(live.values) ?? "" }
  }

  case title(String)
  case answer(ChatCard.Result)
  case done
  case words(String)
  case steps([String], from: Int)
  case plan([(when: String, text: String)])
  case days([ChatCard.Day])
  case score(label: String, ChatCard.Side, ChatCard.Side)
  case chart(label: String, [ChatCard.Point])
  case table([[String]], head: Bool)
  case slider(ChatCard.Slider)
  case progress(label: String, value: String, ratio: Double, alone: Bool)
  case figures([Pair], lead: Bool)
  case pairs([Pair])

  var isTitle: Bool { if case .title = self { true } else { false } }

  /// The card's items as the parts it draws, in the order written; only a calculator's answer moves, to the top.
  static func layOut(_ live: CardLive) -> [CardPart] {
    let card = live.card
    var parts: [CardPart] = []
    var items = card.items
    if case .title(let title) = items.first {
      items.removeFirst()
      // "A vs B" over columns headed A and B says it twice
      let heads = items.lazy.compactMap { if case .table(let rows, true) = $0, rows[0].count == 3 { Array(rows[0].dropFirst()) } else { nil } }.first
      if heads == nil || heads != ChatCard.rivals(title) { parts.append(.title(title)) }
    }
    if let answer = live.answer { parts.append(.answer(answer)) }
    if card.template == .checklist, live.steps.count > 1 { parts.append(.done) }
    let bars = items.filter { if case .progress = $0 { true } else { false } }
    let alone = card.template == .progress && bars.count == 1
    if alone { items = bars + items.filter { !bars.contains($0) } }

    var step = 0
    var steps: [String] = [], events: [(when: String, text: String)] = [], days: [ChatCard.Day] = [], pairs: [Pair] = []
    func flush() {
      if !steps.isEmpty { parts.append(.steps(steps, from: step - steps.count)) }
      if !events.isEmpty { parts.append(.plan(events)) }
      if !days.isEmpty { parts.append(.days(days)) }
      if !pairs.isEmpty {
        let large = [.stat, .chart, .summary].contains(card.template) && pairs.count <= 4 && pairs.allSatisfy { ChatCard.isFigure($0.words(live)) }
        parts.append(large ? .figures(pairs, lead: card.template == .stat && pairs.count == 1) : .pairs(pairs))
      }
      steps = []; events = []; days = []; pairs = []
    }
    for item in items {
      switch item {
      case .step(let text, _):
        if steps.isEmpty { flush() }
        steps.append(text)
        step += 1
      case .event(let when, let text):
        if events.isEmpty { flush() }
        events.append((when, text))
      case .day(let day):
        if days.isEmpty { flush() }
        days.append(day)
      case .fact(let label, let value):
        if pairs.isEmpty { flush() }
        pairs.append(Pair(label: label, fact: value))
      case .result(let result):
        if result.working || result == live.answer { continue }
        if pairs.isEmpty { flush() }
        pairs.append(Pair(label: result.label, result: result))
      case .button: continue
      case .title(let text), .section(let text): flush(); parts.append(.title(text))
      case .text(let text): flush(); parts.append(.words(text))
      case .score(let label, let home, let away): flush(); parts.append(.score(label: label, home, away))
      case .chart(let label, let points): flush(); parts.append(.chart(label: label, points))
      case .table(let rows, let head): flush(); parts.append(.table(rows, head: head))
      case .slider(let slider): flush(); parts.append(.slider(slider))
      case .progress(let label, let value, let ratio): flush(); parts.append(.progress(label: label, value: value, ratio: ratio, alone: alone))
      }
    }
    flush()
    return parts
  }
}

struct CardPartView: View {
  let part: CardPart
  let live: CardLive
  let color: Color
  let words: Color
  var arrives = false

  var body: some View {
    switch part {
    case .title(let text):
      Text(text)
        .font(DuskFont.geist(DuskFont.bubbleSize, .semibold))
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityAddTraits(.isHeader)
    case .answer(let result):
      CardFigure(label: result.label, value: result.shown(live.values))
    case .done:
      CardStepsDone(live: live, color: color)
    case .words(let text):
      CardWords(text: text)
    case .steps(let steps, let from):
      VStack(alignment: .leading, spacing: 0) {
        ForEach(Array(steps.enumerated()), id: \.offset) { index, text in
          CardStep(text: text, done: live.isTicked(from + index), color: color) { live.tick(from + index) }
        }
      }
      .padding(.vertical, -8)
    case .plan(let events):
      CardPlan(events: events, color: color, words: words)
    case .days(let days):
      CardDays(days: days, color: color)
    case .score(let label, let home, let away):
      CardScore(label: label, sides: [home, away])
    case .chart(let label, let points):
      CardChart(label: label, points: points, color: color, grows: arrives)
    case .table(let rows, let head):
      CardTable(rows: rows, head: head)
    case .slider(let slider):
      CardSlider(slider: slider, live: live, color: color)
    case .progress(let label, let value, let ratio, let alone):
      VStack(alignment: .leading, spacing: alone ? 12 : 8) {
        if alone { CardFigure(label: label, value: value) } else { CardRow(label: label, value: value) }
        CardGauge(ratio: ratio, color: color, tall: alone)
      }
      .accessibilityElement(children: .combine)
    case .figures(let pairs, let lead):
      if lead, let pair = pairs.first {
        CardFigure(label: pair.label, value: pair.words(live))
      } else {
        CardFigures(pairs: pairs.map { ($0.label, $0.words(live)) })
      }
    case .pairs(let pairs):
      VStack(alignment: .leading, spacing: 11) {
        ForEach(Array(pairs.enumerated()), id: \.offset) { _, pair in
          CardRow(label: pair.label, value: pair.words(live), marked: pair.fact != nil, moves: pair.result != nil)
        }
      }
    }
  }
}

/// A model's words: its Markdown drawn as the chat draws it, one plain line as plain text.
struct CardWords: View {
  let text: String

  var body: some View {
    if text.contains("\n") { MessageMarkdown(text: text) } else { InlineParagraph(source: text) }
  }
}

/// A label with its value on the far side while both fit on one line, and under it when they do not.
struct CardRow: View {
  let label: String
  let value: String
  /// The value is a model's own words, with any Markdown in them.
  var marked = false
  /// The value changes under the finger: it never moves to another line for it.
  var moves = false
  /// The widest things the value may say; their room is kept so nothing shifts as it changes.
  var reserve: [String] = []
  var strong = false
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    Group {
      if moves || !reserve.isEmpty, !size.isAccessibilitySize {
        beside
      } else {
        ViewThatFits(in: .horizontal) {
          beside
          stacked
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: marked && value.contains("](") ? .contain : .combine)
  }

  private var beside: some View {
    HStack(alignment: .firstTextBaseline, spacing: 16) {
      Text(label)
        .font(strong ? DuskFont.geist(DuskFont.bubbleSize, .semibold) : DuskFont.bubble)
        .foregroundStyle(strong ? DuskColor.ink : DuskColor.inkSecondary)
        .lineLimit(1)
      Spacer(minLength: 0)
      said.lineLimit(1).minimumScaleFactor(moves ? 0.7 : 1)
    }
  }

  private var stacked: some View {
    VStack(alignment: .leading, spacing: 1) {
      Text(label)
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkSecondary)
      said
    }
    .fixedSize(horizontal: false, vertical: true)
  }

  private var said: some View {
    ZStack(alignment: .trailing) {
      ForEach(reserve, id: \.self) { Text($0).hidden() }
      (marked ? Text(InlineParagraph.styled(value)) : Text(value))
    }
    .font(strong ? DuskFont.geist(DuskFont.bubbleSize, .semibold) : DuskFont.bubble)
    .monospacedDigit()
    .tint(DuskColor.accentText)
  }
}

/// A number set large, its unit smaller beside it and what it is under it.
struct CardFigure: View {
  let label: String
  let value: String
  var grid = false
  @ScaledMetric(relativeTo: .title) private var lead: CGFloat = 42
  @ScaledMetric(relativeTo: .title2) private var small: CGFloat = 25

  var body: some View {
    // the chat's own largest text would leave no room for the number's end
    let size = grid ? min(small, 44) : min(lead, 64)
    VStack(alignment: .leading, spacing: grid ? 0 : 1) {
      number(size)
        .lineLimit(1)
        .minimumScaleFactor(0.4)
      Text(label)
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkSecondary)
        .fixedSize(horizontal: false, vertical: true)
    }
    .padding(.top, grid ? 0 : -3)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label)
    .accessibilityValue(ChatCard.plainWords(value))
  }

  private func number(_ size: CGFloat) -> Text {
    let plain = ChatCard.plainWords(value)
    let font = { (size: CGFloat) in Font.custom(DuskFont.face("Geist", .medium), fixedSize: size) }
    guard let unit = plain.firstMatch(of: /^(.*\d[.,:\/\d]*)(\s+[^\s\d][^\d]*)$/) else {
      return Text(plain.isEmpty ? value : plain).font(font(size)).tracking(-0.03 * size).monospacedDigit()
    }
    let digits = Text(String(unit.1)).font(font(size)).tracking(-0.03 * size).monospacedDigit()
    let end = Text(" " + unit.2.trimmingCharacters(in: .whitespaces)).font(font(size * 0.6)).tracking(-0.01 * size)
    return Text("\(digits)\(end)")
  }
}

/// Two to four large numbers, two to a line while they fit.
struct CardFigures: View {
  let pairs: [(label: String, value: String)]
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let columns = size.isAccessibilitySize ? 1 : 2
    VStack(alignment: .leading, spacing: 12) {
      ForEach(Array(stride(from: 0, to: pairs.count, by: columns)), id: \.self) { start in
        HStack(alignment: .top, spacing: 16) {
          ForEach(start..<min(start + columns, pairs.count), id: \.self) { index in
            CardFigure(label: pairs[index].label, value: pairs[index].value, grid: true)
              .frame(maxWidth: .infinity, alignment: .leading)
          }
        }
      }
    }
  }
}

/// A step the person can tick.
private struct CardStep: View {
  let text: String
  let done: Bool
  let color: Color
  let tick: () -> Void
  @ScaledMetric(relativeTo: .body) private var box: CGFloat = 22
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    // a step with a link in it keeps the link: only its circle ticks
    let linked = text.contains("](") || text.contains("://")
    Group {
      if linked {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
          Button(action: tick) { circle.padding(.trailing, 12).contentShape(.rect) }
            .accessibilityLabel(ChatCard.plainWords(text))
          words
        }
      } else {
        Button(action: tick) {
          HStack(alignment: .firstTextBaseline, spacing: 12) {
            circle
            words
          }
          .contentShape(.rect)
        }
      }
    }
    .buttonStyle(CardStepPress())
    .accessibilityAddTraits(.isToggle)
    .accessibilityValue(done ? "Done" : "Not done")
  }

  private var circle: some View {
    let side = min(box, 34)
    return ZStack {
      Circle().fill(DuskColor.ink.opacity(0.14))
      Circle().fill(color)
        .overlay { Image(systemName: "checkmark").font(.system(size: side * 0.5, weight: .bold)).foregroundStyle(color == DuskColor.ink ? DuskColor.app : DuskColor.onFill) }
        .scaleEffect(done || reduceMotion ? 1 : 0.4)
        .opacity(done ? 1 : 0)
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
    .animation(reduceMotion ? .easeOut(duration: 0.16) : done ? .spring(response: 0.3, dampingFraction: 0.62) : DuskMotion.outB(0.15), value: done)
    .alignmentGuide(.firstTextBaseline) { [box] in $0[VerticalAlignment.center] + box * 0.23 }
  }

  private var words: some View {
    InlineParagraph(source: text)
      .multilineTextAlignment(.leading)
      .opacity(done ? 0.56 : 1)
      .animation(.easeOut(duration: 0.2), value: done)
      .padding(.vertical, 12)
      .frame(maxWidth: .infinity, minHeight: DuskMetric.touch, alignment: .leading)
  }
}

/// Only the circle sinks under the finger; the words stay still to be read.
private struct CardStepPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .opacity(configuration.isPressed ? 0.7 : 1)
      .animation(configuration.isPressed ? DuskMotion.pressIn : DuskMotion.pressRelease, value: configuration.isPressed)
  }
}

/// How far the steps are; when the last one is ticked the marks rise in a wave.
private struct CardStepsDone: View {
  let live: CardLive
  let color: Color
  @State private var waves = 0

  var body: some View {
    let done = live.done, all = live.steps.count
    HStack(alignment: .center, spacing: 14) {
      CardGauge(ratio: Double(done) / Double(max(1, all)), color: color, waves: waves)
      Text("\(done)/\(all)")
        .font(DuskFont.caption)
        .monospacedDigit()
        .foregroundStyle(DuskColor.inkSecondary)
        .fixedSize()
    }
    .onChange(of: done) { _, now in if now == all { waves += 1 } }
    .accessibilityElement()
    .accessibilityLabel("\(done) of \(all) done")
  }
}

/// A plan: stops down one line, or numbered steps.
private struct CardPlan: View {
  let events: [(when: String, text: String)]
  let color: Color
  let words: Color
  @ScaledMetric(relativeTo: .body) private var disc: CGFloat = 25
  /// The size of the words a stop stands beside.
  @ScaledMetric(relativeTo: .footnote) private var line: CGFloat = 13

  var body: some View {
    let counted = events.allSatisfy { !$0.when.isEmpty && $0.when.allSatisfy(\.isNumber) }
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(events.enumerated()), id: \.offset) { index, event in
        let last = index == events.count - 1
        HStack(alignment: .top, spacing: counted ? 12 : 14) {
          if counted {
            Text(event.when)
              .font(DuskFont.geist(13, .semibold, relativeTo: .body))
              .monospacedDigit()
              .foregroundStyle(words)
              .frame(minWidth: disc, minHeight: disc)
              .background(color.opacity(0.24), in: .circle)
              .padding(.top, -2)
          } else {
            VStack(spacing: 4) {
              Circle().fill(color).frame(width: 9, height: 9).padding(.top, max(0, line * 0.6 - 4.5))
              if !last { Capsule().fill(DuskColor.ink.opacity(0.14)).frame(width: 2).padding(.bottom, -2) }
            }
            .accessibilityHidden(true)
          }
          VStack(alignment: .leading, spacing: 1) {
            if !counted {
              Text(event.when)
                .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
                .foregroundStyle(words)
            }
            InlineParagraph(source: event.text)
          }
          .padding(.bottom, last ? 0 : 13)
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
      }
    }
  }
}

/// A forecast: every day's range stands on one scale, so a warm day is further along.
private struct CardDays: View {
  let days: [ChatCard.Day]
  let color: Color
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let low = days.map { $0.low ?? $0.high }.min() ?? 0, high = days.map(\.high).max() ?? 0
    let ranged = days.contains { $0.low != nil }
    Group {
      if size >= .xxxLarge {
        VStack(alignment: .leading, spacing: 11) {
          ForEach(Array(days.enumerated()), id: \.offset) { _, day in
            VStack(alignment: .leading, spacing: 1) {
              CardRow(label: day.label, value: "\(day.low.map { "\(Self.degrees($0))° – " } ?? "")\(Self.degrees(day.high))\(day.unit)")
              if !day.text.isEmpty { Text(day.text).font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary) }
            }
          }
        }
      } else {
        Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 12) {
          ForEach(Array(days.enumerated()), id: \.offset) { _, day in
            GridRow {
              Text(day.label).fixedSize()
              Text(day.text)
                .font(DuskFont.caption)
                .foregroundStyle(DuskColor.inkSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
              if ranged {
                Text(day.low.map { "\(Self.degrees($0))°" } ?? "")
                  .foregroundStyle(DuskColor.inkSecondary)
                  .fixedSize()
                  .gridColumnAlignment(.trailing)
              }
              bar(day, low: low, high: high)
              Text("\(Self.degrees(day.high))\(day.unit)").fixedSize().gridColumnAlignment(.trailing)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(day.label)
            .accessibilityValue(ChatCard.plainWords(day.value))
          }
        }
      }
    }
    .monospacedDigit()
  }

  private func bar(_ day: ChatCard.Day, low: Double, high: Double) -> some View {
    let place = { (value: Double) in high > low ? (value - low) / (high - low) : 0.5 }
    let from = place(day.low ?? day.high), to = place(day.high)
    return Capsule().fill(DuskColor.ink.opacity(0.14))
      .frame(width: 78, height: 6)
      .overlay(alignment: .leading) {
        let width = max(6, 78 * (to - from))
        Capsule().fill(color).frame(width: width, height: 6).offset(x: min(78 - width, 78 * from))
      }
  }

  static func degrees(_ value: Double) -> String { value.formatted(.number.precision(.fractionLength(0...1)).grouping(.never)) }
}

private struct CardScore: View {
  let label: String
  let sides: [ChatCard.Side]
  @ScaledMetric(relativeTo: .title) private var large: CGFloat = 42
  @ScaledMetric(relativeTo: .title2) private var name: CGFloat = 23

  var body: some View {
    let best = sides.map(\.score).max() ?? 0
    VStack(alignment: .leading, spacing: 0) {
      if !label.isEmpty { Text(label).font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary) }
      ForEach(Array(sides.enumerated()), id: \.offset) { _, side in
        HStack(alignment: .firstTextBaseline, spacing: 16) {
          Text(side.name)
            .font(.custom(DuskFont.face("Geist", .medium), fixedSize: min(name, 40)))
            .tracking(-0.4)
            .frame(maxWidth: .infinity, alignment: .leading)
          Text("\(side.score)")
            .font(.custom(DuskFont.face("Geist", .medium), fixedSize: min(large, 64)))
            .tracking(-1.2)
            .monospacedDigit()
        }
        .foregroundStyle(side.score < best ? DuskColor.inkSecondary : DuskColor.ink)
        .accessibilityElement(children: .combine)
      }
    }
    .padding(.vertical, -4)
  }
}

/// Bars, the highest in the bot's full colour with its number. Time runs left to right whichever way the card reads.
struct CardChart: View {
  let label: String
  let points: [ChatCard.Point]
  let color: Color
  var grows = false
  @State private var grown = false
  @ScaledMetric(relativeTo: .footnote) private var scale: CGFloat = 13
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private var text: CGFloat { min(scale, 20) }

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if !label.isEmpty { Text(label).foregroundStyle(DuskColor.inkSecondary) }
      GeometryReader { space in bars(space.size) }
        .frame(height: 142 + text * 1.3)
        .environment(\.layoutDirection, .leftToRight)
    }
    .accessibilityElement()
    .accessibilityLabel(summary)
    .onAppear {
      guard grows, !grown else { return }
      grown = true
    }
  }

  private var summary: String {
    let words = points.map { "\($0.label) \($0.text)".trimmingCharacters(in: .whitespaces) }.joined(separator: ", ")
    let top = points.max { $0.value < $1.value }
    let highest = top.map { "Highest \($0.label.isEmpty ? $0.text : "\($0.label), \($0.text)")" } ?? ""
    return "\(label.isEmpty ? "Chart" : label). \(highest). \(words)"
  }

  private func bars(_ size: CGSize) -> some View {
    let low = min(0, points.map(\.value).min() ?? 0), high = max(0, points.map(\.value).max() ?? 0), top = points.map(\.value).max() ?? 0
    let gap: CGFloat = points.count > 12 ? 2 : 6
    let width = max(1, (size.width - gap * CGFloat(points.count - 1)) / CGFloat(max(1, points.count)))
    // a figure over every bar only while the widest has room over its own
    let room = { (words: String) in CGFloat(words.count) * text * 0.58 }
    let figures = points.count <= 7 && points.allSatisfy { room($0.text) <= width + gap }
    let every = max(1, Int((points.map { room($0.label) + 4 }.max() ?? 0) / (width + gap)) + 1, Int((Double(points.count) / 7).rounded(.up)))
    let named = points.contains { !$0.label.isEmpty }
    let foot = named ? text * 1.3 + 6 : 0, head = text * 1.3 + 4
    let plot = max(1, size.height - foot - head)
    let share = { (value: Double) in high > low ? CGFloat((value - low) / (high - low)) : 0 }
    return ZStack(alignment: .topLeading) {
      ForEach(Array(points.enumerated()), id: \.offset) { index, point in
        let x = CGFloat(index) * (width + gap), isTop = point.value == top
        let ends = [share(0), share(point.value)], height = max(3, abs(ends[1] - ends[0]) * plot)
        let bottom = head + plot * (1 - min(ends[0], ends[1]))
        RoundedRectangle(cornerRadius: points.count > 12 ? 3 : 6, style: .continuous)
          .fill(color.opacity(isTop ? 1 : 0.4))
          .frame(width: width, height: height)
          .scaleEffect(y: grows && !grown && !reduceMotion ? 0.001 : 1, anchor: .bottom)
          .animation(DuskMotion.outB(0.5).delay(0.12 + Double(index) * 0.024), value: grown)
          .offset(x: x, y: bottom - height)
        if figures || isTop {
          caption(point.text, strong: isTop)
            .position(x: min(size.width - room(point.text) / 2, max(room(point.text) / 2, x + width / 2)), y: bottom - height - text * 0.65 - 3)
        }
        if named, index % every == 0 {
          caption(point.label, strong: false)
            .position(x: every == 1 ? x + width / 2 : min(size.width - room(point.label) / 2, max(room(point.label) / 2, x + width / 2)), y: size.height - text * 0.65)
        }
      }
    }
  }

  private func caption(_ words: String, strong: Bool) -> some View {
    Text(words)
      .font(.custom(DuskFont.face("Geist", strong ? .semibold : .regular), fixedSize: text))
      .monospacedDigit()
      .foregroundStyle(strong ? DuskColor.ink : DuskColor.inkSecondary)
      .fixedSize()
  }
}

/// Two things side by side get half the card each, with what is compared above them; more columns are a plain grid, and
/// at the largest text every row is its own short list.
private struct CardTable: View {
  let rows: [[String]]
  let head: Bool
  @Environment(\.dynamicTypeSize) private var size

  var body: some View {
    let width = rows.first?.count ?? 0
    let body = Array(head ? rows.dropFirst() : rows[...]), titles = head ? rows[0].map(ChatCard.plainWords) : []
    if width == 2 {
      VStack(alignment: .leading, spacing: 11) {
        if head { CardRow(label: titles[0], value: titles[1], strong: true) }
        ForEach(Array(body.enumerated()), id: \.offset) { _, row in CardRow(label: ChatCard.plainWords(row[0]), value: row[1], marked: true) }
      }
    } else if size.isAccessibilitySize {
      VStack(alignment: .leading, spacing: 18) {
        ForEach(Array(body.enumerated()), id: \.offset) { _, row in
          VStack(alignment: .leading, spacing: 6) {
            Text(ChatCard.plainWords(row[0])).font(DuskFont.geist(DuskFont.bubbleSize, .semibold))
            ForEach(1..<width, id: \.self) { column in
              if head { CardRow(label: titles[column], value: row[column], marked: true) } else { InlineParagraph(source: row[column]) }
            }
          }
        }
      }
    } else if width == 3 {
      VStack(alignment: .leading, spacing: 11) {
        if head { sides { Text(titles[$0]).font(DuskFont.geist(DuskFont.bubbleSize, .semibold)) } }
        ForEach(Array(body.enumerated()), id: \.offset) { _, row in
          VStack(alignment: .leading, spacing: 1) {
            Text(ChatCard.plainWords(row[0])).font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary)
            sides { InlineParagraph(source: row[$0]) }
          }
          .accessibilityElement(children: .combine)
        }
      }
    } else {
      Grid(alignment: .topLeading, horizontalSpacing: 12, verticalSpacing: 11) {
        if head { GridRow { ForEach(0..<width, id: \.self) { cell(Text(titles[$0]), strong: true) } } }
        ForEach(Array(body.enumerated()), id: \.offset) { _, row in
          GridRow {
            ForEach(0..<width, id: \.self) { column in
              cell(Text(InlineParagraph.styled(row[column])), strong: false).foregroundStyle(column == 0 ? DuskColor.inkSecondary : DuskColor.ink)
            }
          }
          .accessibilityElement(children: .combine)
        }
      }
    }
  }

  private func sides(_ side: @escaping (Int) -> some View) -> some View {
    HStack(alignment: .top, spacing: 16) {
      side(1).frame(maxWidth: .infinity, alignment: .leading)
      side(2).frame(maxWidth: .infinity, alignment: .leading)
    }
  }

  private func cell(_ text: Text, strong: Bool) -> some View {
    text
      .font(DuskFont.geist(13, strong ? .semibold : .regular, relativeTo: .footnote))
      .fixedSize(horizontal: false, vertical: true)
      .frame(maxWidth: .infinity, alignment: .leading)
  }
}
