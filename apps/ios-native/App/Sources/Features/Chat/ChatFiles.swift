import AVFoundation
import AVKit
import CryptoKit
import DuskKit
import Observation
import QuickLook
import SwiftUI
import UIKit

/// One file a message carries: a tag in the person's text, or an attachment on a bot's reply.
struct ChatFile: Identifiable, Hashable {
  var name: String
  var path: String
  var mime: String?
  var bytes: Int?
  var messageId: String
  var threadId: String

  var id: String { "\(threadId)/\(messageId)/\(path)" }
  var viewer: ChatFileViewer { .of(name: name, mime: mime) }
}

/// Which native viewer opens a file.
enum ChatFileViewer: Equatable {
  case media(audio: Bool)
  case text(markdown: Bool)
  case document

  static func of(name: String, mime: String?) -> ChatFileViewer {
    let ext = (name as NSString).pathExtension.lowercased()
    let mime = mime?.lowercased() ?? ""
    if ["mp4", "mov", "m4v", "3gp"].contains(ext) || mime.hasPrefix("video/") { return .media(audio: false) }
    if ["mp3", "m4a", "aac", "wav", "aif", "aiff", "caf", "flac"].contains(ext) || mime.hasPrefix("audio/") { return .media(audio: true) }
    if ["md", "markdown", "mdown"].contains(ext) || mime == "text/markdown" { return .text(markdown: true) }
    if ["txt", "text", "log"].contains(ext) || mime == "text/plain" { return .text(markdown: false) }
    return .document
  }

  var symbol: String {
    switch self {
    case .media(let audio): audio ? "waveform" : "play.rectangle"
    case .text: "doc.text"
    case .document: "doc"
    }
  }
}

/// Downloads a message's files once into the app's cache, by message and path, and remembers each one's state.
@MainActor
@Observable
final class ChatFileStore {
  static let shared = ChatFileStore()

  enum State: Equatable {
    /// The share written, nil while the size is unknown.
    case downloading(Double?)
    case ready(URL)
    case failed
  }

  private(set) var states: [String: State] = [:]
  @ObservationIgnored private var tasks: [String: Task<URL?, Never>] = [:]

  private static let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("chat-files", isDirectory: true)

  /// The file's place in the cache: a folder per message file, the file under its own name so viewers show it.
  static func location(of file: ChatFile) -> URL {
    let key = SHA256.hash(data: Data(file.id.utf8)).prefix(12).map { String(format: "%02x", $0) }.joined()
    var name = file.name.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
    if name.isEmpty || name.hasPrefix(".") { name = "file" + name }
    return folder.appendingPathComponent(key, isDirectory: true).appendingPathComponent(name)
  }

  func state(_ file: ChatFile) -> State? {
    if let state = states[file.id] { return state }
    let url = Self.location(of: file)
    return FileManager.default.fileExists(atPath: url.path) ? .ready(url) : nil
  }

  /// The local copy, downloading it first when needed; nil when the download failed.
  func fetch(_ file: ChatFile, client: APIClient?) async -> URL? {
    if case .ready(let url) = state(file) { return url }
    if let running = tasks[file.id] { return await running.value }
    let destination = Self.location(of: file)
    states[file.id] = .downloading(nil)
    let id = file.id
    let task = Task<URL?, Never> { [weak self] in
      guard let client else {
        self?.states[id] = .failed
        return nil
      }
      do throws(DuskError) {
        try await client.downloadFile(threadId: file.threadId, messageId: file.messageId, path: file.path, to: destination,
                                      expectedBytes: file.bytes) { share in
          Task { @MainActor in
            guard let self, case .downloading = self.states[id] else { return }
            self.states[id] = .downloading(share)
          }
        }
        self?.states[id] = .ready(destination)
        return destination
      } catch {
        self?.states[id] = .failed
        return nil
      }
    }
    tasks[id] = task
    let url = await task.value
    tasks[id] = nil
    return url
  }
}

// MARK: chip

/// A file in a bubble: tap to download it once and open it in the matching native viewer. The leading glyph turns into
/// the download's progress ring; a failed download says so under the chip with a Try again key.
struct ChatFileChip: View {
  let file: ChatFile
  let isUser: Bool
  @Environment(DuskSession.self) private var session
  @State private var text: ChatTextFile?

  var body: some View {
    let state = ChatFileStore.shared.state(file)
    VStack(alignment: .leading, spacing: 6) {
      Button { open() } label: {
        HStack(spacing: 8) {
          leading(state)
            .frame(width: 18, height: 18)
          Text(file.name)
            .lineLimit(1)
            .truncationMode(.middle)
        }
        .font(DuskFont.geist(13, .medium))
        .padding(.horizontal, 10)
        .frame(minHeight: 32)
        .background((isUser ? Color.white : DuskColor.ink).opacity(isUser ? 0.18 : 0.06), in: .rect(cornerRadius: 10, style: .continuous))
        .contentShape(.rect(cornerRadius: 10))
      }
      .buttonStyle(.plain)
      .disabled(state.isDownloading)
      .accessibilityLabel(file.name)
      .accessibilityValue(state.isDownloading ? "Downloading" : "")
      .accessibilityHint("Opens the file")
      if state == .failed {
        HStack(spacing: 10) {
          Label("Didn't download", systemImage: "exclamationmark.circle")
            .font(DuskFont.geist(13, .medium))
            .foregroundStyle(isUser ? DuskColor.onFill : DuskColor.danger)
          Button("Try again") { open() }
            .font(DuskFont.geist(13, .medium))
            .buttonStyle(.plain)
            .padding(.horizontal, 12)
            .frame(minHeight: 32)
            .background((isUser ? Color.white : DuskColor.ink).opacity(isUser ? 0.18 : 0.06), in: .capsule)
        }
        .transition(.opacity)
      }
    }
    .animation(.easeOut(duration: 0.2), value: state)
    .sheet(item: $text) { ChatTextFileSheet(file: $0) }
  }

  @ViewBuilder private func leading(_ state: ChatFileStore.State?) -> some View {
    switch state {
    case .downloading(let share?):
      ProgressRing(value: share)
    case .downloading(nil):
      ProgressView().controlSize(.mini).tint(isUser ? DuskColor.onFill : DuskColor.ink)
    default:
      Image(systemName: file.viewer.symbol)
        .font(.system(size: 14, weight: .medium))
    }
  }

  private func open() {
    Haptics.play(.light)
    Task {
      guard let url = await ChatFileStore.shared.fetch(file, client: session.client) else {
        Haptics.play(.error)
        return
      }
      switch file.viewer {
      case .media(let audio):
        await ChatMediaPlayer.present(url, title: file.name, audio: audio)
      case .text(let markdown):
        if let words = ChatTextFile.read(url) {
          text = ChatTextFile(name: file.name, url: url, text: words, markdown: markdown)
        } else {
          ChatQuickLook.present(url)
        }
      case .document:
        ChatQuickLook.present(url)
      }
    }
  }
}

private extension Optional where Wrapped == ChatFileStore.State {
  var isDownloading: Bool {
    if case .downloading = self { return true }
    return false
  }
}

/// A 16pt ring that fills with the download.
private struct ProgressRing: View {
  let value: Double

  var body: some View {
    ZStack {
      Circle().stroke(.primary.opacity(0.2), lineWidth: 2)
      Circle()
        .trim(from: 0, to: max(0.04, value))
        .stroke(.primary, style: StrokeStyle(lineWidth: 2, lineCap: .round))
        .rotationEffect(.degrees(-90))
        .animation(.linear(duration: 0.15), value: value)
    }
    .padding(1)
  }
}

// MARK: viewers

/// The topmost view controller of the key window, to present UIKit viewers from.
@MainActor
private func topController() -> UIViewController? {
  let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
    ?? UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
  var top = scene?.keyWindow?.rootViewController
  while let presented = top?.presentedViewController, !presented.isBeingDismissed { top = presented }
  return top
}

/// Videos and audio in the system player (audio gets its own still): AirPlay, scrubbing, and Picture in Picture that keeps playing over the app and
/// comes back to full screen when it ends. A file the player can't read opens in Quick Look instead.
@MainActor
final class ChatMediaPlayer: NSObject, AVPlayerViewControllerDelegate {
  /// Kept while the player is on screen or in Picture in Picture.
  private static var current: ChatMediaPlayer?
  private let controller = AVPlayerViewController()

  static func present(_ url: URL, title: String, audio: Bool) async {
    let asset = AVURLAsset(url: url)
    guard (try? await asset.load(.isPlayable)) == true else {
      ChatQuickLook.present(url)
      return
    }
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
    try? AVAudioSession.sharedInstance().setActive(true)
    current?.controller.player?.pause()
    let player = ChatMediaPlayer()
    current = player
    let item = AVPlayerItem(asset: asset)
    item.externalMetadata = [Self.metadata(.commonIdentifierTitle, title)]
    player.controller.player = AVPlayer(playerItem: item)
    player.controller.allowsPictureInPicturePlayback = !audio
    player.controller.canStartPictureInPictureAutomaticallyFromInline = !audio
    player.controller.delegate = player
    player.controller.modalPresentationStyle = .fullScreen
    topController()?.present(player.controller, animated: true) {
      player.controller.player?.play()
    }
  }

  private static func metadata(_ identifier: AVMetadataIdentifier, _ value: String) -> AVMetadataItem {
    let item = AVMutableMetadataItem()
    item.identifier = identifier
    item.value = value as NSString
    item.extendedLanguageTag = "und"
    return item.copy() as! AVMetadataItem
  }

  nonisolated func playerViewController(_ playerViewController: AVPlayerViewController,
                                        restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void) {
    // UIKit calls this on the main thread and wants the handler called once the player is back
    nonisolated(unsafe) let done = completionHandler
    MainActor.assumeIsolated {
      guard playerViewController.presentingViewController == nil, let top = topController() else { return done(true) }
      top.present(playerViewController, animated: true) { done(true) }
    }
  }

  nonisolated func playerViewController(_ playerViewController: AVPlayerViewController, willEndFullScreenPresentationWithAnimationCoordinator coordinator: any UIViewControllerTransitionCoordinator) {
    MainActor.assumeIsolated {
      _ = coordinator.animate(alongsideTransition: nil) { context in
        guard !context.isCancelled else { return }
        if Self.current?.controller === playerViewController, !playerViewController.isPictureInPictureActive {
          playerViewController.player?.pause()
          Self.current = nil
        }
      }
    }
  }

  nonisolated func playerViewControllerDidStopPictureInPicture(_ playerViewController: AVPlayerViewController) {
    MainActor.assumeIsolated {
      if Self.current?.controller === playerViewController, playerViewController.presentingViewController == nil { Self.current = nil }
    }
  }
}

private extension AVPlayerViewController {
  var isPictureInPictureActive: Bool { (value(forKey: "pictureInPictureActive") as? Bool) ?? false }
}

/// PDFs, office files, pictures sent as files and anything else in the system's Quick Look, with its own share and
/// markup keys.
@MainActor
enum ChatQuickLook {
  private final class Source: NSObject, QLPreviewControllerDataSource {
    let url: URL
    init(url: URL) { self.url = url }
    nonisolated func numberOfPreviewItems(in controller: QLPreviewController) -> Int { 1 }
    nonisolated func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> any QLPreviewItem { url as NSURL }
  }

  private static var source: Source?

  static func present(_ url: URL) {
    let source = Source(url: url)
    self.source = source
    let controller = QLPreviewController()
    controller.dataSource = source
    topController()?.present(controller, animated: true)
  }
}

/// A text or markdown file the chat shows in its own sheet.
struct ChatTextFile: Identifiable {
  var name: String
  var url: URL
  var text: String
  var markdown: Bool

  var id: URL { url }

  /// The file's words; nil for a file too large to lay out in one sheet (Quick Look pages through those).
  static func read(_ url: URL) -> String? {
    guard let data = try? Data(contentsOf: url), data.count <= 1_000_000 else { return nil }
    return String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1)
  }
}

/// Markdown drawn like a reply; plain text in the bubble face. Share and copy sit in the bar.
private struct ChatTextFileSheet: View {
  let file: ChatTextFile
  @Environment(\.dismiss) private var dismiss
  @State private var copied = false

  var body: some View {
    NavigationStack {
      ScrollView {
        Group {
          if file.markdown {
            MessageMarkdown(text: file.text)
          } else {
            Text(file.text)
              .font(DuskFont.bubble)
              .lineSpacing(24 - 17 * 1.19)
              .foregroundStyle(DuskColor.ink)
              .textSelection(.enabled)
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(20)
      }
      .background(DuskColor.app)
      .navigationTitle(file.name)
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Close", systemImage: "xmark") { dismiss() }
        }
        ToolbarItemGroup(placement: .primaryAction) {
          Button(copied ? "Copied" : "Copy text", systemImage: copied ? "checkmark" : "doc.on.doc") {
            UIPasteboard.general.string = file.text
            Haptics.play(.light)
            copied = true
            Task {
              try? await Task.sleep(for: .seconds(1.6))
              copied = false
            }
          }
          .contentTransition(.symbolEffect(.replace))
          ShareLink(item: file.url) { Label("Share", systemImage: "square.and.arrow.up") }
        }
      }
    }
    .presentationDetents([.large])
  }
}
