import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// The share sheet's dusk bot: pick a bot (none to pick with one bot or none known), then the app opens on its chat with
/// what was shared in the composer. The extension only hands the content over; the app does the sending.
final class ShareViewController: UIViewController {
    private var handed = false
    private var appeared = false
    private var failed = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        let bots = ShareHandoff.bots()
        if bots.count <= 1 {
            send(to: bots.first)
            return
        }
        let counts = Dictionary(bots.map { ($0.name.lowercased(), 1) }, uniquingKeysWith: +)
        let list = BotList(bots: bots, placeShown: { (counts[$0.name.lowercased()] ?? 0) > 1 },
                           onPick: { [weak self] bot in self?.send(to: bot) },
                           onCancel: { [weak self] in self?.cancel() })
        let host = UIHostingController(rootView: list)
        addChild(host)
        host.view.frame = view.bounds
        host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(host.view)
        host.didMove(toParent: self)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        appeared = true
        showFailure()
    }

    private func showFailure() {
        guard appeared, failed else { return }
        failed = false
        let alert = UIAlertController(title: "Couldn't save the whole share", message: "Nothing was added or sent. Try sharing it again.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak self] _ in self?.cancel() })
        present(alert, animated: true)
    }

    private func cancel() {
        extensionContext?.cancelRequest(withError: NSError(domain: NSCocoaErrorDomain, code: NSUserCancelledError))
    }

    private func send(to bot: ShareHandoff.Bot?) {
        guard !handed else { return }
        handed = true
        Task { @MainActor in
            do {
                let (text, images) = try await Self.content(of: extensionContext?.inputItems as? [NSExtensionItem] ?? [])
                try ShareHandoff.inbox.hand(text: text, images: images, to: bot)
            } catch {
                failed = true
                showFailure()
                return
            }
            if let url = URL(string: "duskbot://open") { openApp(url) }
            extensionContext?.completeRequest(returningItems: nil)
        }
    }

    /// Share extensions get no openURL API (iOS 17 and later); the app's UIApplication on the responder chain still opens
    /// its own scheme. Should that ever stop working, the app takes the share the next time it becomes active.
    private func openApp(_ url: URL) {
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

    /// the text and links as one message, links on their own lines, and up to four pictures as JPEG; no text (nil) when it
    /// is over `ShareHandoff.maxTextBytes`, never part of it
    private static func content(of items: [NSExtensionItem]) async throws -> (String?, [Data]) {
        var lines: [String] = []
        var links: [String] = []
        var images: [Data] = []
        for item in items {
            for provider in item.attachments ?? [] {
                if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                    guard images.count < ShareHandoff.maxImages, let data = await imageData(provider) else { throw ShareHandoff.Failure() }
                    images.append(data)
                } else if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
                    let loaded = try await provider.loadItem(forTypeIdentifier: UTType.url.identifier)
                    guard let url = loaded as? URL ?? (loaded as? Data).flatMap({ URL(dataRepresentation: $0, relativeTo: nil) }) else { throw ShareHandoff.Failure() }
                    if url.isFileURL {
                        guard let line = try text(at: url) else { return (nil, []) }
                        lines.append(line)
                    } else { links.append(url.absoluteString) }
                } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                    let type = provider.registeredTypeIdentifiers.first { UTType($0)?.conforms(to: .plainText) == true } ?? UTType.plainText.identifier
                    switch try await provider.loadItem(forTypeIdentifier: type) {
                    case let line as String: lines.append(line)
                    case let url as URL:
                        guard let line = try text(at: url) else { return (nil, []) }
                        lines.append(line)
                    case let data as Data: lines.append(try NSString.object(withItemProviderData: data, typeIdentifier: type) as String)
                    default: throw ShareHandoff.Failure()
                    }
                }
            }
        }
        let words = lines.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        // Safari shares a page's link as a URL and its title as text; the link already said it
        let kept = words.filter { word in !links.contains(word) }
        let text = (kept + links.filter { link in !kept.contains { $0.contains(link) } }).joined(separator: "\n")
        return text.utf8.count > ShareHandoff.maxTextBytes ? (nil, []) : (text, images)
    }

    private static func text(at url: URL) throws -> String? {
        guard url.isFileURL else { return url.absoluteString }
        if let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > ShareHandoff.maxTextBytes { return nil }
        return try String(contentsOf: url, encoding: .utf8)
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
        guard size.width > 0, size.height > 0 else { return nil }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let drawn = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        return drawn.jpegData(compressionQuality: 0.85)
    }
}

private struct BotList: View {
    let bots: [ShareHandoff.Bot]
    let placeShown: (ShareHandoff.Bot) -> Bool
    let onPick: (ShareHandoff.Bot) -> Void
    let onCancel: () -> Void

    var body: some View {
        NavigationStack {
            List(bots, id: \.self) { bot in
                Button { onPick(bot) } label: {
                    HStack(spacing: 12) {
                        Avatar(botId: bot.id, name: bot.name)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(bot.name).font(.body.weight(.medium)).foregroundStyle(.primary)
                            if placeShown(bot) && !bot.placeName.isEmpty {
                                Text(bot.placeName).font(.footnote).foregroundStyle(.secondary)
                            }
                        }
                    }
                    .frame(minHeight: 44)
                }
            }
            .navigationTitle("Send to")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", action: onCancel) }
            }
        }
    }
}

private struct Avatar: View {
    let botId: String
    let name: String

    var body: some View {
        Group {
            if let png = BotAvatars.png(for: botId), let image = UIImage(data: png) {
                Image(uiImage: image).resizable().scaledToFill()
            } else {
                Text(String(name.prefix(1)).uppercased()).font(.callout.weight(.semibold)).foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.primary.opacity(0.06))
            }
        }
        .frame(width: 36, height: 36)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }
}
