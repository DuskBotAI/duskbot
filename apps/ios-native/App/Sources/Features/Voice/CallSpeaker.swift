import AVFAudio
import DuskKit

/// Says the bot's reply sentence by sentence as it streams in: with the place's own voice when it has one ready,
/// else with the phone's voice. Exposes a level for the tape.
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
  /// Spoken silently (simulator tests), so a run never plays sound.
  var silent = false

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
      if let place, !silent, let audio = try? await place.speak(sentence), !Task.isCancelled {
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
    let utterance = AVSpeechUtterance(string: sentence)
    utterance.voice = AVSpeechSynthesisVoice(language: Locale.current.identifier(.bcp47))
    if silent { utterance.volume = 0 }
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

/// The place's built-in voice (protocol.md 2.14): used only when the place says it is ready to speak.
struct PlaceVoice: Sendable {
  let client: APIClient

  private struct Status: Decodable {
    struct Model: Decodable {
      var phase: String?
      var speak: Bool?
    }
    var available: Bool
    var model: Model?
  }

  /// The place's voice when it can speak now, else nil.
  static func ready(_ client: APIClient?) async -> PlaceVoice? {
    guard let client else { return nil }
    let request = APIRequest("GET", "/api/voice/local", timeout: 5)
    guard let status = try? await client.decode(Status.self, request), status.available,
          status.model?.phase == "ready" || status.model?.speak == true else { return nil }
    return PlaceVoice(client: client)
  }

  /// Audio bytes of `text` said by the place's voice.
  func speak(_ text: String) async throws(DuskError) -> Data {
    var request = APIRequest.json("POST", "/api/voice/local/speak", ["text": .string(text), "speed": .number(1)])
    request.timeout = 20
    return try await client.data(request)
  }
}

/// Splits a streaming reply into sayable sentences: markdown marks, code and links are dropped or reduced to their words.
enum SpokenText {
  /// What can be said aloud of a markdown reply.
  static func plain(_ markdown: String) -> String {
    var text = markdown
    text = text.replacing(/```[\s\S]*?(```|$)/, with: " ")
    text = text.replacing(/!\[[^\]]*\]\([^)]*\)/, with: "")
    text = text.replacing(/\[([^\]]+)\]\([^)]*\)/) { String($0.output.1) }
    text = text.replacing(/`([^`]*)`/) { String($0.output.1) }
    text = text.replacing(/(\*\*|__|\*|_|~~)/, with: "")
    text = text.replacing(/(?m)^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, with: "")
    text = text.replacing(/<[^>]+>/, with: "")
    return text
  }

  /// Complete sentences in `text` after `offset` characters, and the offset after the last one. With `final`, the
  /// rest counts as a sentence too.
  static func sentences(in text: String, from offset: Int, final: Bool) -> (sentences: [String], offset: Int) {
    guard offset < text.count else { return ([], offset) }
    let rest = text.dropFirst(offset)
    var out: [String] = []
    var start = rest.startIndex
    var consumed = offset
    var index = rest.startIndex
    while index < rest.endIndex {
      let char = rest[index]
      let next = rest.index(after: index)
      let ends = char == "\n" || ((".!?…:;".contains(char)) && (next == rest.endIndex ? false : rest[next].isWhitespace))
      if ends {
        let piece = String(rest[start...index]).trimmingCharacters(in: .whitespacesAndNewlines)
        if piece.count > 1 { out.append(piece) }
        consumed = offset + rest.distance(from: rest.startIndex, to: next)
        start = next
      }
      index = next
    }
    if final {
      let piece = String(rest[start...]).trimmingCharacters(in: .whitespacesAndNewlines)
      if !piece.isEmpty { out.append(piece) }
      consumed = text.count
    }
    return (out, consumed)
  }
}
