import AVFAudio
import DuskKit
import Foundation

/// How the place turns the wrist's recording into words (protocol.md 2.14): its built-in hearing model, else the
/// person's own transcription key.
struct WatchHearing: Sendable {
  enum Failure: Error, Equatable {
    /// The place has no way to hear yet: type or dictate instead.
    case cannotHear
    case failed(DuskError)
  }

  let client: APIClient

  private struct LocalStatus: Decodable {
    struct Model: Decodable {
      var phase: String?
      var hear: Bool?
      var speak: Bool?
    }
    var available: Bool
    var model: Model?
  }

  func transcribe(_ wav: Data) async throws(Failure) -> String {
    let language = Locale.current.language.languageCode?.identifier ?? "en"
    if await localHears() {
      var request = APIRequest("POST", "/api/voice/local/transcribe", body: wav, contentType: "audio/wav", timeout: 30)
      request.timeout = 30
      if let text = try? await client.decode(Heard.self, request).text { return text }
    }
    var request = APIRequest("POST", "/api/tts/transcribe", query: [URLQueryItem(name: "language", value: language)], body: wav,
                             contentType: "audio/wav", timeout: 30)
    request.timeout = 30
    do throws(DuskError) {
      return try await client.decode(Heard.self, request).text
    } catch {
      if case .http(409, _, _) = error { throw .cannotHear }
      throw .failed(error)
    }
  }

  private struct Heard: Decodable { var text: String }

  private func localHears() async -> Bool {
    let status = try? await client.decode(LocalStatus.self, APIRequest("GET", "/api/voice/local", timeout: 5))
    return status?.available == true && status?.model?.hear == true
  }
}

/// Which voice says the bot's reply: the person's own chosen voice when the place has one ready, else the place's
/// built-in voice, else the best voice installed on the watch.
enum WatchVoiceSource: Sendable, Equatable {
  case chosen
  case builtIn
  case device

  static func best(_ client: APIClient?) async -> WatchVoiceSource {
    guard let client else { return .device }
    struct Ready: Decodable { var ready: Bool }
    if let ready = try? await client.decode(Ready.self, .json("POST", "/api/tts/prepare", ["text": .string("Hi")])), ready.ready {
      return .chosen
    }
    struct Status: Decodable {
      struct Model: Decodable { var speak: Bool? }
      var available: Bool
      var model: Model?
    }
    if let status = try? await client.decode(Status.self, APIRequest("GET", "/api/voice/local", timeout: 5)), status.available,
       status.model?.speak == true {
      return .builtIn
    }
    return .device
  }
}

/// Says a reply sentence by sentence as it streams in, and exposes a level for the dial.
@MainActor
@Observable
final class WatchSpeaker: NSObject {
  private(set) var speaking = false
  /// Plays at zero volume (simulator runs), so a test never makes a sound.
  @ObservationIgnored var silent = false
  @ObservationIgnored var source: WatchVoiceSource = .device
  @ObservationIgnored var client: APIClient?
  @ObservationIgnored var onFinished: (() -> Void)?

  @ObservationIgnored private let synthesizer = AVSpeechSynthesizer()
  @ObservationIgnored private var player: AVAudioPlayer?
  @ObservationIgnored private var queue: [String] = []
  @ObservationIgnored private var closed = true
  @ObservationIgnored private var running: Task<Void, Never>?
  @ObservationIgnored private var utteranceDone: CheckedContinuation<Void, Never>?
  @ObservationIgnored private var pulse: Float = 0
  @ObservationIgnored private var pulseAt: Date = .distantPast
  @ObservationIgnored private var language: String?

  override init() {
    super.init()
    synthesizer.delegate = self
  }

  /// 0 to 1 loudness of what plays now.
  var level: Float {
    if let player, player.isPlaying {
      player.updateMeters()
      return max(0, min(1, (player.averagePower(forChannel: 0) + 50) / 40))
    }
    guard synthesizer.isSpeaking else { return 0 }
    let age = Float(Date().timeIntervalSince(pulseAt))
    return pulse * max(0.25, exp(-age / 0.22))
  }

  /// A new reply starts; `language` is read from its first words when nil.
  func begin(language: String? = nil) {
    stop()
    closed = false
    self.language = language
  }

  func enqueue(_ sentence: String) {
    let text = sentence.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty else { return }
    if language == nil { language = BestVoice.language(of: text, hint: BestVoice.personLanguage) }
    queue.append(text)
    talkLog.info("say \(text, privacy: .public)")
    if !speaking { speaking = true }
    if running == nil { running = Task { await drain() } }
  }

  /// No more sentences for this reply.
  func close() {
    talkLog.info("speaker close running=\(self.running != nil)")
    closed = true
    if running == nil { finish() }
  }

  func stop() {
    queue = []
    running?.cancel()
    running = nil
    player?.stop()
    player = nil
    synthesizer.stopSpeaking(at: .immediate)
    utteranceDone?.resume()
    utteranceDone = nil
    closed = true
    if speaking { speaking = false }
  }

  private func drain() async {
    _ = await WatchAudio.open()
    while !Task.isCancelled, !queue.isEmpty {
      let sentence = queue.removeFirst()
      if !silent, let audio = await placeAudio(sentence), !Task.isCancelled {
        await play(audio)
      } else if !Task.isCancelled {
        await say(sentence)
      }
    }
    guard !Task.isCancelled else { return }
    running = nil
    if !queue.isEmpty {
      running = Task { await drain() }
    } else if closed {
      finish()
    }
  }

  private func finish() {
    talkLog.info("speaker finish speaking=\(self.speaking) running=\(self.running != nil)")
    guard speaking || running == nil else { return }
    speaking = false
    onFinished?()
  }

  private func placeAudio(_ sentence: String) async -> Data? {
    guard let client, source != .device else { return nil }
    let path = source == .chosen ? "/api/tts/speak" : "/api/voice/local/speak"
    var request = APIRequest.json("POST", path, ["text": .string(String(sentence.prefix(500)))])
    request.timeout = 20
    return try? await client.data(request)
  }

  private func play(_ audio: Data) async {
    guard let player = try? AVAudioPlayer(data: audio) else { return }
    player.isMeteringEnabled = true
    player.delegate = self
    self.player = player
    guard player.play() else { return }
    await withCheckedContinuation { utteranceDone = $0 }
    self.player = nil
  }

  private func say(_ sentence: String) async {
    let utterance = BestVoice.utterance(sentence, language: language)
    if silent { utterance.volume = 0 }
    synthesizer.speak(utterance)
    // a synthesizer that never reports the end must not hold the conversation: give up well after it should be done
    let limit = Duration.seconds(4 + Double(sentence.count) / 8)
    let watchdog = Task { [weak self] in
      try? await Task.sleep(for: limit)
      guard !Task.isCancelled, let self, self.utteranceDone != nil else { return }
      talkLog.info("utterance overran")
      self.synthesizer.stopSpeaking(at: .immediate)
      self.utteranceEnded()
    }
    await withCheckedContinuation { utteranceDone = $0 }
    watchdog.cancel()
  }

  private func utteranceEnded() {
    talkLog.info("utterance ended")
    utteranceDone?.resume()
    utteranceDone = nil
  }

  private func wordStarted(length: Int) {
    pulse = min(1, 0.45 + Float(length) * 0.06)
    pulseAt = Date()
  }
}

extension WatchSpeaker: AVSpeechSynthesizerDelegate {
  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    Task { @MainActor in self.utteranceEnded() }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    Task { @MainActor in self.utteranceEnded() }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, willSpeakRangeOfSpeechString characterRange: NSRange, utterance: AVSpeechUtterance) {
    let length = characterRange.length
    Task { @MainActor in self.wordStarted(length: length) }
  }
}

extension WatchSpeaker: AVAudioPlayerDelegate {
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    Task { @MainActor in self.utteranceEnded() }
  }

  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: (any Error)?) {
    Task { @MainActor in self.utteranceEnded() }
  }
}
