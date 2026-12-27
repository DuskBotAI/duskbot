import ImageIO
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// dusk bot in the share sheet: pick a bot (no list with one bot or none saved), and what was shared waits in that bot's
/// composer for the next time dusk bot comes to the front. A share extension cannot open its app, so it says so; the
/// person sends it from the chat.
final class ShareViewController: UIViewController {
  private var handed = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .clear
    let bots = SystemShelf.bots()
    if bots.count <= 1 {
      send(to: bots.first)
      return
    }
    let list = SharePicker(bots: bots, placeShown: SystemShelf.spansPlaces(bots),
                           onPick: { [weak self] bot in self?.send(to: bot) },
                           onCancel: { [weak self] in self?.cancel() })
    let host = UIHostingController(rootView: list)
    addChild(host)
    host.view.frame = view.bounds
    host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(host.view)
    host.didMove(toParent: self)
  }

  private func cancel() {
    extensionContext?.cancelRequest(withError: NSError(domain: NSCocoaErrorDomain, code: NSUserCancelledError))
  }

  private func send(to bot: ShelfBot?) {
    guard !handed else { return }
    handed = true
    let items = extensionContext?.inputItems as? [NSExtensionItem] ?? []
    Task { @MainActor [weak self] in
      let (text, images) = await ShareContent.read(items)
      guard let self else { return }
      guard !text.isEmpty || !images.isEmpty else { return cancel() }
      let kept = SystemShelf.hand(text: text, images: images, to: bot)
      show(ShareHandedOff(botName: bot?.name, kept: kept) { [weak self] in
        self?.extensionContext?.completeRequest(returningItems: nil)
      })
    }
  }

  private func show(_ content: some View) {
    children.forEach { child in
      child.willMove(toParent: nil)
      child.view.removeFromSuperview()
      child.removeFromParent()
    }
    let host = UIHostingController(rootView: content)
    addChild(host)
    host.view.frame = view.bounds
    host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(host.view)
    host.didMove(toParent: self)
  }
}

/// What a share carried: its text and links as one message (links on their own lines) and up to four pictures as JPEG.
enum ShareContent {
  static func read(_ items: [NSExtensionItem]) async -> (String, [Data]) {
    var lines: [String] = []
    var links: [String] = []
    var images: [Data] = []
    for item in items {
      for provider in item.attachments ?? [] {
        if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
          if images.count < SystemShelf.maxImages, let data = await imageData(provider) { images.append(data) }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
          if let url = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL {
            if url.isFileURL, let text = try? String(contentsOf: url, encoding: .utf8) { lines.append(text) } else { links.append(url.absoluteString) }
          }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
          if let text = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String { lines.append(text) }
        }
      }
    }
    let words = lines.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
    // Safari shares a page as its link plus the same link as text; say the link once
    let kept = words.filter { !links.contains($0) }
    let text = (kept + links.filter { link in !kept.contains { $0.contains(link) } }).joined(separator: "\n")
    return (String(text.prefix(8000)), images)
  }

  /// The picture as a JPEG at most 2048 on its long side, read through ImageIO so a large photo is never fully decoded
  /// (a share extension has little memory).
  private static func imageData(_ provider: NSItemProvider) async -> Data? {
    let loaded = try? await provider.loadItem(forTypeIdentifier: UTType.image.identifier)
    let source: CGImageSource?
    switch loaded {
    case let url as URL: source = CGImageSourceCreateWithURL(url as CFURL, nil)
    case let data as Data: source = CGImageSourceCreateWithData(data as CFData, nil)
    case let picture as UIImage: source = picture.jpegData(compressionQuality: 0.9).flatMap { CGImageSourceCreateWithData($0 as CFData, nil) }
    default: source = nil
    }
    guard let source else { return nil }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: 2048,
      kCGImageSourceShouldCacheImmediately: true,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    return UIImage(cgImage: image).jpegData(compressionQuality: 0.85)
  }
}

/// "Send to": the saved bots, most recent first, as the home list draws them.
private struct SharePicker: View {
  let bots: [ShelfBot]
  let placeShown: Bool
  let onPick: (ShelfBot) -> Void
  let onCancel: () -> Void

  var body: some View {
    NavigationStack {
      ScrollView {
        LazyVStack(spacing: 0) {
          ForEach(bots) { bot in
            Button { onPick(bot) } label: {
              HStack(spacing: 14) {
                SystemSwatch(initial: bot.initial, color: bot.color, mascot: bot.mascot, face: bot.face, size: 44)
                VStack(alignment: .leading, spacing: 2) {
                  Text(bot.name)
                    .font(.system(size: 17))
                    .foregroundStyle(SystemLook.ink)
                    .lineLimit(1)
                  if placeShown && !bot.placeLabel.isEmpty {
                    Text(bot.placeLabel)
                      .font(.system(size: 14))
                      .foregroundStyle(SystemLook.inkSecondary)
                      .lineLimit(1)
                  }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
              }
              .padding(12)
              .frame(minHeight: 64)
              .contentShape(.rect(cornerRadius: 18))
            }
            .buttonStyle(ShareRowStyle())
            .accessibilityLabel(placeShown && !bot.placeLabel.isEmpty ? "\(bot.name), \(bot.placeLabel)" : bot.name)
          }
        }
        .padding(.horizontal, 8)
        .padding(.top, 4)
      }
      .background(SystemLook.ground)
      .navigationTitle("Send to")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) { Button("Cancel", action: onCancel) }
      }
    }
  }
}

/// A pressed row takes the card tone, as the home list's rows do.
private struct ShareRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? SystemLook.card : .clear, in: .rect(cornerRadius: 18))
  }
}

/// After the share is kept: the extension can't open dusk bot itself, so it says where the share waits.
private struct ShareHandedOff: View {
  let botName: String?
  let kept: Bool
  let onDone: () -> Void

  var body: some View {
    VStack(spacing: 8) {
      Text(kept ? "Open dusk bot to send" : "Couldn't save the pictures")
        .font(.system(size: 20, weight: .semibold))
        .foregroundStyle(SystemLook.ink)
      Text(kept ? (botName.map { "It's waiting in \($0)'s chat." } ?? "It's waiting in your chat.") : "dusk bot couldn't keep them for the chat. Share them again.")
        .font(.system(size: 15))
        .foregroundStyle(SystemLook.inkSecondary)
        .multilineTextAlignment(.center)
      Button(action: onDone) {
        Text("Done")
          .font(.system(size: 17, weight: .semibold))
          .foregroundStyle(SystemLook.ground)
          .frame(maxWidth: .infinity, minHeight: 50)
          .background(SystemLook.ink, in: .capsule)
      }
      .buttonStyle(.plain)
      .padding(.top, 16)
    }
    .padding(24)
    .frame(maxWidth: 420)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(SystemLook.ground)
    .accessibilityElement(children: .contain)
  }
}
