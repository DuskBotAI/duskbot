import Foundation

/// Where a notification tap, open link or system intent leads (protocol.md 2.12 Taps): the place it names first, then
/// the bot and thread once that place's list is in.
public enum OpenRoute: Sendable, Equatable {
  /// Switch to this saved place; the open waits for its list.
  case switchPlace(String)
  /// The list of the right place is not in yet.
  case wait
  /// It names a place this phone does not have, or nothing in the list: its ids mean nothing here.
  case drop
  case open(botId: String, threadId: String?)

  public static func resolve(botId: String?, threadId: String?, environmentId: String?, current: PlaceRecord?, places: [PlaceRecord],
                             bots: [WireBot], loaded: Bool) -> OpenRoute {
    if let environmentId, current?.environmentId != environmentId {
      guard let place = places.first(where: { $0.environmentId == environmentId }) else { return .drop }
      return .switchPlace(place.id)
    }
    guard loaded else { return .wait }
    // a bot deleted since the notification was sent falls back to its thread, else the tap opens nothing
    if let botId, bots.contains(where: { $0.id == botId }) { return .open(botId: botId, threadId: threadId) }
    guard let threadId, let bot = bots.first(where: { $0.threadId == threadId || $0.tasks.contains { $0.threadId == threadId } }) else { return .drop }
    return .open(botId: bot.id, threadId: threadId)
  }
}
