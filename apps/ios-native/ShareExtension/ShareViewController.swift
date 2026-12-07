import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// dusk bot in the share sheet: pick a bot (no list with one bot or none saved), then the app opens on its chat with what
/// was shared in the composer. The extension only hands the content over; the person sends it from the chat.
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
    Task { @MainActor in
      let (text, images) = await ShareContent.read(extensionContext?.inputItems as? [NSExtensionItem] ?? [])
      if !text.isEmpty || !images.isEmpty { SystemShelf.hand(text: text, images: images, to: bot) }
      openApp(bot)
      extensionContext?.completeRequest(returningItems: nil)
    }
  }

  /// Share extensions get no openURL API (iOS 17 and later); the host app's UIApplication on the responder chain still
  /// opens our scheme. Should that stop working, the app takes the share the next time it comes to the front.
  private func openApp(_ bot: ShelfBot?) {
    var parts = URLComponents()
    parts.scheme = "duskbot"
    parts.host = "open"
    if let bot { parts.queryItems = [URLQueryItem(name: "bot", value: bot.id)] }
    guard let url = parts.url else { return }
    let selector = NSSelectorFromString("openURL:options:completionHandler:")
    var responder: UIResponder? = self
    while let next = responder {
      if let app = next as? NSObject, NSStringFromClass(type(of: app)).contains("Application"), app.responds(to: selector) {
        typealias Open = @convention(c) (NSObject, Selector, NSURL, NSDictionary, (@convention(block) (Bool) -> Void)?) -> Void
        let open = unsafeBitCast(app.method(for: selector), to: Open.self)
        open(app, selector, url as NSURL, NSDictionary(), nil)
        return
      }
      responder = next.next
    }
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

  private static func imageData(_ provider: NSItemProvider) async -> Data? {
    let loaded = try? await provider.loadItem(forTypeIdentifier: UTType.image.identifier)
    let image: UIImage?
    switch loaded {
    case let url as URL: image = UIImage(contentsOfFile: url.path)
    case let data as Data: image = UIImage(data: data)
    case let picture as UIImage: image = picture
    default: image = nil
    }
    guard let image else { return nil }
    let longest = max(image.size.width, image.size.height)
    let scale = longest > 2048 ? 2048 / longest : 1
    let size = CGSize(width: (image.size.width * scale).rounded(), height: (image.size.height * scale).rounded())
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let drawn = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
    return drawn.jpegData(compressionQuality: 0.85)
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
                SystemSwatch(initial: bot.initial, color: bot.color, size: 44)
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
