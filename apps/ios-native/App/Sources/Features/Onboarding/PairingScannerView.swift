import AVFoundation
import SwiftUI
import UIKit
import VisionKit

/// The QR scanner (design-spec 2.5): the system VisionKit scanner full screen, glass chrome on top (close,
/// flashlight), the title, hint and the two ways out at the bottom, and a veil with "Linking" while a read code links.
struct PairingScannerView: View {
  var flow = FirstRunFlow.shared
  @Environment(\.dismiss) private var dismiss
  @State private var torch = false
  @State private var seen = false
  @State private var shown = false

  var body: some View {
    ZStack {
      Color.black.ignoresSafeArea()
      if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
        QRScanner { code in
          guard !seen else { return }
          seen = true
          Task {
            await flow.scanned(code)
            seen = false
          }
        }
        .ignoresSafeArea()
      } else {
        Text("No camera here. Enter the code or paste the link instead.")
          .font(FirstRunType.body)
          .foregroundStyle(.white.opacity(0.75))
          .multilineTextAlignment(.center)
          .padding(40)
      }
      if flow.linking {
        Color(red: 10 / 255, green: 12 / 255, blue: 20 / 255).opacity(0.55).ignoresSafeArea()
        HStack(spacing: 10) {
          WorkingDots()
          Text("Linking")
        }
        .font(FirstRunType.button)
        .foregroundStyle(.white)
        .transition(.opacity)
      }
    }
    .animation(.easeOut(duration: 0.22), value: flow.linking)
    .safeAreaInset(edge: .top, spacing: 0) {
      HStack {
        Button { dismiss() } label: {
          Image(systemName: "xmark").font(.system(size: 17, weight: .semibold)).frame(width: 30, height: 30)
        }
        .accessibilityLabel("Close")
        Spacer()
        Button { toggleTorch() } label: {
          Image(systemName: torch ? "flashlight.on.fill" : "flashlight.off.fill").font(.system(size: 17, weight: .semibold)).frame(width: 30, height: 30)
        }
        .accessibilityLabel("Flashlight")
        .accessibilityValue(torch ? "On" : "Off")
      }
      .buttonStyle(.glass)
      .buttonBorderShape(.circle)
      .foregroundStyle(.white)
      .padding(.horizontal, 16)
      .frame(height: 60)
    }
    .safeAreaInset(edge: .bottom, spacing: 0) {
      VStack(spacing: 8) {
        Text("Scan the code on your computer")
          .font(DuskFont.geist(19, .semibold, relativeTo: .title3))
        Text("On your computer, open Settings › Phone and choose Scan a QR code.")
          .font(DuskFont.geist(15, relativeTo: .subheadline))
          .lineSpacing(9)
          .foregroundStyle(.white.opacity(0.65))
          .multilineTextAlignment(.center)
        HStack(spacing: 8) {
          Button("Enter a code") { leave(to: .code) }
          Button("Paste a link") { leave(to: .paste) }
        }
        .buttonStyle(.glass)
        .controlSize(.large)
        .padding(.top, 12)
      }
      .foregroundStyle(.white)
      .padding(.horizontal, 28)
      .padding(.bottom, 20)
      .opacity(shown ? 1 : 0)
      .offset(y: shown ? 0 : 8)
    }
    .preferredColorScheme(.dark)
    .onAppear {
      withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.22).delay(0.08)) { shown = true }
    }
    .onDisappear { if torch { setTorch(false) } }
  }

  private func leave(to step: FirstRunFlow.Step) {
    dismiss()
    if flow.step != step { flow.push(step) }
  }

  private func toggleTorch() {
    FirstRunHaptics.play(.selection)
    torch.toggle()
    setTorch(torch)
  }

  private func setTorch(_ on: Bool) {
    guard let device = AVCaptureDevice.default(for: .video), device.hasTorch, (try? device.lockForConfiguration()) != nil else { return }
    device.torchMode = on ? .on : .off
    device.unlockForConfiguration()
  }
}

/// VisionKit's data scanner set to QR codes only; reports the first payload it recognises.
private struct QRScanner: UIViewControllerRepresentable {
  let onCode: (String) -> Void

  func makeUIViewController(context: Context) -> DataScannerViewController {
    let scanner = DataScannerViewController(
      recognizedDataTypes: [.barcode(symbologies: [.qr])],
      qualityLevel: .balanced,
      recognizesMultipleItems: false,
      isHighFrameRateTrackingEnabled: false,
      isHighlightingEnabled: true
    )
    scanner.delegate = context.coordinator
    try? scanner.startScanning()
    return scanner
  }

  func updateUIViewController(_ scanner: DataScannerViewController, context: Context) {}

  static func dismantleUIViewController(_ scanner: DataScannerViewController, coordinator: Coordinator) {
    scanner.stopScanning()
  }

  func makeCoordinator() -> Coordinator { Coordinator(onCode: onCode) }

  final class Coordinator: NSObject, DataScannerViewControllerDelegate {
    let onCode: (String) -> Void
    init(onCode: @escaping (String) -> Void) { self.onCode = onCode }

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
      for item in addedItems {
        if case .barcode(let barcode) = item, let payload = barcode.payloadStringValue {
          onCode(payload)
          return
        }
      }
    }
  }
}
