import DuskKit
import SwiftUI

/// A room: several bots in one conversation. Each reply shows who wrote it; a message goes to the room and its bots
/// answer in turn. The members sheet lists who is in it.
struct RoomView: View {
  let groupId: String
  @Environment(DuskSession.self) private var session
  @State private var messages: [WireMessage] = []
  @State private var loaded = false
  @State private var failed = false
  @State private var draft = ""
  @State private var sending = false
  @State private var problem: String?
  @State private var showMembers = false
  @FocusState private var focused: Bool

  private var group: WireGroup? { session.home.groups.first { $0.id == groupId } }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 0) {
          if !loaded && !failed {
            ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
          } else if failed && messages.isEmpty {
            Text("Couldn't load this room. Pull down to try again.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .frame(maxWidth: .infinity)
              .padding(.top, 40)
          } else if messages.isEmpty {
            Text("Say something to the room. Its bots answer in turn.")
              .font(DuskFont.geist(15, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .multilineTextAlignment(.center)
              .frame(maxWidth: .infinity)
              .padding(.top, 40)
          }
          ForEach(Array(messages.enumerated()), id: \.element.id) { index, message in
            row(message, opensGroup: index == 0 || Self.sender(messages[index - 1]) != Self.sender(message))
              .id(message.id)
          }
          if group?.working == true {
            HStack(spacing: 8) {
              WorkingDots().foregroundStyle(DuskColor.inkSecondary)
              Text(workingName.map { "\($0) is answering" } ?? "Answering")
                .font(DuskFont.geist(14, relativeTo: .footnote))
                .foregroundStyle(DuskColor.inkSecondary)
            }
            .padding(.top, DuskMetric.groupGap)
            .padding(.horizontal, DuskMetric.sideInset)
            .id("working")
          }
          Color.clear.frame(height: 8).id("end")
        }
        .padding(.top, 8)
      }
      .defaultScrollAnchor(.bottom)
      .scrollDismissesKeyboard(.interactively)
      .refreshable { await load() }
      .onChange(of: messages.last?.id) { withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("end", anchor: .bottom) } }
    }
    .background(DuskColor.app)
    .safeAreaInset(edge: .bottom) { composer }
    .navigationTitle(group?.name ?? "Room")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Menu {
          if group?.working == true {
            Button("Stop", systemImage: "stop.circle") { stop() }
          }
          Button("Members", systemImage: "person.2") { showMembers = true }
        } label: {
          Image(systemName: "ellipsis")
        }
        .accessibilityLabel("More")
      }
    }
    .sheet(isPresented: $showMembers) { RoomMembersSheet(groupId: groupId) }
    .task(id: groupId) {
      await load()
      if let client = session.client { try? await client.readRoom(groupId: groupId) }
    }
    .task(id: "\(groupId)|\(group?.working == true)|\(group?.unread == true)") {
      // the stream says when the room works or has news; while it works, its newest messages are read every 2 s
      await load()
      while group?.working == true, !Task.isCancelled {
        try? await Task.sleep(for: .seconds(2))
        await load()
      }
    }
  }

  private var workingName: String? {
    guard let id = group?.raw["busyBotId"]?.stringValue else { return nil }
    return session.home.bot(id)?.name
  }

  private func load() async {
    guard let client = session.client, let threadId = group?.threadId, !threadId.isEmpty else {
      failed = !loaded
      return
    }
    do throws(DuskError) {
      let page = try await client.messages(threadId: threadId, limit: 60)
      messages = page.messages.filter { $0.kind == "text" || $0.kind.isEmpty }
      loaded = true
      failed = false
    } catch {
      failed = true
    }
  }

  /// Who wrote it: a bot's id, or "you".
  static func sender(_ message: WireMessage) -> String {
    message.isUser ? "you" : (message.from?["botId"]?.stringValue ?? message.from?["name"]?.stringValue ?? "bot")
  }

  @ViewBuilder private func row(_ message: WireMessage, opensGroup: Bool) -> some View {
    let text = ChatAttachmentTags.strip(message.text ?? "")
    if message.isUser {
      Text(text)
        .font(DuskFont.bubble)
        .foregroundStyle(DuskColor.app)
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .background(DuskColor.ink, in: .rect(cornerRadius: 19, style: .continuous))
        .frame(maxWidth: .infinity, alignment: .trailing)
        .padding(.leading, 56)
        .padding(.horizontal, DuskMetric.sideInset)
        .padding(.top, opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
        .textSelection(.enabled)
    } else {
      let bot = message.from?["botId"]?.stringValue.flatMap { session.home.bot($0) }
      let name = message.from?["name"]?.stringValue ?? bot?.name ?? "Bot"
      VStack(alignment: .leading, spacing: 6) {
        if opensGroup {
          HStack(spacing: 8) {
            ChatAvatar(look: bot.map { ChatBotLook(bot: $0) } ?? ChatBotLook(name: name, color: message.from?["color"]?.stringValue ?? "silver", body: nil, faceColor: nil), size: 22)
            Text(name)
              .font(DuskFont.geist(13, .medium, relativeTo: .footnote))
              .foregroundStyle(DuskColor.inkSecondary)
          }
        }
        MessageMarkdown(text: text)
          .padding(.horizontal, 14)
          .padding(.vertical, 9)
          .background(DuskColor.ink.opacity(0.05), in: .rect(cornerRadius: 19, style: .continuous))
          .padding(.trailing, 32)
      }
      .padding(.horizontal, DuskMetric.sideInset)
      .padding(.top, opensGroup ? DuskMetric.groupGap : DuskMetric.inGroupGap)
    }
  }

  private var composer: some View {
    VStack(alignment: .leading, spacing: 6) {
      if let problem {
        Label(problem, systemImage: "exclamationmark.circle")
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.danger)
          .padding(.horizontal, 20)
      }
      HStack(alignment: .bottom, spacing: 8) {
        TextField("Message \(group?.name ?? "the room")", text: $draft, axis: .vertical)
          .font(DuskFont.bubble)
          .lineLimit(1...6)
          .focused($focused)
          .padding(.horizontal, 16)
          .padding(.vertical, 11)
          .background(DuskColor.ink.opacity(0.05), in: .rect(cornerRadius: 22, style: .continuous))
          .submitLabel(.send)
        Button {
          send()
        } label: {
          Image(systemName: "arrow.up")
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(DuskColor.app)
            .frame(width: 44, height: 44)
            .background(DuskColor.ink, in: .circle)
        }
        .buttonStyle(.plain)
        .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending)
        .opacity(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0.4 : 1)
        .accessibilityLabel("Send message")
      }
      .padding(.horizontal, 12)
      .padding(.bottom, 8)
    }
    .padding(.top, 6)
    .background(DuskColor.app)
  }

  private func send() {
    let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, let client = session.client, let group else { return }
    Haptics.play(.light)
    sending = true
    problem = nil
    let kept = draft
    draft = ""
    Task {
      defer { sending = false }
      do throws(DuskError) {
        try await client.sendToRoom(groupId: group.id, threadId: group.threadId, text: text)
        await load()
      } catch {
        draft = kept
        problem = "That didn't send. Check your connection and try again."
      }
    }
  }

  private func stop() {
    guard let client = session.client, let group else { return }
    Haptics.play(.medium)
    Task { try? await client.stopRoom(groupId: group.id, threadId: group.threadId) }
  }
}

/// Who is in a room.
private struct RoomMembersSheet: View {
  let groupId: String
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    let group = session.home.groups.first { $0.id == groupId }
    NavigationStack {
      ProfileScroll {
        ProfileGroup(footnote: "Each bot answers in turn. Rooms are made and changed in dusk bot on your computer.") {
          ForEach(group?.memberIds ?? [], id: \.self) { id in
            let bot = session.home.bot(id)
            HStack(spacing: 12) {
              ChatAvatar(look: ChatBotLook(bot: bot), size: 32)
              ProfileRowTitle(title: bot?.name ?? "A bot", hint: bot?.title.isEmpty == false ? bot?.title : nil)
              Spacer(minLength: 0)
            }
            .profileRowPadding()
          }
        }
      }
      .profilePage(group.map { "\($0.name), \($0.memberIds.count) bots" } ?? "Members")
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Button(role: .close) { dismiss() }.accessibilityLabel("Close")
        }
      }
    }
    .presentationDetents([.medium, .large])
  }
}
