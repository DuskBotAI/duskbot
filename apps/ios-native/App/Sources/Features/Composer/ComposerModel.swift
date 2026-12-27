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
    case uploaded(UploadedAttachment)
    /// `canRetry` is false when the file itself is refused (too big, unreadable).
    case failed(canRetry: Bool)
  }

  let id: String
  let name: String
  private(set) var payload: OutgoingAttachment?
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
  var isPending: Bool {
    switch phase {
    case .preparing, .uploading: true
    case .uploaded, .failed: false
    }
  }

  var uploaded: UploadedAttachment? {
    if case .uploaded(let file) = phase { file } else { nil }
  }

  func prepared(_ payload: OutgoingAttachment, thumbnail: UIImage?) {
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
      do throws(DuskError) {
        let uploaded = try await client.upload(payload, progress: report)
        self?.phase = .uploaded(uploaded)
      } catch {
        if error != .cancelled && !Task.isCancelled { self?.phase = .failed(canRetry: true) }
      }
    }
  }

  /// Not sent: "Before you chat" was answered Not now. Its retry key asks again.
  func hold() {
    task?.cancel()
    phase = .failed(canRetry: true)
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

  var hasText: Bool { !text.isBlank }
  var hasPendingUploads: Bool { attachments.contains { $0.isPending } }
  var hasFailedUploads: Bool { attachments.contains { if case .failed = $0.phase { true } else { false } } }
  var imageCount: Int { attachments.filter(\.isImage).count }
  var canSend: Bool { (hasText || !attachments.isEmpty) && !hasPendingUploads && !hasFailedUploads }

  /// The files the message carries, in the order they were picked.
  var uploaded: [UploadedAttachment] { attachments.compactMap(\.uploaded) }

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
    saved = (UserDefaults.standard.dictionary(forKey: Self.defaultsKey) as? [String: String] ?? [:]).filter { !$0.value.isBlank }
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

  /// A room's unsent words.
  func words(inRoom id: String) -> String { saved["room|\(id)"] ?? "" }
  func keep(_ text: String, inRoom id: String) { save(text, for: "room|\(id)") }

  /// Drops the drafts of a forgotten place's bots and rooms.
  func forget(botIds: [String], roomIds: [String]) {
    let prefixes = botIds.map { "\($0)|" } + roomIds.map { "room|\($0)" }
    let gone = Set(saved.keys.filter { key in prefixes.contains { key.hasPrefix($0) } } + models.keys.filter { key in prefixes.contains { key.hasPrefix($0) } })
    guard !gone.isEmpty else { return }
    for key in gone {
      saved[key] = nil
      models[key] = nil
    }
    UserDefaults.standard.set(saved, forKey: Self.defaultsKey)
  }

  fileprivate func save(_ text: String, for key: String) {
    if text.isBlank { saved[key] = nil } else { saved[key] = text }
    UserDefaults.standard.set(saved, forKey: Self.defaultsKey)
  }
}

extension String {
  /// Nothing but spaces and line breaks: a draft that looks empty.
  var isBlank: Bool { allSatisfy(\.isWhitespace) }
}

extension ConsentHold {
  /// Uploads a picked file, after "Before you chat" when this place has no Allow yet: the card says nothing goes out before.
  func upload(_ attachment: ComposerAttachment, session: DuskSession) {
    if AIConsentStore.shared.allows(session) { return attachment.upload(using: session.client) }
    TopPresenter.whenSettled {
      self.run(allowed: AIConsentStore.shared.allows(session)) {
        attachment.upload(using: session.client)
      } declined: {
        attachment.hold()
      }
    }
  }
}
