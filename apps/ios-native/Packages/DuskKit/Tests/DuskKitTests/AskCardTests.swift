import Foundation
import Testing
@testable import DuskKit

/// Permissions and questions in the open chat, in the shapes the server stores them (shared/wire.ts `OptionCardData`).
@MainActor
@Suite(.serialized) struct AskCardTests {
  static let host = "ask.test"

  func row(_ card: String, from: String = "") throws -> WireMessage {
    try JSONDecoder().decode(WireMessage.self, from: Data(#"{"id":"m1","role":"bot","kind":"options","at":5,"parentId":"m0"\#(from),"card":\#(card)}"#.utf8))
  }

  func ask(_ card: String, from: String = "") throws -> AskCard { try #require(AskCard(try row(card, from: from), botName: "Nova")) }

  func permission(_ card: String) throws -> AskCard.Permission {
    guard case .permission(let permission) = try ask(card).ask else { throw DuskError.decoding("not a permission") }
    return permission
  }

  func client() throws -> APIClient { try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session()).gated(by: .open) }

  static func command(_ extra: String = "") -> String {
    #"{"title":"Bash","subtitle":"lp agenda.pdf","options":["Allow","Deny"],"requestType":"permission","requestId":"r1","tool":"Bash"\#(extra)}"#
  }

  func bodies(_ path: String = "/api/threads/t1/respond") -> [JSONValue] { StubProtocol.seen(host: Self.host).filter { $0.url.path == path }.compactMap(\.body) }

  // MARK: what a card says

  @Test func `a command is asked for in plain words with the command shown whole`() throws {
    let card = try permission(Self.command(#","allowKey":"Bash(lp:*)""#))
    #expect(card.line == "Nova wants to run a command" && card.inline == "lp agenda.pdf" && card.inlineIsCode && card.detail == nil)
    #expect([card.denyLabel, card.always?.label, card.allowLabel] == ["Deny", "Always allow", "Allow once"])
    #expect(card.always == .key("Bash(lp:*)"))
  }

  @Test func `each kind of card keeps the web's words and answers`() throws {
    func card(_ extra: String, tool: String = "x", title: String = "Change it?", options: String = #"["Set up team","Cancel"]"#, subtitle: String = "Gmail · Send email") throws -> AskCard.Permission {
      try permission(#"{"title":"\#(title)","subtitle":"\#(subtitle)","options":\#(options),"requestId":"r1","tool":"\#(tool)",\#(extra)}"#)
    }
    let outbound = try card(#""outboundRequest":{"tool":"GMAIL_SEND","app":"Gmail","calls":[{"app":"Gmail","label":"Send email"},{"app":"Gmail","label":"Send email"}]}"#)
    #expect(outbound.line == "Send to Gmail?" && outbound.summary == "Send email ×2")
    let app = try card(#""appAction":{"app":"Notion","action":"create a page","target":"Launch checklist"}"#)
    #expect(app.line == "Create a page in Notion: Launch checklist")
    let team = try card(#""teamSetupRequest":{"x":1},"allowSession":true"#)
    #expect([team.line, team.allowLabel, team.denyLabel] == ["Change it?", "Set up team", "Cancel"] && team.always == nil)
    let computer = try card(#""yourComputer":{"app":"Chrome","site":"calendar.google.com"},"allowKey":"k""#)
    #expect(computer.line == "I need to use your Chrome where you're signed in to calendar.google.com. Allow once?" && computer.always == nil)
    let buy = try card(#""purchase":{"merchant":"Bookshop","items":[{"name":"Atlas","quantity":1,"price":"$30"}],"total":"$34"},"allowKey":"k""#)
    #expect([buy.line, buy.allowLabel, buy.denyLabel] == ["Confirm purchase", "Confirm purchase", "Cancel"] && buy.always == nil)
    let skill = try card(#""skillRequest":{"action":"create","name":"x"}"#)
    #expect(skill.allowLabel == "Enable" && !skill.canAllow)
    let reviewed = try card(#""skillRequest":{"action":"update","name":"x","preview":"text","sha256":"\#(String(repeating: "a", count: 64))"}"#)
    #expect(reviewed.allowLabel == "Update" && reviewed.canAllow)
  }

  @Test func `characters that hide or turn a command around are spelled out`() throws {
    let card = try permission(#"{"title":"Bash","subtitle":"rm a\u202Etxt.b\u200B","options":[],"requestId":"r1","tool":"Bash"}"#)
    #expect(card.inline == "rm a[U+202E]txt.b[U+200B]")
    #expect(AskWords.revealed("1\u{200B}2") == "1[U+200B]2")
    #expect(AskWords.revealed("done 👩🏽‍💻 ❤️ नमस्ते") == "done 👩🏽‍💻 ❤️ नमस्ते")
  }

  @Test func `a card nobody can answer any more keeps one line and no buttons`() throws {
    #expect(try ask(Self.command(#","expired":true"#)).ending == .line("Run a command · No answer in time. It did not run"))
    #expect(try ask(Self.command(#","stopped":true"#)).ending == .line("Run a command · Stopped"))
    #expect(try ask(Self.command(#","answered":"allow""#)).ending == .line("Run a command · Allowed"))
    #expect(try ask(Self.command(#","answered":"deny""#)).ending == .line("Run a command · Denied"))
    #expect(try ask(Self.command(#","routineRequest":{"operation":{"action":"pause"}}"#)).isWaiting == false)
    #expect(try ask(Self.command(#","routineRequest":{"operation":{"action":"create","routine":{"probe":{"kind":"script"}}}}"#)).isWaiting)
    let question = #"{"title":"","subtitle":"Which day?","options":["Mon","Tue"],"requestType":"question","requestId":"r1""#
    #expect(try ask(question + "}").isWaiting)
    #expect(try ask(question + #","answered":"answer","answeredText":"Tue"}"#).ending == .answered(question: "Which day?", answer: "Tue"))
    #expect(try ask(question + #","dismissed":true}"#).ending == .line("Closed without an answer"))
    #expect(try ask(question + #","expired":true}"#).ending == .line("Expired before anyone answered"))
    #expect(AskCard(try row(#"{"title":"Pick one","subtitle":"","options":["A"]}"#), botName: "Nova") == nil)
  }

  // MARK: answering

  @Test func `Allow once, Deny and each Always allow send what the web sends`() async throws {
    func sent(_ card: String, _ decision: AskDesk.Decision, inRoom: Bool = false) async throws -> [JSONValue] {
      StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (200, "{}"), "POST /api/bots/b1/always-allow": (200, "{}"),
                                           "PATCH /api/bots/b1": (200, #"{"bot":{"id":"b1","threadId":"t9","name":"Nova"}}"#)])
      let desk = AskDesk()
      await desk.decide(try ask(card), decision, client: try client(), threadId: "t1", botId: "b1", inRoom: inRoom, grants: ["old"])
      #expect(desk.states["r1"] == .sent)
      return bodies()
    }
    #expect(try await sent(Self.command(), .allow) == [.object(["requestId": .string("r1"), "behavior": .string("allow")])])
    #expect(try await sent(Self.command(), .deny) == [.object(["requestId": .string("r1"), "behavior": .string("deny"), "message": .string("Denied by the user.")])])
    #expect(try await sent(Self.command(#","allowSession":true"#), .always)[0]["always"] == .bool(true))
    #expect(try await sent(Self.command(#","allowTask":true"#), .always)[0]["always"] == .bool(true))
    #expect(try await sent(Self.command(#","commandAllowlist":{"command":"ls","cwd":"/x"}"#), .always)[0]["rememberCommand"] == .bool(true))
    #expect(try await sent(Self.command(#","allowKey":"k""#), .always) == [.object(["requestId": .string("r1"), "behavior": .string("allow")])])
    // the grant is saved before the bot goes on
    #expect(StubProtocol.seen(host: Self.host).map(\.url.path) == ["/api/bots/b1/always-allow", "/api/threads/t1/respond"])
    _ = try await sent(Self.command(#","allowKey":"k""#), .always, inRoom: true)
    #expect(bodies("/api/bots/b1") == [.object(["alwaysAllow": .array([.string("old"), .string("k")])])])
  }

  @Test func `an answer that doesn't land can be sent again, and one nobody waits for says so`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (503, "{}")])
    let desk = AskDesk(), card = try ask(Self.command())
    await desk.decide(card, .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(desk.states["r1"] == .failed(AskDesk.answerFailed) && !desk.isBusy("r1"))
    await desk.decide(card, .allow, client: nil, threadId: "t1", botId: "b1")
    #expect(desk.states["r1"] == .failed(AskDesk.answerFailed))
    StubProtocol.set(host: Self.host, "POST /api/threads/t1/respond", (200, #"{"outcome":"unavailable"}"#))
    await desk.decide(card, .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(desk.states["r1"] == .closed(AskDesk.permissionClosed) && desk.isBusy("r1"))
    let before = bodies().count
    await desk.decide(card, .allow, client: try client(), threadId: "t1", botId: "b1")
    await desk.decide(try ask(Self.command(#","answered":"deny""#)), .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(bodies().count == before)
  }

  @Test func `a skill whose text was not shown cannot be allowed`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (200, "{}")])
    await AskDesk().decide(try ask(Self.command(#","skillRequest":{"action":"create"}"#)), .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(bodies().isEmpty)
  }

  @Test func `questions send the choice, own words, or each question with its answers`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (200, "{}")])
    let desk = AskDesk()
    let plain = try ask(#"{"title":"","subtitle":"Which day?","options":["Mon","Tue"],"requestType":"question","requestId":"r1"}"#)
    await desk.answer(plain, client: try client(), threadId: "t1")
    #expect(bodies().isEmpty)
    desk.drafts["r1", default: .init()].picked[0] = ["Tue"]
    await desk.answer(plain, client: try client(), threadId: "t1")
    #expect(bodies() == [.object(["requestId": .string("r1"), "behavior": .string("answer"), "message": .string("Tue")])])

    let set = try ask(#"""
    {"title":"","subtitle":"","options":[],"requestId":"r2","questionRequest":{"version":1,"questions":[
      {"question":"Which days?","header":"Days","multiSelect":true,"options":[{"label":"Mon"},{"label":"Tue","description":"after 3"},{"label":"Tue"}]},
      {"question":"Anything else?","options":[]}]}}
    """#)
    guard case .questions(let questions) = set.ask else { Issue.record("not questions"); return }
    #expect(questions[0].options.map(\.label) == ["Mon", "Tue"] && questions[0].options[1].detail == "after 3" && questions[1].takesWords)
    desk.drafts["r2"] = .init()
    desk.drafts["r2"]?.picked[0] = ["Mon", "Tue"]
    #expect(!desk.isComplete("r2", questions))
    desk.drafts["r2"]?.words[1] = " no "
    await desk.answer(set, client: try client(), threadId: "t1")
    let message = "The user answered your questions.\n\nQ: Which days?\nA: Mon, Tue\n\nQ: Anything else?\nA: no"
    #expect(bodies().last?["message"] == .string(message))
    #expect(AskQuestion.shown(message) == "Mon, Tue\nno")
    let lines = AskQuestion.message([AskQuestion(question: "Q")], answers: [["a\nQ: b"]])
    #expect(lines.contains("Answers (JSON):") && AskQuestion.shown(lines) == "a\nQ: b")
  }

  @Test func `an edited mail goes out as edited, and a bad address holds it`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/threads/t1/respond": (200, "{}")])
    let card = try ask(Self.command(#","email":{"app":"Gmail","to":["a@b.co"],"subject":"Hi","body":"Hello"}"#))
    let desk = AskDesk()
    var edit = AskDesk.Draft.Edit()
    (edit.to, edit.subject, edit.body) = ("nobody", "Hi", "Hello there")
    desk.drafts["r1", default: .init()].edit = edit
    await desk.decide(card, .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(bodies().isEmpty)
    desk.drafts["r1"]?.edit?.to = "a@b.co, c@d.org"
    await desk.decide(card, .allow, client: try client(), threadId: "t1", botId: "b1")
    #expect(bodies().last?["edits"] == .object(["to": .array([.string("a@b.co"), .string("c@d.org")]), "subject": .string("Hi"), "body": .string("Hello there")]))
  }

  // MARK: the wrist

  @Test func `on the watch a clear spoken yes allows a plain ask, and never a purchase or a proposal`() throws {
    func approval(_ card: String) throws -> WatchApproval { try #require(WatchApproval(try row(card))) }
    let plain = try approval(Self.command())
    #expect(plain.decision(for: "yes", spoken: true) == true && plain.decision(for: "no", spoken: true) == false)
    #expect(plain.decision(for: "yes", spoken: false) == nil)
    // as the server stores it: no requestType
    let buy = try approval(#"{"title":"Confirm purchase","subtitle":"Total $38.00","options":["Confirm purchase","Cancel"],"requestId":"r1","tool":"confirm_purchase","purchase":{"merchant":"Daunt Books","items":[],"total":"$38.00"},"outboundRequest":{"tool":"confirm_purchase","app":null,"purchase":true}}"#)
    #expect(buy.buys && buy.needsTap && buy.canAllow && buy.total == "$38.00" && plain.total == nil)
    let team = try approval(Self.command(#","teamSetupRequest":{"x":1}"#))
    let skill = try approval(Self.command(#","skillRequest":{"action":"create"}"#))
    #expect(team.needsTap && team.canAllow && skill.needsTap && !skill.canAllow)
    for words in ["yes", "confirm purchase", "go ahead", "no"] {
      for card in [buy, team, skill] { #expect(card.decision(for: words, spoken: true) == nil) }
    }
    #expect(WatchApproval(try row(#"{"title":"","subtitle":"Which day?","options":["Mon"],"requestType":"question","requestId":"r1"}"#)) == nil)
  }

  // MARK: the chat around a card

  @Test func `words typed in the composer never answer a card, whatever they say`() async throws {
    StubProtocol.reset(host: Self.host, ["POST /api/bots/b1/messages": (503, "{}")])
    let chat = ChatStore(live: LiveTurnsStore())
    chat.client = try client()
    chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [try row(Self.command())], hasMore: false, activeLeafId: "m1"))
    #expect(chat.waitsOnPerson)
    for words in ["Allow", "yes", "allow once", "Always allow"] { _ = await chat.send(words) }
    #expect(StubProtocol.seen(host: Self.host).count == 4)
    #expect(StubProtocol.seen(host: Self.host).allSatisfy { $0.url.path == "/api/bots/b1/messages" })
    #expect(AskCard(try row(Self.command()), botName: "Nova")?.isWaiting == true)
    // words waiting below the card leave the bot waiting too, for as long as the place says so
    let home = HomeStore()
    chat.home = home
    #expect(!chat.waitsOnPerson)
    home.apply(BotsSnapshot(bots: [try JSONDecoder().decode(WireBot.self, from: Data(#"{"id":"b1","threadId":"t1","name":"Nova","activity":"waiting-on-you"}"#.utf8))], groups: [], sections: []))
    #expect(chat.waitsOnPerson)
  }

  @Test func `an answer given elsewhere settles the open card`() throws {
    let chat = ChatStore(live: LiveTurnsStore())
    chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [try row(Self.command())], hasMore: false, activeLeafId: "m1"))
    #expect(chat.waitsOnPerson && chat.visibleMessages.count == 1)
    chat.apply(.messagePatch(threadId: "t1", message: try row(Self.command(#","answered":"allow""#))))
    #expect(!chat.waitsOnPerson)
    #expect(chat.visibleMessages.count == 1)
  }

  @Test func `a room's card names the member that asks`() throws {
    let card = try ask(Self.command(), from: #","from":{"botId":"b7","name":"Tally"}"#)
    guard case .permission(let permission) = card.ask else { Issue.record("not a permission"); return }
    #expect(card.askerId == "b7" && permission.line == "Tally wants to run a command")
  }
}
