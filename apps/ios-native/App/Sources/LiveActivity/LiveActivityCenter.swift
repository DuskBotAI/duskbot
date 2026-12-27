// Public API, for the voice call and the chat:
//
//   LiveActivityCenter.startCall(bot:)          a call began: the Lock Screen and Dynamic Island show the bot and a clock
//   LiveActivityCenter.update(status:)          the call's words changed ("Listening", "Nova is talking")
//   LiveActivityCenter.update(muted:)           the call's microphone went off or on
//   LiveActivityCenter.end()                    the call hung up; the activity leaves at once
//   LiveActivityCenter.onEndCall                set by the call: the End key on the Lock Screen was pressed
//   LiveActivityCenter.onToggleMute             set by the call: the Mute key on the Lock Screen was pressed
//
//   LiveActivityCenter.startTurn(bot:threadId:environmentId:client:status:)
//                                               a reply is taking long: show the bot working; the place gets its
//                                               push token so it can move the activity while the app sleeps
//   LiveActivityCenter.updateTurn(botId:status:) the working words changed
//   LiveActivityCenter.endTurn(botId:done:)     the reply finished (done) or stopped; it stays a few minutes, then leaves
//   LiveActivityCenter.endLeftovers()           at launch: activities an earlier run left on the Lock Screen end
//   LiveActivityCenter.turnOff(client:)         the Live activity setting went off: turns end, the place forgets them
//
// Every call is safe when Live Activities are off or unsupported: it does nothing.

import ActivityKit
import DuskKit
import Foundation

@MainActor
enum LiveActivityCenter {
  /// Called when the person presses End on the activity.
  static var onEndCall: (() -> Void)?
  /// Called when the person presses Mute on the activity.
  static var onToggleMute: (() -> Void)?

  private typealias State = DuskActivityAttributes.ContentState
  private struct Running {
    let id: String
    var state: State
    var threadId: String?
    var client: APIClient?
    var tokenWatch: Task<Void, Never>?
  }

  /// The Live activity switch in Settings (on unless turned off).
  static var enabled: Bool {
    UserDefaults.standard.object(forKey: "dusk.mobile.liveActivity") as? Bool ?? true
  }

  private static var call: Running?
  private static var turns: [String: Running] = [:]
  /// A finished turn stays on the Lock Screen this long.
  private static let finishedTurnStays: TimeInterval = 4 * 60

  // MARK: calls

  static func startCall(bot: WireBot, status: String = "Connecting…") {
    startCall(botId: bot.id, name: bot.name, color: bot.color, look: ChatBotLook(bot: bot), status: status)
  }

  static func startCall(botId: String, name: String, color: String, look: ChatBotLook? = nil, environmentId: String? = nil, status: String = "Connecting…") {
    end()
    let attributes = DuskActivityAttributes(kind: .call, botId: botId, botName: name, color: color, environmentId: environmentId,
                                            mascot: look.map { MascotBodies.resolve($0.body) }, face: look?.faceColor)
    call = request(attributes, status: status)
  }

  static func update(status: String) {
    guard var running = call, running.state.status != status else { return }
    running.state.status = status
    call = running
    push(running)
  }

  static func update(muted: Bool) {
    guard var running = call, running.state.muted != muted else { return }
    running.state.muted = muted
    call = running
    push(running)
  }

  static func end() {
    guard var running = call else { return }
    call = nil
    running.state.ended = true
    running.state.status = "Call ended"
    finish(running, dismissal: .immediate)
  }

  // MARK: long turns

  static func startTurn(bot: WireBot, threadId: String? = nil, environmentId: String? = nil, client: APIClient? = nil, status: String = "Thinking") {
    startTurn(botId: bot.id, name: bot.name, color: bot.color, look: ChatBotLook(bot: bot), threadId: threadId, environmentId: environmentId, client: client, status: status)
  }

  static func startTurn(botId: String, name: String, color: String, look: ChatBotLook? = nil, threadId: String? = nil, environmentId: String? = nil,
                        client: APIClient? = nil, status: String = "Thinking") {
    if turns[botId] != nil {
      updateTurn(botId: botId, status: status)
      return
    }
    let attributes = DuskActivityAttributes(kind: .turn, botId: botId, botName: name, color: color, environmentId: environmentId,
                                            mascot: look.map { MascotBodies.resolve($0.body) }, face: look?.faceColor)
    let pushed = threadId != nil && client != nil
    guard var running = request(attributes, status: status, pushType: pushed ? .token : nil) else { return }
    if let threadId, let client {
      running.threadId = threadId
      running.client = client
      running.tokenWatch = watchToken(activityId: running.id, threadId: threadId, startedAt: running.state.started, client: client)
    }
    turns[botId] = running
  }

  /// Hands each push token the activity gets to the place (protocol.md 2.12), for as long as the activity runs.
  private static func watchToken(activityId: String, threadId: String, startedAt: Date, client: APIClient) -> Task<Void, Never>? {
    guard let activity = Activity<DuskActivityAttributes>.activities.first(where: { $0.id == activityId }) else { return nil }
    let updates = activity.pushTokenUpdates
    return Task {
      for await token in updates {
        guard enabled else { return }
        _ = try? await client.registerActivity(threadId: threadId, token: token, environment: PushCenter.environment, startedAt: startedAt)
      }
    }
  }

  static func updateTurn(botId: String, status: String) {
    guard var running = turns[botId], running.state.status != status else { return }
    running.state.status = status
    turns[botId] = running
    push(running)
  }

  static func endTurn(botId: String, done: Bool) {
    guard var running = turns.removeValue(forKey: botId) else { return }
    running.state.ended = true
    running.state.status = done ? "Replied" : "Stopped"
    forgetOnPlace(running)
    finish(running, dismissal: .after(.now + finishedTurnStays))
  }

  private static func forgetOnPlace(_ running: Running) {
    running.tokenWatch?.cancel()
    if let threadId = running.threadId, let client = running.client {
      Task { try? await client.unregisterActivity(threadId: threadId) }
    }
  }

  /// Ends what an earlier run of the app left on the Lock Screen: nothing of this run is tracking it any more.
  static func endLeftovers() {
    let tracked = Set(turns.values.map(\.id) + [call?.id].compactMap { $0 })
    let stale = Activity<DuskActivityAttributes>.activities.filter { !tracked.contains($0.id) }.map(\.id)
    for id in stale {
      Task { await Self.endById(id) }
    }
  }

  /// The Live activity setting went off: every turn ends at once and the place stops pushing to this phone.
  static func turnOff(client: APIClient?) {
    for running in turns.values {
      forgetOnPlace(running)
      finish(running, dismissal: .immediate)
    }
    turns = [:]
    if let client { Task { try? await client.unregisterActivityStart() } }
  }

  // MARK: from the activity's keys

  static func requestEndCall() {
    if let onEndCall { onEndCall() } else { end() }
  }

  static func requestToggleMute() {
    onToggleMute?()
  }

  // MARK: plumbing

  private static func request(_ attributes: DuskActivityAttributes, status: String, pushType: PushType? = nil) -> Running? {
    guard enabled, ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
    let state = State(status: status, started: .now)
    guard let activity = try? Activity.request(attributes: attributes, content: ActivityContent(state: state, staleDate: nil), pushType: pushType) else { return nil }
    return Running(id: activity.id, state: state)
  }

  @concurrent
  private static func endById(_ id: String) async {
    guard let activity = Activity<DuskActivityAttributes>.activities.first(where: { $0.id == id }) else { return }
    await activity.end(nil, dismissalPolicy: .immediate)
  }

  private static func push(_ running: Running) {
    Task { await Self.apply(running.id, running.state, ending: nil) }
  }

  private static func finish(_ running: Running, dismissal: ActivityUIDismissalPolicy) {
    Task { await Self.apply(running.id, running.state, ending: dismissal) }
  }

  // ActivityKit's Activity is not Sendable (iOS 27.2 SDK), so each change looks the activity up by id where it runs.
  @concurrent
  private static func apply(_ id: String, _ state: State, ending: ActivityUIDismissalPolicy?) async {
    guard let activity = Activity<DuskActivityAttributes>.activities.first(where: { $0.id == id }) else { return }
    let content = ActivityContent(state: state, staleDate: nil)
    if let ending { await activity.end(content, dismissalPolicy: ending) } else { await activity.update(content) }
  }
}
