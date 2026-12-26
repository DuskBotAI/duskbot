import DuskKit
import SwiftUI

/// The watch: your bots at a glance, the ones that need you first; opening the app (or a complication) goes straight
/// to talking to the last bot, and back shows this list.
struct WatchRootView: View {
  @Environment(DuskSession.self) private var session
  @Environment(WatchTalk.self) private var talk
  @State private var entry = WatchEntry.shared
  @Environment(\.dynamicTypeSize) private var textSize

  var body: some View {
    NavigationStack(path: $entry.path) {
      content
        .navigationTitle("dusk bot")
        .navigationDestination(for: String.self) { WatchTalkView(botId: $0).environment(\.dynamicTypeSize, textSize) }
        .environment(\.dynamicTypeSize, textSize)
    }
    // the clock never grows, so a title that does runs into it; everything under the title keeps the person's size
    .dynamicTypeSize(...DynamicTypeSize.large)
    .onChange(of: session.home.loaded, initial: true) { _, loaded in
      if loaded { entry.openDefault(session: session) }
    }
    .onChange(of: entry.path) { _, path in
      if path.isEmpty { talk.leave() }
    }
    .onChange(of: closes) { _, closes in
      if closes { entry.closeConversation() }
    }
  }

  /// The open conversation has nowhere to go: this watch was signed out, or the bot is gone from the place.
  private var closes: Bool {
    guard let botId = entry.path.last else { return false }
    switch session.phase {
    case .unpaired, .refused: return true
    default: return session.home.loaded && session.home.bot(botId) == nil
    }
  }

  @ViewBuilder
  private var content: some View {
    switch session.phase {
    case .unpaired:
      WatchNotice(title: "Not connected", message: "Open dusk bot on your iPhone to connect.")
    case .refused:
      WatchNotice(title: "Signed out", message: "Open dusk bot on your iPhone to connect this watch again.")
    case .unreachable where !session.home.loaded:
      WatchNotice(title: "Can't reach your bots", message: "Your computer didn't answer. Check that it's online, then try again.", fix: "Try again") {
        Task { await session.retry() }
      }
    case .connecting where !session.home.loaded:
      ProgressView()
    default:
      if session.home.visibleBots.isEmpty {
        WatchNotice(title: "No bots yet", message: "Make a bot on your computer and it shows up here.")
      } else {
        WatchBotList()
      }
    }
  }
}

/// Every bot, most urgent first: needs you, working, a new reply, then the rest by recent activity.
private struct WatchBotList: View {
  @Environment(DuskSession.self) private var session
  /// The live stream has stayed closed past the few seconds a normal connect takes.
  @State private var streamLate = false

  var body: some View {
    let bots = WatchStatus.sorted(session.home.visibleBots, home: session.home)
    List {
      if case .unreachable = session.phase {
        WatchOfflineRow()
      } else if session.phase == .connected && !session.isLive && streamLate {
        WatchOfflineRow()
      }
      ForEach(bots) { bot in
        NavigationLink(value: bot.id) {
          WatchBotRow(bot: bot, line: WatchStatus.line(bot, session: session), state: WatchStatus.state(bot))
        }
      }
    }
    .task(id: session.isLive) {
      streamLate = false
      guard !session.isLive else { return }
      try? await Task.sleep(for: .seconds(4))
      streamLate = !Task.isCancelled && !session.isLive
    }
  }
}

/// The place stopped answering: say so above the list, with the fix.
private struct WatchOfflineRow: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Can't reach your computer")
        .font(.footnote)
        .foregroundStyle(WatchColor.ink)
      Text("Showing what it last said. Messages wait until it's back.")
        .font(.caption2)
        .foregroundStyle(WatchColor.inkTertiary)
      Button("Try again") { Task { await session.retry() } }
        .buttonStyle(.glass)
        .controlSize(.small)
        .padding(.top, 2)
    }
    .listRowBackground(Color.clear)
  }
}

private struct WatchBotRow: View {
  let bot: WireBot
  let line: String
  let state: GlanceState

  var body: some View {
    HStack(spacing: 10) {
      WatchMascot(body: bot.raw["mascotBody"]?.stringValue, color: bot.color, faceColor: bot.raw["mascotFaceColor"]?.stringValue,
                  face: state == .working ? .thinking : .rest, size: 30)
      VStack(alignment: .leading, spacing: 1) {
        Text(bot.name)
          .font(.body.weight(bot.unread ? .semibold : .regular))
          .lineLimit(1)
        Text(line)
          .hiddenWhenDimmed(line != state.words)
          .font(.footnote)
          .foregroundStyle(lineTint)
          .lineLimit(2)
      }
      Spacer(minLength: 0)
      mark
    }
    .padding(.vertical, 4)
    .accessibilityElement(children: .combine)
  }

  private var lineTint: Color {
    switch state {
    case .needsYou: WatchColor.warning
    case .working: WatchColor.inkSecondary
    case .newReply: WatchColor.ink
    case .idle: WatchColor.inkTertiary
    }
  }

  @ViewBuilder
  private var mark: some View {
    switch state {
    case .needsYou:
      Circle().fill(WatchColor.warning).frame(width: 7, height: 7)
    case .working:
      WatchSpinner(color: WatchColor.mascot(bot.color))
        .frame(width: 12, height: 12)
    case .newReply:
      Circle().fill(WatchColor.unread).frame(width: 7, height: 7)
    case .idle:
      EmptyView()
    }
  }
}

/// A short arc going round: this bot is working.
struct WatchSpinner: View {
  let color: Color
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.isLuminanceReduced) private var dimmed

  var body: some View {
    TimelineView(.animation(minimumInterval: 1.0 / 30, paused: reduceMotion || dimmed)) { timeline in
      let turn = timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1.1) / 1.1
      Circle()
        .trim(from: 0, to: 0.28)
        .stroke(color, style: StrokeStyle(lineWidth: 2, lineCap: .round))
        .rotationEffect(.degrees(reduceMotion ? 0 : turn * 360))
    }
    .accessibilityLabel("Working")
  }
}

/// What a bot is doing, worded like the phone's home list so both show the same thing.
enum WatchStatus {
  static func state(_ bot: WireBot) -> GlanceState {
    if bot.activity == "waiting-on-you" { return .needsYou }
    if bot.busy { return .working }
    if bot.unread { return .newReply }
    return .idle
  }

  /// The phone's `previewLine`: what the bot is doing while busy, else the last thing said.
  static func line(_ bot: WireBot, session: DuskSession) -> String {
    if bot.activity == "waiting-on-you" { return "Needs you" }
    if bot.raw["waitingForTeammates"].isTruthy { return "Waiting on a teammate…" }
    if bot.busy { return StatusWords.line(for: session.live.turns[bot.threadId])?.text ?? "Working" }
    guard let preview = session.home.previews[bot.id], !preview.text.isEmpty else { return "No messages yet" }
    let text = WatchText.line(preview.text)
    return preview.fromUser ? "You: \(text)" : text
  }

  static func sorted(_ bots: [WireBot], home: HomeStore) -> [WireBot] {
    bots.sorted { a, b in
      let (ra, rb) = (state(a).rank, state(b).rank)
      return ra != rb ? ra < rb : home.lastActivity(a) > home.lastActivity(b)
    }
  }

  /// The glance the complications read.
  static func glance(_ session: DuskSession) -> Glance {
    let bots = session.home.visibleBots.map { bot in
      GlanceBot(id: bot.id, name: bot.name, color: bot.color, body: bot.raw["mascotBody"]?.stringValue,
                faceColor: bot.raw["mascotFaceColor"]?.stringValue, state: state(bot), line: line(bot, session: session),
                at: Double(session.home.lastActivity(bot)))
    }
    let reachable: Bool = if case .unreachable = session.phase { false } else { true }
    return Glance(bots: bots, focusId: WatchFocus.botId, reachable: reachable)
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
      .scenePadding(.horizontal)
    }
  }
}

extension View {
  /// Message text: hidden while the wrist is down and the screen dims, as watchOS does for private content.
  func hiddenWhenDimmed(_ isMessage: Bool = true) -> some View {
    modifier(HiddenWhenDimmed(isMessage: isMessage))
  }
}

private struct HiddenWhenDimmed: ViewModifier {
  let isMessage: Bool
  @Environment(\.isLuminanceReduced) private var dimmed

  func body(content: Content) -> some View {
    content
      .privacySensitive(isMessage)
      .redacted(reason: isMessage && dimmed ? .privacy : [])
  }
}
