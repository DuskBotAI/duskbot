import DuskKit
import PhotosUI
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// What a picker hands back before it is normalized.
enum PickedAttachment {
  case photo(PhotosPickerItem)
  case camera(UIImage)
  case file(URL)
  case pasted(NSItemProvider)
}

/// The composer's +: an "Add" menu for the photo library, the camera and files. Picks go to `onPick`.
struct AttachmentPicker: View {
  /// How many more images this message can carry.
  var imageRoom: Int
  var onPick: ([PickedAttachment]) -> Void

  @State private var showsPhotos = false
  @State private var showsCamera = false
  @State private var showsFiles = false
  @State private var photoSelection: [PhotosPickerItem] = []

  private var cameraAvailable: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }

  var body: some View {
    Menu {
      Section("Add") {
        Button("Photo library", systemImage: "photo.on.rectangle") { showsPhotos = true }
          .disabled(imageRoom == 0)
        Button("Take photo", systemImage: "camera") { showsCamera = true }
          .disabled(!cameraAvailable || imageRoom == 0)
        Button("Files", systemImage: "paperclip") { showsFiles = true }
      }
    } label: {
      Image(systemName: "plus")
        .font(.system(size: 20, weight: .regular))
        .foregroundStyle(DuskColor.inkSecondary)
        .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
        .contentShape(Circle().inset(by: -(ComposerMetric.hitArea - ComposerMetric.disc) / 2))
    }
    .buttonStyle(ComposerPressStyle())
    .accessibilityLabel("Add")
    .photosPicker(isPresented: $showsPhotos, selection: $photoSelection, maxSelectionCount: max(1, imageRoom),
                  selectionBehavior: .ordered, matching: .images, preferredItemEncoding: .compatible)
    .onChange(of: photoSelection) { _, items in
      guard !items.isEmpty else { return }
      photoSelection = []
      onPick(items.map(PickedAttachment.photo))
    }
    .fullScreenCover(isPresented: $showsCamera) {
      CameraPicker { image in
        showsCamera = false
        if let image { onPick([.camera(image)]) }
      }
      .ignoresSafeArea()
    }
    .fileImporter(isPresented: $showsFiles, allowedContentTypes: [.item], allowsMultipleSelection: true) { result in
      if case .success(let urls) = result, !urls.isEmpty { onPick(urls.map(PickedAttachment.file)) }
    }
  }
}

/// The system camera, for "Take photo".
struct CameraPicker: UIViewControllerRepresentable {
  var onFinish: (UIImage?) -> Void

  func makeCoordinator() -> Coordinator { Coordinator(onFinish: onFinish) }

  func makeUIViewController(context: Context) -> UIImagePickerController {
    let picker = UIImagePickerController()
    picker.sourceType = .camera
    picker.cameraCaptureMode = .photo
    picker.delegate = context.coordinator
    return picker
  }

  func updateUIViewController(_ controller: UIImagePickerController, context: Context) {
    context.coordinator.onFinish = onFinish
  }

  final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    var onFinish: (UIImage?) -> Void

    init(onFinish: @escaping (UIImage?) -> Void) {
      self.onFinish = onFinish
    }

    func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
      onFinish(info[.originalImage] as? UIImage)
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
      onFinish(nil)
    }
  }
}

/// Reads picks into composer attachments: each shows as a tile at once, then fills in and starts uploading.
enum AttachmentIntake {
  static func accept(_ picks: [PickedAttachment], into model: ComposerModel, upload: @escaping (ComposerAttachment) -> Void) {
    var imageRoom = UploadLimits.maxImages - model.imageCount
    for pick in picks {
      switch pick {
      case .photo(let item):
        guard imageRoom > 0 else { continue }
        imageRoom -= 1
        let attachment = ComposerAttachment(name: "Image", symbol: "photo")
        model.add(attachment)
        Task {
          guard let data = try? await item.loadTransferable(type: Data.self) else { return attachment.refuse() }
          finish(attachment, await AttachmentNormalizer.image(data, id: attachment.id, name: "Image"), upload: upload)
        }
      case .camera(let image):
        guard imageRoom > 0 else { continue }
        imageRoom -= 1
        let attachment = ComposerAttachment(name: "Photo.jpg", symbol: "photo")
        model.add(attachment)
        Task { finish(attachment, await AttachmentNormalizer.photo(image, id: attachment.id), upload: upload) }
      case .pasted(let provider):
        guard imageRoom > 0 else { continue }
        imageRoom -= 1
        let attachment = ComposerAttachment(name: provider.suggestedName ?? "Pasted image", symbol: "photo")
        model.add(attachment)
        Task {
          guard let data = await loadImageData(provider) else { return attachment.refuse() }
          finish(attachment, await AttachmentNormalizer.image(data, id: attachment.id, name: attachment.name), upload: upload)
        }
      case .file(let url):
        let type = UTType(filenameExtension: url.pathExtension)
        let attachment = ComposerAttachment(name: url.lastPathComponent, symbol: symbol(for: type))
        model.add(attachment)
        Task {
          guard let data = await readFile(url) else { return attachment.refuse() }
          finish(attachment, await AttachmentNormalizer.file(data, id: attachment.id, name: url.lastPathComponent, type: type), upload: upload)
        }
      }
    }
  }

  private static func finish(_ attachment: ComposerAttachment, _ prepared: AttachmentNormalizer.Prepared, upload: (ComposerAttachment) -> Void) {
    guard let payload = prepared.payload else {
      attachment.prepared(OutgoingAttachment(id: attachment.id, data: Data(), mime: "", name: attachment.name), thumbnail: prepared.thumbnail)
      return attachment.refuse()
    }
    attachment.prepared(payload, thumbnail: prepared.thumbnail)
    upload(attachment)
  }

  @concurrent private static func readFile(_ url: URL) async -> Data? {
    let scoped = url.startAccessingSecurityScopedResource()
    defer { if scoped { url.stopAccessingSecurityScopedResource() } }
    return try? Data(contentsOf: url, options: .mappedIfSafe)
  }

  private static func loadImageData(_ provider: NSItemProvider) async -> Data? {
    let preferred = [UTType.png, .jpeg, .gif, .webP, .heic, .image].first { provider.hasItemConformingToTypeIdentifier($0.identifier) } ?? .image
    return await withCheckedContinuation { continuation in
      _ = provider.loadDataRepresentation(for: preferred) { data, _ in
        continuation.resume(returning: data)
      }
    }
  }

  private static func symbol(for type: UTType?) -> String {
    guard let type else { return "doc" }
    if type.conforms(to: .image) { return "photo" }
    if type.conforms(to: .pdf) { return "doc.richtext" }
    if type.conforms(to: .audio) { return "waveform" }
    if type.conforms(to: .movie) { return "film" }
    if type.conforms(to: .archive) { return "doc.zipper" }
    if type.conforms(to: .sourceCode) || type.conforms(to: .json) { return "chevron.left.forwardslash.chevron.right" }
    if type.conforms(to: .text) { return "doc.text" }
    return "doc"
  }
}
