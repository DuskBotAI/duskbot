import DuskKit
import Foundation
import UIKit
import UniformTypeIdentifiers

/// The bytes of one attachment, ready to post.
nonisolated struct UploadPayload: Sendable, Hashable {
  static let imageMimes: Set<String> = ["image/png", "image/jpeg", "image/gif", "image/webp"]
  static let imageLimit = 10 * 1024 * 1024
  static let fileLimit = 25 * 1024 * 1024
  /// Images per message (protocol.md 2.6).
  static let maxImages = 10

  var id: String
  var data: Data
  var mime: String
  var name: String

  /// Posted to `/api/attachments` when the place takes it as an image, else to `/api/files`.
  var isImage: Bool { Self.imageMimes.contains(mime) && data.count <= Self.imageLimit }
}

/// Posts attachments the way `APIClient` does (raw bytes, idempotent per upload id, two retries on a transient answer),
/// with byte progress, which `APIClient.uploadImage` does not report.
nonisolated enum AttachmentUploader {
  struct Uploaded: Sendable {
    var path: String
    var name: String
  }

  struct Failure: Error {
    var status: Int?
    var transient: Bool
  }

  private struct ImageAnswer: Decodable { var path: String }
  private struct FileAnswer: Decodable { var path: String; var name: String }

  static func upload(_ payload: UploadPayload, client: APIClient, progress: @escaping @Sendable (Double) -> Void) async throws -> Uploaded {
    // a host under the reserved .invalid name is a relay route: only APIClient can carry it, without byte progress
    if client.baseURL.host()?.hasSuffix(".invalid") == true {
      if payload.isImage {
        let image = try await client.uploadImage(payload.data, mime: payload.mime, uploadId: payload.id)
        return Uploaded(path: image.path, name: payload.name)
      }
      let file = try await client.uploadFile(payload.data, name: payload.name, mime: payload.mime, uploadId: payload.id)
      return Uploaded(path: file.path, name: file.name)
    }
    let request = payload.isImage
      ? APIRequest("POST", "/api/attachments", query: [URLQueryItem(name: "uploadId", value: payload.id)], contentType: payload.mime, timeout: 120)
      : APIRequest("POST", "/api/files", query: [URLQueryItem(name: "name", value: payload.name), URLQueryItem(name: "uploadId", value: payload.id)], contentType: payload.mime, timeout: 300)
    let urlRequest = try client.urlRequest(request)
    var attempt = 0
    while true {
      do {
        return try await post(urlRequest, payload: payload, progress: progress)
      } catch let failure as Failure where failure.transient && attempt < 2 {
        attempt += 1
        try await Task.sleep(for: .milliseconds(500 * attempt))
      }
    }
  }

  private static func post(_ request: URLRequest, payload: UploadPayload, progress: @escaping @Sendable (Double) -> Void) async throws -> Uploaded {
    let data: Data, response: URLResponse
    do {
      (data, response) = try await URLSession.dusk.upload(for: request, from: payload.data, delegate: UploadDelegate(progress: progress))
    } catch let error as URLError {
      if error.code == .cancelled { throw CancellationError() }
      throw Failure(status: nil, transient: [.timedOut, .networkConnectionLost, .cannotConnectToHost, .notConnectedToInternet].contains(error.code))
    }
    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard (200..<300).contains(status) else {
      throw Failure(status: status, transient: [408, 425, 429].contains(status) || status >= 500)
    }
    progress(1)
    if payload.isImage {
      let answer = try JSONDecoder().decode(ImageAnswer.self, from: data)
      return Uploaded(path: answer.path, name: payload.name)
    }
    let answer = try JSONDecoder().decode(FileAnswer.self, from: data)
    return Uploaded(path: answer.path, name: answer.name)
  }
}

/// Reports bytes sent and refuses every redirect: a redirect must never carry the bearer to another origin.
private nonisolated final class UploadDelegate: NSObject, URLSessionTaskDelegate, Sendable {
  let progress: @Sendable (Double) -> Void

  init(progress: @escaping @Sendable (Double) -> Void) {
    self.progress = progress
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
    guard totalBytesExpectedToSend > 0 else { return }
    // the answer still has to come back: the ring stops short of full until it does
    progress(min(0.96, Double(totalBytesSent) / Double(totalBytesExpectedToSend)))
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
    completionHandler(nil)
  }
}

/// Turns picked, pasted and shot pictures into bytes the place takes: png, jpeg, gif or webp, at most 10 MB.
nonisolated enum AttachmentNormalizer {
  struct Prepared: Sendable {
    var payload: UploadPayload?
    var thumbnail: UIImage?
  }

  @concurrent static func image(_ data: Data, id: String, name: String) async -> Prepared {
    let thumbnail = await thumbnail(of: data)
    if let mime = imageMime(of: data), data.count <= UploadPayload.imageLimit {
      return Prepared(payload: UploadPayload(id: id, data: data, mime: mime, name: renamed(name, mime: mime)), thumbnail: thumbnail)
    }
    guard let image = UIImage(data: data), let jpeg = jpeg(image) else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: UploadPayload(id: id, data: jpeg, mime: "image/jpeg", name: renamed(name, mime: "image/jpeg")), thumbnail: thumbnail)
  }

  @concurrent static func photo(_ image: UIImage, id: String) async -> Prepared {
    let thumbnail = await image.byPreparingThumbnail(ofSize: thumbnailSize)
    guard let jpeg = jpeg(image) else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: UploadPayload(id: id, data: jpeg, mime: "image/jpeg", name: "Photo.jpg"), thumbnail: thumbnail)
  }

  @concurrent static func file(_ data: Data, id: String, name: String, type: UTType?) async -> Prepared {
    let mime = type?.preferredMIMEType ?? "application/octet-stream"
    let isPicture = type?.conforms(to: .image) ?? false
    if isPicture, imageMime(of: data) != nil, data.count <= UploadPayload.imageLimit {
      return await image(data, id: id, name: name)
    }
    let thumbnail = isPicture ? await thumbnail(of: data) : nil
    guard data.count <= UploadPayload.fileLimit else { return Prepared(payload: nil, thumbnail: thumbnail) }
    return Prepared(payload: UploadPayload(id: id, data: data, mime: mime, name: name), thumbnail: thumbnail)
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
      if data.count <= UploadPayload.imageLimit { return data }
      let scale = (Double(UploadPayload.imageLimit) / Double(data.count)).squareRoot() * 0.9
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
