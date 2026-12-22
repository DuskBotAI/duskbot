import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// The composer's field: grows from one line to five, then scrolls. Return inserts a newline; Command-Return sends from
/// a hardware keyboard. Pasting a picture hands it to `onPasteImages` instead of the text.
struct ComposerTextView: UIViewRepresentable {
  @Binding var text: String
  /// Words dictation has not settled yet, drawn lighter after the text.
  var volatile: String
  var isEditable: Bool
  var caret: Color
  @Binding var height: CGFloat
  @Binding var isFocused: Bool
  var accessibilityLabel: String
  var onPasteImages: ([NSItemProvider]) -> Void
  var onCommandReturn: () -> Void

  static var lineHeight: CGFloat { UIFontMetrics(forTextStyle: .body).scaledValue(for: ComposerMetric.lineHeight) }
  static var minHeight: CGFloat { max(ComposerMetric.disc, lineHeight) }
  static var maxHeight: CGFloat { lineHeight * ComposerMetric.maxLines + 2 * verticalInset }
  static var verticalInset: CGFloat { max(0, (ComposerMetric.disc - lineHeight) / 2) }

  func makeCoordinator() -> Coordinator { Coordinator(self) }

  func makeUIView(context: Context) -> FieldView {
    let view = FieldView()
    view.delegate = context.coordinator
    view.backgroundColor = .clear
    view.textContainerInset = UIEdgeInsets(top: Self.verticalInset, left: 0, bottom: Self.verticalInset, right: 0)
    view.textContainer.lineFragmentPadding = 0
    view.adjustsFontForContentSizeCategory = true
    view.isScrollEnabled = true
    view.showsVerticalScrollIndicator = false
    view.alwaysBounceVertical = false
    view.keyboardDismissMode = .none
    view.autocorrectionType = .default
    view.smartInsertDeleteType = .default
    view.returnKeyType = .default
    // an empty content type keeps iOS 27 from floating an "AutoFill" key over the chat
    view.textContentType = UITextContentType(rawValue: "")
    view.typingAttributes = Self.attributes(ink: UIColor(DuskColor.ink))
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
    let shown = volatile.isEmpty ? text : text + volatile
    // only a change made outside the field (a send clearing it, dictation, a draft) is written back: the binding can
    // lag the field by a keystroke, and writing that older text moves the caret into the middle of what was typed
    let moved = text != coordinator.seen
    coordinator.seen = text
    let external = (moved && text != coordinator.typed) || coordinator.shownVolatile != volatile
    if view.markedTextRange == nil, external, view.text != shown || coordinator.shownVolatile != volatile {
      coordinator.shownVolatile = volatile
      coordinator.typed = text
      view.attributedText = Self.styled(text, volatile: volatile)
      view.typingAttributes = Self.attributes(ink: UIColor(DuskColor.ink))
      if !volatile.isEmpty { view.scrollRangeToVisible(NSRange(location: (shown as NSString).length, length: 0)) }
      context.coordinator.measure(view)
    }
    coordinator.follow(isFocused, field: view)
  }

  static func font() -> UIFont {
    let size = DuskFont.bubbleSize
    let base = UIFont(name: "Geist-Regular", size: size) ?? UIFont(name: "Geist", size: size) ?? .systemFont(ofSize: size)
    return UIFontMetrics(forTextStyle: .body).scaledFont(for: base)
  }

  static func attributes(ink: UIColor) -> [NSAttributedString.Key: Any] {
    let font = font()
    let paragraph = NSMutableParagraphStyle()
    paragraph.minimumLineHeight = lineHeight
    paragraph.maximumLineHeight = lineHeight
    return [.font: font, .foregroundColor: ink, .paragraphStyle: paragraph, .baselineOffset: (lineHeight - font.lineHeight) / 4]
  }

  static func styled(_ text: String, volatile: String) -> NSAttributedString {
    let ink = UIColor(DuskColor.ink)
    let result = NSMutableAttributedString(string: text, attributes: attributes(ink: ink))
    if !volatile.isEmpty {
      result.append(NSAttributedString(string: volatile, attributes: attributes(ink: ink.withAlphaComponent(0.4))))
    }
    return result
  }

  final class Coordinator: NSObject, UITextViewDelegate {
    var parent: ComposerTextView
    var shownVolatile = ""
    /// The text as the field last reported it.
    var typed: String?
    /// The binding's value at the last update.
    var seen: String?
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

    func textViewDidChange(_ textView: UITextView) {
      typed = textView.text
      parent.text = textView.text
      measure(textView)
    }

    func textViewDidBeginEditing(_ textView: UITextView) {
      if !parent.isFocused { parent.isFocused = true }
    }

    func textViewDidEndEditing(_ textView: UITextView) {
      if parent.isFocused { parent.isFocused = false }
    }

    func measure(_ textView: UITextView) {
      let width = textView.bounds.width
      guard width > 0 else { return }
      let fitted = textView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
      let height = min(max(fitted, ComposerTextView.minHeight), ComposerTextView.maxHeight).rounded()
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
