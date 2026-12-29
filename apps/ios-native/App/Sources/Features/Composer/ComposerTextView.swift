import DuskKit
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// The composer's field: grows from one line to five, then scrolls. Return inserts a newline; Command-Return sends from
/// a hardware keyboard. Pasting a picture hands it to `onPasteImages` instead of the text.
struct ComposerTextView: UIViewRepresentable {
  @Binding var text: String
  /// The draft as it is now. `text` reads the value of the last view update, which a send may already have replaced.
  var draft: () -> String
  /// Words dictation has not settled yet, drawn lighter after the text.
  var volatile: String
  var isEditable: Bool
  var caret: Color
  @Binding var height: CGFloat
  @Binding var isFocused: Bool
  var accessibilityLabel: String
  var metrics: Metrics
  var onPasteImages: ([NSItemProvider]) -> Void
  var onCommandReturn: () -> Void

  /// The field's sizes at one text size: the app's own choice in Settings, else the phone's.
  struct Metrics: Equatable {
    let font: UIFont
    let lineHeight: CGFloat

    init(_ size: DynamicTypeSize) {
      let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(size))
      let scale = UIFontMetrics(forTextStyle: .body)
      let base = UIFont(name: "Geist-Regular", size: DuskFont.bubbleSize) ?? UIFont(name: "Geist", size: DuskFont.bubbleSize) ?? .systemFont(ofSize: DuskFont.bubbleSize)
      font = scale.scaledFont(for: base, compatibleWith: traits)
      lineHeight = scale.scaledValue(for: ComposerMetric.lineHeight, compatibleWith: traits)
    }

    var minHeight: CGFloat { max(ComposerMetric.disc, lineHeight) }
    var maxHeight: CGFloat { lineHeight * ComposerMetric.maxLines + 2 * verticalInset }
    var verticalInset: CGFloat { max(0, (ComposerMetric.disc - lineHeight) / 2) }
    var insets: UIEdgeInsets { UIEdgeInsets(top: verticalInset, left: 0, bottom: verticalInset, right: 0) }
  }

  func makeCoordinator() -> Coordinator { Coordinator(self) }

  func makeUIView(context: Context) -> FieldView {
    let view = FieldView()
    view.delegate = context.coordinator
    view.backgroundColor = .clear
    view.textContainerInset = metrics.insets
    view.textContainer.lineFragmentPadding = 0
    view.isScrollEnabled = true
    view.showsVerticalScrollIndicator = false
    view.alwaysBounceVertical = false
    view.keyboardDismissMode = .none
    view.autocorrectionType = .default
    view.smartInsertDeleteType = .default
    view.returnKeyType = .default
    // an empty content type keeps iOS 27 from floating an "AutoFill" key over the chat
    view.textContentType = UITextContentType(rawValue: "")
    view.typingAttributes = metrics.attributes(ink: UIColor(DuskColor.ink))
    view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    view.setContentHuggingPriority(.defaultLow, for: .horizontal)
    view.onWidthChange = { [weak coordinator = context.coordinator, weak view] in
      guard let coordinator, let view else { return }
      coordinator.measure(view)
    }
    return view
  }

  func updateUIView(_ view: FieldView, context: Context) {
    context.coordinator.parent = self
    view.onPasteImages = onPasteImages
    view.onCommandReturn = onCommandReturn
    view.tintColor = UIColor(caret)
    view.accessibilityLabel = accessibilityLabel
    if view.isEditable != isEditable {
      view.isEditable = isEditable
      if !isEditable { Coordinator.outsideUpdate { [weak view] in if view?.isEditable == false { view?.resignFirstResponder() } } }
    }
    let coordinator = context.coordinator
    if coordinator.styled != metrics {
      let resized = coordinator.styled != nil
      coordinator.styled = metrics
      if resized { coordinator.restyle(view) }
    }
    if let shown = coordinator.sync.bind(text, tail: volatile, composing: view.markedTextRange != nil) {
      view.attributedText = metrics.styled(text, volatile: volatile)
      view.typingAttributes = metrics.attributes(ink: UIColor(DuskColor.ink))
      if !volatile.isEmpty { view.scrollRangeToVisible(NSRange(location: (shown as NSString).length, length: 0)) }
      coordinator.measure(view)
    }
    coordinator.follow(isFocused, field: view)
  }

  final class Coordinator: NSObject, UITextViewDelegate {
    var parent: ComposerTextView
    var sync = ComposerFieldSync()
    private var rewriting = false
    /// The sizes the field's words were last set in.
    var styled: Metrics?
    /// The focus the binding last asked for. The field moves only when the ask changes: a tap focuses the field before
    /// the binding hears of it, and an update in between still carries the old ask.
    private var asked: Bool?
    private var askPending = false

    init(_ parent: ComposerTextView) {
      self.parent = parent
    }

    func follow(_ focused: Bool, field: UITextView) {
      if asked != focused {
        asked = focused
        askPending = true
      }
      guard askPending else { return }
      Self.outsideUpdate { [weak self, weak field] in
        guard let self, let field else { return }
        self.applyAsk(to: field)
      }
    }

    private func applyAsk(to field: UITextView) {
      guard askPending, let asked else { return }
      if asked {
        guard field.window != nil, field.isEditable else { return }
        if !field.isFirstResponder { field.becomeFirstResponder() }
      } else if field.isFirstResponder {
        field.resignFirstResponder()
      }
      askPending = false
    }

    /// A first responder change asks the hosting view whether it can take the focus, which reads SwiftUI's view graph:
    /// made inside `updateUIView` that read is a graph cycle, and during the keyboard's first rise it can spin forever
    /// (iOS 27.2).
    static func outsideUpdate(_ work: @escaping @MainActor () -> Void) {
      DispatchQueue.main.async { work() }
    }

    /// Keys that land while the field still shows text the app already replaced (a send cleared it). They are typed
    /// into the new draft after the key event: text rewritten inside the text system's own edit can lose its caret
    /// when that edit returns (iOS 27.2).
    private var held: String?

    func textView(_ textView: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
      guard !rewriting, textView.markedTextRange == nil, held != nil || parent.draft() != sync.draft else { return true }
      if held == nil {
        DispatchQueue.main.async { [weak self, weak textView] in
          guard let self, let textView else { return }
          self.typeHeld(into: textView)
        }
      }
      var keys = held ?? ""
      if text.isEmpty, range.length > 0 { _ = keys.popLast() } else { keys += text }
      held = keys
      return false
    }

    private func typeHeld(into textView: UITextView) {
      guard let keys = held else { return }
      held = nil
      if let shown = sync.bind(parent.draft(), tail: parent.volatile, composing: false) {
        rewriting = true
        textView.attributedText = parent.metrics.styled(sync.draft, volatile: sync.tail)
        textView.typingAttributes = parent.metrics.attributes(ink: UIColor(DuskColor.ink))
        textView.selectedRange = NSRange(location: (shown as NSString).length, length: 0)
        rewriting = false
      }
      if !keys.isEmpty { textView.insertText(keys) }
      if textView.text != sync.field { textViewDidChange(textView) }
      measure(textView)
    }

    func textViewDidChange(_ textView: UITextView) {
      guard !rewriting else { return }
      let edit = sync.edited(textView.text, current: parent.draft())
      if let caret = edit.caret {
        rewriting = true
        textView.unmarkText()
        textView.attributedText = parent.metrics.styled(edit.draft, volatile: "")
        textView.typingAttributes = parent.metrics.attributes(ink: UIColor(DuskColor.ink))
        let place = NSRange(location: caret, length: 0)
        textView.selectedRange = place
        rewriting = false
        // the same caret loss as `held`, for edits that reach the field before the delegate can hold them
        DispatchQueue.main.async { [weak textView, draft = edit.draft] in
          if let textView, textView.text == draft { textView.selectedRange = place }
        }
      }
      sync.writing = true
      parent.text = edit.draft
      sync.writing = false
      measure(textView)
    }

    func textViewDidBeginEditing(_ textView: UITextView) {
      if !parent.isFocused { parent.isFocused = true }
    }

    func textViewDidEndEditing(_ textView: UITextView) {
      if parent.isFocused { parent.isFocused = false }
    }

    /// The text size changed under the field: the same words in the new size, the caret where it was. Words an input
    /// method is still composing are left alone; they take the size once they settle.
    func restyle(_ textView: UITextView) {
      textView.textContainerInset = parent.metrics.insets
      guard textView.markedTextRange == nil else { return measure(textView) }
      let caret = textView.selectedRange
      rewriting = true
      textView.attributedText = parent.metrics.styled(sync.draft, volatile: sync.tail)
      textView.typingAttributes = parent.metrics.attributes(ink: UIColor(DuskColor.ink))
      textView.selectedRange = caret
      rewriting = false
      measure(textView)
    }

    func measure(_ textView: UITextView) {
      let width = textView.bounds.width
      guard width > 0 else { return }
      let fitted = textView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
      let height = min(max(fitted, parent.metrics.minHeight), parent.metrics.maxHeight).rounded()
      guard abs(height - parent.height) > 0.5 else { return }
      // a binding written during a view update is dropped: hand it to the next turn of the run loop
      Task { @MainActor [parent] in
        withAnimation(ComposerMotion.grow) { parent.height = height }
      }
    }
  }

  final class FieldView: UITextView {
    var onWidthChange: (() -> Void)?
    var onPasteImages: (([NSItemProvider]) -> Void)?
    var onCommandReturn: (() -> Void)?
    private var measuredWidth: CGFloat = 0

    override func layoutSubviews() {
      super.layoutSubviews()
      if bounds.width != measuredWidth {
        measuredWidth = bounds.width
        onWidthChange?()
      }
    }

    override func canPerformAction(_ action: Selector, withSender sender: Any?) -> Bool {
      if action == #selector(paste(_:)), isEditable, UIPasteboard.general.hasImages { return true }
      return super.canPerformAction(action, withSender: sender)
    }

    override func paste(_ sender: Any?) {
      let board = UIPasteboard.general
      if board.hasImages, let onPasteImages {
        let pictures = board.itemProviders.filter { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }
        if !pictures.isEmpty {
          onPasteImages(pictures)
          return
        }
      }
      super.paste(sender)
    }

    override var keyCommands: [UIKeyCommand]? {
      let send = UIKeyCommand(title: "Send", action: #selector(commandReturn), input: "\r", modifierFlags: .command)
      return (super.keyCommands ?? []) + [send]
    }

    @objc private func commandReturn() {
      onCommandReturn?()
    }
  }
}

private extension ComposerTextView.Metrics {
  func attributes(ink: UIColor) -> [NSAttributedString.Key: Any] {
    let paragraph = NSMutableParagraphStyle()
    paragraph.minimumLineHeight = lineHeight
    paragraph.maximumLineHeight = lineHeight
    return [.font: font, .foregroundColor: ink, .paragraphStyle: paragraph, .baselineOffset: (lineHeight - font.lineHeight) / 4]
  }

  func styled(_ text: String, volatile: String) -> NSAttributedString {
    let ink = UIColor(DuskColor.ink)
    let result = NSMutableAttributedString(string: text, attributes: attributes(ink: ink))
    if !volatile.isEmpty {
      result.append(NSAttributedString(string: volatile, attributes: attributes(ink: ink.withAlphaComponent(0.4))))
    }
    return result
  }
}
