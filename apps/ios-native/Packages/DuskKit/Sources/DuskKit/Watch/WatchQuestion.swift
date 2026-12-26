import Foundation

/// Which question or approval the wrist shows, and which recordings may answer it.
public enum WatchQuestion {
  /// The request id of a row that still waits for an answer.
  public static func requestId(_ message: WireMessage) -> String? {
    guard let card = message.card, let id = card["requestId"]?.stringValue,
          !["answered", "dismissed", "expired", "stopped"].contains(where: { card[$0].isTruthy }) else { return nil }
    return id
  }

  /// The row waiting for the person: the bot's newest one. While the place says the bot needs the person
  /// (`needsPerson`), also an older one it wrote more after, unless that was `shown` before.
  public static func pending(in rows: [WireMessage], answered: Set<String>, needsPerson: Bool, shown: Set<String> = []) -> WireMessage? {
    if let last = rows.last(where: \.isBot), let id = requestId(last), !answered.contains(id) { return last }
    guard needsPerson else { return nil }
    return rows.last { row in requestId(row).map { !answered.contains($0) && !shown.contains($0) } ?? false }
  }
}

/// Ties a recording to the question it answers. Only a recording that started while that question was on screen, and
/// after the watch had stopped talking, is an answer; anything said earlier is an ordinary message.
public struct WatchAnswerTurn: Sendable, Equatable {
  private var recordingFor: String?
  public init() {}

  /// Whether the microphone may open now: never while the watch itself is talking, or it would hear its own question.
  public static func mayListen(speaking: Bool) -> Bool { !speaking }

  /// The microphone opened with `question` (its request id) on screen, or with none.
  public mutating func listening(to question: String?) { recordingFor = question }

  /// The recording ended or was dropped; returns the question it answers.
  public mutating func taken() -> String? {
    defer { recordingFor = nil }
    return recordingFor
  }
}
