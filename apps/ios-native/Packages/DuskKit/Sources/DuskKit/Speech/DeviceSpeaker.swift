import AVFAudio
import Foundation
import Observation

/// Reads a whole markdown reply aloud with the device's best voice, sentence by sentence, other audio ducked.
@MainActor
@Observable
public final class DeviceSpeaker {
  public private(set) var isSpeaking = false
  /// Called once when the reply has been said or was stopped.
  @ObservationIgnored public var onFinish: (() -> Void)?

  @ObservationIgnored private let synthesizer = AVSpeechSynthesizer()
  @ObservationIgnored private var listener: Listener?
  @ObservationIgnored private var last: AVSpeechUtterance?

  public init() {}

  public func speak(markdown: String) {
    stop()
    let sentences = SpokenText.sentences(of: markdown)
    guard !sentences.isEmpty else { return }
    let language = BestVoice.language(of: sentences.joined(separator: " "), hint: BestVoice.personLanguage)
    let listener = Listener { [weak self] utterance in
      guard let self, utterance === self.last else { return }
      self.finished()
    }
    self.listener = listener
    synthesizer.delegate = listener
    #if !os(macOS)
    BestVoice.activateReading()
    #endif
    isSpeaking = true
    for sentence in sentences {
      let utterance = BestVoice.utterance(sentence, language: language)
      last = utterance
      synthesizer.speak(utterance)
    }
  }

  public func stop() {
    guard isSpeaking else { return }
    last = nil
    synthesizer.stopSpeaking(at: .immediate)
    finished()
  }

  private func finished() {
    guard isSpeaking else { return }
    isSpeaking = false
    last = nil
    #if !os(macOS)
    BestVoice.deactivateReading()
    #endif
    onFinish?()
  }

  private final class Listener: NSObject, AVSpeechSynthesizerDelegate {
    let ended: @MainActor (AVSpeechUtterance) -> Void
    init(ended: @escaping @MainActor (AVSpeechUtterance) -> Void) { self.ended = ended }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
      nonisolated(unsafe) let utterance = utterance
      Task { @MainActor in ended(utterance) }
    }
  }
}
