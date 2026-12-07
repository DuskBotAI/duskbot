import DuskKit
import SwiftUI

/// Placeholder watch UI: chats, then one chat with dictation through the system text input.
struct WatchRootView: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    NavigationStack {
      switch session.phase {
      case .unpaired, .refused:
        Text("Open dusk bot on your iPhone to connect.")
      case .connecting:
        ProgressView()
      default:
        List(session.home.visibleBots) { bot in
          NavigationLink(bot.name) { WatchChatView(botId: bot.id) }
        }
        .navigationTitle("dusk bot")
      }
    }
  }
}

struct WatchChatView: View {
  @Environment(DuskSession.self) private var session
  let botId: String
  @State private var draft = ""

  var body: some View {
    List {
      ForEach(session.chat.visibleMessages.suffix(10)) { message in
        Text(message.text ?? "").foregroundStyle(message.isUser ? .secondary : .primary)
      }
      if let reply = session.chat.streamingReply, !reply.text.isEmpty { Text(reply.text) }
      TextField("Message", text: $draft)
        .onSubmit {
          let text = draft
          draft = ""
          Task { await session.chat.send(text) }
        }
    }
    .defaultScrollAnchor(.bottom)
    .task(id: botId) { await session.chat.open(botId: botId) }
  }
}
