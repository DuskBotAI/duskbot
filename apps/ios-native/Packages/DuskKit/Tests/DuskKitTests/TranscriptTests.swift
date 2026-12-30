import Foundation
import Testing
@testable import DuskKit

func runtime(_ type: String, thread: String = "t1", turn: String? = "u1", _ extra: JSONObject = [:]) -> RuntimeEvent {
  var raw: JSONObject = ["type": .string(type), "threadId": .string(thread)]
  if let turn { raw["turnId"] = .string(turn) }
  raw.merge(extra) { $1 }
  return try! RuntimeEvent(raw: raw)
}

@Suite struct ChatRowFilterTests {
  @Test func `hides what the web chat hides`() {
    let hidden: [WireMessage] = [
      row("d", kind: "digest", text: "[digest] · no tool activity"),
      row("a", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("Read"), "ok": .bool(true)])]),
      row("r", extra: ["reaction": .string("👍")]),
      row("q", extra: ["quietRun": .bool(true)]),
      row("s", text: "  nothing new. "),
      row("c", text: "The request was cancelled by the client."),
      row("u", role: "user", text: "[Scheduled routine \"Daily\", do this now:] go"),
      row("o", kind: "options", extra: ["helperFollowup": .bool(true)]),
      row("k", kind: "compaction", text: nil, extra: ["compaction": .object(["by": .string("harness")])]),
      row("l", text: "<SYSTEM_MESSAGE>internal</SYSTEM_MESSAGE>"),
      row("x", kind: "screen", text: nil),
    ]
    for m in hidden { #expect(ChatRowFilter.isHidden(m, botId: "b"), "\(m.id) should hide") }
  }

  @Test func `shows replies, people, status rows, data results and asked-for compactions`() {
    let shown: [WireMessage] = [
      row("t", text: "Hello from the fixture"),
      row("p", role: "user", text: "hi"),
      row("n", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("notice: Reconnected")])]),
      row("st", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("stopped: You stopped this.")])]),
      row("dr", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("query")]), "dataResult": .object(["title": .string("x")])]),
      row("k", kind: "compaction", text: nil, extra: ["compaction": .object(["by": .string("person")])]),
      row("o", kind: "options", extra: ["card": .object(["title": .string("Pick"), "options": .array([])])]),
    ]
    // a stopped turn's row is a cancelled row: hidden; everything else shows
    for m in shown where m.id != "st" { #expect(!ChatRowFilter.isHidden(m, botId: "b"), "\(m.id) should show") }
    #expect(ChatRowFilter.isHidden(shown[3], botId: "b"))
  }

  @Test func `a failed reply shows only when partial`() {
    let failed = row("e", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("error: Usage limit"), "partial": .bool(true)])])
    #expect(!ChatRowFilter.isHidden(failed, botId: "b"))
    let whole = row("e2", kind: "activity", text: nil, extra: ["tool": .object(["name": .string("error: Usage limit")])])
    #expect(ChatRowFilter.isHidden(whole, botId: "b"))
  }
}

@Suite struct TurnStatusTests {
  @Test func `status follows noteTurnEvent`() {
    var live = TurnLive.next(nil, runtime("turn.started"))
    #expect(live == TurnLive(turnId: "u1"))
    live = TurnLive.next(live, runtime("turn.progress", ["activity": .string("read"), "file": .string("a.md"), "itemId": .string("i1")]))
    guard case .step(let step) = live?.status else { Issue.record("no step"); return }
    #expect(step.file == "a.md")
    live = TurnLive.next(live, runtime("turn.progress", ["activity": .string("tool"), "tool": .string("set_status"), "label": .string("Digging in")]))
    #expect(live?.label == "Digging in")
    #expect(live?.status?.itemId == "i1")
    live = TurnLive.next(live, runtime("item.started", ["itemId": .string("i1")]))
    #expect(live?.status != nil)
    live = TurnLive.next(live, runtime("item.started", ["itemId": .string("i2")]))
    #expect(live?.status == nil)
    live = TurnLive.next(live, runtime("content.delta", ["streamKind": .string("reasoning_text"), "delta": .string("hmm")]))
    #expect(live?.status == .thinking && live?.label == "Digging in")
    live = TurnLive.next(live, runtime("content.delta", ["streamKind": .string("assistant_text"), "delta": .string("Hi")]))
    #expect(live?.status == .reply)
    live = TurnLive.next(live, runtime("turn.completed", ["ok": .bool(true)]))
    #expect(live == TurnLive(turnId: "u1", ended: true))
  }

  @Test func `streaming reply assembles deltas, survives a cut, orphans at turn end`() {
    let now = Date()
    var reply = LiveReply.next(nil, runtime("turn.started"), now: now)
    for piece in ["Hello from t", "he fixture, ", "streamed."] {
      reply = LiveReply.next(reply, runtime("content.delta", ["streamKind": .string("assistant_text"), "delta": .string(piece)]), now: now)
    }
    #expect(reply?.text == "Hello from the fixture, streamed.")
    reply = LiveReply.next(reply, runtime("content.delta", ["streamKind": .string("reasoning_text"), "delta": .string("x")]), now: now)
    #expect(reply?.text == "Hello from the fixture, streamed.")
    var cut = reply!
    cut.cut = true
    #expect(LiveReply.next(cut, runtime("content.delta", ["streamKind": .string("assistant_text"), "delta": .string("more")]))?.text == cut.text)
    #expect(LiveReply.next(reply, runtime("turn.completed"), now: now)?.orphanedAt == now)
  }

  @Test func `active branch walks parents from the leaf`() {
    let rows = [row("a", parent: nil), row("b", parent: "a"), row("c", parent: "a"), row("d", parent: "c")]
    #expect(activeBranch(rows, leafId: "d").map(\.id) == ["a", "c", "d"])
    #expect(activeBranch(rows, leafId: "b").map(\.id) == ["a", "b"])
    #expect(activeBranch(rows, leafId: nil).count == 4)
    #expect(activeBranch(rows, leafId: "zz").count == 4)
  }
}

@MainActor
@Suite struct StoreTests {
  func session() -> DuskSession {
    let defaults = UserDefaults(suiteName: "duskkit-tests-\(UUID().uuidString)")!
    return DuskSession(store: PlaceStore(defaults: defaults, secrets: MemorySecretStore()), deviceName: "Test", appVersion: "0.1")
  }

  @Test func `stream frames assemble the live reply, then the landed message replaces it`() {
    let s = session()
    s.chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [row("m0", role: "user", text: "hi")], hasMore: false, activeLeafId: "m0"))
    s.apply(.runtime(runtime("turn.started")))
    s.apply(.runtime(runtime("content.delta", ["streamKind": .string("assistant_text"), "delta": .string("Hel")])))
    s.apply(.runtime(runtime("content.delta", ["streamKind": .string("assistant_text"), "delta": .string("lo")])))
    #expect(s.chat.streamingReply?.text == "Hello")
    #expect(s.chat.turn?.status == .reply)
    #expect(s.chat.isWorking)
    s.apply(.message(threadId: "t1", message: row("m1", text: "Hello", parent: "m0")))
    #expect(s.chat.streamingReply == nil)
    s.apply(.message(threadId: "t1", message: row("m2", kind: "digest", text: "[digest]", parent: "m1")))
    s.apply(.runtime(runtime("turn.completed", ["ok": .bool(true)])))
    #expect(s.chat.visibleMessages.map(\.id) == ["m0", "m1"])
    #expect(s.chat.turn?.ended == true)
    #expect(!s.chat.isWorking)
  }

  @Test func `frames for another thread leave the open chat alone`() {
    let s = session()
    s.chat.present(botId: "b1", threadId: "t1", page: MessagesPage(messages: [], hasMore: false, activeLeafId: nil))
    s.apply(.message(threadId: "t2", message: row("x")))
    s.apply(.runtime(runtime("content.delta", thread: "t2", ["streamKind": .string("assistant_text"), "delta": .string("elsewhere")])))
    #expect(s.chat.messages.isEmpty)
    #expect(s.chat.streamingReply == nil)
    #expect(s.live.replies["t2"]?.text == "elsewhere")
  }

  @Test func `home folders follow the shared order, then the workspace order`() throws {
    let s = session()
    func bot(_ id: String, _ section: String?) -> JSONValue {
      var raw: JSONObject = ["id": .string(id), "threadId": .string("t-\(id)"), "name": .string(id)]
      if let section { raw["section"] = .string(section) }
      return .object(raw)
    }
    let snapshot = try JSONValue.object([
      "bots": .array([bot("a", "Work"), bot("b", nil), bot("c", "Home"), bot("d", "Work")]),
      "sections": .array([.string("Work"), .string("Home")]),
    ]).decode(BotsSnapshot.self)
    s.home.apply(snapshot)
    #expect(s.home.folders.map(\.name) == ["Work", "Home"])
    #expect(s.home.folders[0].bots.map(\.id) == ["a", "d"])
    #expect(s.home.looseBots.map(\.id) == ["b"])
    s.home.applyPrefs([HomeStore.simpleOrderPref: SyncedPref(value: .string(#"["builtin:pinned","section:Home","section:Work","builtin:bots"]"#), at: 1)])
    #expect(s.home.folders.map(\.name) == ["Home", "Work"])
    s.apply(.botsOrder(botIds: ["d", "c", "b", "a"]))
    #expect(s.home.bots.map(\.id) == ["d", "c", "b", "a"])
  }

  @Test func `attachment tags escape attribute values`() {
    #expect(ChatStore.attributeEscaped("a\"b<c>&\n") == "a&quot;b&lt;c&gt;&amp;&#10;")
  }
}
