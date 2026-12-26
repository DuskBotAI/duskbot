import DuskKit
import SwiftUI

/// A permission or question the bot waits on, answered right in the chat: what it wants in plain words, the command or
/// mail as it stands, and the answers it takes. Once answered it leaves one quiet line, or the question with its answer.
struct AskCardView: View {
  let ask: AskCard
  let name: String
  let desk: AskDesk
  let threadId: String?
  /// The bot that asks.
  let botId: String?
  var inRoom = false
  let consent: ConsentHold
  /// The place took an answer.
  var onAnswered: () -> Void = {}
  @Environment(DuskSession.self) private var session

  var body: some View {
    switch ask.ending {
    case .line(let line):
      Text(line)
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkTertiary)
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    case .answered(let question, let answer):
      VStack(alignment: .leading, spacing: 6) {
        Text(question).font(DuskFont.geist(15, .semibold)).foregroundStyle(DuskColor.inkTertiary)
        Label { Text(answer).foregroundStyle(DuskColor.ink) } icon: { Image(systemName: "checkmark").foregroundStyle(DuskColor.inkSecondary) }
          .font(DuskFont.bubble)
      }
      .askSurface()
      .accessibilityElement(children: .combine)
      .accessibilityLabel("\(question) You answered: \(answer)")
    case nil:
      VStack(alignment: .leading, spacing: 12) {
        switch ask.ask {
        case .permission(let permission): PermissionCard(ask: ask, permission: permission, desk: desk, showsAlways: showsAlways(permission), decide: decide)
        case .questions(let questions): QuestionCard(ask: ask, questions: questions, desk: desk, send: answer)
        }
        switch desk.states[ask.requestId] {
        case .failed(let words), .closed(let words):
          Label(words, systemImage: "exclamationmark.circle")
            .font(DuskFont.geist(14, relativeTo: .footnote))
            .foregroundStyle(DuskColor.danger)
            .fixedSize(horizontal: false, vertical: true)
            .transition(.opacity)
        case .sending, .sent, nil: EmptyView()
        }
      }
      .askSurface()
      .animation(.easeOut(duration: 0.2), value: desk.states[ask.requestId])
      .accessibilityElement(children: .contain)
      .accessibilityLabel(isQuestion ? "Question from \(name)" : "\(name) is waiting for your permission")
      .task(id: desk.states[ask.requestId]) {
        // the row settles by the live stream; one that missed it is read again
        // (a failed one too: the answer may have landed and only its receipt been lost)
        guard let state = desk.states[ask.requestId], state != .sending else { return }
        onAnswered()
        try? await Task.sleep(for: .seconds(3))
        if !Task.isCancelled { onAnswered() }
      }
    }
  }

  private var isQuestion: Bool { if case .questions = ask.ask { true } else { false } }

  private func showsAlways(_ permission: AskCard.Permission) -> Bool {
    permission.always != nil && (!permission.alwaysNeedsAdmin || session.place?.canWriteSettings == true)
  }

  private func decide(_ decision: AskDesk.Decision) {
    let edited = decision == .allow && desk.drafts[ask.requestId]?.edit != nil
    consent.run(allowed: !edited || AIConsentStore.shared.allows(session)) {
      Haptics.play(decision == .deny ? .light : .success)
      Task {
        await desk.decide(ask, decision, client: session.client, threadId: threadId, botId: botId, inRoom: inRoom, grants: botId.flatMap { session.home.bot($0) }?.alwaysAllow ?? [])
        failedHaptic()
      }
    }
  }

  private func answer() {
    consent.run(allowed: AIConsentStore.shared.allows(session)) {
      Haptics.play(.success)
      Task {
        await desk.answer(ask, client: session.client, threadId: threadId)
        failedHaptic()
      }
    }
  }

  private func failedHaptic() {
    if case .failed = desk.states[ask.requestId] { Haptics.play(.error) }
  }
}

extension WireBot {
  /// What the bot no longer asks about.
  var alwaysAllow: [String] { raw["alwaysAllow"]?.arrayValue?.compactMap(\.stringValue) ?? [] }
}

extension View {
  /// The surface every card a bot leaves in the chat sits on.
  func askSurface() -> some View {
    padding(16)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(DuskColor.botBubble, in: .rect(cornerRadius: 20, style: .continuous))
      .coordinateSpace(.named(CardSpace.name))
  }
}

// MARK: permission

private struct PermissionCard: View {
  let ask: AskCard
  let permission: AskCard.Permission
  let desk: AskDesk
  let showsAlways: Bool
  let decide: (AskDesk.Decision) -> Void
  @State private var open = false

  private var edit: AskDesk.Draft.Edit? { desk.drafts[ask.requestId]?.edit }
  private var busy: Bool { desk.isBusy(ask.requestId) }
  private var editReads: Bool { edit.map { edit in permission.review.map { AskDesk.edits(edit, of: $0) != nil } ?? false } ?? true }

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(permission.line)
        .font(DuskFont.geist(16, .semibold))
        .foregroundStyle(DuskColor.ink)
        .accessibilityAddTraits(.isHeader)
      if let summary = permission.summary {
        Text(summary).font(DuskFont.geist(15, relativeTo: .subheadline)).foregroundStyle(DuskColor.inkSecondary)
      }
    }
    .fixedSize(horizontal: false, vertical: true)
    if let review = permission.review { ReviewBlock(review: review, edit: edit, onEdit: { desk.drafts[ask.requestId, default: .init()].edit = $0 }) }
    if let inline = permission.inline { AskBlock(text: inline, code: permission.inlineIsCode) }
    if let held = permission.held {
      Label(held, systemImage: "exclamationmark.triangle")
        .font(DuskFont.geist(14, relativeTo: .footnote))
        .foregroundStyle(DuskColor.warning)
        .fixedSize(horizontal: false, vertical: true)
    }
    if let detail = permission.detail {
      Button {
        Haptics.play(.selection)
        withAnimation(.easeOut(duration: 0.2)) { open.toggle() }
      } label: {
        HStack(spacing: 4) {
          Text(open ? "Hide details" : "Details")
          Image(systemName: "chevron.down").font(.system(size: 11, weight: .semibold)).rotationEffect(.degrees(open ? -180 : 0))
        }
        .font(DuskFont.geist(14, .medium, relativeTo: .footnote))
        .foregroundStyle(DuskColor.inkSecondary)
        .frame(minHeight: DuskMetric.touch)
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .padding(.vertical, -8)
      if open { AskBlock(text: detail, code: true).transition(.opacity) }
    }
    ViewThatFits(in: .horizontal) {
      HStack(spacing: 8) { answers }.environment(\.askAnswersStacked, false)
      VStack(spacing: 8) { answers }.environment(\.askAnswersStacked, true)
    }
    .disabled(busy)
  }

  @ViewBuilder private var answers: some View {
    Button(permission.denyLabel) { decide(.deny) }
      .buttonStyle(AskButtonStyle(kind: .quiet))
    if let review = permission.review, review.isEditable {
      Button(edit == nil ? "Edit" : "Undo edits") {
        Haptics.play(.selection)
        desk.drafts[ask.requestId, default: .init()].edit = edit == nil ? review.draft : nil
      }
      .buttonStyle(AskButtonStyle(kind: .tonal))
    }
    if showsAlways, let always = permission.always {
      Button(always.label) { decide(.always) }
        .buttonStyle(AskButtonStyle(kind: .tonal))
        .accessibilityHint(always.hint(name: "your bot"))
    }
    Button(permission.allowLabel) { decide(.allow) }
      .buttonStyle(AskButtonStyle(kind: .filled))
      .disabled(!permission.canAllow || !editReads)
  }
}

private extension AskCard.Permission.Review {
  var isEditable: Bool {
    switch self {
    case .email(_, _, _, _, _, let editable), .message(_, _, _, _, _, _, let editable): editable
    case .purchase: false
    }
  }

  var draft: AskDesk.Draft.Edit {
    var edit = AskDesk.Draft.Edit()
    switch self {
    case .email(let to, _, let subject, let body, _, _): (edit.to, edit.subject, edit.body) = (to.joined(separator: ", "), subject, body)
    case .message(_, _, let text, _, _, _, _): edit.body = text
    case .purchase: break
    }
    return edit
  }
}

/// A mail, message or purchase as it stands, on the quiet block; a mail or message opens for edits in place.
private struct ReviewBlock: View {
  let review: AskCard.Permission.Review
  let edit: AskDesk.Draft.Edit?
  let onEdit: (AskDesk.Draft.Edit) -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      switch review {
      case .email(let to, let cc, let subject, let body, let reply, _):
        if let edit {
          if !reply {
            field("To", \.to, edit).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
            field("Subject", \.subject, edit)
          }
          field("Email text", \.body, edit, tall: true)
        } else {
          if !to.isEmpty { fact("To", to.joined(separator: ", ")) }
          if !cc.isEmpty { fact("Cc", cc.joined(separator: ", ")) }
          if !subject.isEmpty { fact("Subject", subject) }
          words(body)
        }
      case .message(let app, let to, let text, _, let reply, let attachments, _):
        if to.isEmpty { fact("On", app) } else { fact("To", to) }
        if reply { Text("Reply in thread").font(DuskFont.caption).foregroundStyle(DuskColor.inkTertiary) }
        if let edit { field("Message text", \.body, edit, tall: true) } else { words(text) }
        if attachments > 0 {
          Text(attachments == 1 ? "1 attachment" : "\(attachments) attachments").font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary)
        }
      case .purchase(let merchant, let items, let shipping, let total, let payment, let address, let delivery):
        Label(merchant, systemImage: "storefront").font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary)
        ForEach(Array(items.enumerated()), id: \.offset) { _, item in
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text("\(item.quantity) ×").foregroundStyle(DuskColor.inkSecondary)
            Text(item.name).frame(maxWidth: .infinity, alignment: .leading)
            if let price = item.price { Text(price) }
          }
          .font(DuskFont.bubble)
          .monospacedDigit()
          .accessibilityElement(children: .combine)
        }
        if let shipping { fact("Shipping", shipping) }
        HStack {
          Text("Total")
          Spacer()
          Text(total).monospacedDigit()
        }
        .font(DuskFont.geist(16, .semibold))
        .accessibilityElement(children: .combine)
        if let payment { Label(payment, systemImage: "creditcard").font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary) }
        if let address { Label(address, systemImage: "mappin").font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary) }
        if let delivery { fact("Arrives", delivery) }
      }
    }
    .foregroundStyle(DuskColor.ink)
    .padding(12)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(DuskColor.tonal, in: .rect(cornerRadius: 12, style: .continuous))
  }

  private func fact(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      Text(label).font(DuskFont.caption).foregroundStyle(DuskColor.inkTertiary)
      Text(value).font(DuskFont.bubble).fixedSize(horizontal: false, vertical: true)
    }
    .accessibilityElement(children: .combine)
  }

  private func words(_ text: String) -> some View {
    Text(text).font(DuskFont.bubble).lineSpacing(3).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
  }

  private func field(_ label: String, _ path: WritableKeyPath<AskDesk.Draft.Edit, String>, _ edit: AskDesk.Draft.Edit, tall: Bool = false) -> some View {
    TextField(label, text: Binding(get: { edit[keyPath: path] }, set: { value in
      var next = edit
      next[keyPath: path] = value
      onEdit(next)
    }), axis: tall ? .vertical : .horizontal)
      .font(DuskFont.bubble)
      .lineLimit(tall ? 3...12 : 1...1)
      .cardField(insets: EdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12))
      .background(DuskColor.app, in: .rect(cornerRadius: 10, style: .continuous))
      .accessibilityLabel(label)
  }
}

/// A command or note shown whole on a quiet block; a long one scrolls inside it.
private struct AskBlock: View {
  let text: String
  let code: Bool
  @State private var height: CGFloat = 0
  @ScaledMetric(relativeTo: .footnote) private var tallest: CGFloat = 200

  var body: some View {
    ScrollView {
      Text(text)
        .font(code ? DuskFont.mono : DuskFont.bubble)
        .foregroundStyle(DuskColor.ink)
        .textSelection(.enabled)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
    }
    .scrollBounceBehavior(.basedOnSize)
    .frame(height: min(max(height, 40), tallest))
    .background(DuskColor.tonal, in: .rect(cornerRadius: 12, style: .continuous))
    // a command reads left to right in any language
    .environment(\.layoutDirection, .leftToRight)
  }
}

// MARK: question

private struct QuestionCard: View {
  let ask: AskCard
  let questions: [AskQuestion]
  let desk: AskDesk
  let send: () -> Void
  @FocusState private var typing: Bool

  private var draft: AskDesk.Draft { desk.drafts[ask.requestId] ?? .init() }
  private var index: Int { min(draft.shown, questions.count - 1) }
  private var busy: Bool { desk.isBusy(ask.requestId) }
  /// One question with one choice to make is answered by the tap itself.
  private var oneTap: Bool { questions.count == 1 && !questions[0].multiSelect && !questions[0].options.isEmpty }

  private func change(_ edit: (inout AskDesk.Draft) -> Void) {
    var next = draft
    edit(&next)
    desk.drafts[ask.requestId] = next
  }

  var body: some View {
    let question = questions[index]
    if questions.count > 1 { tabs }
    VStack(alignment: .leading, spacing: 4) {
      Text(question.question)
        .font(DuskFont.geist(16, .semibold))
        .foregroundStyle(DuskColor.ink)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityAddTraits(.isHeader)
      if question.multiSelect { Text("Choose all that apply").font(DuskFont.caption).foregroundStyle(DuskColor.inkTertiary) }
    }
    VStack(spacing: 6) {
      ForEach(question.options, id: \.label) { option in choice(option, of: question) }
      if question.takesWords { ownWords(question) }
    }
    .disabled(busy)
    if !oneTap && !question.options.isEmpty || questions.count > 1 {
      Button(questions.count > 1 ? "Submit answers" : "Done", action: send)
        .buttonStyle(AskButtonStyle(kind: .filled))
        .disabled(busy || !desk.isComplete(ask.requestId, questions))
    }
  }

  private var tabs: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text("\(questions.indices.count { !draft.answers($0).isEmpty }) of \(questions.count) answered")
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkTertiary)
      ScrollView(.horizontal) {
        HStack(spacing: 6) {
          ForEach(questions.indices, id: \.self) { at in
            Button {
              Haptics.play(.selection)
              change { $0.shown = at }
            } label: {
              HStack(spacing: 5) {
                if !draft.answers(at).isEmpty { Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(DuskColor.success) }
                Text(questions[at].header ?? "Question \(at + 1)")
              }
              .font(DuskFont.geist(14, .medium, relativeTo: .footnote))
              .foregroundStyle(at == index ? DuskColor.ink : DuskColor.inkSecondary)
              .padding(.horizontal, 12)
              .frame(minHeight: DuskMetric.touch)
              .background(at == index ? DuskColor.ink.opacity(0.08) : .clear, in: .capsule)
              .contentShape(.capsule)
            }
            .buttonStyle(PressStyle())
            .accessibilityAddTraits(at == index ? .isSelected : [])
            .accessibilityValue(draft.answers(at).isEmpty ? "" : "Answered")
          }
        }
      }
      .scrollIndicators(.hidden)
      .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
    }
  }

  private func choice(_ option: AskQuestion.Option, of question: AskQuestion) -> some View {
    let picked = draft.picked[index]?.contains(option.label) == true
    return Button { pick(option.label, of: question) } label: {
      HStack(alignment: .firstTextBaseline, spacing: 10) {
        VStack(alignment: .leading, spacing: 2) {
          Text(option.label).font(DuskFont.geist(15, .medium)).foregroundStyle(DuskColor.ink)
          if let detail = option.detail { Text(detail).font(DuskFont.caption).foregroundStyle(DuskColor.inkSecondary) }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        Spacer(minLength: 0)
        if picked { Image(systemName: "checkmark").font(.system(size: 14, weight: .semibold)).foregroundStyle(DuskColor.ink) }
      }
      .padding(.horizontal, 14)
      .padding(.vertical, 10)
      .frame(minHeight: DuskMetric.touch)
      .background(DuskColor.ink.opacity(picked ? 0.12 : 0.05), in: .rect(cornerRadius: 12, style: .continuous))
      .contentShape(.rect(cornerRadius: 12))
    }
    .buttonStyle(PressStyle())
    .accessibilityAddTraits(picked ? .isSelected : [])
  }

  private func pick(_ label: String, of question: AskQuestion) {
    if !oneTap { Haptics.play(.selection) }
    let at = index
    change { draft in
      if question.multiSelect {
        var list = draft.picked[at] ?? []
        if let found = list.firstIndex(of: label) { list.remove(at: found) } else { list.append(label) }
        draft.picked[at] = list
      } else {
        draft.picked[at] = [label]
        draft.words[at] = nil
        if questions.count > 1, let next = questions.indices.first(where: { draft.answers($0).isEmpty }) { draft.shown = next }
      }
    }
    if oneTap { send() }
  }

  private func ownWords(_ question: AskQuestion) -> some View {
    let at = index
    let text = draft.words[at] ?? ""
    let ready = !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    let prompt = question.options.isEmpty ? "Type your answer" : "Something else…"
    return HStack(alignment: .bottom, spacing: 4) {
      TextField(prompt, text: Binding(get: { text }, set: { value in
        change { draft in
          draft.words[at] = String(value.prefix(AskQuestion.longestAnswer))
          if !question.multiSelect, !value.isEmpty { draft.picked[at] = nil }
        }
      }), axis: .vertical)
        .font(DuskFont.bubble)
        .lineLimit(1...6)
        .focused($typing)
        .cardField(insets: EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 0))
        .accessibilityLabel(question.options.isEmpty ? question.question : "Something else")
      if questions.count == 1, !question.multiSelect || question.options.isEmpty {
        Button {
          typing = false
          send()
        } label: {
          Image(systemName: "arrow.up")
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(DuskColor.app)
            .frame(width: 30, height: 30)
            .background(DuskColor.ink, in: .circle)
            .frame(width: DuskMetric.touch, height: DuskMetric.touch)
            .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .opacity(ready ? 1 : 0.35)
        .disabled(!ready)
        .accessibilityLabel("Send answer")
      }
    }
    .frame(minHeight: DuskMetric.touch)
    .background(DuskColor.tonal, in: .rect(cornerRadius: 12, style: .continuous))
  }
}

extension EnvironmentValues {
  /// A card's answers sit one under another, each as wide as the card.
  @Entry var askAnswersStacked = true
}

/// The row whose card is being typed into: the chat rests that card above the keyboard instead of its newest message.
@MainActor @Observable
final class CardTyping {
  private(set) var rowId: String?
  /// From the top of the field being typed into to the end of its card.
  @ObservationIgnored private var reach: CGFloat = 0

  /// The field and the card's buttons can be seen together; in a taller card the field alone stays in view.
  func fits(_ height: CGFloat) -> Bool { reach <= height }

  func changed(_ rowId: String?, typing: Bool, reach: CGFloat) {
    if typing { self.reach = reach }
    if typing { self.rowId = rowId } else if self.rowId == rowId { self.rowId = nil }
  }
}

nonisolated enum CardSpace { static let name = "card" }

extension EnvironmentValues {
  @Entry var cardRowId: String?
}

extension View {
  /// A field inside a card: a tap anywhere in its box starts typing, not only on its line of text, and the chat hears
  /// that the card is being typed into.
  func cardField(insets: EdgeInsets) -> some View { modifier(CardField(insets: insets)) }
}

private struct CardField: ViewModifier {
  let insets: EdgeInsets
  @Environment(CardTyping.self) private var typing: CardTyping?
  @Environment(\.cardRowId) private var rowId
  @FocusState private var focused: Bool
  @State private var reach: CGFloat = 0

  func body(content: Content) -> some View {
    content
      .focused($focused)
      .padding(insets)
      .onGeometryChange(for: CGFloat.self) { $0.bounds(of: .named(CardSpace.name))?.maxY ?? 0 } action: { reach = $0 }
      .frame(minHeight: DuskMetric.touch)
      .contentShape(.rect)
      .onTapGesture { focused = true }
      .onChange(of: focused) { _, on in typing?.changed(rowId, typing: on, reach: reach) }
  }
}

/// A card's answer: 44pt capsules, the one that goes ahead in ink, the lasting one tonal, No as plain words.
struct AskButtonStyle: ButtonStyle {
  enum Kind { case filled, tonal, quiet }
  let kind: Kind
  @Environment(\.isEnabled) private var enabled
  @Environment(\.askAnswersStacked) private var stacked

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(DuskFont.geist(15, .semibold, relativeTo: .subheadline))
      .multilineTextAlignment(.center)
      .fixedSize(horizontal: !stacked, vertical: true)
      .foregroundStyle(kind == .filled ? DuskColor.app : kind == .tonal ? DuskColor.ink : DuskColor.inkSecondary)
      .padding(.horizontal, 14)
      .padding(.vertical, stacked ? 8 : 0)
      .frame(maxWidth: stacked || kind == .filled ? .infinity : nil, minHeight: DuskMetric.touch)
      .background(kind == .filled ? DuskColor.ink : kind == .tonal ? DuskColor.ink.opacity(0.08) : .clear, in: .capsule)
      .contentShape(.capsule)
      .opacity(enabled ? 1 : 0.4)
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .animation(configuration.isPressed ? DuskMotion.pressIn : DuskMotion.pressRelease, value: configuration.isPressed)
  }
}
