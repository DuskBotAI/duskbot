import DuskKit
import Photos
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
  case library(PHAsset)
}

/// Where the attach panel can send a pick.
enum AttachTarget: Hashable {
  case photo(String)
  case library
  case camera
  case files
}

/// The attach panel over the composer: open or shut, and what the finger is over while it slides from +.
@MainActor
@Observable
final class AttachPanelModel {
  private(set) var isOpen = false
  /// The finger came from a hold on + and is still down: lifting it on a target picks that target.
  private(set) var scrubbing = false
  private(set) var hovered: AttachTarget?
  @ObservationIgnored var frames: [AttachTarget: CGRect] = [:]
  /// What a tap on a target does; the composer sets it.
  @ObservationIgnored var onPick: ((AttachTarget) -> Void)?

  /// A tap that landed on the panel: the panel floats above the composer's bar, outside the bar's own bounds, so the
  /// transcript's catcher under it gets the touch and hands it here. True when it hit a target.
  func tap(at point: CGPoint) -> Bool {
    guard let target = frames.first(where: { $0.value.contains(point) })?.key, let onPick else { return false }
    onPick(target)
    return true
  }

  func open(scrubbing: Bool) {
    self.scrubbing = scrubbing
    hovered = nil
    isOpen = true
  }

  func close() {
    isOpen = false
    scrubbing = false
    hovered = nil
  }

  /// Follows the finger; a selection tick each time it lands on a new target.
  func track(_ point: CGPoint) {
    let next = frames.first { $0.value.insetBy(dx: -4, dy: -4).contains(point) }?.key
    guard next != hovered else { return }
    hovered = next
    if next != nil { Haptics.play(.selection) }
  }

  /// The finger lifted after a slide from +: the target under it, if any. The panel stays open when there is none.
  func release() -> AttachTarget? {
    defer {
      scrubbing = false
      hovered = nil
    }
    return hovered
  }
}

/// The composer's +. A tap opens the attach panel; holding it opens the panel under the finger, and sliding onto a
/// recent photo and lifting attaches that photo in one move. While dictating it turns a quarter of a half turn into
/// the x that discards what was heard.
struct AddKey: View {
  let dictating: Bool
  let panel: AttachPanelModel
  let onDiscard: () -> Void
  let onPick: (AttachTarget) -> Void
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var pressed = false
  @State private var holdTask: Task<Void, Never>?

  var body: some View {
    Image(systemName: "plus")
      .font(.system(size: 20, weight: .regular))
      .rotationEffect(.degrees(dictating && !reduceMotion ? 45 : 0))
      .foregroundStyle(dictating ? DuskColor.inkTertiary : DuskColor.ink)
      .opacity(reduceMotion && dictating ? 0.8 : 1)
      .frame(width: ComposerMetric.disc, height: ComposerMetric.disc)
      .scaleEffect(pressed && !reduceMotion ? 0.9 : 1)
      .animation(pressed ? ComposerMotion.pressIn : ComposerMotion.pressOut, value: pressed)
      .animation(reduceMotion ? ComposerMotion.reduced : ComposerMotion.morph, value: dictating)
      .contentShape(Circle().inset(by: -(ComposerMetric.hitArea - ComposerMetric.disc) / 2))
      .gesture(PressTracker(onPhase: handle))
      .accessibilityElement()
      .accessibilityAddTraits(.isButton)
      .accessibilityLabel(dictating ? "Discard dictation" : "Add")
      .accessibilityAction {
        if dictating { onDiscard() } else if panel.isOpen { panel.close() } else { panel.open(scrubbing: false) }
      }
  }

  private func handle(_ phase: PressTracker.Phase) {
    switch phase {
    case .began:
      pressed = true
      guard !dictating else { return }
      Haptics.prepare(.selection, .light)
      holdTask = Task {
        try? await Task.sleep(for: .milliseconds(ComposerMotion.holdMs))
        guard !Task.isCancelled else { return }
        Haptics.play(.light)
        withAnimation(reduceMotion ? ComposerMotion.reduced : ComposerMotion.panelOpen) { panel.open(scrubbing: true) }
      }
    case .moved(let point):
      if panel.scrubbing { panel.track(point) }
    case .ended:
      pressed = false
      holdTask?.cancel()
      if dictating {
        onDiscard()
      } else if panel.scrubbing {
        if let target = panel.release() { onPick(target) }
      } else {
        withAnimation(reduceMotion ? ComposerMotion.reduced : panel.isOpen ? ComposerMotion.panelClose : ComposerMotion.panelOpen) {
          if panel.isOpen { panel.close() } else { panel.open(scrubbing: false) }
        }
      }
    case .cancelled:
      pressed = false
      holdTask?.cancel()
      if panel.scrubbing { _ = panel.release() }
    }
  }
}

/// One finger's press on a control, from touch down: where it moves in window space and how it ends.
struct PressTracker: UIGestureRecognizerRepresentable {
  enum Phase { case began(CGPoint), moved(CGPoint), ended, cancelled }
  let onPhase: (Phase) -> Void

  func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer {
    let press = UILongPressGestureRecognizer()
    press.minimumPressDuration = 0
    press.allowableMovement = .greatestFiniteMagnitude
    press.cancelsTouchesInView = false
    return press
  }

  func handleUIGestureRecognizerAction(_ recognizer: UILongPressGestureRecognizer, context: Context) {
    switch recognizer.state {
    case .began: onPhase(.began(recognizer.location(in: recognizer.view?.window)))
    case .changed: onPhase(.moved(recognizer.location(in: recognizer.view?.window)))
    case .ended: onPhase(.ended)
    case .cancelled, .failed: onPhase(.cancelled)
    default: break
    }
  }
}

/// The attach panel: the newest photos as large tiles, then the library, the camera and files. It grows out of the
/// composer's glass; a hovered tile lifts a little under the sliding finger.
struct AttachPanel: View {
  let panel: AttachPanelModel
  let imageRoom: Int
  let pick: (AttachTarget) -> Void
  @Environment(\.displayScale) private var displayScale
  private let photos = RecentPhotos.shared

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      if photos.canShow, !photos.assets.isEmpty {
        PhotoStrip(panel: panel, photos: photos, enabled: imageRoom > 0, pick: pick)
          .padding(.bottom, 4)
      }
      row(.library, "Photo library", "photo.on.rectangle", enabled: imageRoom > 0)
      row(.camera, "Take photo", "camera", enabled: imageRoom > 0 && UIImagePickerController.isSourceTypeAvailable(.camera))
      row(.files, "Files", "paperclip", enabled: true)
    }
    .padding(ComposerMetric.inset)
    .task { await photos.load(thumbnailSide: 80, scale: displayScale) }
  }

  private func row(_ target: AttachTarget, _ title: String, _ symbol: String, enabled: Bool) -> some View {
    let hovered = panel.hovered == target
    return Button {
      pick(target)
    } label: {
      HStack(spacing: 12) {
        Image(systemName: symbol)
          .font(.system(size: 17, weight: .regular))
          .frame(width: 24)
        Text(title)
          .font(DuskFont.bubble)
        Spacer(minLength: 0)
      }
      .foregroundStyle(DuskColor.ink)
      .padding(.horizontal, 12)
      .frame(height: DuskMetric.touch)
      .background(DuskColor.ink.opacity(hovered ? 0.08 : 0), in: .rect(cornerRadius: ComposerMetric.innerRadius, style: .continuous))
      .contentShape(.rect(cornerRadius: ComposerMetric.innerRadius))
      .animation(ComposerMotion.fade, value: hovered)
    }
    .buttonStyle(AttachRowPress())
    .disabled(!enabled)
    .opacity(enabled ? 1 : 0.4)
    .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { panel.frames[target] = $0 }
  }
}

/// Up to four of the newest photos, square, corners following the panel's.
private struct PhotoStrip: View {
  let panel: AttachPanelModel
  let photos: RecentPhotos
  let enabled: Bool
  let pick: (AttachTarget) -> Void
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    HStack(spacing: 6) {
      ForEach(0..<RecentPhotos.count, id: \.self) { index in
        if index < photos.assets.count {
          let asset = photos.assets[index]
          let target = AttachTarget.photo(asset.localIdentifier)
          let hovered = panel.hovered == target
          Color.clear
            .aspectRatio(1, contentMode: .fit)
            .overlay {
              if let image = photos.thumbnails[asset.localIdentifier] {
                Image(uiImage: image).resizable().scaledToFill().transition(.opacity)
              } else {
                DuskColor.ink.opacity(0.06)
              }
            }
            .clipShape(.rect(cornerRadius: ComposerMetric.innerRadius, style: .continuous))
            .scaleEffect(hovered && !reduceMotion ? 1.06 : 1)
            .zIndex(hovered ? 1 : 0)
            .animation(.interpolatingSpring(mass: 0.8, stiffness: 380, damping: 34), value: hovered)
            .contentShape(.rect)
            .onTapGesture { if enabled { pick(target) } }
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { panel.frames[target] = $0 }
            .accessibilityElement()
            .accessibilityAddTraits(.isButton)
            .accessibilityLabel("Recent photo \(index + 1)")
        } else {
          Color.clear.aspectRatio(1, contentMode: .fit)
        }
      }
    }
    .opacity(enabled ? 1 : 0.4)
    .animation(ComposerMotion.fade, value: photos.thumbnails.count)
  }
}

private struct AttachRowPress: ButtonStyle {
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
      .animation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.16), value: configuration.isPressed)
  }
}

/// The library picker, the camera and the file importer the panel's rows open.
struct AttachSources: ViewModifier {
  @Binding var showsPhotos: Bool
  @Binding var showsCamera: Bool
  @Binding var showsFiles: Bool
  var imageRoom: Int
  var onPick: ([PickedAttachment]) -> Void
  @State private var photoSelection: [PhotosPickerItem] = []

  func body(content: Content) -> some View {
    content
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
      case .library(let asset):
        guard imageRoom > 0 else { continue }
        imageRoom -= 1
        let attachment = ComposerAttachment(name: "Image", symbol: "photo")
        model.add(attachment)
        Task {
          guard let data = await RecentPhotos.data(for: asset) else { return attachment.refuse() }
          finish(attachment, await AttachmentNormalizer.image(data, id: attachment.id, name: "Image"), upload: upload)
        }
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
