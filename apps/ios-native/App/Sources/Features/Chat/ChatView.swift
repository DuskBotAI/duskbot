import DuskKit
import SwiftUI

/// Placeholder chat: visible rows, the streaming bubble, the status line and a plain composer.
struct ChatView: View {
  @Environment(DuskSession.self) private var session
  let botId: String
  @State private var draft = ""

  var body: some View {
    VStack(spacing: 0) {
      List {
        ForEach(session.chat.visibleMessages) { message in
          Text(message.text ?? "")
            .frame(maxWidth: .infinity, alignment: message.isUser ? .trailing : .leading)
        }
        if let reply = session.chat.streamingReply, !reply.text.isEmpty {
          Text(reply.text)
        }
        if session.chat.isWorking {
          Text(StatusWords.line(for: session.chat.turn)).foregroundStyle(.secondary)
        }
      }
      HStack {
        TextField("Message \(session.home.bot(botId)?.name ?? "")", text: $draft, axis: .vertical)
        if session.chat.isWorking && draft.isEmpty {
          Button("Stop", systemImage: "stop.fill") { Task { try? await session.chat.stop() } }
        } else {
          Button("Send", systemImage: "arrow.up") {
            let text = draft
            draft = ""
            Task { await session.chat.send(text, followUp: session.chat.isWorking ? .queue : nil) }
          }
          .disabled(draft.isEmpty)
        }
      }
      .padding()
    }
    .navigationTitle(session.home.bot(botId)?.name ?? "")
    .task(id: botId) {
      await session.chat.open(botId: botId)
      session.reportPresence()
    }
  }
}
