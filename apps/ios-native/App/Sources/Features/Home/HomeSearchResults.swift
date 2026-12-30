import DuskKit
import SwiftUI

/// Search results inside the home list: recent chats for an empty query, else bots by name, then messages.
struct HomeSearchResults: View {
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @Environment(HomeModel.self) private var model
  @State private var openFailed = false

  var body: some View {
    let search = model.search
    if search.trimmed.isEmpty {
      let recent = search.recent(in: session.home)
      if !recent.isEmpty {
        HomeHeading(title: "Recent").homeRow()
        ForEach(recent) { bot in botRow(bot) }
      }
    } else {
      let bots = search.bots(in: session.home)
      if !bots.isEmpty {
        HomeHeading(title: "Bots and groups").homeRow()
        ForEach(bots) { bot in botRow(bot) }
      }
      if openFailed {
        notice("This message could not be opened. Try again.")
      }
      switch search.messageState {
      case .failed:
        VStack(alignment: .leading, spacing: 8) {
          Text("Search could not load. Try again.")
            .font(DuskFont.geist(15))
            .foregroundStyle(DuskColor.inkSecondary)
          Button("Retry") { Task { await search.loadMessages() } }
            .font(DuskFont.geist(15, .semibold))
            .foregroundStyle(DuskColor.ink)
            .padding(.horizontal, 16)
            .frame(minHeight: DuskMetric.touch)
            .background(DuskColor.tonal, in: .capsule)
            .buttonStyle(PressStyle())
        }
        .padding(12)
        .homeRow()
      case .loading where search.hits.isEmpty:
        HStack(spacing: 10) {
          ProgressView()
          Text("Searching messages")
            .font(DuskFont.geist(15))
            .foregroundStyle(DuskColor.inkTertiary)
        }
        .padding(12)
        .homeRow()
      default:
        if !search.hits.isEmpty {
          HomeHeading(title: "Messages").homeRow()
          ForEach(search.hits) { hit in hitRow(hit) }
        } else if search.messageState == .loaded && bots.isEmpty && search.answered == search.trimmed {
          VStack(spacing: 6) {
            Text("No matches for \u{201C}\(search.trimmed)\u{201D}")
              .font(DuskFont.geist(17, .semibold))
              .foregroundStyle(DuskColor.ink)
            Text("Search looks through bot and room names and every message. Try a shorter word.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .multilineTextAlignment(.center)
          }
          .frame(maxWidth: 300)
          .frame(maxWidth: .infinity)
          .padding(.top, 48)
          .homeRow()
        }
      }
    }
  }

  private func botRow(_ bot: WireBot) -> some View {
    Button { navigator.openChat(bot.id) } label: {
      HomeRow(bot: bot, preview: model.previewLine(bot, live: session.live), at: session.home.lastActivity(bot))
    }
    .buttonStyle(RowPressStyle())
    .homeRow()
  }

  private func hitRow(_ hit: SearchHit) -> some View {
    Button { open(hit) } label: {
      HStack(alignment: .top, spacing: 14) {
        if let bot = hit.botId.flatMap(session.home.bot) {
          BotSwatch(bot: bot, size: 36)
        }
        VStack(alignment: .leading, spacing: 2) {
          HStack(alignment: .firstTextBaseline) {
            Text(hit.name)
              .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.ink)
              .lineLimit(1)
            Spacer(minLength: 8)
            Text(ListTime.string(hit.at))
              .font(DuskFont.geist(13, relativeTo: .footnote))
              .monospacedDigit()
              .foregroundStyle(DuskColor.inkTertiary)
          }
          Text(hit.highlighted)
            .font(DuskFont.rowPreview)
            .foregroundStyle(DuskColor.inkSecondary)
            .lineLimit(2)
        }
      }
      .padding(12)
      .contentShape(.rect)
    }
    .buttonStyle(RowPressStyle())
    .homeRow()
  }

  private func notice(_ text: String) -> some View {
    Label(text, systemImage: "exclamationmark.circle")
      .font(DuskFont.geist(15))
      .foregroundStyle(DuskColor.danger)
      .padding(12)
      .homeRow()
  }

  /// Switches the bot to the hit's thread, then opens the chat on the message.
  private func open(_ hit: SearchHit) {
    guard let botId = hit.botId else { return }
    openFailed = false
    Task {
      if session.home.bot(botId)?.threadId != hit.threadId {
        await session.chat.open(botId: botId, threadId: hit.threadId)
        if session.chat.error != nil {
          Haptics.play(.error)
          openFailed = true
          return
        }
      }
      navigator.focusMessageId = hit.messageId
      navigator.openChat(botId)
    }
  }
}
