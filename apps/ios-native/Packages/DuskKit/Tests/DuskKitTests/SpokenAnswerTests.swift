import Testing
@testable import DuskKit

@Suite struct SpokenAnswerTests {
  @Test(arguments: ["Yes.", "yeah", "Okay", "Sure, go ahead.", "Um, yes please", "Allow it", "do it!", "Yes, thank you."])
  func `a clear yes allows`(words: String) {
    #expect(SpokenAnswer.consent(words) == true)
  }

  @Test(arguments: ["No, thanks.", "Nope", "Don't do that", "Don\u{2019}t", "Stop", "uh, no", "Not now", "Cancel that."])
  func `a no denies`(words: String) {
    #expect(SpokenAnswer.consent(words) == false)
  }

  @Test(arguments: ["What does it delete?", "Wait", "I don't think so", "Yes but only the first one", "Okay, what is that?", "Allowed amounts?", "Thursday", "", "yes, wait", "ok what is this",
                    "sure but not now", "I don't know, okay", "yes and also the photos", "yesterday", "okra", "sí", "oui", "ja", "да", "はい", "हाँ", "sim"])
  func `anything else decides nothing`(words: String) {
    #expect(SpokenAnswer.consent(words) == nil)
  }

  @Test func `a choice is named by its whole words`() {
    let days = ["Tuesday morning", "Thursday afternoon", "Next week"]
    #expect(SpokenAnswer.option(days, in: "Thursday afternoon, please.") == "Thursday afternoon")
    #expect(SpokenAnswer.option(days, in: "Tuesday morning or next week") == nil)
    #expect(SpokenAnswer.option(["Yes", "No"], in: "I don't know") == nil)
    #expect(SpokenAnswer.option(["Yes", "No"], in: "No.") == "No")
    #expect(SpokenAnswer.option(["Ship it", "Ship it later"], in: "ship it later") == "Ship it later")
  }
}

@Suite struct WatchQuestionTests {
  private func card(_ id: String, _ request: String, _ extra: JSONObject = [:]) throws -> WireMessage {
    var card: JSONObject = ["requestId": .string(request), "title": .string("Approval needed"), "requestType": .string("permission"), "options": .array([])]
    card.merge(extra) { $1 }
    return try WireMessage(raw: ["id": .string(id), "role": .string("bot"), "kind": .string("options"), "at": .number(1), "card": .object(card)])
  }
  private func says(_ id: String, _ role: String) -> WireMessage { WireMessage(id: id, role: role, text: "words", at: 1) }

  @Test func `a waiting approval is found at once, also behind the person's own message`() throws {
    let rows = [says("a", "bot"), try card("b", "r1"), says("c", "user")]
    #expect(WatchQuestion.pending(in: rows, answered: [], needsPerson: false)?.id == "b")
    #expect(WatchQuestion.pending(in: rows, answered: ["r1"], needsPerson: true) == nil)
  }

  @Test func `one the bot wrote more after shows while it still needs the person, once`() throws {
    let rows = [try card("a", "r1"), says("b", "bot")]
    #expect(WatchQuestion.pending(in: rows, answered: [], needsPerson: false) == nil)
    #expect(WatchQuestion.pending(in: rows, answered: [], needsPerson: true)?.id == "a")
    #expect(WatchQuestion.pending(in: rows, answered: [], needsPerson: true, shown: ["r1"]) == nil)
  }

  @Test(arguments: ["answered", "dismissed", "expired", "stopped"]) func `a settled card never waits`(mark: String) throws {
    #expect(WatchQuestion.pending(in: [try card("a", "r1", [mark: .string("allow")])], answered: [], needsPerson: true) == nil)
  }

  @Test func `speech recorded before the approval showed never answers it`() {
    var turn = WatchAnswerTurn()
    turn.listening(to: nil)
    #expect(turn.taken() == nil)
    turn.listening(to: "r1")
    #expect(turn.taken() == "r1")
    #expect(turn.taken() == nil)
  }

  @Test func `a recording for one question never answers the next`() {
    var turn = WatchAnswerTurn()
    turn.listening(to: "r1")
    #expect(turn.taken() != "r2")
  }

  @Test func `the watch never listens while it reads the question aloud`() {
    #expect(!WatchAnswerTurn.mayListen(speaking: true))
    #expect(WatchAnswerTurn.mayListen(speaking: false))
  }
}
