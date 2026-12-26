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

/// How a card that asks for leave is answered on the wrist, by the rule calls follow (shared/live-approval.ts). Security: a
/// purchase and every proposal (a skill, a routine, a profile, a team) is decided on screen, never by words.
public struct WatchApproval: Sendable, Equatable {
  /// Only its own keys answer it.
  public var needsTap: Bool
  /// False when the wrist can't show what would be allowed (a skill's text): it can only be denied here.
  public var canAllow: Bool
  public var buys: Bool
  /// What a purchase comes to, shipping and tax included.
  public var total: String?

  /// Nil for a question, which takes a choice or the person's own words.
  public init?(_ message: WireMessage) {
    guard let card = AskCard(message, botName: "") else { return nil }
    guard case .permission(let permission) = card.ask else { return nil }
    buys = permission.buys
    if case .purchase(_, _, _, let sum, _, _, _) = permission.review, !sum.isEmpty { total = sum }
    needsTap = permission.buys || permission.kind != .tool
    canAllow = permission.kind != .skill
  }

  /// True to allow, false to deny, nil when the words decide nothing and the card stays. Typed words never decide.
  public func decision(for words: String, spoken: Bool) -> Bool? {
    spoken && !needsTap ? SpokenAnswer.consent(words) : nil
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
