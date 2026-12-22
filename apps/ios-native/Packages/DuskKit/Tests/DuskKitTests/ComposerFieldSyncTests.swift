import Testing
@testable import DuskKit

/// A text field, the draft it edits and the sync between them, driven one event at a time in the orders iOS can
/// deliver them.
private struct Composer {
  var sync = ComposerFieldSync()
  var field = ""
  var draft = ""
  var composing = false
  var sent: [String] = []
  /// Times the app wrote over the field. Each one can move the caret under the person's hand.
  var rewrites = 0

  mutating func viewUpdate(tail: String = "") {
    if let shown = sync.bind(draft, tail: tail, composing: composing) {
      field = shown
      rewrites += 1
    }
  }

  /// `updateDuringWrite` runs a view update inside the write of the edit, before the draft holds it, as SwiftUI does
  /// when other changes are pending.
  mutating func fieldChanged(to text: String, updateDuringWrite: Bool = false) {
    field = text
    let edit = sync.edited(text, current: draft)
    if edit.caret != nil { field = edit.draft }
    sync.writing = true
    if updateDuringWrite { viewUpdate() }
    draft = edit.draft
    sync.writing = false
  }

  mutating func type(_ characters: String, updateDuringWrite: Bool = false) {
    for character in characters { fieldChanged(to: field + String(character), updateDuringWrite: updateDuringWrite) }
  }

  /// `updateDuringClear` runs a view update inside the clear, before the draft is empty.
  mutating func send(updateDuringClear: Bool = false) {
    sent.append(draft)
    if updateDuringClear { viewUpdate() }
    draft = ""
  }
}

@Suite struct ComposerFieldSyncTests {
  @Test func `a send applied before the next key leaves the field empty`() {
    var composer = Composer()
    composer.type("base one")
    composer.viewUpdate()
    composer.send()
    composer.viewUpdate()
    #expect(composer.field == "")
    composer.type("base two")
    composer.viewUpdate()
    composer.send()
    composer.viewUpdate()
    #expect(composer.sent == ["base one", "base two"])
    #expect(composer.field == "" && composer.draft == "")
  }

  @Test func `a key that lands between the send and the view update keeps only itself`() {
    var composer = Composer()
    composer.type("base one")
    composer.viewUpdate()
    composer.send()
    composer.type("b")
    composer.viewUpdate()
    #expect(composer.field == "b" && composer.draft == "b")
    composer.type("ase two")
    composer.viewUpdate()
    composer.send()
    composer.viewUpdate()
    #expect(composer.sent == ["base one", "base two"])
    #expect(composer.field == "")
  }

  @Test func `several keys before the view update all survive, in order`() {
    var composer = Composer()
    composer.type("base one")
    composer.send()
    composer.type("base two")
    composer.viewUpdate()
    #expect(composer.field == "base two" && composer.draft == "base two")
  }

  @Test func `a backspace against the old text after a send leaves the field empty`() {
    var composer = Composer()
    composer.type("hello")
    composer.viewUpdate()
    composer.send()
    composer.fieldChanged(to: "hell")
    composer.viewUpdate()
    #expect(composer.sent == ["hello"])
    #expect(composer.field == "" && composer.draft == "")
  }

  @Test func `a send while the field is composing clears it when the composition commits`() {
    var composer = Composer()
    composer.type("base one")
    composer.composing = true
    composer.viewUpdate()
    composer.send()
    composer.viewUpdate()
    #expect(composer.field == "base one")
    composer.composing = false
    composer.fieldChanged(to: "base one")
    composer.viewUpdate()
    #expect(composer.field == "" && composer.draft == "")
    composer.type("base two")
    composer.viewUpdate()
    composer.send()
    #expect(composer.sent == ["base one", "base two"])
  }

  @Test func `a send while composing clears it at the next update once composing ends`() {
    var composer = Composer()
    composer.type("base one")
    composer.composing = true
    composer.send()
    composer.viewUpdate()
    composer.composing = false
    composer.viewUpdate()
    #expect(composer.field == "" && composer.draft == "")
  }

  @Test func `an autocorrection of the sent word after a send is not brought back`() {
    var composer = Composer()
    composer.type("teh")
    composer.viewUpdate()
    composer.send()
    composer.fieldChanged(to: "the ")
    composer.viewUpdate()
    #expect(composer.sent == ["teh"])
    #expect(composer.field == "" && composer.draft == "")
  }

  @Test func `a paste then an immediate send sends the paste and empties the field`() {
    var composer = Composer()
    composer.type("see ")
    composer.fieldChanged(to: "see https://dusk.bot")
    composer.send()
    composer.viewUpdate()
    #expect(composer.sent == ["see https://dusk.bot"])
    #expect(composer.field == "")
  }

  @Test func `dictation words show after the draft and settle into it`() {
    var composer = Composer()
    composer.type("note")
    composer.viewUpdate(tail: " buy milk")
    #expect(composer.field == "note buy milk" && composer.draft == "note")
    composer.draft = "note buy milk"
    composer.viewUpdate()
    #expect(composer.field == "note buy milk")
    composer.send()
    composer.viewUpdate()
    #expect(composer.field == "" && composer.sent == ["note buy milk"])
  }

  @Test func `dictation that settles during a send's window lands in the empty field, not on the sent text`() {
    var composer = Composer()
    composer.type("first")
    composer.viewUpdate()
    composer.send()
    composer.draft = "second"
    composer.viewUpdate()
    #expect(composer.field == "second" && composer.sent == ["first"])
  }

  @Test func `a view update inside the field's own write leaves the field alone`() {
    var composer = Composer()
    composer.type("d", updateDuringWrite: true)
    composer.viewUpdate()
    composer.type("3", updateDuringWrite: true)
    composer.viewUpdate()
    #expect(composer.rewrites == 0)
    #expect(composer.field == "d3" && composer.draft == "d3")
  }

  @Test func `a send after updates inside the writes still empties the field`() {
    var composer = Composer()
    composer.type("n", updateDuringWrite: true)
    composer.send(updateDuringClear: true)
    composer.viewUpdate()
    #expect(composer.field == "" && composer.sent == ["n"])
    composer.type("3", updateDuringWrite: true)
    composer.viewUpdate()
    #expect(composer.field == "3" && composer.draft == "3")
  }

  @Test func `typing never moves the caret or rewrites the field`() {
    var sync = ComposerFieldSync()
    var shown = ""
    for character in "hello there" {
      shown.append(character)
      let edit = sync.edited(shown, current: String(shown.dropLast()))
      #expect(edit == .init(draft: shown, caret: nil))
      #expect(sync.bind(shown, tail: "", composing: false) == nil)
    }
  }

  @Test func `a key replayed onto a cleared draft puts the caret after it`() {
    var sync = ComposerFieldSync()
    _ = sync.edited("base one", current: "")
    let edit = sync.edited("base oneé", current: "")
    #expect(edit == .init(draft: "é", caret: 1))
  }

  @Test(arguments: [
    ("base one", "base oneb", "", "b"),
    ("base one", "xbase one", "", "x"),
    ("ab", "aXb", "", "X"),
    ("hello", "hello!", "other draft", "other draft!"),
    ("hello", "hello!", "hello world", "hello! world"),
    ("hello", "help", "hello there", "help there"),
    ("👍🏽 ok", "👍🏽 okay", "", "ay"),
  ])
  func `replay keeps only what the edit changed`(old: String, new: String, base: String, expected: String) {
    #expect(ComposerFieldSync.replay(from: old, to: new, onto: base).draft == expected)
  }
}
