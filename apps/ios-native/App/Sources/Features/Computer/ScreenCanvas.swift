import DuskKit
import SwiftUI
import UIKit

/// The remote picture, the trackpad cursor and every touch, all through the session pad's one geometry. The picture is
/// a layer whose contents are swapped whole per frame, so a frame never shows half old and half new. It is also the
/// keyboard's target: what is typed goes to the page key by key and never shows here.
final class ScreenCanvasView: UIView, UIKeyInput {
  weak var session: ComputerSession?
  private let picture = CALayer()
  private let cursor = CALayer()
  private let cursorOutline = CAShapeLayer()
  private let cursorFill = CAShapeLayer()
  private static let cursorScale: CGFloat = 24 / 21

  override init(frame: CGRect) {
    super.init(frame: frame)
    backgroundColor = .black
    isMultipleTouchEnabled = true
    clipsToBounds = true
    picture.minificationFilter = .trilinear
    picture.magnificationFilter = .linear
    picture.contentsGravity = .resize
    layer.addSublayer(picture)

    let arrow = Self.arrowPath()
    cursorOutline.path = arrow
    cursorOutline.fillColor = UIColor(white: 0.98, alpha: 1).cgColor
    cursorOutline.strokeColor = UIColor(white: 0.98, alpha: 1).cgColor
    cursorOutline.lineWidth = 3.2 * Self.cursorScale
    cursorOutline.lineJoin = .round
    cursorFill.path = arrow
    cursorFill.fillColor = UIColor(hex: 0x141414).cgColor
    cursor.addSublayer(cursorOutline)
    cursor.addSublayer(cursorFill)
    cursor.bounds = CGRect(x: 0, y: 0, width: 24, height: 24)
    cursor.anchorPoint = CGPoint(x: Self.cursorScale / 24, y: Self.cursorScale / 24)
    cursor.shadowColor = UIColor.black.cgColor
    cursor.shadowOpacity = 0.3
    cursor.shadowRadius = 0
    cursor.shadowOffset = CGSize(width: 0.6 * Self.cursorScale, height: 0.9 * Self.cursorScale)
    cursor.isHidden = true
    layer.addSublayer(cursor)
    isAccessibilityElement = true
    accessibilityLabel = "Page"
    accessibilityTraits = .allowsDirectInteraction
  }

  required init?(coder: NSCoder) { nil }

  /// The pointer's arrow in a 21-unit box, its tip at (1, 1).
  private static func arrowPath() -> CGPath {
    let path = CGMutablePath()
    let k = cursorScale
    let points: [(CGFloat, CGFloat)] = [(1, 1), (1, 16.5), (4.7, 13), (7.3, 19), (9.6, 18), (7, 12.2), (12, 12.2)]
    path.addLines(between: points.map { CGPoint(x: $0.0 * k, y: $0.1 * k) })
    path.closeSubpath()
    return path
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    session?.frameChanged(bounds.size)
    redraw()
  }

  func show(_ image: CGImage) {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.contents = image
    CATransaction.commit()
    redraw()
  }

  func clear() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.contents = nil
    cursor.isHidden = true
    CATransaction.commit()
  }

  /// Places the picture and the cursor where the pad's fit and zoom say; no implicit animation, so they move with
  /// the finger.
  func redraw() {
    guard let session else { return }
    let pad = session.pad
    let fit = pad.fit, view = pad.view
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.frame = CGRect(x: view.x + fit.left * view.scale, y: view.y + fit.top * view.scale, width: fit.width * view.scale, height: fit.height * view.scale)
    if session.trackpad, picture.contents != nil, let point = pad.cursor {
      let at = ScreenGeometry.toScreen(point.x, point.y, fit: fit, view: view)
      cursor.position = CGPoint(x: at.x, y: at.y)
      cursor.isHidden = false
    } else {
      cursor.isHidden = true
    }
    CATransaction.commit()
  }

  // MARK: touch

  private static func id(_ touch: UITouch) -> Int { ObjectIdentifier(touch).hashValue }
  private static func ms(_ time: TimeInterval) -> Int64 { Int64(time * 1000) }

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
    for touch in touches { session?.down(Self.id(touch), touch.location(in: self), at: Self.ms(touch.timestamp)) }
  }

  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
    for touch in touches {
      for sample in event?.coalescedTouches(for: touch) ?? [touch] {
        session?.move(Self.id(touch), sample.location(in: self), at: Self.ms(sample.timestamp))
      }
    }
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
    for touch in touches {
      session?.move(Self.id(touch), touch.location(in: self), at: Self.ms(touch.timestamp))
      session?.up(Self.id(touch), at: Self.ms(touch.timestamp))
    }
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
    session?.cancelTouches()
  }

  // MARK: keyboard

  override var canBecomeFirstResponder: Bool { true }

  override func becomeFirstResponder() -> Bool {
    let became = super.becomeFirstResponder()
    if became { session?.setTyping(true) }
    return became
  }

  override func resignFirstResponder() -> Bool {
    let resigned = super.resignFirstResponder()
    if resigned { session?.setTyping(false) }
    return resigned
  }

  var hasText: Bool { true }

  func insertText(_ text: String) {
    guard let session else { return }
    var run = ""
    for character in text {
      switch character {
      case "\n", "\r":
        if !run.isEmpty { session.type(run); run = "" }
        session.enter()
      case "\t":
        if !run.isEmpty { session.type(run); run = "" }
        session.tab()
      default:
        run.append(character)
      }
    }
    if !run.isEmpty { session.type(run) }
  }

  func deleteBackward() { session?.backspace() }

  var autocorrectionType: UITextAutocorrectionType = .no
  var autocapitalizationType: UITextAutocapitalizationType = .none
  var spellCheckingType: UITextSpellCheckingType = .no
  var smartQuotesType: UITextSmartQuotesType = .no
  var smartDashesType: UITextSmartDashesType = .no
  var smartInsertDeleteType: UITextSmartInsertDeleteType = .no
  var keyboardAppearance: UIKeyboardAppearance = .dark
  var returnKeyType: UIReturnKeyType = .go

  /// A hardware keyboard's keys that are not text.
  override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    var handled = false
    for press in presses {
      guard let key = press.key else { continue }
      switch key.keyCode {
      case .keyboardLeftArrow: session?.arrow("ArrowLeft", keyCode: 37); handled = true
      case .keyboardUpArrow: session?.arrow("ArrowUp", keyCode: 38); handled = true
      case .keyboardRightArrow: session?.arrow("ArrowRight", keyCode: 39); handled = true
      case .keyboardDownArrow: session?.arrow("ArrowDown", keyCode: 40); handled = true
      case .keyboardEscape: session?.escape(); handled = true
      default: break
      }
    }
    if !handled { super.pressesBegan(presses, with: event) }
  }
}

struct ScreenCanvas: UIViewRepresentable {
  let session: ComputerSession

  func makeUIView(context: Context) -> ScreenCanvasView {
    let view = ScreenCanvasView()
    view.session = session
    session.canvas = view
    if let frame = session.lastFrame { view.show(frame) }
    return view
  }

  func updateUIView(_ view: ScreenCanvasView, context: Context) {
    view.redraw()
  }
}
