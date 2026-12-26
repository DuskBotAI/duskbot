import Foundation
import Testing
@testable import DuskKit

/// A card written as docs/chat-cards.md gives it, for comparing with what the web reader made of the same lines.
private enum CardJSON {
  static func number(_ value: Double) -> Any { value.isFinite ? value : NSNull() }

  static func sum(_ sum: CardSum) -> Any {
    switch sum {
    case .number(let value): number(value)
    case .name(let key): ["name": key]
    case .apply(let name, let parts): [name] + parts.map(Self.sum)
    }
  }

  static func card(_ card: ChatCard) -> [String: Any] {
    let values = card.values()
    let items = card.items.map { item -> [String: Any] in
      switch item {
      case .title(let text): return ["kind": "title", "text": text]
      case .section(let text): return ["kind": "section", "text": text]
      case .text(let text): return ["kind": "text", "text": text]
      case .button(let text): return ["kind": "button", "text": text]
      case .fact(let label, let value): return ["kind": "fact", "label": label, "value": value]
      case .progress(let label, let value, let ratio): return ["kind": "progress", "label": label, "value": value, "ratio": ratio]
      case .chart(let label, let points):
        return ["kind": "chart", "label": label, "points": points.map { ["label": $0.label, "value": number($0.value), "text": $0.text] }]
      case .step(let text, let done): return ["kind": "step", "text": text, "done": done]
      case .table(let rows, let head): return ["kind": "table", "rows": rows, "head": head]
      case .event(let when, let text): return ["kind": "event", "when": when, "text": text]
      case .day(let day):
        var out: [String: Any] = ["kind": "day", "label": day.label, "value": day.value, "text": day.text, "high": day.high, "unit": day.unit]
        if let low = day.low { out["low"] = low }
        return out
      case .score(let label, let home, let away):
        return ["kind": "score", "label": label, "sides": [home, away].map { ["name": $0.name, "score": $0.score] }]
      case .slider(let one):
        return ["kind": "slider", "key": one.key, "label": one.label, "min": one.min, "max": one.max, "step": one.step, "start": one.start,
                "prefix": one.prefix, "suffix": one.suffix, "shown": one.shown(one.start)]
      case .result(let one):
        var out: [String: Any] = ["kind": "result", "key": one.key, "label": one.label, "sum": sum(one.formula.sum), "prefix": one.prefix,
                                  "unit": one.formula.unit, "shown": one.shown(values)]
        if one.working { out["working"] = true }
        return out
      }
    }
    return ["template": card.template.rawValue, "items": items, "constants": card.constants.mapValues(number)]
  }

  static func same(_ a: Any?, _ b: Any?) -> Bool {
    switch (a ?? NSNull(), b ?? NSNull()) {
    case (let a as [String: Any], let b as [String: Any]): a.count == b.count && a.allSatisfy { same($0.value, b[$0.key]) }
    case (let a as [Any], let b as [Any]): a.count == b.count && zip(a, b).allSatisfy { same($0, $1) }
    case (let a as NSNumber, let b as NSNumber): a.doubleValue == b.doubleValue || abs(a.doubleValue - b.doubleValue) <= 1e-14 * abs(a.doubleValue)
    case (let a as String, let b as String): a == b
    case (is NSNull, is NSNull): true
    default: false
    }
  }

  static func text(_ value: Any?) -> String {
    (try? JSONSerialization.data(withJSONObject: value ?? NSNull(), options: [.fragmentsAllowed, .sortedKeys])).map { String(decoding: $0, as: UTF8.self) } ?? "none"
  }
}

@Suite struct ChatCardFormatTests {
  /// A copy of shared/fixtures/chat-card-format.json, which every app that draws cards is held to.
  static func fixtures() throws -> [[String: Any]] {
    let url = try #require(Bundle.module.url(forResource: "Resources/chat-card-format", withExtension: "json"))
    return try #require(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [[String: Any]])
  }

  @Test func `reads every line of the format as the shared fixtures say`() throws {
    let all = try Self.fixtures()
    #expect(all.count >= 30)
    for one in all {
      let name = one["name"] as? String ?? ""
      if let reply = one["reply"] as? String {
        let blocks = CardReply.blocks(reply).map { ["kind": $0.isCard ? "card" : "markdown", $0.isCard ? "lines" : "text": $0.text] }
        #expect(CardJSON.same(blocks, one["blocks"]), "\(name): \(CardJSON.text(blocks))")
        continue
      }
      let fence = one["fence"] as? String ?? "card", open = one["open"] as? Bool ?? false
      let block = try #require(CardReply.blocks("```\(fence)\(open ? " open" : "")\n\(one["lines"] as? String ?? "")\n```").first)
      #expect(block.asked?.rawValue == one["asked"] as? String, "\(name)")
      let card = ChatCard.read(block.text, asked: block.asked, open: block.open)
      let drawn = card.map(CardJSON.card)
      #expect(CardJSON.same(drawn, one["card"]), "\(name): \(CardJSON.text(drawn)) is not \(CardJSON.text(one["card"]))")
      guard let card else { continue }
      #expect(card.plainLines() == one["plain"] as? [String], "\(name)")
      if let move = one["move"] as? [String: Double] {
        let values = card.values(at: move)
        let moved = card.items.reduce(into: [String: String]()) { if case .result(let result) = $1 { $0[result.key] = result.shown(values) } }
        #expect(moved == one["moved"] as? [String: String], "\(name)")
      }
    }
  }

  /// `DUSK_CARD_CORPUS` names a file of what the web reader made of many real and noisy replies.
  @Test(.enabled(if: ProcessInfo.processInfo.environment["DUSK_CARD_CORPUS"] != nil))
  func `reads a whole corpus as the web reader does`() throws {
    let path = try #require(ProcessInfo.processInfo.environment["DUSK_CARD_CORPUS"])
    let all = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: URL(filePath: path))) as? [[String: Any]])
    var wrong = 0
    for one in all {
      let source = one["source"] as? String ?? ""
      if one["reply"] as? Bool == true {
        let blocks = CardReply.blocks(source).map { ["card": $0.isCard, "text": $0.text] as [String: Any] }
        if !CardJSON.same(blocks, one["blocks"]) {
          wrong += 1
          if wrong < 12 { Issue.record("\(source.debugDescription)\n\(CardJSON.text(blocks))\n\(CardJSON.text(one["blocks"]))") }
        }
        continue
      }
      let card = ChatCard.read(source, asked: (one["asked"] as? String).flatMap(ChatCard.Template.init), open: one["open"] as? Bool ?? false)
      let drawn = card.map(CardJSON.card), plain = card?.plainLines()
      if !CardJSON.same(drawn, one["card"]) || !CardJSON.same(plain, one["plain"]) {
        wrong += 1
        if wrong < 12 { Issue.record("\(source.debugDescription)\n\(CardJSON.text(drawn))\n\(CardJSON.text(one["card"]))\n\(CardJSON.text(plain))") }
      }
    }
    print("cards read: \(all.count), different: \(wrong)")
    #expect(wrong == 0)
  }
}

@Suite struct ChatCardTests {
  private let dinner = "# Dinner bill\nBill: $20 to $200, $60\nTip: 0% to 30%, 18%\nTotal = Bill * (1 + Tip / 100)"

  @Test func `a slider snaps to its steps and stays inside its ends`() throws {
    let card = try #require(ChatCard.read(dinner))
    guard case .slider(let bill) = card.items[1] else { return #expect(Bool(false), "no slider") }
    #expect(bill.snapped(61.4) == 61)
    #expect(bill.snapped(-5) == 20)
    #expect(bill.snapped(900) == 200)
    #expect(bill.place(110) == 0.5)
  }

  @Test func `a dragged handle never leaps and ends up under the finger`() {
    var slow = SliderDrag(from: 0.2, distance: 10)
    #expect(slow.place(10, width: 400) == 0.2)
    #expect(abs(slow.place(34, width: 400) - (0.2 + 29.0 / 400)) < 1e-9)
    #expect(slow.place(58, width: 400) == 0.2 + 58.0 / 400)
    // caught up, it stays so on the way back
    #expect(slow.place(20, width: 400) == 0.2 + 20.0 / 400)
    // a flick is known late, and still arrives
    var flick = SliderDrag(from: 1, distance: -107)
    #expect(flick.place(-107, width: 360) == 1)
    #expect(flick.place(-378, width: 360) == 0)
    #expect(SliderDrag(from: 0.5, distance: 40).end(40, width: 400) == 0.6)
    #expect(SliderDrag(from: 0.5, distance: 40).end(4000, width: 400) == 1)
  }

  @Test func `a formula never runs anything but arithmetic`() {
    for source in ["alert(1)", "constructor", "a.b", "1 +", "(1", "2 3", "x => 1", "1; 2", "FUNCTION(self, 'x')", String(repeating: "(", count: 300), String(repeating: "A", count: 400)] {
      #expect(CardFormulaReader.compile(source, FormulaNames()) == nil, "\(source)")
    }
  }

  @Test func `a reply keeps its order, and buttons after a card join it`() throws {
    let pieces = try #require(CardReply.pieces("Here:\n\n```card\nGate: B12\n```\n[Check in]\n\nBye"))
    #expect(pieces.count == 3)
    guard case .markdown(let first) = pieces[0], case .card(let card, _) = pieces[1], case .markdown(let last) = pieces[2] else { return #expect(Bool(false), "wrong order") }
    #expect(first.contains("Here:"))
    #expect(card.items.last == .button("Check in"))
    #expect(last.contains("Bye"))
  }

  @Test func `a broken card is plain text and a code block is left alone`() {
    #expect(CardReply.pieces("Hi\n\n```card\nJust words here.\n```") == [.markdown("Hi\n\n\nJust words here.")])
    #expect(CardReply.pieces("```js\nGate: 1\n```") == nil)
    #expect(CardReply.pieces("No fence at all") == nil)
    #expect(CardReply.plain("```js\nGate: 1\n```") == "```js\nGate: 1\n```")
    #expect(CardReply.plain("Here you go:\n\n```card\n# Dinner\nBill: $60\n- [x] Book\n[Split it]\n```\nAnything else?")
      == "Here you go:\n\n**Dinner**\nBill: $60\n☑ Book\n→ Split it\n\nAnything else?")
  }

  @Test func `a message is drawn from what the bot wrote and said from its plain lines`() throws {
    let written = "Here:\n\n```card\nGate: B12\n- [ ] Pack\n[Check in]\n```"
    let json = try JSONSerialization.data(withJSONObject: ["id": "m", "role": "bot", "kind": "text", "at": 1, "text": CardReply.plain(written), "written": written])
    let message = try JSONDecoder().decode(WireMessage.self, from: json)
    #expect(CardReply.pieces(of: message)?.count == 2)
    #expect(message.text == "Here:\n\nGate: B12\n☐ Pack\n→ Check in")
    #expect(SpokenText.sentences(of: message.text ?? "") == ["Here:", "Gate:", "B12", "Pack", "Check in"])
    let person = try JSONDecoder().decode(WireMessage.self, from: JSONSerialization.data(withJSONObject: ["id": "u", "role": "user", "kind": "text", "at": 1, "text": written]))
    #expect(CardReply.pieces(of: person) == nil)
  }

  @Test(.timeLimit(.minutes(1))) func `any text at all is read, and quickly`() {
    let bits = ["#", " ", "\n", ":", "=", "[", "]", "(", ")", "x", "-", "*", "|", "%", "$", "0", "12", "3.5", ",", " to ", "sin", "ab", "é", "شمس", "😀", "`", "```", "\r\n", "/", "^", "\\", "°", "{", "<", "Angle", "1,200", "—", "1e999", "\u{0}", "\u{301}"]
    var seed = 11.0
    func random() -> Double {
      seed = (seed * 1_103_515_245 + 12_345).truncatingRemainder(dividingBy: 2_147_483_648)
      return seed / 2_147_483_648
    }
    for _ in 0..<3_000 {
      let source = (0..<(1 + Int(random() * 40))).map { _ in bits[Int(random() * Double(bits.count))] }.joined()
      _ = ChatCard.read(source, open: true)?.values(at: ["angle": .infinity])
      _ = CardReply.plain("```card\n\(source)\n```")
      _ = CardReply.pieces(source)
    }
    let hostile = [String(repeating: "(", count: 5900), String(repeating: "1,", count: 2900), "a: " + String(repeating: "1 ", count: 2900), "A: " + String(repeating: "1,111", count: 1100),
                   String(repeating: "[a](", count: 1400), String(repeating: "*a", count: 2900), "A: 1" + String(repeating: " ", count: 5900) + "x", "# " + String(repeating: "#", count: 5800) + "x",
                   String(repeating: "```", count: 100_000), "```" + String(repeating: " ", count: 400_000), String(repeating: "```card\nA: 1\n", count: 20_000)]
    for source in hostile {
      let took = ContinuousClock().measure {
        _ = ChatCard.read(source)
        _ = CardReply.plain(source)
      }
      #expect(took < .seconds(1), "\(source.prefix(20)) took \(took)")
    }
  }
}
