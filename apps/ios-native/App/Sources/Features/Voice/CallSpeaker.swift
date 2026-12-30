import AVFAudio
import DuskKit
import Network

/// Says the bot's reply sentence by sentence as it streams in: with the place's own voice when it has one ready for the
/// reply's language, else with the phone's most natural voice for it. Exposes a level for the tape.
@MainActor
final class CallSpeaker: NSObject {
  /// The sentence being said now, for the caption.
  private(set) var current = ""
  var onSentence: ((String) -> Void)?

  private let place: PlaceVoice?
  private let synthesizer = AVSpeechSynthesizer()
  private var player: AVAudioPlayer?
  private var queue: [String] = []
  private var closed = false
  private var running: Task<Void, Never>?
  private var finished: [CheckedContinuation<Void, Never>] = []
  private var utteranceDone: CheckedContinuation<Void, Never>?
  private var pulse: Float = 0
  private var pulseAt: Date = .distantPast
  /// What this reply has said so far, to tell its language from more than one sentence.
  private var said = ""
  private var language: String?
  /// The place's voice failed or was slow once this reply; the rest is said on the phone, without a stutter.
  private var placeGaveUp = false
  /// Spoken silently (simulator tests), so a run never plays sound.
  var silent = false
  /// The bot's speed, 1 for normal.
  var speed: Double = 1
  /// The bot's language; nil tells it from what is said.
  var fixedLanguage: String?

  init(place: PlaceVoice?) {
    self.place = place
    super.init()
    synthesizer.delegate = self
  }

  var isSpeaking: Bool { running != nil }

  /// 0 to 1 loudness of what plays now.
  var level: Float {
    if let player, player.isPlaying {
      player.updateMeters()
      let db = player.averagePower(forChannel: 0)
      return max(0, min(1, (db + 50) / 40))
    }
    guard synthesizer.isSpeaking else { return 0 }
    let age = Float(Date().timeIntervalSince(pulseAt))
    return pulse * max(0.25, exp(-age / 0.22))
  }

  /// Starts a new reply.
  func begin() {
    stop()
    closed = false
    said = ""
    language = nil
    placeGaveUp = false
  }

  func enqueue(_ sentence: String) {
    let text = sentence.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty else { return }
    queue.append(text)
    if running == nil { running = Task { await drain() } }
  }

  /// No more sentences for this reply.
  func close() {
    closed = true
    if running == nil { resolveFinished() }
  }

  /// Waits until everything queued was said (or `stop`).
  func waitUntilDone() async {
    if running == nil && closed { return }
    await withCheckedContinuation { finished.append($0) }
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
    current = ""
    closed = true
    resolveFinished()
  }

  private func drain() async {
    while !Task.isCancelled {
      guard !queue.isEmpty else { break }
      let sentence = queue.removeFirst()
      current = sentence
      onSentence?(sentence)
      said += (said.isEmpty ? "" : " ") + sentence
      language = fixedLanguage ?? BestVoice.language(of: said, hint: language ?? BestVoice.personLanguage)
      if let audio = await placeAudio(sentence), !Task.isCancelled {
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
      resolveFinished()
    }
  }

  /// The sentence in the place's voice, or nil when the phone should say it.
  private func placeAudio(_ sentence: String) async -> Data? {
    guard let place, !silent, !placeGaveUp, let route = place.route(for: language) else { return nil }
    let started = Date()
    let audio = try? await place.speak(sentence, route: route, speed: speed)
    if audio == nil || Date().timeIntervalSince(started) > PlaceVoice.slowAfter { placeGaveUp = true }
    return audio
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
    utterance.rate = BotVoicePrefs.utteranceRate(speed)
    if silent { utterance.volume = 0 } else { VoiceHintRow.phoneVoiceUsed = true }
    synthesizer.speak(utterance)
    await withCheckedContinuation { utteranceDone = $0 }
  }

  private func utteranceEnded() {
    utteranceDone?.resume()
    utteranceDone = nil
  }

  private func wordStarted(length: Int) {
    pulse = min(1, 0.45 + Float(length) * 0.06)
    pulseAt = Date()
  }

  private func resolveFinished() {
    let waiting = finished
    finished = []
    for continuation in waiting { continuation.resume() }
  }
}

extension CallSpeaker: AVSpeechSynthesizerDelegate {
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

extension CallSpeaker: AVAudioPlayerDelegate {
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    Task { @MainActor in self.utteranceEnded() }
  }

  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: (any Error)?) {
    Task { @MainActor in self.utteranceEnded() }
  }
}

/// The place's own voices (protocol.md 2.14): its built-in voice, which speaks English, and the voice its account set
/// up in Settings (ElevenLabs and the like), which speaks most languages. Used only when one is ready and the network
/// can carry audio without holding the reply up.
struct PlaceVoice: Sendable {
  enum Route: Sendable { case builtIn, account }

  let client: APIClient
  let builtIn: Bool
  let account: Bool

  /// A sentence that takes longer than this to arrive hands the rest of the reply to the phone's voice.
  static let slowAfter: TimeInterval = 4

  private struct Status: Decodable {
    struct Model: Decodable {
      var phase: String?
      var speak: Bool?
    }
    var available: Bool
    var model: Model?
  }

  private struct Config: Decodable {
    struct Voice: Decodable {
      var ready: Bool?
      var provider: String?
      var standIn: String?
    }
    var tts: Voice?
  }

  /// The place's voices that can speak now, else nil.
  static func ready(_ client: APIClient?) async -> PlaceVoice? {
    guard let client, await NetworkPath.carriesVoice() else { return nil }
    async let builtIn = builtInReady(client)
    async let account = accountReady(client)
    let voice = PlaceVoice(client: client, builtIn: await builtIn, account: await account)
    return voice.builtIn || voice.account ? voice : nil
  }

  private static func builtInReady(_ client: APIClient) async -> Bool {
    let request = APIRequest("GET", "/api/voice/local", timeout: 4)
    guard let status = try? await client.decode(Status.self, request), status.available else { return false }
    return status.model?.phase == "ready" || status.model?.speak == true
  }

  /// A voice service set up in the place's Settings; the computer's own system voice standing in does not count, the
  /// phone's best voice sounds as good and answers sooner.
  private static func accountReady(_ client: APIClient) async -> Bool {
    guard let config = try? await client.decode(Config.self, APIRequest("GET", "/api/config", timeout: 4)),
          let voice = config.tts else { return false }
    return voice.ready == true && voice.standIn == nil && voice.provider != "system"
  }

  /// Which voice says a reply in `language`: the built-in one only knows English.
  func route(for language: String?) -> Route? {
    let english = (language ?? BestVoice.personLanguage).lowercased().hasPrefix("en")
    if builtIn && english { return .builtIn }
    if account { return .account }
    return nil
  }

  /// Audio bytes of `text` in the place's voice.
  func speak(_ text: String, route: Route, speed: Double = 1) async throws(DuskError) -> Data {
    var request = switch route {
    case .builtIn: APIRequest.json("POST", "/api/voice/local/speak", ["text": .string(String(text.prefix(600))), "speed": .number(speed)])
    case .account: APIRequest.json("POST", "/api/tts/speak", ["text": .string(String(text.prefix(500)))])
    }
    request.timeout = 12
    return try await client.data(request)
  }
}

/// Whether the network can carry spoken audio well: connected, and not in Low Data Mode.
enum NetworkPath {
  static func carriesVoice() async -> Bool {
    let monitor = NWPathMonitor()
    let path = await withCheckedContinuation { (continuation: CheckedContinuation<NWPath, Never>) in
      let once = OnceFlag()
      monitor.pathUpdateHandler = { path in
        if once.take() { continuation.resume(returning: path) }
      }
      monitor.start(queue: DispatchQueue(label: "bot.dusk.voice-path"))
    }
    monitor.cancel()
    return path.status == .satisfied && !path.isConstrained
  }
}

nonisolated private final class OnceFlag: @unchecked Sendable {
  private let lock = NSLock()
  private var taken = false

  func take() -> Bool {
    lock.withLock {
      defer { taken = true }
      return !taken
    }
  }
}
