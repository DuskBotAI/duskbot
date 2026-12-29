import SwiftUI
import UIKit

/// First-run type roles (design-spec 1.2, 2.0).
enum FirstRunType {
  static let headline = DuskFont.geist(26, .semibold, relativeTo: .title)
  static let successName = DuskFont.geist(30, .semibold, relativeTo: .largeTitle)
  static let body = DuskFont.geist(16, relativeTo: .body)
  static let button = DuskFont.geist(17, .semibold, relativeTo: .body)
  static let quiet = DuskFont.geist(15, .semibold, relativeTo: .subheadline)
  static let field = DuskFont.geist(17, relativeTo: .body)
  static let errorTitle = DuskFont.geist(15, .semibold, relativeTo: .subheadline)
  static let errorBody = DuskFont.geist(15, relativeTo: .subheadline)
  static let footer = DuskFont.geist(14, relativeTo: .footnote)
  static let legal = DuskFont.geist(13, relativeTo: .footnote)
}

/// The motion tokens first run draws from (design-spec 3.1).
enum FirstRunMotion {
  static let pressIn = Animation.timingCurve(0.22, 1, 0.36, 1, duration: 0.16)
  /// `spring settle` k380 c34 paced: k193.9, damping 34 / 1.4 x 1.08.
  static let settle = Animation.interpolatingSpring(mass: 1, stiffness: 193.9, damping: 26.2)
  /// `spring modal` k340 c30 m.8 paced.
  static let modal = Animation.interpolatingSpring(mass: 0.8, stiffness: 173.5, damping: 23.1)
  /// `spring lively` k500 c18 paced.
  static let lively = Animation.interpolatingSpring(mass: 1, stiffness: 255.1, damping: 13.9)
  /// Step change: the content swap between first-run steps (dur base .22 paced).
  static let step = Animation.timingCurve(0.25, 0.85, 0.3, 1, duration: stepDuration)
  static let stepDuration = 0.31
}

// MARK: buttons

/// PRIMARY: 52 capsule of solid ink, app-coloured label (design-spec 2.0). One per screen. It sits on the page, not over
/// content, so it takes no glass and no shadow.
struct PrimaryFirstRunStyle: ButtonStyle {
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(FirstRunType.button)
      .foregroundStyle(enabled ? DuskColor.app : DuskColor.inkTertiary)
      .frame(maxWidth: .infinity, minHeight: 52)
      .background(enabled ? DuskColor.ink : DuskColor.ink.opacity(0.08), in: Capsule())
      .contentShape(Capsule())
      .firstRunPress(configuration.isPressed)
      .animation(.easeOut(duration: 0.16), value: enabled)
  }
}

/// TONAL: 52 capsule of ink 5%, ink label.
struct TonalFirstRunStyle: ButtonStyle {
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(FirstRunType.button)
      .foregroundStyle(enabled ? DuskColor.ink : DuskColor.inkTertiary)
      .frame(maxWidth: .infinity, minHeight: 52)
      .background(DuskColor.tonal, in: Capsule())
      .contentShape(Capsule())
      .firstRunPress(configuration.isPressed)
  }
}

private struct FirstRunPress: ViewModifier {
  let pressed: Bool
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    content
      .scaleEffect(pressed && !reduceMotion ? 0.96 : 1)
      .opacity(pressed && reduceMotion ? 0.8 : 1)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.16), value: pressed)
  }
}

private extension View {
  func firstRunPress(_ pressed: Bool) -> some View { modifier(FirstRunPress(pressed: pressed)) }
}

/// QUIET: 44 tall, no fill, secondary 15 semibold.
struct QuietFirstRunStyle: ButtonStyle {
  var danger = false
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(FirstRunType.quiet)
      .foregroundStyle(danger ? DuskColor.danger : (enabled ? DuskColor.inkSecondary : DuskColor.inkTertiary))
      .frame(minHeight: 44)
      .padding(.horizontal, 12)
      .contentShape(Rectangle())
      .opacity(configuration.isPressed ? 0.55 : 1)
      .animation(configuration.isPressed ? FirstRunMotion.pressIn : .easeOut(duration: 0.2), value: configuration.isPressed)
  }
}

extension ButtonStyle where Self == PrimaryFirstRunStyle {
  static var firstRunPrimary: PrimaryFirstRunStyle { PrimaryFirstRunStyle() }
}
extension ButtonStyle where Self == TonalFirstRunStyle {
  static var firstRunTonal: TonalFirstRunStyle { TonalFirstRunStyle() }
}
extension ButtonStyle where Self == QuietFirstRunStyle {
  static var firstRunQuiet: QuietFirstRunStyle { QuietFirstRunStyle() }
  static var firstRunQuietDanger: QuietFirstRunStyle { QuietFirstRunStyle(danger: true) }
}

/// A button label with a leading SF Symbol, or the working dots while busy.
struct FirstRunLabel: View {
  let title: String
  var symbol: String?
  var busy = false

  var body: some View {
    ZStack {
      HStack(spacing: 8) {
        if let symbol { Image(systemName: symbol).font(.system(size: 17, weight: .semibold)) }
        Text(title)
      }
      .opacity(busy ? 0 : 1)
      if busy { WorkingDots() }
    }
    .animation(.easeOut(duration: 0.16), value: busy)
  }
}

/// Three 4pt dots pulsing in turn (design-spec 2.0 WorkingDots).
struct WorkingDots: View {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    TimelineView(.animation(minimumInterval: 0.2, paused: reduceMotion)) { context in
      let tick = Int(context.date.timeIntervalSinceReferenceDate / 0.2)
      HStack(spacing: 4) {
        ForEach(0..<3, id: \.self) { index in
          Circle()
            .frame(width: 4, height: 4)
            .opacity(reduceMotion ? 0.8 : (((tick - index) / 4) % 2 == 0 ? 1 : 0.35))
        }
      }
    }
    .accessibilityLabel("Working")
  }
}

// MARK: field

/// FIELD: 52 tall, radius 16, ink 5% fill; ink 8% on focus; danger 8% when invalid. No border.
struct FirstRunField<Field: View>: View {
  let label: String
  var invalid = false
  var focused = false
  @ViewBuilder var field: Field

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(label)
        .font(DuskFont.geist(15, .medium, relativeTo: .subheadline))
        .foregroundStyle(DuskColor.inkSecondary)
      field
        .font(FirstRunType.field)
        .foregroundStyle(DuskColor.ink)
        .padding(.horizontal, 16)
        .frame(minHeight: 52)
        .background(
          RoundedRectangle(cornerRadius: 16, style: .continuous)
            .fill(invalid ? DuskColor.danger.opacity(0.08) : DuskColor.ink.opacity(focused ? 0.08 : 0.05))
        )
        .animation(.easeOut(duration: 0.16), value: focused)
        .animation(.easeOut(duration: 0.16), value: invalid)
    }
  }
}

// MARK: failure

/// A failure the person can act on: a title, one plain sentence and at most one fix (dusk-no-errors rule).
struct FirstRunProblem: Equatable, Sendable {
  var title: String?
  var body: String
  var action: Action?

  enum Action: Equatable, Sendable {
    case signIn
    case retry
    case openSettings
  }
}

/// ErrorLine (design-spec 2.0): a 18pt alert glyph, bold title, secondary sentence, left aligned, announced.
struct FirstRunProblemView: View {
  let problem: FirstRunProblem
  var onAction: (FirstRunProblem.Action) -> Void = { _ in }

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      Image(systemName: "exclamationmark.circle")
        .font(.system(size: 17, weight: .semibold))
        .foregroundStyle(DuskColor.danger)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        if let title = problem.title {
          Text(title).font(FirstRunType.errorTitle).foregroundStyle(DuskColor.ink).fixedSize(horizontal: false, vertical: true)
        }
        Text(problem.body)
          .font(FirstRunType.errorBody)
          .foregroundStyle(problem.title == nil ? DuskColor.danger : DuskColor.inkSecondary)
          .lineSpacing(3)
          .fixedSize(horizontal: false, vertical: true)
        if let action = problem.action, let label = actionLabel(action) {
          Button(label) { onAction(action) }
            .font(FirstRunType.errorTitle)
            .foregroundStyle(DuskColor.ink)
            .underline()
            .padding(.top, 4)
            .frame(minHeight: 44, alignment: .leading)
        }
      }
      Spacer(minLength: 0)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(.isStaticText)
    .transition(.opacity.combined(with: .offset(y: 6)))
  }

  private func actionLabel(_ action: FirstRunProblem.Action) -> String? {
    switch action {
    case .signIn: "Log in instead"
    case .openSettings: "Open settings"
    case .retry: nil
    }
  }
}

// MARK: art

/// The bundled pixel-art pictures (design-spec 5).
enum PixelArt: String {
  case key, mailbox, computer, signpost, cloud

  var image: UIImage? {
    guard let path = Bundle.main.path(forResource: "pixel-\(rawValue)", ofType: "webp") else { return nil }
    return UIImage(contentsOfFile: path)
  }
}

struct PixelArtView: View {
  let art: PixelArt
  let size: CGFloat

  var body: some View {
    Group {
      if let image = art.image {
        Image(uiImage: image).resizable().interpolation(.high).aspectRatio(contentMode: .fit)
      } else {
        Color.clear
      }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

// MARK: screen

/// The first-run screen (design-spec 2.0): a 60pt top bar with back or close, a centred column 28 in from each side,
/// the art 28 above the headline, and the actions pinned to the bottom, rising with the keyboard.
struct FirstRunScreen<Art: View, Content: View, Actions: View>: View {
  var leading: TopButton?
  var hideArtWithKeyboard = false
  @ViewBuilder var art: Art
  let title: String
  var message: String?
  @ViewBuilder var content: Content
  @ViewBuilder var actions: Actions

  @State private var keyboardUp = false
  @State private var viewportHeight: CGFloat = 0
  private static var end: String { "end" }
  @Environment(\.dynamicTypeSize) private var typeSize

  /// At accessibility text sizes the actions would cover most of the screen, so they scroll with the content instead.
  private var inlineActions: Bool { typeSize.isAccessibilitySize }

  private var actionStack: some View {
    VStack(spacing: 8) { actions }
  }

  struct TopButton {
    var symbol: String
    var label: String
    var action: () -> Void
  }

  var body: some View {
    ScrollViewReader { reader in
      ScrollView {
        VStack(spacing: 0) {
          Spacer(minLength: 0)
          if !(hideArtWithKeyboard && keyboardUp) {
            art.padding(.bottom, 28).transition(.opacity)
          }
          Text(title)
            .font(FirstRunType.headline)
            .tracking(-0.65)
            .foregroundStyle(DuskColor.ink)
            .multilineTextAlignment(.center)
            .accessibilityAddTraits(.isHeader)
          if let message {
            Text(message)
              .font(FirstRunType.body)
              .lineSpacing(5)
              .foregroundStyle(DuskColor.inkSecondary)
              .multilineTextAlignment(.center)
              .frame(maxWidth: 310)
              .padding(.top, 10)
          }
          content
          Spacer(minLength: 0)
          if inlineActions {
            actionStack.padding(.vertical, 24)
          }
          Color.clear.frame(height: 0).id(Self.end)
        }
        .padding(.horizontal, 28)
        .frame(maxWidth: DuskMetric.readableColumn)
        .frame(maxWidth: .infinity, minHeight: viewportHeight)
      }
      .onScrollGeometryChange(for: CGFloat.self) { $0.containerSize.height } action: { _, height in
        viewportHeight = max(0, height)
      }
      .onChange(of: keyboardUp) { _, up in
        guard up else { return }
        // the system brings only the typed line above the keyboard, which leaves its field cut by the buttons
        DispatchQueue.main.asyncAfter(deadline: .now() + FirstRunMotion.stepDuration) {
          withAnimation(FirstRunMotion.step) { reader.scrollTo(Self.end, anchor: .bottom) }
        }
      }
      .onScrollGeometryChange(for: CGFloat.self) { $0.contentSize.height } action: { old, new in
        guard old > 0, new > old else { return }
        // a scroll asked for while the line that grew the column is still animating in is dropped (iOS 27.2)
        DispatchQueue.main.asyncAfter(deadline: .now() + FirstRunMotion.stepDuration) {
          withAnimation(FirstRunMotion.step) { reader.scrollTo(Self.end, anchor: .bottom) }
        }
      }
    }
    .scrollBounceBehavior(.basedOnSize)
    .scrollDismissesKeyboard(.interactively)
    .background(DuskColor.app.ignoresSafeArea())
    .safeAreaInset(edge: .top, spacing: 0) {
      HStack {
        if let leading {
          Button(action: leading.action) {
            Image(systemName: leading.symbol).font(.system(size: 17, weight: .semibold))
              .frame(width: 30, height: 30)
          }
          .buttonStyle(.glass)
          .buttonBorderShape(.circle)
          .accessibilityLabel(leading.label)
        }
        Spacer()
      }
      .padding(.horizontal, 16)
      .frame(height: 60)
    }
    .safeAreaBar(edge: .bottom, spacing: 0) {
      if !inlineActions {
        actionStack
          .padding(.horizontal, 28)
          .padding(.top, 12)
          .padding(.bottom, 16)
          .readableColumn()
          .background(DuskColor.app.opacity(keyboardUp ? 1 : 0))
      }
    }
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
      withAnimation(FirstRunMotion.step) { keyboardUp = true }
    }
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
      withAnimation(FirstRunMotion.step) { keyboardUp = false }
    }
  }
}

extension FirstRunScreen where Content == EmptyView {
  init(leading: TopButton? = nil, hideArtWithKeyboard: Bool = false, @ViewBuilder art: () -> Art, title: String, message: String? = nil, @ViewBuilder actions: () -> Actions) {
    self.leading = leading
    self.hideArtWithKeyboard = hideArtWithKeyboard
    self.art = art()
    self.title = title
    self.message = message
    self.content = EmptyView()
    self.actions = actions()
  }
}
