import DuskKit
import SwiftUI

/// The watch: pick a bot, then talk to it.
struct WatchRootView: View {
  @Environment(DuskSession.self) private var session
  @State private var path: [String] = []

  var body: some View {
    NavigationStack(path: $path) {
      content
        .navigationTitle("dusk bot")
        .navigationDestination(for: String.self) { WatchChatView(botId: $0) }
    }
    .onChange(of: session.home.loaded, initial: true) { _, loaded in
      guard loaded, path.isEmpty, let name = WatchLaunch.botName,
            let bot = session.home.visibleBots.first(where: { $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame }) else { return }
      path = [bot.id]
    }
  }

  @ViewBuilder
  private var content: some View {
    switch session.phase {
    case .unpaired, .refused:
      WatchNotice(title: "Not connected", message: "Open dusk bot on your iPhone to connect.")
    case .unreachable(let error) where !session.home.loaded:
      WatchNotice(title: "Can't reach your bots", message: error.userMessage, fix: "Try again") {
        Task { await session.retry() }
      }
    case .connecting where !session.home.loaded:
      ProgressView()
    default:
      if session.home.visibleBots.isEmpty {
        WatchNotice(title: "No bots yet", message: "Make a bot on your computer and it shows up here.")
      } else {
        List(session.home.visibleBots) { bot in
          NavigationLink(value: bot.id) { WatchBotRow(bot: bot) }
        }
      }
    }
  }
}

private struct WatchBotRow: View {
  let bot: WireBot

  var body: some View {
    HStack(spacing: 10) {
      WatchAvatar(bot: bot, size: 30)
      Text(bot.name)
        .font(.body)
        .lineLimit(1)
      Spacer(minLength: 0)
      if bot.busy {
        Circle().fill(WatchColor.inkTertiary).frame(width: 6, height: 6)
          .accessibilityLabel("Working")
      }
    }
    .padding(.vertical, 4)
  }
}

struct WatchAvatar: View {
  let bot: WireBot?
  let size: CGFloat

  var body: some View {
    Circle()
      .fill(WatchColor.identity(bot?.color))
      .overlay {
        Text(String((bot?.name ?? "d").prefix(1)).uppercased())
          .font(.system(size: size * 0.45, weight: .medium))
          .foregroundStyle(WatchColor.onFill)
      }
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

/// A title, one plain sentence and, when there is one, a fix.
struct WatchNotice: View {
  let title: String
  let message: String
  var fix: String?
  var action: (() -> Void)?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        Text(title).font(.headline)
        Text(message).font(.footnote).foregroundStyle(WatchColor.inkSecondary)
        if let fix, let action {
          Button(fix, action: action)
            .buttonStyle(.glass)
            .padding(.top, 6)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

/// Debug launch arguments for simulator runs: `-duskWatchBot <name>` opens that bot, `-duskWatchSay <text>` sends it
/// once as if dictated.
enum WatchLaunch {
  static var botName: String? {
    #if DEBUG
    UserDefaults.standard.string(forKey: "duskWatchBot")
    #else
    nil
    #endif
  }

  static var say: String? {
    #if DEBUG
    UserDefaults.standard.string(forKey: "duskWatchSay")
    #else
    nil
    #endif
  }
}
