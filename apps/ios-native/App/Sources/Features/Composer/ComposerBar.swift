import Combine
import DuskKit
import SwiftUI

/// The chat composer: one Liquid Glass pill holding +, a field that grows to five lines, and the mic. Typing makes the
/// send disc grow out of the pill in the bot's colour; dictating turns + into discard, the mic into a level strip and the
/// disc into keep. Placed by the chat screen in `.safeAreaBar(edge: .bottom)`.
struct ComposerBar: View {
  /// Owner rule: the composer never shows Stop (design-spec section 0, item 4).
  static let stopEnabled = false
  /// The action disc as tinted glass merging with the pill; off draws it as a flat fill in the bot's colour.
  static var glassActionDisc = true

  let store: ChatStore
  /// Starts a voice call with this chat's bot; nil hides the call key.
  var onCall: (() -> Void)?

  @Environment(DuskSession.self) private var session
  @Environment(ChatReplyState.self) private var reply
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.openURL) private var openURL
  @Namespace private var glass
  @State private var dictation = DictationEngine()
  @State private var dictationTarget: ComposerModel?
  @State private var dictationBase = ""
  @State private var fieldHeight = ComposerTextView.minHeight
  @State private var isFocused = false
  @State private var keyboardUp = false
  @State private var actionPressed = false

  init(store: ChatStore, onCall: (() -> Void)? = nil) {
    self.store = store
    self.onCall = onCall
  }

  private enum Action: Equatable {
    case none, send, keep, stop
  }

  private var model: ComposerModel {
    ComposerDrafts.shared.model(for: ComposerDrafts.key(botId: store.botId, threadId: store.threadId))
  }

  private var bot: WireBot? { store.botId.flatMap { session.home.bot($0) } }
  private var name: String { bot?.name ?? "" }
  private var identity: Color { DuskColor.identity(bot?.color) }

  private var action: Action {
    if dictation.isActive { return .keep }
    if model.hasText || !model.attachments.isEmpty { return .send }
    if Self.stopEnabled, store.isWorking { return .stop }
    return .none
  }

  private var actionEnabled: Bool {
    switch action {
    case .send: model.canSend && store.botId != nil
    case .keep: dictation.phase == .listening
    case .stop: true
    case .none: false
    }
  }

  var body: some View {
    GlassEffectContainer(spacing: ComposerMetric.actionGap) {
      ZStack(alignment: .bottomTrailing) {
        pill
        if action != .none {
          actionDisc
            .padding(ComposerMetric.inset)
            .transition(reduceMotion ? .opacity : .scale(scale: 0.6).combined(with: .opacity))
        }
      }
    }
    .padding(.horizontal, keyboardUp ? ComposerMetric.sideWithKeyboard : ComposerMetric.sideAtRest)
    .padding(.bottom, keyboardUp ? ComposerMetric.bottomWithKeyboard : 0)
    .animation(reduceMotion ? ComposerMotion.reduced : ComposerMotion.pop, value: action)
    .animation(reduceMotion ? ComposerMotion.reduced : ComposerMotion.grow, value: model.attachments.map(\.id))
    .animation(reduceMotion ? ComposerMotion.reduced : ComposerMotion.grow, value: reply.target?.id)
    .animation(reduceMotion ? nil : ComposerMotion.keyboard, value: keyboardUp)
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { note in
      let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect ?? .zero
      // a hardware keyboard shows only its shortcut bar
      keyboardUp = frame.height > 120
    }
    .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
      keyboardUp = false
    }
    .onChange(of: dictation.finalized) { _, heard in
      dictationTarget?.text = Self.joined(dictationBase, heard)
    }
    .onChange(of: model.key) {
      if dictation.isActive { Task { await finishDictation(keep: true) } }
      reply.target = nil
    }
    .onChange(of: reply.target?.id) { _, id in
      if id != nil, !dictation.isActive { isFocused = true }
    }
    .onDisappear {
      if dictation.isActive { Task { await finishDictation(keep: true) } }
    }
  }

  // MARK: pill

  private var pill: some View {
    let model = self.model
    return VStack(alignment: .leading, spacing: ComposerMetric.inset) {
      if let notice {
        NoticeStrip(notice: notice)
          .transition(.opacity)
      }
      if let target = reply.target {
        ReplyStrip(title: target.isUser ? "Replying to yourself" : "Replying to \(name.isEmpty ? "the bot" : name)") {
          reply.target = nil
        }
        .transition(.opacity)
      }
      if !model.attachments.isEmpty {
        AttachmentTiles(attachments: model.attachments, onRemove: { model.remove($0.id) }, onRetry: { $0.upload(using: session.client) })
          .transition(.opacity)
      }
      HStack(alignment: .bottom, spacing: 0) {
        leading
        field(model)
          .padding(.leading, ComposerMetric.fieldGap)
          .padding(.trailing, ComposerMetric.actionGap)
        trailing
      }
    }
    .padding(ComposerMetric.inset)
    .frame(maxWidth: .infinity, minHeight: ComposerMetric.height, alignment: .bottomLeading)
    .modifier(PillSurface(glass: glass))
  }

  @ViewBuilder private var leading: some View {
    if dictation.isActive {
      Button {
        Task { await finishDictation(keep: false) }
      } label: {
        Image(systemName: "xmark")
          .font(.system(size: 17, weight: .medium))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
      }
      .buttonStyle(ComposerPressStyle())
      .accessibilityLabel("Discard dictation")
      .transition(glyphSwap)
    } else {
      AttachmentPicker(imageRoom: UploadLimits.maxImages - model.imageCount) { picks in
        AttachmentIntake.accept(picks, into: model) { $0.upload(using: session.client) }
      }
      .transition(glyphSwap)
    }
  }

  @ViewBuilder private var trailing: some View {
    HStack(spacing: ComposerMetric.actionGap) {
      if dictation.isActive {
        VoiceStrip(levels: dictation.levels)
          .frame(height: ComposerMetric.disc)
          .transition(glyphSwap)
      } else {
        Button {
          startDictation()
        } label: {
          Image(systemName: "mic.fill")
            .font(.system(size: 17, weight: .regular))
            .foregroundStyle(DuskColor.inkTertiary)
            .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
        }
        .buttonStyle(ComposerPressStyle())
        .accessibilityLabel("Start dictation")
        .transition(glyphSwap)
      }
      if action == .none, !dictation.isActive, let onCall {
        Button {
          Haptics.play(.light)
          isFocused = false
          onCall()
        } label: {
          Image(systemName: "waveform")
            .font(.system(size: 17, weight: .medium))
            .foregroundStyle(DuskColor.inkTertiary)
            .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
        }
        .buttonStyle(ComposerPressStyle())
        .accessibilityLabel(name.isEmpty ? "Call" : "Call \(name)")
        .transition(glyphSwap)
      }
      if action != .none {
        Color.clear
          .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
          .accessibilityHidden(true)
      }
    }
  }

  private func field(_ model: ComposerModel) -> some View {
    ComposerTextView(
      text: Binding(get: { model.text }, set: { model.text = $0 }),
      volatile: volatileTail(model),
      isEditable: !dictation.isActive,
      caret: identity,
      height: $fieldHeight,
      isFocused: $isFocused,
      accessibilityLabel: placeholder,
      onPasteImages: { providers in
        AttachmentIntake.accept(providers.map(PickedAttachment.pasted), into: model) { $0.upload(using: session.client) }
      },
      onCommandReturn: { send(nil) }
    )
    .frame(maxWidth: .infinity)
    .frame(height: fieldHeight)
    .overlay(alignment: .leading) {
      if model.text.isEmpty, dictation.volatile.isEmpty {
        Text(placeholder)
          .font(DuskFont.bubble)
          .foregroundStyle(DuskColor.inkTertiary)
          .lineLimit(1)
          .truncationMode(.tail)
          .allowsHitTesting(false)
          .accessibilityHidden(true)
      }
    }
  }

  // MARK: action disc

  private var actionDisc: some View {
    let enabled = actionEnabled
    return Image(systemName: actionSymbol)
      .font(.system(size: 16, weight: .bold))
      .foregroundStyle(.white)
      .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
      .modifier(ActionSurface(fill: identity, glass: glass, pressed: actionPressed, enabled: enabled))
      .contentShape(Circle().inset(by: -(ComposerMetric.hitArea - ComposerMetric.disc) / 2))
      .onTapGesture { perform(nil) }
      .onLongPressGesture(minimumDuration: 0.45, maximumDistance: 12) {
        perform(action == .send && store.isWorking ? .steer : nil)
      } onPressingChanged: { pressing in
        actionPressed = pressing
        if pressing { Haptics.prepare(.medium) }
      }
      .disabled(!enabled)
      .accessibilityElement()
      .accessibilityAddTraits(.isButton)
      .accessibilityLabel(actionLabel)
      .accessibilityAction { perform(nil) }
      .accessibilityActions {
        if action == .send, store.isWorking {
          Button("Add this to what \(name) is doing") { perform(.steer) }
        }
      }
  }

  private var actionSymbol: String {
    switch action {
    case .keep: "checkmark"
    case .stop: "stop.fill"
    case .send, .none: "arrow.up"
    }
  }

  private var actionLabel: String {
    switch action {
    case .keep: return "Stop dictation"
    case .stop: return "Stop"
    case .send, .none:
      return store.isWorking ? "Sends when \(name) is done" : "Send message"
    }
  }

  private func perform(_ followUp: FollowUp?) {
    switch action {
    case .send: send(followUp)
    case .keep: Task { await finishDictation(keep: true) }
    case .stop: Task { try? await store.stop() }
    case .none: break
    }
  }

  private func send(_ followUp: FollowUp?) {
    let model = self.model
    guard model.canSend, !dictation.isActive, store.botId != nil else { return }
    let text = model.text
    let files = model.uploaded
    let mode = followUp ?? (store.isWorking ? .queue : nil)
    let replyTo = reply.target?.id
    model.clear()
    reply.target = nil
    // the chat plays the send's light tap as the bubble lands; a steer adds the heavier one
    if followUp == .steer { Haptics.play(.medium) }
    Task { await store.send(text, uploaded: files, followUp: mode, replyToId: replyTo) }
  }

  // MARK: dictation

  private func startDictation() {
    let model = self.model
    dictationTarget = model
    dictationBase = model.text
    isFocused = false
    dictation.start()
  }

  private func finishDictation(keep: Bool) async {
    let target = dictationTarget
    let base = dictationBase
    let heard = await dictation.stop(keep: keep)
    target?.text = keep ? Self.joined(base, heard) : base
    dictationTarget = nil
  }

  private func volatileTail(_ model: ComposerModel) -> String {
    guard dictation.isActive, dictationTarget === model, !dictation.volatile.isEmpty else { return "" }
    let heard = dictation.volatile.trimmingCharacters(in: .whitespaces)
    guard let last = model.text.last, !last.isWhitespace else { return heard }
    return " " + heard
  }

  static func joined(_ base: String, _ heard: String) -> String {
    let heard = heard.trimmingCharacters(in: .whitespaces)
    guard !heard.isEmpty else { return base }
    guard let last = base.last else { return heard }
    return last.isWhitespace ? base + heard : base + " " + heard
  }

  // MARK: words

  private var placeholder: String {
    if model.hasPendingUploads, !model.hasText { return "Attaching files…" }
    if dictation.isActive { return "Listening…" }
    return name.isEmpty ? "Message" : "Message \(name)"
  }

  private var notice: ComposerNotice? {
    if case .failed(let failure) = dictation.phase {
      let dismiss = { dictation.dismissFailure() }
      switch failure {
      case .microphoneDenied:
        return ComposerNotice(title: "Microphone is off for dusk bot", sentence: "Turn it on in Settings to dictate a message.",
                              actionTitle: "Open Settings", action: {
                                dictation.dismissFailure()
                                if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
                              }, dismiss: dismiss)
      case .unsupportedLanguage:
        return ComposerNotice(title: "Voice input isn't available", sentence: "Dictation doesn't support this iPhone's language yet.",
                              actionTitle: nil, action: nil, dismiss: dismiss)
      case .noMicrophone, .stopped:
        return ComposerNotice(title: "Voice input isn't available", sentence: "The microphone stopped before dusk bot could listen.",
                              actionTitle: "Try again", action: { startDictation() }, dismiss: dismiss)
      }
    }
    let model = self.model
    if let refused = model.attachments.first(where: { $0.phase == .failed(canRetry: false) }) {
      return ComposerNotice(title: "Can't attach \(refused.name)", sentence: "Files can be up to 25 MB, and this one is bigger or couldn't be read.",
                            actionTitle: "Remove", action: { model.remove(refused.id) }, dismiss: nil)
    }
    return nil
  }

  private var glyphSwap: AnyTransition {
    reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.7))
  }
}

/// The pill's material: real Liquid Glass, or the solid composer colour when glass is switched off for this surface.
private struct PillSurface: ViewModifier {
  var glass: Namespace.ID
  private let shape = RoundedRectangle(cornerRadius: ComposerMetric.radius, style: .continuous)

  func body(content: Content) -> some View {
    if GlassSurfaces.composer {
      content
        .glassEffect(.regular.interactive(), in: shape)
        .glassEffectID("pill", in: glass)
    } else {
      content
        .background(DuskColor.composer, in: shape)
        .overlay(shape.strokeBorder(DuskColor.ink.opacity(0.12), lineWidth: 0.5))
        .shadow(color: Color(red: 20 / 255, green: 20 / 255, blue: 28 / 255).opacity(0.14), radius: 4, y: 2)
    }
  }
}

/// The send, keep or stop disc: tinted glass that grows out of the pill, or a flat fill.
private struct ActionSurface: ViewModifier {
  var fill: Color
  var glass: Namespace.ID
  var pressed: Bool
  var enabled: Bool
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    Group {
      if GlassSurfaces.composer, ComposerBar.glassActionDisc {
        content
          .glassEffect(.regular.tint(fill).interactive(enabled), in: Circle())
          .glassEffectID("action", in: glass)
          .glassEffectTransition(.matchedGeometry)
      } else {
        content
          .background(fill, in: Circle())
          .scaleEffect(pressed && !reduceMotion ? 0.9 : 1)
          .animation(pressed ? ComposerMotion.pressIn : ComposerMotion.pressOut, value: pressed)
      }
    }
    .opacity(enabled ? 1 : 0.4)
  }
}

/// The message the next send answers (design-spec 2.8): one line and a cancel key, inside the pill.
private struct ReplyStrip: View {
  var title: String
  var cancel: () -> Void

  var body: some View {
    HStack(spacing: 8) {
      Image(systemName: "arrowshape.turn.up.left")
        .font(.system(size: 15, weight: .regular))
        .accessibilityHidden(true)
      Text(title)
        .lineLimit(1)
        .truncationMode(.tail)
      Spacer(minLength: 0)
      Button(action: cancel) {
        Image(systemName: "xmark")
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(DuskColor.inkTertiary)
          .frame(width: 24, height: 24)
          .contentShape(Rectangle().inset(by: -10))
      }
      .buttonStyle(ComposerPressStyle())
      .accessibilityLabel("Cancel reply")
    }
    .font(DuskFont.caption)
    .foregroundStyle(DuskColor.inkSecondary)
    .padding(.leading, 12)
    .padding(.trailing, 8)
    .frame(minHeight: 36)
    .background(DuskColor.ink.opacity(0.06), in: RoundedRectangle(cornerRadius: ComposerMetric.innerRadius, style: .continuous))
    .accessibilityElement(children: .contain)
  }
}

struct ComposerNotice {
  var title: String
  var sentence: String
  var actionTitle: String?
  var action: (() -> Void)?
  var dismiss: (() -> Void)?
}

/// A problem the composer can't hide: title, one plain sentence, one fix. Drawn like the reply strip, inside the pill.
private struct NoticeStrip: View {
  var notice: ComposerNotice

  var body: some View {
    HStack(alignment: .top, spacing: 8) {
      Image(systemName: "exclamationmark.circle")
        .font(.system(size: 15, weight: .regular))
        .foregroundStyle(DuskColor.danger)
        .padding(.top, 1)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        Text(notice.title)
          .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
          .foregroundStyle(DuskColor.ink)
        Text(notice.sentence)
          .font(DuskFont.caption)
          .foregroundStyle(DuskColor.inkSecondary)
          .fixedSize(horizontal: false, vertical: true)
        if let title = notice.actionTitle, let action = notice.action {
          Button(title, action: action)
            .font(DuskFont.pill)
            .foregroundStyle(DuskColor.app)
            .padding(.horizontal, 12)
            .frame(minHeight: 28)
            .background(DuskColor.ink, in: Capsule())
            .buttonStyle(ComposerPressStyle())
            .padding(.top, 6)
        }
      }
      Spacer(minLength: 0)
      if let dismiss = notice.dismiss {
        Button(action: dismiss) {
          Image(systemName: "xmark")
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
            .frame(width: 24, height: 24)
            .contentShape(Rectangle().inset(by: -10))
        }
        .buttonStyle(ComposerPressStyle())
        .accessibilityLabel("Dismiss")
      }
    }
    .padding(.horizontal, 12)
    .padding(.vertical, 10)
    .background(DuskColor.ink.opacity(0.06), in: RoundedRectangle(cornerRadius: ComposerMetric.innerRadius, style: .continuous))
    .accessibilityElement(children: .contain)
    .accessibilityAddTraits(.isStaticText)
  }
}
