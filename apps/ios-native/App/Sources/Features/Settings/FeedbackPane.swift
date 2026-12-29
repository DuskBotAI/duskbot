import DuskKit
import OSLog
import PhotosUI
import SwiftUI
import UIKit

private let feedbackLog = Logger(subsystem: "bot.dusk.mobile", category: "feedback")

/// Feedback this phone sent, kept on the phone only (the newest 50).
enum SentFeedback {
  struct Entry: Codable, Identifiable, Hashable {
    var id: String
    var text: String
    var at: Date
    var images: Int
  }

  static let key = "dusk.mobile.sentFeedback"

  static func all() -> [Entry] {
    guard let data = UserDefaults.standard.data(forKey: key) else { return [] }
    return (try? JSONDecoder().decode([Entry].self, from: data)) ?? []
  }

  static func add(_ entry: Entry) {
    let list = Array(([entry] + all()).prefix(50))
    UserDefaults.standard.set(try? JSONEncoder().encode(list), forKey: key)
  }
}

/// Give feedback: what happened or what to change, with up to three pictures, sent to the dusk bot team through the place,
/// or straight to them when it can't.
struct FeedbackPane: View {
  struct Picture: Identifiable {
    let id = UUID()
    let jpeg: Data
    let thumbnail: UIImage
  }

  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  /// Kept until it is sent, so words written with no connection are still here later.
  @AppStorage("dusk.mobile.feedbackDraft") private var text = ""
  @State private var pictures: [Picture] = []
  @State private var picked: [PhotosPickerItem] = []
  @State private var choosing = false
  @State private var sending = false
  @State private var sent = false
  @State private var problem: String?
  @FocusState private var focused: Bool

  var body: some View {
    ProfileScroll {
      if sent {
        VStack(spacing: 10) {
          Image(systemName: "checkmark.circle")
            .font(.system(size: 34, weight: .regular))
            .foregroundStyle(DuskColor.success)
          Text("Sent. Thanks for telling us.")
            .font(DuskFont.geist(17, .medium))
            .foregroundStyle(DuskColor.ink)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 40)
        .transition(.opacity)
        ProfileGroup { ProfileActionRow(title: "Done") { dismiss() } }
      } else {
        ProfileGroup(label: "What happened, or what would you change?") {
          ZStack(alignment: .topLeading) {
            if text.isEmpty {
              Text("A bug, an idea, anything that felt off")
                .font(DuskFont.geist(16, relativeTo: .body))
                .foregroundStyle(DuskColor.inkTertiary)
                .padding(.horizontal, 21)
                .padding(.vertical, 20)
                .accessibilityHidden(true)
            }
            TextEditor(text: $text)
              .font(DuskFont.geist(16, relativeTo: .body))
              .foregroundStyle(DuskColor.ink)
              .scrollContentBackground(.hidden)
              .focused($focused)
              .frame(minHeight: 150)
              .padding(.horizontal, 16)
              .padding(.vertical, 12)
              .accessibilityLabel("What happened, or what would you change?")
          }
        }
        ProfileGroup(footnote: "Goes to the dusk bot team.") {
          if !pictures.isEmpty {
            HStack(spacing: 10) {
              ForEach(Array(pictures.enumerated()), id: \.element.id) { index, picture in
                Image(uiImage: picture.thumbnail)
                  .resizable()
                  .scaledToFill()
                  .frame(width: 72, height: 72)
                  .clipShape(.rect(cornerRadius: 12, style: .continuous))
                  .accessibilityLabel("Attached image \(index + 1)")
                  .overlay(alignment: .topTrailing) {
                    Button {
                      withAnimation(.easeOut(duration: 0.18)) { _ = pictures.remove(at: index) }
                    } label: {
                      Image(systemName: "xmark")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 22, height: 22)
                        .background(.black.opacity(0.6), in: .circle)
                        .padding(4)
                        .frame(minWidth: 44, minHeight: 44, alignment: .topTrailing)
                        .contentShape(.rect)
                    }
                    .accessibilityLabel("Remove image \(index + 1)")
                  }
              }
              Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
          }
          Button { choosing = true } label: {
            HStack {
              ProfileRowTitle(title: pictures.isEmpty ? "Add images" : "Add more images", hint: pictures.isEmpty ? "Up to 3" : pictures.count >= 3 ? "That's the most" : "\(3 - pictures.count) more")
              Spacer()
              Image(systemName: "photo.on.rectangle")
                .font(.system(size: 16))
                .foregroundStyle(DuskColor.inkSecondary)
            }
            .profileRowPadding()
          }
          .buttonStyle(ProfileRowPress())
          .disabled(pictures.count >= 3 || sending)
        }
        ProfileGroup {
          ProfileActionRow(title: sending ? "Sending…" : "Send", busy: sending) { send() }
            .disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            .opacity(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0.5 : 1)
        }
        ProfileProblem(text: problem)
      }
    }
    .profilePage("Give feedback")
    .interactiveDismissDisabled(!sent && (!text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !pictures.isEmpty))
    .animation(.easeOut(duration: 0.2), value: sent)
    .animation(.easeOut(duration: 0.2), value: problem)
    .photosPicker(isPresented: $choosing, selection: $picked, maxSelectionCount: max(1, 3 - pictures.count), matching: .images)
    .onChange(of: picked) { _, items in
      guard !items.isEmpty else { return }
      picked = []
      Task { await add(items) }
    }
  }

  private func add(_ items: [PhotosPickerItem]) async {
    for item in items.prefix(3 - pictures.count) {
      guard let data = try? await item.loadTransferable(type: Data.self), let picture = await Self.prepare(data) else { continue }
      withAnimation(.easeOut(duration: 0.18)) { pictures.append(picture) }
    }
  }

  /// The most one picture may weigh (server/workspace-banner.ts).
  static let maxPicture = 400 * 1024

  /// A JPEG no wider or taller than 1600 points and no heavier than the team takes.
  @concurrent static func prepare(_ data: Data) async -> Picture? {
    guard let image = UIImage(data: data) else { return nil }
    let longest = max(image.size.width, image.size.height)
    let scale = min(1, 1600 / max(longest, 1))
    let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
    let format = UIGraphicsImageRendererFormat.default()
    format.scale = 1
    let resized = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
    let tries = [0.7, 0.5, 0.35, 0.2].lazy.compactMap { resized.jpegData(compressionQuality: $0) }
    guard let jpeg = tries.first(where: { $0.count <= Self.maxPicture }),
          let thumbnail = await resized.byPreparingThumbnail(ofSize: CGSize(width: 144, height: 144)) else { return nil }
    return Picture(jpeg: jpeg, thumbnail: thumbnail)
  }

  private func send() {
    let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !body.isEmpty, !sending else { return }
    focused = false
    sending = true
    problem = nil
    Task {
      defer { sending = false }
      do throws(DuskError) {
        try await Self.sender(session).send(body, images: pictures.map(\.jpeg), email: session.account.profile?.email, place: session.isLive ? session.client : nil)
        SentFeedback.add(.init(id: UUID().uuidString, text: body, at: .now, images: pictures.count))
        Haptics.play(.success)
        text = ""
        sent = true
      } catch {
        feedbackLog.error("feedback send failed: \(String(describing: error), privacy: .public)")
        problem = Self.message(error)
      }
    }
  }

  private static func sender(_ session: DuskSession) -> FeedbackSender {
    let info = { (key: String) in Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "0" }
    // a debug launch against a test server never reaches the real team
    let testing = LaunchOptions.direct != nil && LaunchOptions.accountOrigin == nil
    return FeedbackSender(app: .init(version: info("CFBundleShortVersionString"), build: info("CFBundleVersion"), system: UIDevice.current.systemVersion),
                          install: session.store.installId, origin: testing ? nil : session.account.client.origin)
  }

  static func message(_ error: DuskError) -> String {
    switch error {
    case .http(413, _, _): "That's too much to send at once. Try fewer or smaller pictures."
    case .http(429, _, _): "You've sent a lot of feedback this hour. Try again later."
    case .http(400, _, _): "Some of that couldn't be sent. Check the message and pictures, then try again."
    case .http(500..., _, _): "The feedback service didn't answer. Try again in a minute."
    default: "That didn't send. Check your connection and try again."
    }
  }
}

/// Feedback sent from this phone, newest first.
struct SentFeedbackPane: View {
  @State private var entries = SentFeedback.all()

  var body: some View {
    ProfileScroll {
      if entries.isEmpty {
        ProfileGroup { ProfileNoteRow(text: "Nothing sent from this phone yet.") }
      } else {
        ProfileGroup {
          ForEach(entries) { entry in
            VStack(alignment: .leading, spacing: 4) {
              Text(entry.at.formatted(date: .abbreviated, time: .shortened) + (entry.images == 0 ? "" : entry.images == 1 ? ", 1 image" : ", \(entry.images) images"))
                .font(DuskFont.geist(13, relativeTo: .caption))
                .foregroundStyle(DuskColor.inkTertiary)
              Text(entry.text)
                .font(DuskFont.geist(15, relativeTo: .subheadline))
                .foregroundStyle(DuskColor.ink)
                .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .profileRowPadding()
          }
        }
      }
    }
    .profilePage("Sent feedback")
  }
}
