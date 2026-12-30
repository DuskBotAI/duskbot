import Foundation

/// Keeps a text field and the draft it edits in agreement. Either side can move first: the person types into the field,
/// or the app replaces the draft (a send clears it, dictation fills it, another chat's draft loads). A keystroke the
/// field applied to text the app had already replaced is replayed onto the new draft, so a send's text never comes back.
public struct ComposerFieldSync: Equatable, Sendable {
  /// What the field shows: the draft, then any dictation words not settled yet.
  public private(set) var field: String
  /// The draft the field shows.
  public private(set) var draft: String
  public private(set) var tail: String
  /// Set while the field writes its own edit into the app's draft. SwiftUI can update the view from inside that write,
  /// still holding the draft from before it (iOS 27.2), so `bind` leaves the field alone until the write returns.
  public var writing = false

  public init(draft: String = "", tail: String = "") {
    self.field = draft + tail
    self.draft = draft
    self.tail = tail
  }

  /// The field's text after a person's edit, and where the caret goes when the field has to be rewritten to it.
  public struct Edit: Equatable, Sendable {
    public var draft: String
    /// A UTF-16 offset, set only when the field must be rewritten to `draft`.
    public var caret: Int?
  }

  /// The app's draft and dictation tail as the view sees them now. Returns the text to put in the field, or nil when the
  /// field already shows it. While the field is composing (marked text) the write waits: the next call or edit applies it.
  public mutating func bind(_ draft: String, tail: String, composing: Bool) -> String? {
    guard !writing, draft != self.draft || tail != self.tail, !composing else { return nil }
    self.draft = draft
    self.tail = tail
    field = draft + tail
    return field
  }

  /// The field changed to `text` under the person's hand while the app's draft is `current`.
  public mutating func edited(_ text: String, current: String) -> Edit {
    let edit: Edit
    if current == draft {
      edit = Edit(draft: text, caret: nil)
    } else {
      edit = Self.replay(from: field, to: text, onto: current)
    }
    draft = edit.draft
    tail = ""
    field = edit.draft
    return edit
  }

  /// Applies the change between `old` and `new` to `base`: what was inserted lands at the same place when `base` still
  /// starts the same way, else at its end. A change that rewrote text `base` no longer holds (an autocorrection of the
  /// sent words) is dropped.
  static func replay(from old: String, to new: String, onto base: String) -> Edit {
    let a = Array(old), b = Array(new), c = Array(base)
    var prefix = 0
    while prefix < a.count, prefix < b.count, a[prefix] == b[prefix] { prefix += 1 }
    var suffix = 0
    while suffix < a.count - prefix, suffix < b.count - prefix, a[a.count - 1 - suffix] == b[b.count - 1 - suffix] { suffix += 1 }
    let removed = a[prefix..<(a.count - suffix)]
    let inserted = b[prefix..<(b.count - suffix)]
    let result: [Character]
    let caret: Int
    if c.starts(with: a[..<prefix]) {
      let rest = c[prefix...].starts(with: removed) ? prefix + removed.count : prefix
      result = Array(c[..<prefix]) + inserted + c[rest...]
      caret = prefix + inserted.count
    } else if removed.isEmpty {
      result = c + inserted
      caret = result.count
    } else {
      result = c
      caret = result.count
    }
    return Edit(draft: String(result), caret: String(result[..<caret]).utf16.count)
  }
}
