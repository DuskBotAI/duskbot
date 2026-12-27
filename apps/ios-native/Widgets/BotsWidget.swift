import AppIntents
import SwiftUI
import WidgetKit

struct BotsEntry: TimelineEntry {
  let date: Date
  let bots: [ShelfBot]
}

struct BotsProvider: TimelineProvider {
  func placeholder(in context: Context) -> BotsEntry {
    BotsEntry(date: .now, bots: BotsEntry.sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (BotsEntry) -> Void) {
    let bots = SystemShelf.bots()
    completion(BotsEntry(date: .now, bots: bots.isEmpty && context.isPreview ? BotsEntry.sample : bots))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BotsEntry>) -> Void) {
    // the app reloads this whenever its list changes; the hourly refresh only catches a list changed elsewhere
    completion(Timeline(entries: [BotsEntry(date: .now, bots: SystemShelf.bots())], policy: .after(.now + 3600)))
  }
}

extension BotsEntry {
  static let sample: [ShelfBot] = [
    ShelfBot(id: "sample-1", name: "Nova", color: "purple", environmentId: "", placeLabel: "", lastAt: 4, unread: false, activity: "working", mascot: "kit"),
    ShelfBot(id: "sample-2", name: "Quill", color: "green", environmentId: "", placeLabel: "", lastAt: 3, unread: true, activity: nil, mascot: "hoot"),
    ShelfBot(id: "sample-3", name: "Rivet", color: "orange", environmentId: "", placeLabel: "", lastAt: 2, unread: false, activity: nil, mascot: "bruin"),
    ShelfBot(id: "sample-4", name: "Tally", color: "blue", environmentId: "", placeLabel: "", lastAt: 1, unread: false, activity: nil, mascot: "puff"),
  ]
}

func chatURL(_ bot: ShelfBot?) -> URL? {
  guard let bot else { return URL(string: "duskbot://open") }
  var parts = URLComponents()
  parts.scheme = "duskbot"
  parts.host = "open"
  parts.queryItems = [URLQueryItem(name: "bot", value: bot.id)] + (bot.environmentId.isEmpty || bot.environmentId == "direct" ? [] : [URLQueryItem(name: "env", value: bot.environmentId)])
  return parts.url
}

/// Recent bots on the Home Screen and the Lock Screen: tap a bot to open its chat, or Message to open it ready to type.
struct BotsWidget: Widget {
  static let kind = "bot.dusk.mobile.widget.bots"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: Self.kind, provider: BotsProvider()) { entry in
      BotsWidgetView(entry: entry)
        .containerBackground(SystemLook.ground, for: .widget)
    }
    .configurationDisplayName("Recent bots")
    .description("Your most recent bots. Tap one to open its chat.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
  }
}

struct BotsWidgetView: View {
  let entry: BotsEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    let bots = entry.bots
    if bots.isEmpty {
      EmptyBots(family: family)
    } else {
      switch family {
      case .systemMedium: MediumBots(bots: bots)
      case .accessoryCircular: CircularBot(bot: bots[0])
      case .accessoryRectangular: RectangularBot(bot: bots[0])
      default: SmallBot(bot: bots[0])
      }
    }
  }
}

private func entity(_ bot: ShelfBot) -> BotEntity {
  BotEntity(bot, placeShown: false)
}

/// The latest bot: its swatch, name and what it is doing, with Message under it.
private struct SmallBot: View {
  let bot: ShelfBot

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      SystemSwatch(initial: bot.initial, color: bot.color, mascot: bot.mascot, face: bot.face, size: 40)
        .widgetAccentable()
      Spacer(minLength: 8)
      Text(bot.name)
        .font(.system(size: 16, weight: .medium))
        .foregroundStyle(SystemLook.ink)
        .lineLimit(1)
      Text(bot.stateWords ?? "Latest chat")
        .font(.system(size: 13))
        .foregroundStyle(SystemLook.inkSecondary)
        .lineLimit(1)
      MessageKey(bot: bot, title: "Message")
        .padding(.top, 10)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .widgetURL(chatURL(bot))
  }
}

/// Four recent bots in a row, each opening its chat, with Message and Call for the latest under them.
private struct MediumBots: View {
  let bots: [ShelfBot]

  var body: some View {
    VStack(spacing: 0) {
      HStack(alignment: .top, spacing: 0) {
        ForEach(bots.prefix(SystemShelf.widgetBots)) { bot in
          Link(destination: chatURL(bot)!) {
            VStack(spacing: 6) {
              SystemSwatch(initial: bot.initial, color: bot.color, mascot: bot.mascot, face: bot.face, size: 44)
                .widgetAccentable()
                .overlay(alignment: .topTrailing) {
                  if bot.unread || bot.activity == "waiting-on-you" {
                    Circle().fill(SystemLook.ink).frame(width: 10, height: 10)
                      .padding(2).background(SystemLook.ground, in: .circle).offset(x: 2, y: -2)
                  }
                }
              Text(bot.name)
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(SystemLook.inkSecondary)
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity)
          }
          .accessibilityLabel(bot.stateWords.map { "\(bot.name), \($0)" } ?? bot.name)
        }
        ForEach(0..<max(0, SystemShelf.widgetBots - bots.count), id: \.self) { _ in Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
      }
      Spacer(minLength: 10)
      HStack(spacing: 8) {
        MessageKey(bot: bots[0], title: "Message \(bots[0].name)")
        CallKey(bot: bots[0])
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

/// Opens the bot's chat through the Message intent, so the same action is in Shortcuts and on the Action button.
private struct MessageKey: View {
  let bot: ShelfBot
  let title: String

  var body: some View {
    Button(intent: MessageBotIntent(bot: entity(bot))) {
      Label(title, systemImage: "bubble.left.fill")
        .font(.system(size: 14, weight: .medium))
        .lineLimit(1)
        .foregroundStyle(SystemLook.ink)
        .frame(maxWidth: .infinity, minHeight: 36)
        .background(SystemLook.card, in: .capsule)
    }
    .buttonStyle(.plain)
  }
}

private struct CallKey: View {
  let bot: ShelfBot

  var body: some View {
    Button(intent: CallBotIntent(bot: entity(bot))) {
      Image(systemName: "phone.fill")
        .font(.system(size: 14, weight: .medium))
        .foregroundStyle(SystemLook.ink)
        .frame(width: 52, height: 36)
        .background(SystemLook.card, in: .capsule)
    }
    .buttonStyle(.plain)
    .accessibilityLabel("Call \(bot.name)")
  }
}

private struct CircularBot: View {
  let bot: ShelfBot

  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      Text(bot.initial).font(.system(size: 22, weight: .medium))
    }
    .widgetURL(chatURL(bot))
    .accessibilityLabel(bot.name)
  }
}

private struct RectangularBot: View {
  let bot: ShelfBot

  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      Text(bot.name).font(.system(size: 15, weight: .semibold)).lineLimit(1).widgetAccentable()
      Text(bot.stateWords ?? "Latest chat").font(.system(size: 13)).lineLimit(1)
      Text("dusk bot").font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(1)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .widgetURL(chatURL(bot))
  }
}

private struct EmptyBots: View {
  let family: WidgetFamily

  var body: some View {
    Group {
      switch family {
      case .accessoryCircular:
        ZStack {
          AccessoryWidgetBackground()
          Image(systemName: "bubble.left").font(.system(size: 18, weight: .medium))
        }
      case .accessoryRectangular:
        Text("Open dusk bot to see your bots").font(.system(size: 13)).lineLimit(2)
      default:
        Text("Open dusk bot once and your recent bots show here.")
          .font(.system(size: 14))
          .foregroundStyle(SystemLook.inkSecondary)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
      }
    }
    .widgetURL(chatURL(nil))
  }
}
