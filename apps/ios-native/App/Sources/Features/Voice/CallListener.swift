import AVFAudio
import DuskKit
import Speech

/// Turns one stretch of the person's speech into text, on the device. One utterance at a time: `begin`, feed buffers
/// through `sink` from the audio thread, then `finish`.
@MainActor
protocol CallListener: AnyObject {
  /// `onReady` hands over where captured buffers go, as soon as they can be kept: what the person says while the
  /// recognizer still starts is not lost.
  func begin(inputFormat: AVAudioFormat, onReady: () -> Void, onText: @escaping (String) -> Void) async throws
  /// Takes captured buffers for the current utterance; safe to call from the audio thread.
  var sink: @Sendable (AVAudioPCMBuffer) -> Void { get }
  /// Ends the utterance and returns everything heard in it.
  func finish() async -> String
  func cancel()
}

enum CallListenerFailure: Error {
  case speechDenied
  case unavailable
}

/// The best listener this phone has: Apple's on-device SpeechAnalyzer when it supports the person's language, else
/// the older speech recognizer (on device when it can be).
@MainActor
func makeCallListener(vocabulary: [String], language: String? = nil) async throws -> any CallListener {
  let locale = language.map { Locale(identifier: $0) } ?? BestVoice.personLocales.first ?? .current
  if let analyzer = await AnalyzerListener.make(locale: locale) { return analyzer }
  return try await RecognizerListener.make(vocabulary: vocabulary, locale: locale)
}

// MARK: - SpeechAnalyzer

@MainActor
final class AnalyzerListener: CallListener {
  private let locale: Locale
  private let analyzerFormat: AVAudioFormat
  private var analyzer: SpeechAnalyzer?
  private var results: Task<Void, Never>?
  private var feed = AnalyzerFeed()
  private var committed = ""
  private var volatile = ""

  private init(locale: Locale, format: AVAudioFormat) {
    self.locale = locale
    analyzerFormat = format
  }

  static func make(locale wanted: Locale = .current) async -> AnalyzerListener? {
    guard SpeechTranscriber.isAvailable, let locale = await SpeechTranscriber.supportedLocale(equivalentTo: wanted) else { return nil }
    let probe = SpeechTranscriber(locale: locale, preset: .progressiveTranscription)
    do {
      if let request = try await AssetInventory.assetInstallationRequest(supporting: [probe]) { try await request.downloadAndInstall() }
    } catch {
      return nil
    }
    guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [probe]) else { return nil }
    return AnalyzerListener(locale: locale, format: format)
  }

  var sink: @Sendable (AVAudioPCMBuffer) -> Void {
    let feed = feed
    return { buffer in feed.push(buffer) }
  }

  func begin(inputFormat: AVAudioFormat, onReady: () -> Void, onText: @escaping (String) -> Void) async throws {
    cancel()
    committed = ""
    volatile = ""
    let transcriber = SpeechTranscriber(locale: locale, preset: .progressiveTranscription)
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    let (stream, continuation) = AsyncStream<AnalyzerInput>.makeStream()
    feed = AnalyzerFeed(to: analyzerFormat, continuation: continuation)
    onReady()
    self.analyzer = analyzer
    results = Task { [weak self] in
      do {
        for try await result in transcriber.results {
          guard let self else { return }
          let text = String(result.text.characters)
          if result.isFinal {
            self.committed = Self.join(self.committed, text)
            self.volatile = ""
          } else {
            self.volatile = text
          }
          onText(Self.join(self.committed, self.volatile))
        }
      } catch {}
    }
    try await analyzer.start(inputSequence: stream)
  }

  func finish() async -> String {
    feed.close()
    if let analyzer { try? await analyzer.finalizeAndFinishThroughEndOfInput() }
    await results?.value
    analyzer = nil
    results = nil
    return Self.join(committed, volatile)
  }

  func cancel() {
    feed.close()
    results?.cancel()
    results = nil
    if let analyzer { Task { await analyzer.cancelAndFinishNow() } }
    analyzer = nil
  }

  static func join(_ a: String, _ b: String) -> String {
    [a, b].map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.joined(separator: " ")
  }
}

/// Converts captured buffers to the analyzer's format and queues them, on the audio thread.
nonisolated final class AnalyzerFeed: @unchecked Sendable {
  /// Used on the audio thread only. Made for the format that arrives: a headset joining the call changes it mid-sentence.
  private var converter: AVAudioConverter?
  private let target: AVAudioFormat?
  private let continuation: AsyncStream<AnalyzerInput>.Continuation?

  init() {
    target = nil
    continuation = nil
  }

  init(to target: AVAudioFormat, continuation: AsyncStream<AnalyzerInput>.Continuation) {
    self.target = target
    self.continuation = continuation
  }

  func push(_ buffer: AVAudioPCMBuffer) {
    guard let continuation, let converted = convert(buffer) else { return }
    continuation.yield(AnalyzerInput(buffer: converted))
  }

  func close() {
    continuation?.finish()
  }

  private func convert(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
    guard let target else { return nil }
    if buffer.format == target { return buffer }
    if converter?.inputFormat != buffer.format {
      converter = AVAudioConverter(from: buffer.format, to: target)
      // voice processing can hand over several channels; the first is the cleaned voice, a mix of them is not
      if buffer.format.channelCount > 1, target.channelCount == 1 { converter?.channelMap = [0] }
    }
    guard let converter else { return nil }
    let ratio = target.sampleRate / buffer.format.sampleRate
    let capacity = AVAudioFrameCount((Double(buffer.frameLength) * ratio).rounded(.up)) + 1
    guard let output = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return nil }
    var consumed = false
    var error: NSError?
    let status = converter.convert(to: output, error: &error) { _, outStatus in
      if consumed {
        outStatus.pointee = .noDataNow
        return nil
      }
      consumed = true
      outStatus.pointee = .haveData
      return buffer
    }
    return status == .error || output.frameLength == 0 ? nil : output
  }
}

// MARK: - SFSpeechRecognizer

@MainActor
final class RecognizerListener: CallListener {
  private let recognizer: SFSpeechRecognizer
  private let vocabulary: [String]
  private let holder = RequestHolder()
  private var task: SFSpeechRecognitionTask?
  private var text = ""
  private var done: CheckedContinuation<Void, Never>?
  private var ended = false
  /// The utterance being heard; an earlier one's late words and time limit must not touch it.
  private var utterance = 0

  private init(recognizer: SFSpeechRecognizer, vocabulary: [String]) {
    self.recognizer = recognizer
    self.vocabulary = vocabulary
  }

  /// Speech's answer comes back on a background queue, so the callback must not be main-actor isolated (a
  /// main-actor closure there traps in libdispatch's queue check).
  nonisolated static func speechAuthorization() async -> SFSpeechRecognizerAuthorizationStatus {
    await withCheckedContinuation { (continuation: CheckedContinuation<SFSpeechRecognizerAuthorizationStatus, Never>) in
      SFSpeechRecognizer.requestAuthorization { @Sendable status in continuation.resume(returning: status) }
    }
  }

  static func make(vocabulary: [String], locale: Locale = .current) async throws -> RecognizerListener {
    let status = await Self.speechAuthorization()
    guard status == .authorized else { throw CallListenerFailure.speechDenied }
    guard let recognizer = SFSpeechRecognizer(locale: locale) ?? BestVoice.personLocales.lazy.compactMap({ SFSpeechRecognizer(locale: $0) }).first ?? SFSpeechRecognizer(), recognizer.isAvailable else {
      throw CallListenerFailure.unavailable
    }
    return RecognizerListener(recognizer: recognizer, vocabulary: vocabulary)
  }

  var sink: @Sendable (AVAudioPCMBuffer) -> Void {
    let holder = holder
    return { buffer in holder.append(buffer) }
  }

  func begin(inputFormat: AVAudioFormat, onReady: () -> Void, onText: @escaping (String) -> Void) async throws {
    cancel()
    text = ""
    ended = false
    utterance += 1
    let current = utterance
    let request = SFSpeechAudioBufferRecognitionRequest()
    request.shouldReportPartialResults = true
    request.taskHint = .dictation
    request.addsPunctuation = true
    request.contextualStrings = vocabulary
    if recognizer.supportsOnDeviceRecognition { request.requiresOnDeviceRecognition = true }
    holder.set(request)
    onReady()
    task = recognizer.recognitionTask(with: request) { [weak self] result, error in
      let said = result?.bestTranscription.formattedString
      let isFinal = result?.isFinal ?? false
      let failed = error != nil
      Task { @MainActor in
        guard let self, self.utterance == current else { return }
        if let said {
          self.text = said
          onText(said)
        }
        if isFinal || failed { self.complete() }
      }
    }
  }

  func finish() async -> String {
    holder.end()
    if !ended {
      let current = utterance
      await withCheckedContinuation { continuation in
        done = continuation
        Task {
          try? await Task.sleep(for: .seconds(2))
          if self.utterance == current { self.complete() }
        }
      }
    }
    task = nil
    return text
  }

  func cancel() {
    holder.set(nil)
    task?.cancel()
    task = nil
    complete()
  }

  private func complete() {
    ended = true
    done?.resume()
    done = nil
  }
}

/// The live recognition request, appended to from the audio thread.
nonisolated final class RequestHolder: @unchecked Sendable {
  private let lock = NSLock()
  private var request: SFSpeechAudioBufferRecognitionRequest?

  func set(_ request: SFSpeechAudioBufferRecognitionRequest?) {
    lock.withLock { self.request = request }
  }

  func append(_ buffer: AVAudioPCMBuffer) {
    lock.withLock { request }?.append(buffer)
  }

  func end() {
    lock.withLock {
      request?.endAudio()
      request = nil
    }
  }
}
