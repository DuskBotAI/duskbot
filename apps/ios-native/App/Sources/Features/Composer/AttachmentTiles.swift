import SwiftUI

/// The row of attachment tiles above the field: 56 tiles, radius 12, 8 apart, scrolling sideways past the pill.
struct AttachmentTiles: View {
  var attachments: [ComposerAttachment]
  var onRemove: (ComposerAttachment) -> Void
  var onRetry: (ComposerAttachment) -> Void
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    ScrollView(.horizontal) {
      HStack(spacing: ComposerMetric.tileGap) {
        ForEach(attachments) { attachment in
          AttachmentTile(attachment: attachment, onRemove: { onRemove(attachment) }, onRetry: { onRetry(attachment) })
            .transition(reduceMotion ? .opacity : .asymmetric(
              insertion: .opacity.combined(with: .offset(y: 8)),
              removal: .opacity.combined(with: .scale(scale: 0.96))))
        }
      }
      // room for each remove disc that sits over its tile's corner
      .padding(.top, 6)
      .padding(.trailing, 6)
    }
    .scrollIndicators(.hidden)
    .accessibilityElement(children: .contain)
    .accessibilityLabel(attachments.count == 1 ? "1 attachment" : "\(attachments.count) attachments")
  }
}

private struct AttachmentTile: View {
  var attachment: ComposerAttachment
  var onRemove: () -> Void
  var onRetry: () -> Void

  private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: ComposerMetric.tileRadius, style: .continuous) }

  var body: some View {
    ZStack {
      face
      state
    }
    .frame(width: ComposerMetric.tile, height: ComposerMetric.tile)
    .clipShape(shape)
    .overlay(shape.strokeBorder(DuskColor.ink.opacity(0.12), lineWidth: 0.5))
    .overlay(alignment: .topTrailing) { removeButton }
    .accessibilityElement(children: .contain)
    .accessibilityLabel(attachment.name)
    .accessibilityValue(accessibilityState)
  }

  @ViewBuilder private var face: some View {
    if let thumbnail = attachment.thumbnail {
      Image(uiImage: thumbnail)
        .resizable()
        .scaledToFill()
        .frame(width: ComposerMetric.tile, height: ComposerMetric.tile)
    } else {
      ZStack {
        DuskColor.ink.opacity(0.05)
        VStack(spacing: 3) {
          Image(systemName: attachment.symbol)
            .font(.system(size: 18, weight: .regular))
            .foregroundStyle(DuskColor.inkSecondary)
          Text(fileExtension)
            .font(DuskFont.geist(10, .medium, relativeTo: .caption2))
            .foregroundStyle(DuskColor.inkTertiary)
            .lineLimit(1)
            .padding(.horizontal, 4)
        }
      }
    }
  }

  @ViewBuilder private var state: some View {
    switch attachment.phase {
    case .preparing, .uploading:
      ZStack {
        if attachment.thumbnail != nil { Color.black.opacity(0.28) }
        UploadRing(fraction: fraction, onPicture: attachment.thumbnail != nil)
      }
      .transition(.opacity.animation(ComposerMotion.fade))
    case .failed(let canRetry):
      ZStack {
        Color.black.opacity(attachment.thumbnail != nil ? 0.36 : 0)
        if canRetry {
          Button(action: onRetry) {
            Image(systemName: "arrow.clockwise")
              .font(.system(size: 13, weight: .semibold))
              .foregroundStyle(DuskColor.app)
              .frame(width: ComposerMetric.retryDisc, height: ComposerMetric.retryDisc)
              .background(DuskColor.ink, in: Circle())
              .contentShape(Circle().inset(by: -8))
          }
          .buttonStyle(ComposerPressStyle())
          .accessibilityLabel("Retry \(attachment.name)")
        } else {
          Image(systemName: "exclamationmark")
            .font(.system(size: 14, weight: .bold))
            .foregroundStyle(DuskColor.danger)
            .accessibilityHidden(true)
        }
      }
      .transition(.opacity.animation(ComposerMotion.fade))
    case .uploaded:
      EmptyView()
    }
  }

  private var removeButton: some View {
    Button(action: onRemove) {
      Image(systemName: "xmark")
        .font(.system(size: 9, weight: .bold))
        .foregroundStyle(DuskColor.app)
        .frame(width: ComposerMetric.removeDisc, height: ComposerMetric.removeDisc)
        .background(DuskColor.ink, in: Circle())
        .contentShape(Circle().inset(by: -12))
    }
    .buttonStyle(ComposerPressStyle())
    .offset(x: 6, y: -6)
    .accessibilityLabel("Remove \(attachment.name)")
  }

  private var fraction: Double {
    if case .uploading(let value) = attachment.phase { return value }
    return 0
  }

  private var fileExtension: String {
    let ext = (attachment.name as NSString).pathExtension
    return ext.isEmpty ? "File" : ext.uppercased()
  }

  private var accessibilityState: String {
    switch attachment.phase {
    case .preparing: "Preparing"
    case .uploading(let value): "Uploading, \(Int(value * 100)) percent"
    case .uploaded: "Ready"
    case .failed: "Upload failed"
    }
  }
}

/// Bytes sent so far, as a ring. Before the first byte it turns, so a slow start still reads as working.
private struct UploadRing: View {
  var fraction: Double
  var onPicture: Bool
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private var ink: Color { onPicture ? .white : DuskColor.ink }

  var body: some View {
    ZStack {
      Circle().stroke(ink.opacity(0.24), lineWidth: 2)
      if fraction > 0 {
        Circle()
          .trim(from: 0, to: fraction)
          .stroke(ink, style: StrokeStyle(lineWidth: 2, lineCap: .round))
          .rotationEffect(.degrees(-90))
          .animation(.linear(duration: 0.2), value: fraction)
      } else {
        TimelineView(.animation(paused: reduceMotion)) { context in
          Circle()
            .trim(from: 0, to: 0.22)
            .stroke(ink, style: StrokeStyle(lineWidth: 2, lineCap: .round))
            .rotationEffect(.degrees(context.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 0.9) / 0.9 * 360))
        }
      }
    }
    .frame(width: 20, height: 20)
    .accessibilityHidden(true)
  }
}
