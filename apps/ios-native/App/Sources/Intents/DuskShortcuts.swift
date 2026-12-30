import AppIntents

/// The phrases Siri and Spotlight offer with no setup, one per saved bot.
struct DuskShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: MessageBotIntent(),
      phrases: [
        "Message \(\.$bot) in \(.applicationName)",
        "Send a message to \(\.$bot) in \(.applicationName)",
        "Message my bot in \(.applicationName)",
      ],
      shortTitle: "Message",
      systemImageName: "bubble.left"
    )
    AppShortcut(
      intent: CallBotIntent(),
      phrases: [
        "Call \(\.$bot) in \(.applicationName)",
        "Talk to \(\.$bot) in \(.applicationName)",
        "Call my bot in \(.applicationName)",
      ],
      shortTitle: "Call",
      systemImageName: "phone"
    )
    AppShortcut(
      intent: OpenBotIntent(),
      phrases: [
        "Open \(\.$target) in \(.applicationName)",
      ],
      shortTitle: "Open",
      systemImageName: "arrow.up.forward.app"
    )
  }

  static let shortcutTileColor: ShortcutTileColor = .grayBlue
}
