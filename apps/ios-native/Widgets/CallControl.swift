import AppIntents
import SwiftUI
import WidgetKit

/// Which bot a control calls or messages; none picked means the latest one.
struct BotControlConfiguration: ControlConfigurationIntent {
  static let title: LocalizedStringResource = "Choose a bot"
  static let isDiscoverable = false

  @Parameter(title: "Bot")
  var bot: BotEntity?

  init() {}
}

/// Control Center, Lock Screen and Action button: call a bot.
struct CallBotControl: ControlWidget {
  static let kind = "bot.dusk.mobile.control.call"

  var body: some ControlWidgetConfiguration {
    AppIntentControlConfiguration(kind: Self.kind, intent: BotControlConfiguration.self) { configuration in
      ControlWidgetButton(action: CallBotIntent(bot: configuration.bot)) {
        Label(configuration.bot.map { "Call \($0.name)" } ?? "Call a bot", systemImage: "phone.fill")
      }
    }
    .displayName("Call a bot")
    .description("Starts a voice call with a bot in dusk bot.")
  }
}

/// Control Center, Lock Screen and Action button: open a bot's chat ready to type.
struct MessageBotControl: ControlWidget {
  static let kind = "bot.dusk.mobile.control.message"

  var body: some ControlWidgetConfiguration {
    AppIntentControlConfiguration(kind: Self.kind, intent: BotControlConfiguration.self) { configuration in
      ControlWidgetButton(action: MessageBotIntent(bot: configuration.bot)) {
        Label(configuration.bot.map { "Message \($0.name)" } ?? "Message a bot", systemImage: "bubble.left.fill")
      }
    }
    .displayName("Message a bot")
    .description("Opens a bot's chat in dusk bot.")
  }
}
