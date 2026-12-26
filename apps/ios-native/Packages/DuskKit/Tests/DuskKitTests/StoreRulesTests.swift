import Foundation
import Testing
@testable import DuskKit

/// The App Store build sells nothing and points at nothing to buy (guideline 3.1.1), as the 1.6 store build did.
@Suite struct StoreRulesTests {
  @Test func `what's new leaves out every line about plans, trials and prices`() throws {
    let money = [
      "Free trials of dusk cloud need a debit or credit card, and each card gets one free trial.", "Team plans start paid, with no free trial.",
      "Upgrading to another plan during a free trial ends the trial and starts the paid plan right away.", "dusk cloud Starter runs 12 bots instead of 5.",
      "Cancelling during the free trial keeps your dusk cloud running until the trial ends.", "Now $20 a month.",
    ]
    let kept = ["Open and download on a document card work.", "A sheet iPhone refuses to show no longer freezes the app.", "Ready-made weather, scores and stocks cards, with prompts to try them."]
    let items = (money + kept).map { JSONValue.object(["text": .string($0), "area": .string("all"), "kind": .string("new")]) }
    let raw: JSONObject = ["releases": .array([.object(["version": .string("1.0"), "title": .string("Cheaper plans"), "items": .array(items)]),
                                               .object(["version": .string("0.9"), "items": .array([.object(["text": .string("Team plans start paid.")])])])])]
    let notes = ReleaseNotes.parse(raw)
    #expect(notes.map(\.version) == ["1.0"])
    #expect(notes[0].items.map(\.text) == kept)
    #expect(notes[0].title == nil)
  }

  @Test func `a page limit says how to make room, never to upgrade`() throws {
    let row = try JSONDecoder().decode(WireMessage.self, from: Data(#"{"id":"m","role":"bot","kind":"text","at":1,"text":"Upgrade to Pro for more pages.","publishedPage":{"state":"limit","title":"Menu","message":"Upgrade your plan","usage":{"pages":5,"limit":5},"upgrade":true}}"#.utf8))
    #expect(ChatRowShape.of(row, botName: "Nova", text: row.text ?? "") == .standIn(StandIn(title: "Menu", sentence: "You've used all 5 pages. Unpublish a page to make room.")))
  }

  @Test func `no screen names a plan, a price or a way to buy`() throws {
    let app = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../../").standardizedFileURL
    let forbidden = /(?i)"[^"\n]*\b(manage plan|plans? and billing|upgrade|free trial|paid until|subscribe|buy|bot limit|per month|a month)\b[^"\n]*"|webPage\(|dusk\.bot\/(pricing|billing|cloud|plans)/
    for folder in ["App/Sources", "Intents", "Widgets", "ShareExtension", "NotificationService"] {
      let files = try #require(FileManager.default.enumerator(at: app.appending(path: folder), includingPropertiesForKeys: nil))
      for case let file as URL in files where file.pathExtension == "swift" {
        for (index, line) in try String(contentsOf: file, encoding: .utf8).components(separatedBy: "\n").enumerated() where !line.trimmingCharacters(in: .whitespaces).hasPrefix("//") {
          #expect(line.firstMatch(of: forbidden) == nil, "\(file.lastPathComponent):\(index + 1) \(line.trimmingCharacters(in: .whitespaces))")
        }
      }
    }
  }
}
