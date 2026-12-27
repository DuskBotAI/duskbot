import ActivityKit
import AppIntents
import Foundation

/// A Live Activity for one bot: a voice call, or a long turn the bot is working on.
nonisolated struct DuskActivityAttributes: ActivityAttributes {
  enum Kind: String, Codable, Hashable, Sendable {
    case call
    case turn
  }

  struct ContentState: Codable, Hashable, Sendable {
    /// What is happening, in words ("Listening", "Writing a file").
    var status: String
    /// When the call or turn started; the elapsed clock counts from here.
    var started: Date
    /// The call hung up or the turn finished.
    var ended = false
    /// The call's microphone is off.
    var muted = false

    init(status: String, started: Date, ended: Bool = false, muted: Bool = false) {
      self.status = status
      self.started = started
      self.ended = ended
      self.muted = muted
    }

    private enum CodingKeys: String, CodingKey { case status, started, ended, muted, phase, step, startedAt }

    /// Reads the app's own state, and the place's pushed turn state (`{phase, step?, steps, startedAt}` in epoch
    /// seconds, shared/phone-activity.ts) so a push can move the activity while the app sleeps.
    init(from decoder: any Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      if let phase = try c.decodeIfPresent(String.self, forKey: .phase) {
        let step = try c.decodeIfPresent(String.self, forKey: .step)
        status = switch phase {
        case "done": "Replied"
        case "stopped": "Stopped"
        case "needs-you": "Needs you"
        default: Self.words(step: step)
        }
        started = Date(timeIntervalSince1970: try c.decodeIfPresent(Double.self, forKey: .startedAt) ?? Date().timeIntervalSince1970)
        ended = phase == "done" || phase == "stopped"
        muted = false
        return
      }
      status = try c.decode(String.self, forKey: .status)
      started = try c.decode(Date.self, forKey: .started)
      ended = try c.decodeIfPresent(Bool.self, forKey: .ended) ?? false
      muted = try c.decodeIfPresent(Bool.self, forKey: .muted) ?? false
    }

    func encode(to encoder: any Encoder) throws {
      var c = encoder.container(keyedBy: CodingKeys.self)
      try c.encode(status, forKey: .status)
      try c.encode(started, forKey: .started)
      try c.encode(ended, forKey: .ended)
      try c.encode(muted, forKey: .muted)
    }

    private static func words(step: String?) -> String {
      switch step {
      case "write": "Writing a file"
      case "edit": "Editing a file"
      case "command": "Running a command"
      case "web", "search": "Searching the web"
      case "read": "Reading a file"
      case "fetch": "Reading a page"
      case "tool": "Using a tool"
      default: "Thinking"
      }
    }
  }

  var kind: Kind
  var botId: String
  var botName: String
  /// The identity colour name.
  var color: String
  var environmentId: String?
  /// The mascot body and face colour.
  var mascot: String?
  var face: String?

  var initial: String { botName.first.map { String($0).uppercased() } ?? "?" }

  /// `duskbot://open?bot=…`, the chat the activity belongs to.
  var chatURL: URL? {
    var parts = URLComponents()
    parts.scheme = "duskbot"
    parts.host = "open"
    parts.queryItems = [URLQueryItem(name: "bot", value: botId)] + (environmentId.map { [URLQueryItem(name: "env", value: $0)] } ?? [])
    return parts.url
  }
}

/// Hangs up the running call from the Lock Screen or the Dynamic Island.
struct EndCallIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "End call"
  static let isDiscoverable = false

  init() {}

  func perform() async throws -> some IntentResult {
    #if !DUSK_EXTENSION
    await LiveActivityCenter.requestEndCall()
    #endif
    return .result()
  }
}

/// Turns the running call's microphone off or back on.
struct MuteCallIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "Mute call"
  static let isDiscoverable = false

  init() {}

  func perform() async throws -> some IntentResult {
    #if !DUSK_EXTENSION
    await LiveActivityCenter.requestToggleMute()
    #endif
    return .result()
  }
}
