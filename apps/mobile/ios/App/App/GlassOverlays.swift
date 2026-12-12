import UIKit

/// Transparent `UIGlassContainerEffect` host so grouped Liquid Glass controls share unified optical refraction and
/// edge-merging while touches outside the buttons still reach the web view underneath.
@available(iOS 26.0, *)
final class PassthroughGlassContainerView: UIVisualEffectView {
    var onLayout: (() -> Void)?

    init(spacing: CGFloat) {
        let effect = UIGlassContainerEffect()
        effect.spacing = spacing
        super.init(effect: effect)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    override func layoutSubviews() {
        super.layoutSubviews()
        onLayout?()
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self || hit === contentView ? nil : hit
    }
}

private final class LayoutPassthroughView: PassthroughView {
    var onLayout: (() -> Void)?

    override func layoutSubviews() {
        super.layoutSubviews()
        onLayout?()
    }
}

/// Pull-to-refresh orb in native Liquid Glass (iOS 26+), sliding out below the navigation bar as the list pulls down,
/// popping with a spring when crossing the refresh threshold, and morphing to a native activity indicator while loading.
extension CAKeyframeAnimation {
    static func pageSlide(keyPath: String, values: [CGFloat], duration: TimeInterval, beginTime: CFTimeInterval) -> CAKeyframeAnimation {
        let animation = CAKeyframeAnimation(keyPath: keyPath)
        animation.values = values.map { NSNumber(value: Double($0)) }
        animation.duration = duration
        animation.calculationMode = .linear
        animation.beginTime = beginTime
        animation.fillMode = .backwards
        animation.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        return animation
    }
}

extension UIImage {
    static func fromDataURL(_ data: String) -> UIImage? {
        guard data.hasPrefix("data:image/"), let comma = data.firstIndex(of: ",") else { return nil }
        let encoded = String(data[data.index(after: comma)...])
        guard let bytes = Data(base64Encoded: encoded) else { return nil }
        return UIImage(data: bytes)
    }
}

/// Shared Liquid Glass floating orb base for pull-to-refresh and swipe-to-reply badges.
@available(iOS 26.0, *)
class GlassOrbBase {
    let layerView = UIView()
    let container = UIView()
    let orb = UIVisualEffectView(effect: UIGlassEffect(style: .regular))
    let icon = UIImageView()
    var shown = false
    var armed = false
    var generation = 0

    private let tintAlpha: CGFloat
    private let armedDuration: TimeInterval
    private let armedBounce: CGFloat

    init(host: UIView, below: UIView, size: CGFloat, image: UIImage?, tintAlpha: CGFloat, armedDuration: TimeInterval, armedBounce: CGFloat) {
        self.tintAlpha = tintAlpha
        self.armedDuration = armedDuration
        self.armedBounce = armedBounce

        layerView.frame = host.bounds
        layerView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        layerView.isUserInteractionEnabled = false
        layerView.isHidden = true

        container.bounds = CGRect(x: 0, y: 0, width: size, height: size)
        container.isUserInteractionEnabled = false
        container.alpha = 0

        orb.frame = container.bounds
        orb.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        orb.cornerConfiguration = .capsule()
        orb.isUserInteractionEnabled = false

        icon.frame = orb.contentView.bounds
        icon.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        icon.contentMode = .center
        icon.image = image
        icon.tintColor = .secondaryLabel
        icon.isUserInteractionEnabled = false

        orb.contentView.addSubview(icon)
        container.addSubview(orb)
        layerView.addSubview(container)
        host.insertSubview(layerView, belowSubview: below)
    }

    var view: UIView { layerView }

    func makeEffect(armed: Bool) -> UIGlassEffect {
        let effect = UIGlassEffect(style: .regular)
        effect.isInteractive = armed
        if armed { effect.tintColor = UIColor.label.withAlphaComponent(tintAlpha) }
        return effect
    }

    func beginShow(reset: () -> Void = {}) {
        generation += 1
        shown = true
        armed = false
        container.layer.removeAllAnimations()
        orb.layer.removeAllAnimations()
        orb.transform = .identity
        orb.effect = makeEffect(armed: false)
        icon.tintColor = .secondaryLabel
        reset()
        layerView.isHidden = false
    }

    func transitionArmed(_ isArmed: Bool, image: UIImage? = nil) {
        if let image { icon.image = image }
        icon.tintColor = isArmed ? .label : .secondaryLabel
        let effect = makeEffect(armed: isArmed)
        if UIAccessibility.isReduceMotionEnabled {
            orb.effect = effect
            orb.transform = isArmed ? CGAffineTransform(scaleX: 1.06, y: 1.06) : .identity
            return
        }
        if isArmed {
            orb.transform = CGAffineTransform(scaleX: 0.9, y: 0.9)
            UIView.animate(springDuration: armedDuration, bounce: armedBounce) {
                self.orb.effect = effect
                self.orb.transform = CGAffineTransform(scaleX: 1.08, y: 1.08)
            }
        } else {
            UIView.animate(withDuration: 0.18, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
                self.orb.effect = effect
                self.orb.transform = .identity
            }
        }
    }

    func dismissOrb(instant: Bool, duration: TimeInterval, exit: @escaping () -> Void, cleanup: @escaping () -> Void = {}) {
        guard shown || !layerView.isHidden else { return }
        shown = false
        armed = false
        generation += 1
        let gen = generation
        if instant || UIAccessibility.isReduceMotionEnabled {
            container.layer.removeAllAnimations()
            orb.layer.removeAllAnimations()
            cleanup()
            container.alpha = 0
            container.transform = .identity
            orb.transform = .identity
            orb.effect = makeEffect(armed: false)
            layerView.isHidden = true
            return
        }
        UIView.animate(withDuration: duration, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
            exit()
            self.orb.transform = .identity
        } completion: { [weak self] _ in
            guard let self, self.generation == gen else { return }
            cleanup()
            self.orb.effect = self.makeEffect(armed: false)
            self.layerView.isHidden = true
        }
    }
}

@available(iOS 26.0, *)
final class GlassPullRefreshOrb: GlassOrbBase {
    private static let orbSize: CGFloat = 42
    private static let symbolConfig = UIImage.SymbolConfiguration(pointSize: 16, weight: .semibold)
    private static let arrowImage = UIImage(systemName: "arrow.clockwise", withConfiguration: symbolConfig)

    private let spinner = UIActivityIndicatorView(style: .medium)
    private var refreshing = false

    init(host: UIView, below: UIView) {
        super.init(host: host, below: below, size: Self.orbSize, image: Self.arrowImage, tintAlpha: 0.12, armedDuration: 0.34, armedBounce: 0.45)
        spinner.hidesWhenStopped = true
        spinner.translatesAutoresizingMaskIntoConstraints = false
        spinner.isUserInteractionEnabled = false
        orb.contentView.addSubview(spinner)
        NSLayoutConstraint.activate([
            spinner.centerXAnchor.constraint(equalTo: orb.contentView.centerXAnchor),
            spinner.centerYAnchor.constraint(equalTo: orb.contentView.centerYAnchor),
        ])
    }

    func apply(_ data: [String: Any]?, instant: Bool = false) {
        guard let data,
              let y = (data["y"] as? NSNumber).map({ CGFloat($0.doubleValue) }),
              let progress = (data["progress"] as? NSNumber).map({ CGFloat($0.doubleValue) }) else {
            dismiss(instant: instant)
            return
        }
        let nextArmed = data["armed"] as? Bool == true
        let nextRefreshing = data["refreshing"] as? Bool == true
        if let dark = data["dark"] as? Bool {
            layerView.overrideUserInterfaceStyle = dark ? .dark : .light
        }
        let clamped = min(1, max(0, progress))
        if clamped <= 0.02 && !nextRefreshing {
            dismiss(instant: instant)
            return
        }

        if !shown {
            refreshing = false
            beginShow {
                icon.isHidden = false
                icon.alpha = 1
                spinner.stopAnimating()
            }
        }

        let centerX = layerView.bounds.width / 2
        let pullScale: CGFloat = nextRefreshing ? 1 : (0.56 + 0.44 * clamped)
        let alpha: CGFloat = nextRefreshing ? 1 : min(1, clamped * 1.25)

        CATransaction.begin()
        CATransaction.setDisableActions(true)
        container.center = CGPoint(x: centerX, y: y)
        container.transform = CGAffineTransform(scaleX: pullScale, y: pullScale)
        container.alpha = alpha
        if !nextRefreshing {
            icon.transform = CGAffineTransform(rotationAngle: min(1.35, max(0, progress)) * .pi * 1.35)
        }
        CATransaction.commit()

        if nextRefreshing != refreshing {
            refreshing = nextRefreshing
            transitionRefreshing(nextRefreshing)
        }
        if !nextRefreshing && nextArmed != armed {
            armed = nextArmed
            transitionArmed(nextArmed)
        }
    }

    private func transitionRefreshing(_ isRefreshing: Bool) {
        if isRefreshing {
            spinner.color = .label
            spinner.startAnimating()
            UIView.animate(springDuration: 0.32, bounce: 0.25) {
                self.icon.alpha = 0
                self.orb.effect = self.makeEffect(armed: false)
                self.orb.transform = .identity
            }
        } else {
            spinner.stopAnimating()
            icon.alpha = 1
        }
    }

    private func dismiss(instant: Bool) {
        refreshing = false
        dismissOrb(
            instant: instant,
            duration: 0.24,
            exit: {
                self.container.alpha = 0
                self.container.transform = CGAffineTransform(scaleX: 0.4, y: 0.4)
                self.container.center = CGPoint(x: self.container.center.x, y: self.container.center.y - 12)
            },
            cleanup: { self.spinner.stopAnimating() }
        )
    }
}

/// Fullscreen photo viewer controls (Close, Share, multi-image counter pill) in native Liquid Glass (iOS 26+),
/// grouped inside a `UIGlassContainerEffect` so buttons refract the zoomed photo underneath.
@available(iOS 26.0, *)
final class GlassImageViewerBar {
    private static let closeConfig = UIImage.SymbolConfiguration(pointSize: 16, weight: .semibold)
    private static let shareConfig = UIImage.SymbolConfiguration(pointSize: 16, weight: .medium)

    private let container = PassthroughGlassContainerView(spacing: 14)
    private let closeButton = UIButton(configuration: .glass())
    private let shareButton = UIButton(configuration: .glass())
    private let countPill = UIVisualEffectView(effect: UIGlassEffect(style: .regular))
    private let countLabel = UILabel()
    private var shown = false
    private var chromeVisible = false
    private var sharing = false
    private var countCenterY: CGFloat?
    private let emit: ([String: Any]) -> Void

    init(host: UIView, emit: @escaping ([String: Any]) -> Void) {
        self.emit = emit
        container.frame = host.bounds
        container.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        container.overrideUserInterfaceStyle = .dark
        container.alpha = 0
        container.isHidden = true
        container.onLayout = { [weak self] in self?.repositionCountPill(animated: false) }

        var closeCfg = UIButton.Configuration.glass()
        closeCfg.cornerStyle = .capsule
        closeCfg.image = UIImage(systemName: "xmark", withConfiguration: Self.closeConfig)
        closeCfg.baseForegroundColor = .white
        closeCfg.contentInsets = .zero
        closeButton.configuration = closeCfg
        closeButton.overrideUserInterfaceStyle = .dark
        closeButton.addAction(UIAction { [weak self] _ in
            self?.emit(["type": "viewerTap", "target": "close"])
        }, for: .touchUpInside)

        var shareCfg = UIButton.Configuration.glass()
        shareCfg.cornerStyle = .capsule
        shareCfg.image = UIImage(systemName: "square.and.arrow.up", withConfiguration: Self.shareConfig)
        shareCfg.baseForegroundColor = .white
        shareCfg.contentInsets = .zero
        shareButton.configuration = shareCfg
        shareButton.overrideUserInterfaceStyle = .dark
        shareButton.isHidden = true
        shareButton.addAction(UIAction { [weak self] _ in
            self?.emit(["type": "viewerTap", "target": "share"])
        }, for: .touchUpInside)

        countPill.cornerConfiguration = .capsule()
        countPill.overrideUserInterfaceStyle = .dark
        countPill.isUserInteractionEnabled = false
        countPill.isHidden = true

        countLabel.font = .monospacedDigitSystemFont(ofSize: 14, weight: .semibold)
        countLabel.textColor = .white
        countLabel.textAlignment = .center
        countLabel.translatesAutoresizingMaskIntoConstraints = false
        countPill.contentView.addSubview(countLabel)
        NSLayoutConstraint.activate([
            countLabel.leadingAnchor.constraint(equalTo: countPill.contentView.leadingAnchor, constant: 13),
            countLabel.trailingAnchor.constraint(equalTo: countPill.contentView.trailingAnchor, constant: -13),
            countLabel.topAnchor.constraint(equalTo: countPill.contentView.topAnchor, constant: 6),
            countLabel.bottomAnchor.constraint(equalTo: countPill.contentView.bottomAnchor, constant: -6),
        ])

        [closeButton, countPill, shareButton].forEach(container.contentView.addSubview)
        host.addSubview(container)
    }

    var view: UIView { container }

    func apply(_ data: [String: Any]?) {
        guard let data, let closeFrame = Frame(data["close"]) else {
            hide()
            return
        }
        let visible = data["visible"] as? Bool ?? true
        if !closeButton.isTracking, closeButton.frame != closeFrame.rect {
            closeButton.frame = closeFrame.rect
        }
        if let label = data["closeLabel"] as? String, !label.isEmpty {
            closeButton.accessibilityLabel = label
        }

        if let shareFrame = Frame(data["share"]) {
            shareButton.isHidden = false
            if !shareButton.isTracking, shareButton.frame != shareFrame.rect {
                shareButton.frame = shareFrame.rect
            }
            if let label = data["shareLabel"] as? String, !label.isEmpty {
                shareButton.accessibilityLabel = label
            }
            setSharing(data["sharing"] as? Bool == true)
        } else {
            shareButton.isHidden = true
        }

        if let countText = data["countText"] as? String, !countText.isEmpty {
            countLabel.text = countText
            countCenterY = (data["countY"] as? NSNumber).map { CGFloat($0.doubleValue) } ?? closeFrame.rect.midY
            let wasHidden = countPill.isHidden
            countPill.isHidden = false
            repositionCountPill(animated: !wasHidden)
        } else {
            countCenterY = nil
            countPill.isHidden = true
        }

        container.isUserInteractionEnabled = visible
        if !shown {
            shown = true
            chromeVisible = visible
            container.isHidden = false
            container.alpha = visible ? 1 : 0
        } else if chromeVisible != visible {
            chromeVisible = visible
            let targetAlpha: CGFloat = visible ? 1 : 0
            if UIAccessibility.isReduceMotionEnabled {
                container.alpha = targetAlpha
            } else {
                UIView.animate(withDuration: 0.16, delay: 0, options: [.curveEaseOut, .beginFromCurrentState, .allowUserInteraction]) {
                    self.container.alpha = targetAlpha
                }
            }
        }
    }

    private func setSharing(_ next: Bool) {
        guard next != sharing else { return }
        sharing = next
        var cfg = shareButton.configuration ?? UIButton.Configuration.glass()
        cfg.showsActivityIndicator = next
        cfg.image = next ? nil : UIImage(systemName: "square.and.arrow.up", withConfiguration: Self.shareConfig)
        shareButton.configuration = cfg
        shareButton.isEnabled = !next
    }

    private func repositionCountPill(animated: Bool) {
        guard !countPill.isHidden, let centerY = countCenterY else { return }
        let labelSize = countLabel.sizeThatFits(CGSize(width: max(80, container.bounds.width - 140), height: 32))
        let w = max(54, ceil(labelSize.width) + 26)
        let h = max(32, ceil(labelSize.height) + 12)
        let target = CGRect(x: round((container.bounds.width - w) / 2), y: round(centerY - h / 2), width: w, height: h)
        guard countPill.frame != target else { return }
        if animated && !UIAccessibility.isReduceMotionEnabled {
            UIView.animate(springDuration: 0.28, bounce: 0.15) {
                self.countPill.frame = target
            }
        } else {
            countPill.frame = target
        }
    }

    private func hide() {
        guard shown || !container.isHidden else { return }
        shown = false
        chromeVisible = false
        setSharing(false)
        countCenterY = nil
        container.isUserInteractionEnabled = false
        container.alpha = 0
        container.isHidden = true
    }
}

/// Floating Liquid Glass pill for ephemeral status/toast/hint banners (`top` under header or `bottom` above composer),
/// with interactive touch glow/swell when clickable, optional Undo/Retry action button, and swipe-down dismissal.
@available(iOS 26.0, *)
final class GlassFloatingPill: NSObject {
    enum Slot: String { case top, bottom }

    private struct Spec: Equatable {
        let id: String
        let text: String
        let tone: String
        let symbol: String?
        let trailingSymbol: String?
        let spinner: Bool
        let offset: CGFloat
        let dark: Bool
        let tappable: Bool
        let actionLabel: String?
        let actionDisabled: Bool
        let dismissible: Bool
    }

    private let slot: Slot
    private let emit: ([String: Any]) -> Void
    private let layerView = LayoutPassthroughView()
    private let pill = UIVisualEffectView(effect: UIGlassEffect(style: .regular))
    private let stack = UIStackView()
    private let spinnerView = UIActivityIndicatorView(style: .medium)
    private let leadingIcon = UIImageView()
    private let textLabel = UILabel()
    private let trailingIcon = UIImageView()
    private let actionButton = UIButton(configuration: .plain())
    private let closeButton = UIButton(configuration: .plain())
    private var tapGesture: UITapGestureRecognizer!
    private var panGesture: UIPanGestureRecognizer!

    private var spec: Spec?
    private var shown = false
    private var generation = 0

    init(slot: Slot, host: UIView, emit: @escaping ([String: Any]) -> Void) {
        self.slot = slot
        self.emit = emit
        super.init()

        layerView.frame = host.bounds
        layerView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        layerView.isHidden = true
        layerView.onLayout = { [weak self] in
            guard let self, self.shown, let spec = self.spec, self.panGesture.state == .possible else { return }
            let target = self.fittedFrame(offset: spec.offset)
            if self.pill.frame != target { self.pill.frame = target }
        }

        pill.cornerConfiguration = .capsule()
        pill.alpha = 0

        stack.axis = .horizontal
        stack.alignment = .center
        stack.spacing = 7
        stack.translatesAutoresizingMaskIntoConstraints = false

        spinnerView.hidesWhenStopped = true
        spinnerView.transform = CGAffineTransform(scaleX: 0.8, y: 0.8)

        leadingIcon.contentMode = .scaleAspectFit
        leadingIcon.setContentHuggingPriority(.required, for: .horizontal)
        leadingIcon.setContentCompressionResistancePriority(.required, for: .horizontal)

        textLabel.font = .systemFont(ofSize: 14, weight: .medium)
        textLabel.numberOfLines = 2
        textLabel.lineBreakMode = .byTruncatingTail
        textLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        trailingIcon.contentMode = .scaleAspectFit
        trailingIcon.setContentHuggingPriority(.required, for: .horizontal)
        trailingIcon.setContentCompressionResistancePriority(.required, for: .horizontal)

        var actCfg = UIButton.Configuration.filled()
        actCfg.cornerStyle = .capsule
        actCfg.contentInsets = NSDirectionalEdgeInsets(top: 5, leading: 11, bottom: 5, trailing: 11)
        actCfg.baseBackgroundColor = UIColor.label.withAlphaComponent(0.14)
        actCfg.baseForegroundColor = .label
        actionButton.configuration = actCfg
        actionButton.setContentHuggingPriority(.required, for: .horizontal)
        actionButton.setContentCompressionResistancePriority(.required, for: .horizontal)
        actionButton.addAction(UIAction { [weak self] _ in
            guard let self, let id = self.spec?.id else { return }
            self.emit(["type": "pillTap", "slot": self.slot.rawValue, "id": id, "kind": "action"])
        }, for: .touchUpInside)

        var closeCfg = UIButton.Configuration.plain()
        closeCfg.cornerStyle = .capsule
        closeCfg.contentInsets = NSDirectionalEdgeInsets(top: 4, leading: 4, bottom: 4, trailing: 4)
        closeCfg.image = UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 11, weight: .bold))
        closeCfg.baseForegroundColor = .secondaryLabel
        closeButton.configuration = closeCfg
        closeButton.accessibilityLabel = "Dismiss"
        closeButton.setContentHuggingPriority(.required, for: .horizontal)
        closeButton.setContentCompressionResistancePriority(.required, for: .horizontal)
        closeButton.addAction(UIAction { [weak self] _ in
            guard let self, let id = self.spec?.id else { return }
            self.emit(["type": "pillTap", "slot": self.slot.rawValue, "id": id, "kind": "dismiss"])
        }, for: .touchUpInside)

        [spinnerView, leadingIcon, textLabel, trailingIcon, actionButton, closeButton].forEach(stack.addArrangedSubview)
        pill.contentView.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: pill.contentView.leadingAnchor, constant: 14),
            stack.trailingAnchor.constraint(equalTo: pill.contentView.trailingAnchor, constant: -14),
            stack.topAnchor.constraint(equalTo: pill.contentView.topAnchor, constant: 9),
            stack.bottomAnchor.constraint(equalTo: pill.contentView.bottomAnchor, constant: -9),
        ])

        tapGesture = UITapGestureRecognizer(target: self, action: #selector(handlePillTap))
        pill.addGestureRecognizer(tapGesture)
        panGesture = UIPanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
        pill.addGestureRecognizer(panGesture)

        layerView.addSubview(pill)
        host.addSubview(layerView)
    }

    var view: UIView { layerView }

    func apply(_ data: [String: Any]?, clearId: String? = nil, instant: Bool = false) {
        guard let data,
              let id = data["id"] as? String,
              let text = data["text"] as? String, !text.isEmpty else {
            if let clearId, let currentId = spec?.id, currentId != clearId { return }
            dismiss(instant: instant)
            return
        }
        let next = Spec(
            id: id,
            text: text,
            tone: data["tone"] as? String ?? "neutral",
            symbol: data["symbol"] as? String,
            trailingSymbol: data["trailingSymbol"] as? String,
            spinner: data["spinner"] as? Bool == true,
            offset: (data["offset"] as? NSNumber).map { CGFloat($0.doubleValue) } ?? (slot == .top ? 104 : 28),
            dark: data["dark"] as? Bool ?? true,
            tappable: data["tappable"] as? Bool == true,
            actionLabel: data["actionLabel"] as? String,
            actionDisabled: data["actionDisabled"] as? Bool == true,
            dismissible: data["dismissible"] as? Bool == true
        )

        let wasShown = shown
        let previous = spec
        if wasShown && previous == next { return }
        spec = next

        layerView.overrideUserInterfaceStyle = next.dark ? .dark : .light
        let interactive = next.tappable || next.dismissible || (next.actionLabel != nil)
        let effect = UIGlassEffect(style: .regular)
        effect.isInteractive = interactive
        if next.tone == "error" {
            effect.tintColor = UIColor.systemRed.withAlphaComponent(0.14)
        }
        pill.effect = effect
        pill.isUserInteractionEnabled = interactive
        tapGesture.isEnabled = next.tappable
        panGesture.isEnabled = next.dismissible

        if next.spinner {
            spinnerView.color = .secondaryLabel
            spinnerView.isHidden = false
            spinnerView.startAnimating()
            leadingIcon.isHidden = true
        } else {
            spinnerView.stopAnimating()
            spinnerView.isHidden = true
            if let symbol = next.symbol, !symbol.isEmpty,
               let image = UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 14, weight: .semibold)) {
                leadingIcon.image = image
                leadingIcon.tintColor = next.tone == "error" ? .systemRed : next.tone == "success" ? .label : .secondaryLabel
                leadingIcon.isHidden = false
            } else {
                leadingIcon.isHidden = true
            }
        }

        textLabel.text = next.text
        textLabel.textColor = next.tone == "error" ? UIColor(red: 1, green: 0.42, blue: 0.39, alpha: 1) : .label

        if let trailing = next.trailingSymbol, !trailing.isEmpty,
           let image = UIImage(systemName: trailing, withConfiguration: UIImage.SymbolConfiguration(pointSize: 13, weight: .semibold)) {
            trailingIcon.image = image
            trailingIcon.tintColor = .secondaryLabel
            trailingIcon.isHidden = false
        } else {
            trailingIcon.isHidden = true
        }

        if let actionTitle = next.actionLabel, !actionTitle.isEmpty {
            var title = AttributedString(actionTitle)
            title.font = .systemFont(ofSize: 13, weight: .semibold)
            actionButton.configuration?.attributedTitle = title
            actionButton.isEnabled = !next.actionDisabled
            actionButton.isHidden = false
        } else {
            actionButton.isHidden = true
        }
        closeButton.isHidden = !next.dismissible

        let targetFrame = fittedFrame(offset: next.offset)

        if !wasShown {
            generation += 1
            shown = true
            pill.layer.removeAllAnimations()
            layerView.isHidden = false
            pill.transform = .identity
            pill.frame = targetFrame
            let startShift: CGFloat = slot == .top ? -12 : 14
            if instant || UIAccessibility.isReduceMotionEnabled {
                pill.alpha = 1
                pill.transform = .identity
            } else {
                pill.alpha = 0
                pill.transform = CGAffineTransform(translationX: 0, y: startShift).scaledBy(x: 0.88, y: 0.88)
                UIView.animate(springDuration: 0.38, bounce: 0.30, options: [.allowUserInteraction]) {
                    self.pill.alpha = 1
                    self.pill.transform = .identity
                }
            }
        } else if previous != next {
            if UIAccessibility.isReduceMotionEnabled {
                pill.frame = targetFrame
            } else {
                UIView.animate(springDuration: 0.30, bounce: 0.18, options: [.allowUserInteraction, .beginFromCurrentState]) {
                    self.pill.frame = targetFrame
                }
            }
        }
    }

    private func fittedFrame(offset: CGFloat) -> CGRect {
        let hostW = max(240, layerView.bounds.width)
        let hostH = max(320, layerView.bounds.height)
        let maxW = min(360, hostW - 32)
        let horizontalPad: CGFloat = 28
        let verticalPad: CGFloat = 18
        var chromeW: CGFloat = 0
        if !spinnerView.isHidden { chromeW += 22 + stack.spacing }
        if !leadingIcon.isHidden { chromeW += 20 + stack.spacing }
        if !trailingIcon.isHidden { chromeW += 18 + stack.spacing }
        if !actionButton.isHidden {
            chromeW += max(52, ceil(actionButton.sizeThatFits(CGSize(width: 140, height: 30)).width)) + stack.spacing
        }
        if !closeButton.isHidden { chromeW += 24 + stack.spacing }
        textLabel.preferredMaxLayoutWidth = max(80, maxW - horizontalPad - chromeW)
        let measured = stack.systemLayoutSizeFitting(
            CGSize(width: maxW - horizontalPad, height: UIView.layoutFittingCompressedSize.height),
            withHorizontalFittingPriority: .fittingSizeLevel,
            verticalFittingPriority: .fittingSizeLevel
        )
        let w = min(maxW, max(72, ceil(measured.width + horizontalPad)))
        let h = max(38, ceil(measured.height + verticalPad))
        let x = round((hostW - w) / 2)
        let y = slot == .top ? round(offset) : round(hostH - offset - h)
        return CGRect(x: x, y: y, width: w, height: h)
    }

    private func dismiss(instant: Bool) {
        guard shown || !layerView.isHidden else { spec = nil; return }
        shown = false
        spec = nil
        generation += 1
        let gen = generation
        let exitShift: CGFloat = slot == .top ? -10 : 14
        if instant || UIAccessibility.isReduceMotionEnabled {
            pill.layer.removeAllAnimations()
            spinnerView.stopAnimating()
            pill.alpha = 0
            pill.transform = .identity
            layerView.isHidden = true
            return
        }
        UIView.animate(withDuration: 0.22, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
            self.pill.alpha = 0
            self.pill.transform = CGAffineTransform(translationX: 0, y: exitShift).scaledBy(x: 0.9, y: 0.9)
        } completion: { [weak self] _ in
            guard let self, self.generation == gen else { return }
            self.spinnerView.stopAnimating()
            self.pill.transform = .identity
            self.layerView.isHidden = true
        }
    }

    @objc private func handlePillTap() {
        guard let spec, spec.tappable else { return }
        if !UIAccessibility.isReduceMotionEnabled {
            let gen = generation
            UIView.animate(springDuration: 0.26, bounce: 0.35) {
                self.pill.transform = CGAffineTransform(scaleX: 0.96, y: 0.96)
            } completion: { [weak self] _ in
                guard let self, self.generation == gen else { return }
                UIView.animate(springDuration: 0.28, bounce: 0.35) { self.pill.transform = .identity }
            }
        }
        emit(["type": "pillTap", "slot": slot.rawValue, "id": spec.id, "kind": "pill"])
    }

    @objc private func handlePan(_ gesture: UIPanGestureRecognizer) {
        guard let spec, spec.dismissible else { return }
        let dy = gesture.translation(in: layerView).y
        let dir: CGFloat = slot == .top ? -1 : 1
        let along = dy * dir
        switch gesture.state {
        case .changed:
            let shift = along >= 0 ? along * dir : -pow(-along, 0.72) * dir * 0.6
            pill.transform = CGAffineTransform(translationX: 0, y: shift)
            pill.alpha = max(0.35, 1 - max(0, along) / 96)
        case .ended, .cancelled:
            let vy = gesture.velocity(in: layerView).y * dir
            if along > 26 || vy > 320 {
                let id = spec.id
                dismiss(instant: false)
                emit(["type": "pillTap", "slot": slot.rawValue, "id": id, "kind": "dismiss"])
            } else {
                UIView.animate(springDuration: 0.34, bounce: 0.35, options: [.allowUserInteraction]) {
                    self.pill.transform = .identity
                    self.pill.alpha = 1
                }
            }
        default:
            break
        }
    }
}

/// Where the page's bubble for a sent message rests once the list has settled, in the overlay's coordinates, and how
/// it is drawn there.
/// A spring at mass 1 that starts `delay` seconds after the press.
struct FlightSpring {
    var stiffness: CGFloat
    var damping: CGFloat
    var delay: TimeInterval = 0
}

struct SendFlightTarget {
    var bubble: CGRect
    var text: CGRect
    var radii: [CGFloat]
    var ground: UIColor
    var ink: UIColor
    var fontSize: CGFloat
    var lineHeight: CGFloat
    var duration: TimeInterval
    /// the spring the words rise on and the one their ground sweeps across on, `duration` when they rest; nil rides
    /// `duration` on the messenger curve
    var spring: FlightSpring? = nil
    var across: FlightSpring? = nil
    var reduced: Bool
}

/// A sent message's words on their way out of the composer's field into their bubble, drawn over the page and under
/// the glass, which shows them leaving through it. With the page's plan for the next bubble the words set off on the
/// press, and the page's real target corrects them in flight; without one they lift off and wait for it. The page hides
/// its bubble until a flight lands, shows it, then ends the flight. Several can be in flight at once; a page target goes to the oldest flight without one.
final class SendFlights: NSObject {
    let view: UIView = {
        let view = UIView()
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }()

    private static let curve = (CGPoint(x: 0.199, y: 0.011), CGPoint(x: 0.279, y: 0.910))
    /// when the bubble's layout of the words starts to draw in over the field's, and for how long (s)
    private static let ink = (start: 0.025, length: 0.0625)
    /// The flight's first frame reaches the screen a display frame after it is committed: its clock starts that frame
    /// earlier, so the first frame seen is already the flight one frame on, as the press's own app draws it.
    private static let firstFrame: TimeInterval = 1.0 / 60
    private static let earlyGroundTag = 0x5E9D
    private static let liftOff: CGFloat = 16
    private static let liftOffTime: TimeInterval = 0.15
    /// how long words wait for their bubble before the send counts as refused, with a page that never answers presses
    static let refuseAfter: TimeInterval = 0.6
    /// a send the page took whose bubble never comes (it draws none, and said nothing) lets its words go after this
    private static let tookWaitsAtMost: TimeInterval = 5
    /// a landed flight the page never ends goes on its own
    private static let endAfter: TimeInterval = 0.5
    private static let letGo: TimeInterval = 0.15
    private static let shortestCorrection: TimeInterval = 0.12
    /// the page's own user bubble, for a first send before the page has planned one: px-3 py-[7px] rounded-[18px]
    private static let pagePad = UIEdgeInsets(top: 7, left: 12, bottom: 7, right: 12)
    private static let pageRadius: CGFloat = 18

    private final class Flight {
        let id: Int
        /// the words as they left the field
        let text: String
        /// follows the page's own move under the keyboard
        let track = UIView()
        /// carries the page's corrections in flight: its real target, and a resting place that moved
        let carry = UIView()
        let stage: UIView
        let words: UIView
        let wordsRect: CGRect
        let fieldFont: UIFont
        var aim: SendFlightTarget?
        var aimedAtLift: CGFloat = 0
        var began: CFTimeInterval = 0
        var offset = CGPoint.zero
        var shifted = CGPoint.zero
        var grounds: [CAShapeLayer] = []
        var groundFrom: (rect: CGRect, radii: [CGFloat])?
        var prepared: (target: SendFlightTarget, start: CGRect, ink: UILabel, grow: CGFloat, reflows: Bool)?
        var moved = false
        var targeted = false
        var landed = false
        /// nil until the page says; true it took the send, false it refused it
        var took: Bool?
        /// puts the words back in the field
        let putBack: () -> Bool
        init(id: Int, text: String, stage: UIView, words: UIView, wordsRect: CGRect, fieldFont: UIFont, putBack: @escaping () -> Bool) {
            self.id = id
            self.text = text
            self.stage = stage
            self.words = words
            self.wordsRect = wordsRect
            self.fieldFont = fieldFont
            self.putBack = putBack
        }
    }

    private var flights: [Flight] = []
    private var nextId = 1
    /// the last bubble's ground, padding and corners, so a send with no plan still forms on the bubble's ground
    private var lastLook: FlightLook<UIColor, UIEdgeInsets>?
    private let emit: ([String: Any]) -> Void
    /// the page's keyboard lift as set and as shown this frame
    private let pageLift: () -> (model: CGFloat, shown: CGFloat)
    private var ticker: CADisplayLink?

    init(emit: @escaping ([String: Any]) -> Void, pageLift: @escaping () -> (model: CGFloat, shown: CGFloat)) {
        self.emit = emit
        self.pageLift = pageLift
        super.init()
    }

    var busy: Bool { !flights.isEmpty }

    /// A send with no plan takes the bubble's colours from Send, which wears this chat's.
    func seedLook(ground: UIColor?, ink: UIColor?) {
        lastLook = FlightLook.seeded(lastLook, ground: ground, ink: ink, pad: Self.pagePad, radius: Self.pageRadius)
    }

    /// The words leave the field as they are: a copy laid out exactly as the field lays them out, clipped to what the
    /// field shows, so the first frame is the field's own. `putBack` returns the words to the field when the send is
    /// refused and says whether it did. Returns the flight's id, which the page's answer names.
    func launch(from field: UITextView, plan: SendFlightTarget?, awaitsAnswer: Bool, putBack: @escaping () -> Bool) -> Int? {
        guard let host = view.superview, let font = field.font, let attributed = field.attributedText, attributed.length > 0 else { return nil }
        view.frame = host.bounds
        let inset = field.textContainerInset
        let pad = field.textContainer.lineFragmentPadding
        // the part of the field's content on screen: a field scrolled to its end shows its last lines
        let visible = CGRect(x: inset.left + pad, y: field.contentOffset.y + inset.top, width: field.bounds.width - inset.left - inset.right - pad * 2, height: field.bounds.height - inset.top - inset.bottom)
        let clip = UIView(frame: field.convert(visible, to: view))
        clip.clipsToBounds = true
        let label = UILabel()
        label.numberOfLines = 0
        label.attributedText = attributed
        let size = label.sizeThatFits(CGSize(width: visible.width, height: .greatestFiniteMagnitude))
        label.frame = CGRect(x: 0, y: -(field.contentOffset.y), width: visible.width, height: ceil(size.height))
        clip.addSubview(label)
        let stage = UIView(frame: view.bounds)
        stage.addSubview(clip)
        let words = clip.convert(CGRect(x: 0, y: label.frame.minY, width: min(visible.width, ceil(size.width)), height: label.frame.height), to: view)
        let flight = Flight(id: nextId, text: attributed.string, stage: stage, words: clip, wordsRect: words, fieldFont: font, putBack: putBack)
        nextId += 1
        for layer in [flight.track, flight.carry, stage] {
            layer.frame = view.bounds
            layer.isUserInteractionEnabled = false
        }
        view.addSubview(flight.track)
        flight.track.addSubview(flight.carry)
        flight.carry.addSubview(stage)
        flights.append(flight)
        if !awaitsAnswer {
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.refuseAfter) { [weak self, weak flight] in
                guard let self, let flight, !flight.targeted else { return }
                self.refuse(flight, fieldHasWords: flight.took != true && flight.putBack())
            }
        }
        // with less motion the words stay as the field drew them, where it drew them, until they fade
        if UIAccessibility.isReduceMotionEnabled { return flight.id }
        let planned = plan.flatMap { $0.reduced ? nil : $0 }
        let look = planned.map { plan in
            FlightLook(ground: plan.ground, ink: plan.ink,
                       pad: UIEdgeInsets(top: plan.text.minY - plan.bubble.minY, left: plan.text.minX - plan.bubble.minX,
                                         bottom: plan.bubble.maxY - plan.text.maxY, right: plan.bubble.maxX - plan.text.maxX),
                       radius: plan.radii.max() ?? Self.pageRadius)
        } ?? lastLook
        if let look {
            // the words sit on the bubble's ground in the bubble's ink from the press on, so the later swap of layouts
            // is ink to the same ink and never thins them
            let shown = Self.shown(words, in: clip.frame)
            let fieldWide = CGRect(x: shown.minX, y: shown.minY, width: max(shown.maxX, clip.frame.maxX) - shown.minX, height: shown.height)
            let early = UIView(frame: fieldWide.inset(by: UIEdgeInsets(top: -look.pad.top, left: -look.pad.left, bottom: -look.pad.bottom, right: -look.pad.right)))
            early.backgroundColor = look.ground
            early.layer.cornerRadius = min(early.bounds.height / 2, look.radius)
            early.tag = Self.earlyGroundTag
            stage.insertSubview(early, belowSubview: clip)
            let inked = NSMutableAttributedString(attributedString: attributed)
            inked.addAttribute(.foregroundColor, value: look.ink, range: NSRange(location: 0, length: inked.length))
            label.attributedText = inked
        }
        if let planned {
            begin(flight, planned)
            return flight.id
        }
        UIView.animate(withDuration: Self.liftOffTime, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
            stage.transform = CGAffineTransform(translationX: 0, y: -Self.liftOff)
        }
        return flight.id
    }

    /// The page's answer to the press that launched flight `id`. A refused send's words go back in the field; a taken
    /// one's wait for their bubble as long as the page is there, but no longer than `tookWaitsAtMost`.
    func answered(_ id: Int, took: Bool) {
        guard let flight = flights.first(where: { $0.id == id }), flight.took == nil else { return }
        flight.took = took
        if !took {
            if !flight.targeted { refuse(flight, fieldHasWords: flight.putBack()) }
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.tookWaitsAtMost) { [weak self, weak flight] in
            guard let self, let flight, !flight.targeted else { return }
            self.refuse(flight, fieldHasWords: false)
        }
    }

    /// A page that does not answer presses took a send by emptying the field: the oldest press still waiting is the one.
    func tookOldest() {
        flights.first(where: { $0.took == nil && !$0.targeted })?.took = true
    }

    /// The words of presses the page never answered and never drew a bubble for, oldest first.
    func unanswered() -> [String] {
        flights.filter { $0.took == nil && !$0.targeted }.map(\.text)
    }

    /// Words still over the field go back into it, the field's own image; words already on their way fade where
    /// they are while the field shows them again. With nothing back in the field they fade where they are.
    private func refuse(_ flight: Flight, fieldHasWords: Bool) {
        flight.targeted = true
        if fieldHasWords, flight.aim == nil {
            UIView.animate(withDuration: Self.letGo, delay: 0, options: [.beginFromCurrentState, .curveEaseOut], animations: { flight.stage.transform = .identity },
                           completion: { [weak self] _ in self?.remove(flight) })
            return
        }
        UIView.animate(withDuration: Self.letGo, delay: 0, options: [.beginFromCurrentState], animations: { flight.stage.alpha = 0 },
                       completion: { [weak self] _ in self?.remove(flight) })
    }

    /// The page put `text` back in the field after taking its send (it refused it): their copy still on its way fades
    /// where it is, or goes back into the field if it never left.
    func wordsReturned(_ text: String) {
        let back = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let flight = flights.first(where: { !$0.landed && $0.text.trimmingCharacters(in: .whitespacesAndNewlines) == back }) else { return }
        flight.landed = true
        refuse(flight, fieldHasWords: true)
    }

    /// The page took the send but draws no bubble for these words.
    func drop() {
        guard let flight = flights.first(where: { !$0.targeted }) else { return }
        refuse(flight, fieldHasWords: false)
    }

    /// The page's real target for the oldest flight without one. Returns the flight's id, or nil when nothing waits.
    func fly(to target: SendFlightTarget) -> Int? {
        guard let flight = flights.first(where: { !$0.targeted }) else { return nil }
        flight.targeted = true
        if let aim = flight.aim {
            retarget(flight, from: aim, to: target)
        } else if target.reduced {
            UIView.animate(withDuration: Self.letGo, delay: 0, options: [.beginFromCurrentState], animations: { flight.stage.alpha = 0 }, completion: { [weak self] _ in
                flight.moved = true
                self?.landIfDone(flight)
            })
        } else {
            begin(flight, target)
        }
        return flight.id
    }

    /// The flight's views stand at their start in one turn and move from the next: a view added and animated in the
    /// same transaction does not take the motion.
    private func begin(_ flight: Flight, _ target: SendFlightTarget) {
        prepare(flight, target)
        DispatchQueue.main.async { [weak self] in
            guard let self, self.flights.contains(where: { $0 === flight }) else { return }
            self.move(flight)
        }
    }

    private func prepare(_ flight: Flight, _ target: SendFlightTarget) {
        // carry on from wherever the lift-off has got to, with no step
        let lifted = flight.stage.layer.presentation()?.affineTransform().ty ?? flight.stage.transform.ty
        flight.stage.layer.removeAllAnimations()
        flight.stage.transform = .identity
        flight.words.center.y += lifted
        flight.aim = target
        flight.aimedAtLift = pageLift().model
        let start = flight.wordsRect.offsetBy(dx: 0, dy: lifted)
        let pad = UIEdgeInsets(top: target.text.minY - target.bubble.minY, left: target.text.minX - target.bubble.minX,
                               bottom: target.bubble.maxY - target.text.maxY, right: target.bubble.maxX - target.text.maxX)
        let grow = target.fontSize / max(1, flight.fieldFont.pointSize)
        // words that break into other lines take the bubble's layout from the start, as two layouts crossing read as
        // doubled words, and the ground starts round that layout
        let reflows = abs(start.height * grow - target.text.height) > 1 || abs(start.width * grow - target.text.width) > 2
        // a field holding more lines than it shows: the bubble's layout sits as far through the words as the field had
        // scrolled (its end on the field's end when scrolled to the end, its top on the field's top when at the top);
        // lines out of the field stay inside the ground, which starts round what the field showed
        let hidden = start.height - flight.words.frame.height
        let scrolledBy = hidden > 1 ? min(1, max(0, (flight.words.frame.minY - start.minY) / hidden)) : 0
        let inkSize = CGSize(width: target.text.width / grow, height: target.text.height / grow)
        let inkFrom = reflows ? CGRect(origin: CGPoint(x: start.minX, y: start.minY + (start.height - inkSize.height) * scrolledBy), size: inkSize) : start
        let laid = Self.shown(inkFrom, in: flight.words.frame)
        // as wide as the field, as Messages' is: its start edge sweeps across to the bubble's
        let fieldEnd = max(laid.maxX, flight.words.frame.maxX)
        let groundFrom = CGRect(x: laid.minX - pad.left, y: laid.minY - pad.top, width: fieldEnd - laid.minX + pad.left + pad.right, height: laid.height + pad.top + pad.bottom)
        let pill = min(groundFrom.height / 2, target.radii.max() ?? 0)
        lastLook = FlightLook(ground: target.ground, ink: target.ink, pad: pad, radius: target.radii.max() ?? 0)
        flight.groundFrom = (groundFrom, target.radii.map { _ in pill })

        flight.stage.viewWithTag(Self.earlyGroundTag)?.removeFromSuperview()
        let ground = UIView(frame: view.bounds)
        let shape = CAShapeLayer()
        shape.path = Self.roundedPath(groundFrom, radii: target.radii.map { _ in pill })
        shape.fillColor = target.ground.cgColor
        ground.layer.addSublayer(shape)
        flight.stage.insertSubview(ground, belowSubview: flight.words)

        // both inks are drawn only inside the forming bubble, so the field-width layout never shows past its edge
        let inside = UIView(frame: view.bounds)
        let mask = CAShapeLayer()
        mask.path = shape.path
        inside.layer.mask = mask
        flight.stage.addSubview(inside)
        inside.addSubview(flight.words)
        flight.grounds = [shape, mask]

        let ink = Self.label(text: (flight.words.subviews.first as? UILabel)?.text ?? "", font: flight.fieldFont.withSize(target.fontSize), color: target.ink, lineHeight: target.lineHeight)
        ink.frame = CGRect(origin: .zero, size: CGSize(width: target.text.width + 1, height: target.text.height))
        inside.addSubview(ink)
        Self.place(ink, topLeft: inkFrom.origin, scale: 1 / grow)
        // otherwise the bubble's ink is drawn in over the field's, which stays whole under it
        ink.alpha = reflows ? 1 : 0
        if reflows { flight.words.alpha = 0 }
        flight.prepared = (target, start, ink, grow, reflows)
    }

    private func move(_ flight: Flight) {
        // words the page put back before they left fade over the field's own
        guard !flight.landed, let (target, start, ink, grow, reflows) = flight.prepared else { return }
        flight.began = CACurrentMediaTime() - Self.firstFrame
        growGround(flight, to: (target.bubble, target.radii), duration: target.duration)

        let wordsTo = target.text.origin
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        CATransaction.setCompletionBlock { [weak self] in
            flight.moved = true
            self?.landIfDone(flight)
        }
        Self.fly(flight.words, to: CGPoint(x: wordsTo.x - (start.minX - flight.words.frame.minX) * grow, y: wordsTo.y - (start.minY - flight.words.frame.minY) * grow), scale: grow, on: target)
        Self.fly(ink, to: wordsTo, scale: 1, on: target)
        CATransaction.commit()
        if !reflows {
            let inkIn = UIViewPropertyAnimator(duration: Self.ink.length, curve: .easeOut) { ink.alpha = 1 }
            inkIn.addCompletion { _ in flight.words.alpha = 0 }
            inkIn.startAnimation(afterDelay: max(0, Self.ink.start - Self.firstFrame))
        }
        startTicker()
    }

    /// The plan's bubble and the page's differ: the flight bends toward the real one over the time it has left, its
    /// ground reshaped to the real size and corners.
    private func retarget(_ flight: Flight, from aim: SendFlightTarget, to target: SendFlightTarget) {
        let since = pageLift().model - flight.aimedAtLift
        let real = target.bubble.offsetBy(dx: 0, dy: -since)
        let left = max(Self.shortestCorrection, aim.duration - (CACurrentMediaTime() - flight.began))
        KeyboardTrace.log("flight retarget", ["dx": real.minX - aim.bubble.minX, "dy": real.minY - aim.bubble.minY,
                                              "dw": real.width - aim.bubble.width, "dh": real.height - aim.bubble.height, "left": CGFloat(left)])
        let ease = CAMediaTimingFunction(name: .easeOut)
        correct(flight, by: CGPoint(x: real.minX - aim.bubble.minX, y: real.minY - aim.bubble.minY), duration: left, timing: ease)
        lastLook = FlightLook(ground: target.ground, ink: target.ink, pad: lastLook?.pad ?? Self.pagePad, radius: target.radii.max() ?? Self.pageRadius)
        guard abs(real.width - aim.bubble.width) > 0.5 || abs(real.height - aim.bubble.height) > 0.5 || target.radii != aim.radii else { return }
        // the ground keeps the words' clock, only its end changes, so the words never slip out of it
        growGround(flight, to: (CGRect(origin: aim.bubble.origin, size: real.size), target.radii), duration: aim.duration)
    }

    /// The ground and the words' mask grow from the field to `end` on the words' own curve: sampled from where the
    /// clock stands now, so a new end mid-flight carries on from the shape on screen.
    private func growGround(_ flight: Flight, to end: (rect: CGRect, radii: [CGFloat]), duration: TimeInterval) {
        guard let from = flight.groundFrom else { return }
        let elapsed = flight.began > 0 ? min(duration, CACurrentMediaTime() - flight.began) : 0
        let left = max(1.0 / 60, duration - elapsed)
        let steps = 30
        var paths: [CGPath] = []
        for step in 0...steps {
            let clock = elapsed + left * Double(step) / Double(steps)
            let p = step == steps ? (x: 1, y: 1) : Self.progress(flight.aim, at: clock, of: duration)
            let across = { (a: CGFloat, b: CGFloat) in a + (b - a) * p.x }
            let up = { (a: CGFloat, b: CGFloat) in a + (b - a) * p.y }
            // corners are drawn, so they stop at the bubble's own; only the rise runs past its place and back
            let round = { (a: CGFloat, b: CGFloat) in a + (b - a) * min(1, p.y) }
            let rect = CGRect(x: across(from.rect.minX, end.rect.minX), y: up(from.rect.minY, end.rect.minY),
                              width: across(from.rect.width, end.rect.width), height: up(from.rect.height, end.rect.height))
            let radii = (0..<4).map { round(from.radii.indices.contains($0) ? from.radii[$0] : 0, end.radii.indices.contains($0) ? end.radii[$0] : 0) }
            paths.append(Self.roundedPath(rect, radii: radii))
        }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for layer in flight.grounds {
            let grow = CAKeyframeAnimation(keyPath: "path")
            grow.values = paths
            grow.keyTimes = (0...steps).map { NSNumber(value: Double($0) / Double(steps)) }
            grow.calculationMode = .linear
            grow.duration = left
            layer.path = paths.last
            layer.add(grow, forKey: "flight")
        }
        CATransaction.commit()
    }

    /// The lines of `words` a field of `frame` shows, at their whole width: a line the bubble lays out wider than the
    /// field still shows to its end.
    private static func shown(_ words: CGRect, in frame: CGRect) -> CGRect {
        let top = max(words.minY, frame.minY), bottom = min(words.maxY, frame.maxY)
        return bottom - top < 1 ? words : CGRect(x: words.minX, y: top, width: words.width, height: bottom - top)
    }

    /// How far the flight has come after `t` seconds, across and up: the rise may run past its place and back, the move
    /// across stops at it.
    private static func progress(_ target: SendFlightTarget?, at t: TimeInterval, of duration: TimeInterval) -> (x: CGFloat, y: CGFloat) {
        guard let spring = target?.spring else {
            let p = curveValue(CGFloat(min(1, t / duration)))
            return (p, p)
        }
        let across = target?.across ?? spring
        return (springValue(across, at: t - across.delay), springValue(spring, at: t - spring.delay))
    }

    /// Moves `view` from where it stands to `topLeft` at `scale` on the flight's own motion, sampled per frame, so its
    /// rise and its move across each keep their own spring.
    private static func fly(_ view: UIView, to topLeft: CGPoint, scale: CGFloat, on target: SendFlightTarget) {
        let fromCenter = view.center
        let fromScale = view.transform.a
        place(view, topLeft: topLeft, scale: scale)
        let toCenter = view.center
        let steps = 60
        var positions: [NSValue] = [], scales: [NSNumber] = []
        for step in 0...steps {
            let p = step == steps ? (x: 1, y: 1) : progress(target, at: target.duration * Double(step) / Double(steps), of: target.duration)
            positions.append(NSValue(cgPoint: CGPoint(x: fromCenter.x + (toCenter.x - fromCenter.x) * p.x, y: fromCenter.y + (toCenter.y - fromCenter.y) * p.y)))
            scales.append(NSNumber(value: Double(fromScale + (scale - fromScale) * min(1, p.y))))
        }
        let times = (0...steps).map { NSNumber(value: Double($0) / Double(steps)) }
        for (path, values) in [("position", positions as [Any]), ("transform.scale", scales as [Any])] {
            let anim = CAKeyframeAnimation(keyPath: path)
            anim.values = values
            anim.keyTimes = times
            anim.calculationMode = .linear
            anim.duration = target.duration
            anim.beginTime = view.layer.convertTime(CACurrentMediaTime(), from: nil) - firstFrame
            view.layer.add(anim, forKey: "flight-\(path)")
        }
    }

    /// A spring's progress from rest at 0 toward rest at 1 (mass 1) after `t` seconds; past 1 while it overshoots.
    private static func springValue(_ spring: FlightSpring, at t: TimeInterval) -> CGFloat {
        guard t > 0 else { return 0 }
        let w = sqrt(Double(spring.stiffness))
        let z = min(1, Double(spring.damping) / (2 * w))
        if z >= 1 { return CGFloat(1 - (1 + w * t) * exp(-w * t)) }
        let wd = w * sqrt(1 - z * z)
        return CGFloat(1 - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)))
    }

    /// The messenger curve's progress at `x` of its time.
    private static func curveValue(_ x: CGFloat) -> CGFloat {
        let (p1, p2) = curve
        let at = { (t: CGFloat, a: CGFloat, b: CGFloat) in 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t }
        var low: CGFloat = 0, high: CGFloat = 1
        for _ in 0..<32 {
            let mid = (low + high) / 2
            if at(mid, p1.x, p2.x) < x { low = mid } else { high = mid }
        }
        return at((low + high) / 2, p1.y, p2.y)
    }

    /// The bubble's resting place has moved `offset` since its target, on the page's own glide: `curve` and
    /// `duration` are the glide's, and it began `lag` seconds ago.
    func shift(_ id: Int, to offset: CGPoint, duration: TimeInterval, curve: [Float]?, lag: TimeInterval) {
        guard let flight = flights.first(where: { $0.id == id }) else { return }
        let step = CGPoint(x: offset.x - flight.shifted.x, y: offset.y - flight.shifted.y)
        flight.shifted = offset
        let timing = curve.flatMap { $0.count == 4 ? CAMediaTimingFunction(controlPoints: $0[0], $0[1], $0[2], $0[3]) : nil } ?? CAMediaTimingFunction(name: .easeOut)
        correct(flight, by: step, duration: duration, timing: timing, lag: lag)
    }

    /// Moves the flight by `step` from where it is now over `duration`: each correction adds onto the ones still
    /// running, so a second one never restarts or jumps the first.
    private func correct(_ flight: Flight, by step: CGPoint, duration: TimeInterval, timing: CAMediaTimingFunction, lag: TimeInterval = 0) {
        guard abs(step.x) > 0.25 || abs(step.y) > 0.25 else { return }
        flight.offset = CGPoint(x: flight.offset.x + step.x, y: flight.offset.y + step.y)
        let layer = flight.carry.layer
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        layer.setAffineTransform(CGAffineTransform(translationX: flight.offset.x, y: flight.offset.y))
        if duration > lag {
            let follow = CABasicAnimation(keyPath: "transform.translation")
            follow.fromValue = NSValue(cgSize: CGSize(width: -step.x, height: -step.y))
            follow.toValue = NSValue(cgSize: .zero)
            follow.isAdditive = true
            follow.duration = duration
            follow.timingFunction = timing
            follow.beginTime = layer.convertTime(CACurrentMediaTime(), from: nil) - max(0, lag)
            layer.add(follow, forKey: nil)
        }
        CATransaction.commit()
    }

    /// The page shows its bubble, waits a committed frame, then ends the flight.
    func end(_ id: Int) {
        guard let flight = flights.first(where: { $0.id == id }) else { return }
        remove(flight)
    }

    func cancelAll() {
        for flight in flights { remove(flight) }
    }

    /// A flight lands once its words are home and the page has said where home is.
    private func landIfDone(_ flight: Flight) {
        guard flight.moved, flight.targeted, !flight.landed, flights.contains(where: { $0 === flight }) else { return }
        flight.landed = true
        KeyboardTrace.log("flight landed", ["id": CGFloat(flight.id)])
        emit(["type": "flight", "id": flight.id, "phase": "landed"])
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.endAfter) { [weak self, weak flight] in
            guard let self, let flight else { return }
            self.remove(flight)
        }
    }

    private func remove(_ flight: Flight) {
        flight.track.removeFromSuperview()
        flights.removeAll { $0 === flight }
        if flights.isEmpty { stopTicker() }
    }

    private func startTicker() {
        guard ticker == nil else { return }
        let link = CADisplayLink(target: self, selector: #selector(followPage))
        link.add(to: .main, forMode: .common)
        ticker = link
        followPage()
    }

    private func stopTicker() {
        ticker?.invalidate()
        ticker = nil
    }

    /// The page moves under the keyboard by a transform the system animates: the words go where the page shows them.
    @objc private func followPage() {
        let lift = pageLift()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for flight in flights where flight.aim != nil {
            flight.track.transform = CGAffineTransform(translationX: 0, y: lift.shown - flight.aimedAtLift)
        }
        CATransaction.commit()
    }


    /// Sets a view's top start corner and scale without moving its anchor off the centre, so position and scale
    /// animate together in one property animator.
    private static func place(_ view: UIView, topLeft: CGPoint, scale: CGFloat) {
        let size = view.bounds.size
        view.transform = CGAffineTransform(scaleX: scale, y: scale)
        view.center = CGPoint(x: topLeft.x + size.width * scale / 2, y: topLeft.y + size.height * scale / 2)
    }

    private static func label(text: String, font: UIFont, color: UIColor, lineHeight: CGFloat) -> UILabel {
        let paragraph = NSMutableParagraphStyle()
        paragraph.minimumLineHeight = lineHeight
        paragraph.maximumLineHeight = lineHeight
        let label = UILabel()
        label.numberOfLines = 0
        label.attributedText = NSAttributedString(string: text, attributes: [.font: font, .foregroundColor: color, .paragraphStyle: paragraph, .baselineOffset: (lineHeight - font.lineHeight) / 4])
        return label
    }

    /// One rounded rect with a radius per corner (top-left, top-right, bottom-right, bottom-left), always drawn with
    /// the same segments, so two of them interpolate point by point.
    static func roundedPath(_ rect: CGRect, radii: [CGFloat]) -> CGPath {
        let limit = min(rect.width, rect.height) / 2
        let r = (0..<4).map { min(radii.indices.contains($0) ? radii[$0] : 0, limit) }
        let path = CGMutablePath()
        path.move(to: CGPoint(x: rect.minX + r[0], y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - r[1], y: rect.minY))
        path.addArc(tangent1End: CGPoint(x: rect.maxX, y: rect.minY), tangent2End: CGPoint(x: rect.maxX, y: rect.minY + r[1]), radius: r[1])
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY - r[2]))
        path.addArc(tangent1End: CGPoint(x: rect.maxX, y: rect.maxY), tangent2End: CGPoint(x: rect.maxX - r[2], y: rect.maxY), radius: r[2])
        path.addLine(to: CGPoint(x: rect.minX + r[3], y: rect.maxY))
        path.addArc(tangent1End: CGPoint(x: rect.minX, y: rect.maxY), tangent2End: CGPoint(x: rect.minX, y: rect.maxY - r[3]), radius: r[3])
        path.addLine(to: CGPoint(x: rect.minX, y: rect.minY + r[0]))
        path.addArc(tangent1End: CGPoint(x: rect.minX, y: rect.minY), tangent2End: CGPoint(x: rect.minX + r[0], y: rect.minY), radius: r[0])
        path.closeSubpath()
        return path
    }
}
