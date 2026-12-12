import Observation
import Photos
import UIKit

/// The newest few photos in the library, for the attach panel. Asks for access the first time the panel opens; with
/// limited access it shows the photos the person shared with dusk bot, and follows changes to that selection.
@MainActor
@Observable
final class RecentPhotos {
  static let shared = RecentPhotos()
  static let count = 4

  private(set) var status: PHAuthorizationStatus = PHPhotoLibrary.authorizationStatus(for: .readWrite)
  private(set) var assets: [PHAsset] = []
  private(set) var thumbnails: [String: UIImage] = [:]

  @ObservationIgnored private let images = PHCachingImageManager()
  @ObservationIgnored private var watcher: LibraryWatcher?

  var canShow: Bool { status == .authorized || status == .limited }

  /// Loads the newest photos, asking for access first when nobody has answered yet.
  func load(thumbnailSide: CGFloat, scale: CGFloat) async {
    if status == .notDetermined {
      status = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
    }
    guard canShow else { return }
    if watcher == nil {
      let watcher = LibraryWatcher { [weak self] in
        Task { await self?.refresh(thumbnailSide: thumbnailSide, scale: scale) }
      }
      PHPhotoLibrary.shared().register(watcher)
      self.watcher = watcher
    }
    await refresh(thumbnailSide: thumbnailSide, scale: scale)
  }

  private func refresh(thumbnailSide: CGFloat, scale: CGFloat) async {
    status = PHPhotoLibrary.authorizationStatus(for: .readWrite)
    let options = PHFetchOptions()
    options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
    options.fetchLimit = Self.count
    let result = PHAsset.fetchAssets(with: .image, options: options)
    var found: [PHAsset] = []
    result.enumerateObjects { asset, _, _ in found.append(asset) }
    assets = found
    let side = thumbnailSide * scale
    let request = PHImageRequestOptions()
    request.deliveryMode = .opportunistic
    request.resizeMode = .fast
    request.isNetworkAccessAllowed = true
    for asset in found where thumbnails[asset.localIdentifier] == nil {
      let id = asset.localIdentifier
      images.requestImage(for: asset, targetSize: CGSize(width: side, height: side), contentMode: .aspectFill, options: request) { image, _ in
        guard let image else { return }
        Task { @MainActor in RecentPhotos.shared.thumbnails[id] = image }
      }
    }
  }

  /// The full photo's bytes, for upload.
  nonisolated static func data(for asset: PHAsset) async -> Data? {
    let options = PHImageRequestOptions()
    options.isNetworkAccessAllowed = true
    options.version = .current
    options.deliveryMode = .highQualityFormat
    return await withCheckedContinuation { continuation in
      PHImageManager.default().requestImageDataAndOrientation(for: asset, options: options) { data, _, _, _ in
        continuation.resume(returning: data)
      }
    }
  }
}

/// Hears the library (or the limited selection) change.
private final class LibraryWatcher: NSObject, PHPhotoLibraryChangeObserver {
  let changed: @Sendable () -> Void

  init(changed: @escaping @Sendable () -> Void) {
    self.changed = changed
  }

  nonisolated func photoLibraryDidChange(_ changeInstance: PHChange) {
    changed()
  }
}
