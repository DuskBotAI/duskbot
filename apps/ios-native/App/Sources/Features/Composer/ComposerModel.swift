import DuskKit
import Foundation
import Observation
import UIKit

/// One file waiting in the composer. It uploads as soon as it is picked; `id` is its upload id, so a retry never stores it
/// twice.
@MainActor
@Observable
final class ComposerAttachment: Identifiable {
  enum Phase: Equatable {
    case preparing
    case uploading(Double)
    case uploaded(path: String, name: String)
    /// `canRetry` is false when the file itself is refused (too big, unreadable).
    case failed(canRetry: Bool)
  }

  let id: String
  let name: String
  private(set) var payload: UploadPayload?
  private(set) var thumbnail: UIImage?
  private(set) var phase: Phase = .preparing
  /// A system symbol for a file tile with no picture.
  let symbol: String

  @ObservationIgnored private var task: Task<Void, Never>?

  init(id: String = UUID().uuidString, name: String, symbol: String) {
    self.id = id
    self.name = name
    self.symbol = symbol
  }

  var isImage: Bool { payload?.isImage ?? (thumbnail != nil) }
  var isSettled: Bool { if case .uploaded = phase { true } else { false } }
  var isPending: Bool {
    switch phase {
    case .preparing, .uploading: true
    case .uploaded, .failed: false
    }
  }

  /// The tag the message carries for this file (protocol.md 2.6).
  var tag: String? {
    guard case .uploaded(let path, let name) = phase else { return nil }
    let element = isImage ? "attached-image" : "attached-file"
    return "<\(element) path=\"\(AttachmentTag.escaped(path))\" name=\"\(AttachmentTag.escaped(name))\" />"
  }

  func prepared(_ payload: UploadPayload, thumbnail: UIImage?) {
    self.payload = payload
    self.thumbnail = thumbnail
  }

  func refuse() {
    task?.cancel()
    phase = .failed(canRetry: false)
  }

  func upload(using client: APIClient?) {
    guard let payload else { return }
    guard let client else {
      phase = .failed(canRetry: true)
      return
    }
    task?.cancel()
    phase = .uploading(0)
    let report: @Sendable (Double) -> Void = { [weak self] fraction in
      Task { @MainActor in self?.advance(to: fraction) }
    }
    task = Task { [weak self] in
      do {
        let uploaded = try await AttachmentUploader.upload(payload, client: client, progress: report)
        self?.phase = .uploaded(path: uploaded.path, name: uploaded.name)
      } catch is CancellationError {
      } catch {
        self?.phase = .failed(canRetry: true)
      }
    }
  }

  private func advance(to fraction: Double) {
    guard case .uploading(let shown) = phase, fraction > shown else { return }
    phase = .uploading(fraction)
  }

  func cancel() {
    task?.cancel()
    task = nil
  }
}

/// What one chat's composer holds: its draft text and its attachments.
@MainActor
@Observable
final class ComposerModel {
  var text: String {
    didSet { if text != oldValue { ComposerDrafts.shared.save(text, for: key) } }
  }
  private(set) var attachments: [ComposerAttachment] = []
  let key: String

  init(key: String, text: String) {
    self.key = key
    self.text = text
  }

  var hasText: Bool { !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
  var hasPendingUploads: Bool { attachments.contains { $0.isPending } }
  var hasFailedUploads: Bool { attachments.contains { if case .failed = $0.phase { true } else { false } } }
  var imageCount: Int { attachments.filter(\.isImage).count }
  var canSend: Bool { (hasText || !attachments.isEmpty) && !hasPendingUploads && !hasFailedUploads }

  /// The text the place receives: the typed words, then one tag per file, blank lines between.
  var outgoingText: String {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return ([words] + attachments.compactMap(\.tag)).filter { !$0.isEmpty }.joined(separator: "\n\n")
  }

  func add(_ attachment: ComposerAttachment) {
    attachments.append(attachment)
  }

  func remove(_ id: String) {
    guard let index = attachments.firstIndex(where: { $0.id == id }) else { return }
    attachments[index].cancel()
    attachments.remove(at: index)
  }

  /// Empties the composer after a send. Uploaded files stay on the place; the message points at them.
  func clear() {
    text = ""
    attachments = []
  }
}

/// Drafts per chat. Text survives relaunch; attachments live as long as the app does.
@MainActor
final class ComposerDrafts {
  static let shared = ComposerDrafts()
  private static let defaultsKey = "dusk.composer.drafts"

  private var models: [String: ComposerModel] = [:]
  private var saved: [String: String]

  private init() {
    saved = UserDefaults.standard.dictionary(forKey: Self.defaultsKey) as? [String: String] ?? [:]
  }

  static func key(botId: String?, threadId: String?) -> String {
    "\(botId ?? "")|\(threadId ?? "")"
  }

  func model(for key: String) -> ComposerModel {
    if let model = models[key] { return model }
    let model = ComposerModel(key: key, text: saved[key] ?? "")
    models[key] = model
    return model
  }

  fileprivate func save(_ text: String, for key: String) {
    if text.isEmpty { saved[key] = nil } else { saved[key] = text }
    UserDefaults.standard.set(saved, forKey: Self.defaultsKey)
  }
}

enum AttachmentTag {
  /// Escapes `& " < >`, tab, CR and LF for an attribute value, as the place parses tags.
  static func escaped(_ value: String) -> String {
    var out = ""
    for scalar in value.unicodeScalars {
      switch scalar {
      case "&": out += "&amp;"
      case "\"": out += "&quot;"
      case "<": out += "&lt;"
      case ">": out += "&gt;"
      case "\t": out += "&#9;"
      case "\r": out += "&#13;"
      case "\n": out += "&#10;"
      default: out.unicodeScalars.append(scalar)
      }
    }
    return out
  }
}
