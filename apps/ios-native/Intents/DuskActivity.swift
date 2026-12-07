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
  }

  var kind: Kind
  var botId: String
  var botName: String
  /// The identity colour name.
  var color: String
  var environmentId: String?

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
