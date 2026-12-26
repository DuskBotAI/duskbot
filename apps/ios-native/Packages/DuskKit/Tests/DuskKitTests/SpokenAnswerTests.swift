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

  @Test(arguments: ["What does it delete?", "Wait", "I don't think so", "Yes but only the first one", "Okay, what is that?", "Allowed amounts?", "Thursday", "", "sí"])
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
