import DuskKit
import Foundation
import UIKit
import UniformTypeIdentifiers

/// What the place takes per message (protocol.md 2.6).
nonisolated enum UploadLimits {
  static let imageLimit = 10 * 1024 * 1024
  static let fileLimit = 25 * 1024 * 1024
  static let maxImages = 10
}

/// Turns picked, pasted and shot pictures into bytes the place takes: png, jpeg, gif or webp, at most 10 MB.
nonisolated enum AttachmentNormalizer {
  struct Prepared: Sendable {
    var payload: OutgoingAttachment?
    var thumbnail: UIImage?
  }

  @concurrent static func image(_ data: Data, id: String, name: String) async -> Prepared {
    let thumbnail = await thumbnail(of: data)
    if let mime = imageMime(of: data), data.count <= UploadLimits.imageLimit {
      return Prepared(payload: OutgoingAttachment(id: id, data: data, mime: mime, name: renamed(name, mime: mime)), thumbnail: thumbnail)
    }
    guard let image = UIImage(data: data), let jpeg = jpeg(image) else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: OutgoingAttachment(id: id, data: jpeg, mime: "image/jpeg", name: renamed(name, mime: "image/jpeg")), thumbnail: thumbnail)
  }

  @concurrent static func photo(_ image: UIImage, id: String) async -> Prepared {
    let thumbnail = await image.byPreparingThumbnail(ofSize: thumbnailSize)
    guard let jpeg = jpeg(image) else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: OutgoingAttachment(id: id, data: jpeg, mime: "image/jpeg", name: "Photo.jpg"), thumbnail: thumbnail)
  }

  @concurrent static func file(_ data: Data, id: String, name: String, type: UTType?) async -> Prepared {
    let mime = type?.preferredMIMEType ?? "application/octet-stream"
    let isPicture = type?.conforms(to: .image) ?? false
    if isPicture, imageMime(of: data) != nil, data.count <= UploadLimits.imageLimit {
      return await image(data, id: id, name: name)
    }
    let thumbnail = isPicture ? await thumbnail(of: data) : nil
    guard data.count <= UploadLimits.fileLimit else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: OutgoingAttachment(id: id, data: data, mime: mime, name: name), thumbnail: thumbnail)
  }

  static let thumbnailSize = CGSize(width: 112, height: 112)

  private static func thumbnail(of data: Data) async -> UIImage? {
    await UIImage(data: data)?.byPreparingThumbnail(ofSize: thumbnailSize)
  }

  /// Sniffs the four types the place takes as images.
  static func imageMime(of data: Data) -> String? {
    let bytes = [UInt8](data.prefix(12))
    if bytes.starts(with: [0x89, 0x50, 0x4E, 0x47]) { return "image/png" }
    if bytes.starts(with: [0xFF, 0xD8, 0xFF]) { return "image/jpeg" }
    if bytes.starts(with: [0x47, 0x49, 0x46, 0x38]) { return "image/gif" }
    if bytes.count >= 12, bytes.starts(with: [0x52, 0x49, 0x46, 0x46]), Array(bytes[8..<12]) == [0x57, 0x45, 0x42, 0x50] { return "image/webp" }
    return nil
  }

  /// JPEG at 0.85, stepping the long edge down until it fits 10 MB.
  private static func jpeg(_ image: UIImage) -> Data? {
    var candidate = image
    for _ in 0..<4 {
      guard let data = candidate.jpegData(compressionQuality: 0.85) else { return nil }
      if data.count <= UploadLimits.imageLimit { return data }
      let scale = (Double(UploadLimits.imageLimit) / Double(data.count)).squareRoot() * 0.9
      let size = CGSize(width: candidate.size.width * scale, height: candidate.size.height * scale)
      let format = UIGraphicsImageRendererFormat.default()
      format.scale = 1
      candidate = UIGraphicsImageRenderer(size: size, format: format).image { _ in candidate.draw(in: CGRect(origin: .zero, size: size)) }
    }
    return nil
  }

  private static func renamed(_ name: String, mime: String) -> String {
    let ext = UTType(mimeType: mime)?.preferredFilenameExtension ?? "jpg"
    let base = (name as NSString).deletingPathExtension
    return "\(base.isEmpty ? "Image" : base).\(ext)"
  }
}
