import Foundation
import Observation

/// The person's answers to a bot's cards: what is picked, typed or edited, what is on its way, and why one didn't land.
/// Only `decide` and `answer`, called by a card's own button, ever answer a card; nothing sent from the composer does.
@MainActor
@Observable
public final class AskDesk {
  public enum State: Sendable, Hashable {
    case sending
    /// Taken by the place; the card settles when its row says so.
    case sent
    /// Not taken; the card can be answered again.
    case failed(String)
    /// Nobody waits on it any more.
    case closed(String)
  }

  /// What the person has put in a card so far.
  public struct Draft: Sendable, Hashable {
    /// Picked labels by question.
    public var picked: [Int: [String]] = [:]
    /// Own words by question.
    public var words: [Int: String] = [:]
    /// The question shown, of a card with several.
    public var shown = 0
    /// An open edit of a mail or message.
    public var edit: Edit?

    public struct Edit: Sendable, Hashable {
      public var to = ""
      public var subject = ""
      public var body = ""

      public init() {}
    }

    public init() {}

    public func answers(_ index: Int) -> [String] {
      let own = (words[index] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
      return (picked[index] ?? []) + (own.isEmpty ? [] : [String(own.prefix(AskQuestion.longestAnswer))])
    }
  }

  public enum Decision: Sendable, Hashable { case allow, deny, always }

  public private(set) var states: [String: State] = [:]
  public var drafts: [String: Draft] = [:]

  public init() {}

  public static let answerFailed = "Couldn't send your answer. Try again."
  public static let questionClosed = "This question isn't open any more, so your answer wasn't sent. Reply in the chat instead."
  public static let permissionClosed = "This isn't waiting for an answer any more, so nothing was sent."
  public static let alwaysNotKept = "Allowed this once. Always allow couldn't be saved, so it will ask again."

  /// A card's buttons rest while its answer is out, and once nobody waits on it.
  public func isBusy(_ requestId: String) -> Bool {
    switch states[requestId] {
    case .sending, .sent, .closed: true
    case .failed, nil: false
    }
  }

  /// Every question has an answer.
  public func isComplete(_ requestId: String, _ questions: [AskQuestion]) -> Bool {
    let draft = drafts[requestId] ?? Draft()
    return questions.indices.allSatisfy { !draft.answers($0).isEmpty }
  }

  /// The edits an open edit makes; nil when an address doesn't read as one or the text is empty (`draftEdits`).
  public static func edits(_ edit: Draft.Edit, of review: AskCard.Permission.Review) -> JSONObject? {
    guard !edit.body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
    switch review {
    case .email(_, _, _, _, let reply, _):
      if reply { return ["body": .string(edit.body)] }
      let to = edit.to.split(whereSeparator: { ",;".contains($0) }).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
      guard !to.isEmpty, to.allSatisfy({ $0.wholeMatch(of: /[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+/) != nil }) else { return nil }
      return ["to": .array(to.map(JSONValue.string)), "subject": .string(edit.subject), "body": .string(edit.body)]
    case .message: return ["text": .string(edit.body)]
    case .purchase: return nil
    }
  }

  /// Answers a permission. `botId` is the bot that asks, `grants` what it already no longer asks about; a kept "Always allow" is saved before the bot goes on, since it may
  /// ask again within moments.
  public func decide(_ ask: AskCard, _ decision: Decision, client: APIClient?, threadId: String?, botId: String?, inRoom: Bool = false, grants: [String] = []) async {
    guard case .permission(let permission) = ask.ask, ask.isWaiting, !isBusy(ask.requestId) else { return }
    guard decision == .deny || permission.canAllow else { return }
    guard let client, let threadId else { return states[ask.requestId] = .failed(Self.answerFailed) }
    let edit = decision == .deny ? nil : drafts[ask.requestId]?.edit
    var edits: JSONObject?
    if let edit, let review = permission.review {
      guard let made = Self.edits(edit, of: review) else { return }
      edits = made
    }
    states[ask.requestId] = .sending
    var note: String?
    var always: Bool?, remember: Bool?
    if decision == .always {
      switch permission.always {
      case .key(let key):
        guard let botId else { return states[ask.requestId] = .failed(Self.answerFailed) }
        do throws(DuskError) {
          // the grant route knows a bot's own conversations only
          if inRoom {
            let kept = grants.contains(key) ? grants : grants + [key]
            _ = try await client.patchBot(botId: botId, ["alwaysAllow": .array(kept.map(JSONValue.string))])
          } else {
            try await client.alwaysAllow(botId: botId, threadId: threadId, key: key)
          }
        } catch { note = Self.alwaysNotKept }
      case .command: remember = true
      case .session, .task: always = true
      case nil: return states[ask.requestId] = nil
      }
    }
    do throws(DuskError) {
      let outcome = try await client.respond(threadId: threadId, requestId: ask.requestId, behavior: decision == .deny ? "deny" : "allow",
                                             message: decision == .deny ? "Denied by the user." : nil, always: always, rememberCommand: remember,
                                             reviewedSha256: decision == .deny ? nil : permission.reviewedSha256, edits: edits)
      states[ask.requestId] = outcome == .unavailable ? .closed(Self.permissionClosed) : note.map(State.closed) ?? .sent
      drafts[ask.requestId] = nil
    } catch {
      states[ask.requestId] = .failed(Self.answerFailed)
    }
  }

  /// Answers a question card with what its draft holds.
  public func answer(_ ask: AskCard, client: APIClient?, threadId: String?) async {
    guard case .questions(let questions) = ask.ask, ask.isWaiting, !isBusy(ask.requestId), isComplete(ask.requestId, questions) else { return }
    guard let client, let threadId else { return states[ask.requestId] = .failed(Self.answerFailed) }
    let draft = drafts[ask.requestId] ?? Draft()
    let answers = questions.indices.map(draft.answers)
    states[ask.requestId] = .sending
    do throws(DuskError) {
      let words = ask.isStructured ? AskQuestion.message(questions, answers: answers) : answers[0].joined(separator: ", ")
      let outcome = try await client.respond(threadId: threadId, requestId: ask.requestId, behavior: "answer", message: words)
      states[ask.requestId] = outcome == .unavailable ? .closed(Self.questionClosed) : .sent
      drafts[ask.requestId] = nil
    } catch {
      states[ask.requestId] = .failed(Self.answerFailed)
    }
  }
}
