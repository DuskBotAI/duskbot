import Foundation

/// A place this phone just forgot, with the bots and threads it held, for clearing what is kept per bot.
public struct ForgottenPlace: Sendable, Hashable {
  public var record: PlaceRecord
  public var botIds: [String]
  public var threadIds: [String]
  public var roomIds: [String]
}
