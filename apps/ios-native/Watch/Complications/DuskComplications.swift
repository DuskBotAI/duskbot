import SwiftUI
import WidgetKit

@main
struct DuskComplications: WidgetBundle {
  var body: some Widget {
    BotStatusWidget()
  }
}

struct GlanceEntry: TimelineEntry {
  let date: Date
  let glance: Glance
  var relevance: TimelineEntryRelevance? {
    guard let lead = glance.lead else { return nil }
    return switch lead.state {
    case .needsYou: TimelineEntryRelevance(score: 100)
    case .working: TimelineEntryRelevance(score: 60)
    case .newReply: TimelineEntryRelevance(score: 40)
    case .idle: TimelineEntryRelevance(score: 5)
    }
  }
}

struct GlanceProvider: TimelineProvider {
  func placeholder(in context: Context) -> GlanceEntry {
    GlanceEntry(date: .now, glance: .sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (GlanceEntry) -> Void) {
    let glance = GlanceShelf.load()
    completion(GlanceEntry(date: .now, glance: glance ?? (context.isPreview ? .sample : .empty)))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<GlanceEntry>) -> Void) {
    // the watch app reloads this whenever its bots change; the refresh only catches a change made while it slept
    completion(Timeline(entries: [GlanceEntry(date: .now, glance: GlanceShelf.load() ?? .empty)], policy: .after(.now + 30 * 60)))
  }
}

extension Glance {
  static let sample = Glance(bots: [
    GlanceBot(id: "sample-1", name: "Quill", color: "orange", body: nil, faceColor: nil, state: .working, line: "Writing the launch note", at: 2),
    GlanceBot(id: "sample-2", name: "Echo", color: "purple", body: nil, faceColor: nil, state: .newReply, line: "Booked the dentist for Tuesday", at: 1),
  ], focusId: "sample-1", reachable: true)
}

/// The bot that matters most right now, on the watch face and in the Smart Stack: one that needs you, else one at
/// work, else the one you last talked to. Tapping it opens that bot already listening.
struct BotStatusWidget: Widget {
  static let kind = "bot.dusk.watch.status"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: Self.kind, provider: GlanceProvider()) { entry in
      BotStatusView(entry: entry)
        .containerBackground(.black, for: .widget)
        .widgetURL(WatchLinks.talk(entry.glance.lead?.id))
    }
    .configurationDisplayName("Your bots")
    .description("The bot that needs you or is working. Tap to talk to it.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
  }
}

struct BotStatusView: View {
  let entry: GlanceEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    let lead = entry.glance.lead
    switch family {
    case .accessoryRectangular: rectangular(lead)
    case .accessoryInline: inline(lead)
    case .accessoryCorner: corner(lead)
    default: circular(lead)
    }
  }

  // MARK: circular

  private func circular(_ bot: GlanceBot?) -> some View {
    ZStack {
      AccessoryWidgetBackground()
      if let bot {
        Circle()
          .trim(from: 0, to: bot.state == .working ? 0.72 : 1)
          .stroke(ring(bot), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
          .rotationEffect(.degrees(-90))
          .padding(2)
          .opacity(bot.state == .idle ? 0 : 1)
          .widgetAccentable()
        WatchMascot(body: bot.body, color: bot.color, faceColor: bot.faceColor, face: face(bot), size: 26)
      } else {
        Image(systemName: "mic.fill")
          .font(.system(size: 18, weight: .medium))
      }
    }
    .accessibilityLabel(bot.map { bot in bot.state.words.map { "\(bot.name), \($0)" } ?? "Talk to \(bot.name)" } ?? "Talk to your bot")
  }

  // MARK: rectangular

  private func rectangular(_ bot: GlanceBot?) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      if let bot {
        HStack(spacing: 6) {
          WatchMascot(body: bot.body, color: bot.color, faceColor: bot.faceColor, face: face(bot), size: 18)
          Text(bot.name)
            .font(.headline)
            .lineLimit(1)
          Spacer(minLength: 0)
          if let words = bot.state.words {
            Text(words)
              .font(.caption2)
              .foregroundStyle(tint(bot))
              .lineLimit(1)
              .fixedSize()
              .widgetAccentable()
          }
        }
        let others = othersLine(besides: bot)
        if bot.line != bot.state.words {
          Text(bot.line)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .lineLimit(others == nil ? 2 : 1)
            .privacySensitive()
        }
        if let others {
          Text(others)
            .font(.caption2)
            .foregroundStyle(.tertiary)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
        }
      } else {
        Text("dusk bot")
          .font(.headline)
        Text(entry.glance.reachable ? "Tap to talk to your bots" : "Open dusk bot on your iPhone")
          .font(.footnote)
          .foregroundStyle(.secondary)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  // MARK: inline and corner

  private func inline(_ bot: GlanceBot?) -> some View {
    guard let bot else { return Text("dusk bot") }
    return switch bot.state {
    case .needsYou: Text("\(bot.name) needs you")
    case .working: Text("\(bot.name) is working")
    case .newReply: Text("\(bot.name) replied")
    case .idle: Text("Talk to \(bot.name)")
    }
  }

  private func corner(_ bot: GlanceBot?) -> some View {
    ZStack {
      AccessoryWidgetBackground()
      if let bot {
        WatchMascot(body: bot.body, color: bot.color, faceColor: bot.faceColor, face: face(bot), size: 22)
      } else {
        Image(systemName: "mic.fill")
      }
    }
    .widgetLabel {
      Text(bot.map { $0.state.words ?? $0.name } ?? "dusk bot")
    }
  }

  // MARK: parts

  private func othersLine(besides lead: GlanceBot) -> String? {
    let others = entry.glance.bots.filter { $0.id != lead.id }
    let waiting = others.count { $0.state == .needsYou }
    let working = others.count { $0.state == .working }
    var parts: [String] = []
    if waiting > 0 { parts.append("\(waiting) more \(waiting == 1 ? "needs" : "need") you") }
    if working > 0 { parts.append("\(working) working") }
    return parts.isEmpty ? nil : parts.joined(separator: " · ")
  }

  private func face(_ bot: GlanceBot) -> WatchFace {
    switch bot.state {
    case .needsYou: .listening
    case .working: .thinking
    case .newReply: .happy
    case .idle: .rest
    }
  }

  private func tint(_ bot: GlanceBot) -> Color {
    switch bot.state {
    case .needsYou: WatchColor.warning
    case .newReply: WatchColor.unread
    default: WatchColor.inkSecondary
    }
  }

  private func ring(_ bot: GlanceBot) -> Color {
    switch bot.state {
    case .needsYou: WatchColor.warning
    case .newReply: WatchColor.unread
    default: WatchColor.mascot(bot.color)
    }
  }
}
