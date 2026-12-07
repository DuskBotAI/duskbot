import DuskKit
import SwiftUI

/// Screens pushed from home.
enum Route: Hashable {
  case chat(botId: String)
  case settings
}

/// Placeholder home: folders, then loose chats.
struct HomeView: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    NavigationStack {
      List {
        ForEach(session.home.folders) { folder in
          Section(folder.name) {
            ForEach(folder.bots) { bot in row(bot) }
          }
        }
        Section {
          ForEach(session.home.looseBots) { bot in row(bot) }
        }
      }
      .navigationTitle(session.place?.label ?? "dusk bot")
      .navigationDestination(for: Route.self) { route in
        switch route {
        case .chat(let botId): ChatView(botId: botId)
        case .settings: SettingsView()
        }
      }
      .refreshable { try? await session.home.refresh() }
      .toolbar {
        NavigationLink(value: Route.settings) { Image(systemName: "gearshape") }
      }
    }
  }

  private func row(_ bot: WireBot) -> some View {
    NavigationLink(value: Route.chat(botId: bot.id)) {
      HStack {
        Text(bot.name)
        Spacer()
        if bot.busy { ProgressView() }
        if bot.unread { Circle().frame(width: 8, height: 8) }
      }
    }
  }
}
