import DuskKit
import SwiftUI

// INTEGRATION SLOT: a temporary stand-in for `ComposerBar(store:)` (Features/Composer). The integrator replaces the
// one use in ChatView with the real composer, which should read and clear `ChatReplyState.target` for replies.
struct ComposerSlot: View {
  let look: ChatBotLook
  @Environment(DuskSession.self) private var session
  @Environment(ChatReplyState.self) private var reply
  @State private var draft = ""

  var body: some View {
    VStack(spacing: 6) {
      if let target = reply.target {
        HStack(spacing: 8) {
          Image(systemName: "arrowshape.turn.up.left").font(.system(size: 13))
          Text(target.isUser ? "Replying to yourself" : "Replying to \(look.name)").lineLimit(1)
          Spacer(minLength: 0)
          Button("Cancel reply", systemImage: "xmark") { reply.target = nil }
            .labelStyle(.iconOnly)
            .frame(width: 32, height: 32)
        }
        .font(DuskFont.caption)
        .foregroundStyle(DuskColor.inkSecondary)
        .padding(.leading, 12)
        .background(DuskColor.ink.opacity(0.06), in: .rect(cornerRadius: 16))
      }
      HStack(alignment: .bottom, spacing: 8) {
        TextField("Message \(look.name)", text: $draft, axis: .vertical)
          .font(DuskFont.bubble)
          .lineLimit(1...5)
          .padding(.leading, 8)
          .padding(.vertical, 4)
        if !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
          Button {
            let text = draft
            draft = ""
            let replyTo = reply.target?.id
            reply.target = nil
            Task { await session.chat.send(text, followUp: session.chat.isWorking ? .queue : nil, replyToId: replyTo) }
          } label: {
            Image(systemName: "arrow.up")
              .font(.system(size: 16, weight: .bold))
              .foregroundStyle(DuskColor.onFill)
              .frame(width: 32, height: 32)
              .background(look.fill, in: .circle)
              .frame(width: 44, height: 44)
              .contentShape(.circle)
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Send message")
          .padding(-6)
          .transition(.scale(scale: 0.6).combined(with: .opacity))
        }
      }
      .padding(8)
      .frame(minHeight: DuskMetric.composerHeight)
      .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 24))
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.2), value: draft.isEmpty)
    }
    .padding(.horizontal, 16)
    .padding(.bottom, 8)
  }
}
