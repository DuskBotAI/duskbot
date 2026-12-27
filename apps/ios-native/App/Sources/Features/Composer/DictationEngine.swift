import AVFoundation
import DuskKit
import Observation
import Speech
import Synchronization

/// On-device dictation with SpeechAnalyzer and SpeechTranscriber. Settled words land in `finalized`, words still being
/// heard in `volatile`; `levels` feeds the voice strip with one bar every 60ms.
@MainActor
@Observable
final class DictationEngine {
  enum Phase: Equatable {
    case idle
    /// Asking for the microphone, or fetching the speech model the first time.
    case preparing
    case listening
    case finishing
    case failed(Failure)
  }

  enum Failure: Equatable {
    case microphoneDenied
    case unsupportedLanguage
    case noMicrophone
    case stopped

    init(_ problem: DictationProblem) {
      switch problem {
      case .microphoneDenied: self = .microphoneDenied
      case .noMicrophone: self = .noMicrophone
      case .stopped: self = .stopped
      }
    }
  }

  static let barCount = 12
  static let barInterval = Duration.milliseconds(60)

  private(set) var phase: Phase = .idle
  private(set) var finalized = ""
  private(set) var volatile = ""
  /// Oldest first, each 0...1.
  private(set) var levels = [Double](repeating: 0, count: barCount)

  @ObservationIgnored private var analyzer: SpeechAnalyzer?
  @ObservationIgnored private var resultsTask: Task<Void, Never>?
  @ObservationIgnored private var meterTask: Task<Void, Never>?
  @ObservationIgnored private var runTask: Task<Void, Never>?
  @ObservationIgnored private var source: (any DictationSource)?
  @ObservationIgnored private var level = 0.0
  @ObservationIgnored private var generation = 0

  var isActive: Bool {
    switch phase {
    case .preparing, .listening, .finishing: true
    case .idle, .failed: false
    }
  }

  /// All heard text so far, settled and unsettled.
  var heard: String { finalized + volatile }

  func start() {
    guard !isActive else { return }
    finalized = ""
    volatile = ""
    levels = Array(repeating: 0, count: Self.barCount)
    level = 0
    phase = .preparing
    generation += 1
    let current = generation
    runTask = Task { await run(current) }
  }

  /// Stops listening. With `keep`, the words heard so far are settled first and returned.
  @discardableResult
  func stop(keep: Bool) async -> String {
    guard isActive else { return "" }
    runTask?.cancel()
    phase = .finishing
    meterTask?.cancel()
    if keep, let analyzer {
      try? await analyzer.finalize(through: nil)
    }
    await source?.stop()
    await analyzer?.cancelAndFinishNow()
    if keep, let resultsTask {
      await withTimeout(.milliseconds(1500)) { await resultsTask.value }
    }
    resultsTask?.cancel()
    let text = keep ? (finalized + volatile) : ""
    generation += 1
    teardown()
    phase = .idle
    return text
  }

  func dismissFailure() {
    if case .failed = phase { phase = .idle }
  }

  private func run(_ current: Int) async {
    let live = { [weak self] in self?.generation == current && !Task.isCancelled }
    if let problem = await DictationAudioStart.run(Self.audioSteps) {
      AudioQueue.post { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
      return live() ? fail(Failure(problem)) : ()
    }
    guard let locale = await Self.locale() else { return live() ? fail(.unsupportedLanguage) : () }
    let transcriber = SpeechTranscriber(locale: locale, preset: .progressiveTranscription)
    do {
      if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
        try await request.downloadAndInstall()
      }
      guard live() else { return }
      let source = try await makeSource(for: transcriber)
      guard live() else { return await source.stop() }
      let analyzer = SpeechAnalyzer(modules: [transcriber])
      self.analyzer = analyzer
      self.source = source
      resultsTask = Task { [weak self] in
        do {
          for try await result in transcriber.results {
            let words = String(result.text.characters)
            guard let self, self.generation == current else { return }
            if result.isFinal {
              self.finalized += words
              self.volatile = ""
            } else {
              self.volatile = words
            }
          }
        } catch {}
      }
      phase = .listening
      startMeter(source)
      try await Self.feed(analyzer, from: source)
    } catch {
      guard live() else { return }
      fail(.stopped)
    }
  }

  /// The first of the person's languages the phone can write down.
  private static func locale() async -> Locale? {
    for wanted in BestVoice.personLocales + [.current] {
      if let locale = await SpeechTranscriber.supportedLocale(equivalentTo: wanted) { return locale }
    }
    return nil
  }

  private static func feed(_ analyzer: SpeechAnalyzer, from source: some DictationSource) async throws {
    try await analyzer.start(inputSequence: source.inputs)
  }

  private func makeSource(for transcriber: SpeechTranscriber) async throws -> any DictationSource {
    if #available(iOS 27, *), let source = try await CaptureDictationSource.make(modules: [transcriber]) {
      return source
    }
    guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber]) else { throw DictationSourceError.noMicrophone }
    return try TapDictationSource(format: format)
  }

  private func startMeter(_ source: any DictationSource) {
    meterTask = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: Self.barInterval)
        guard let self else { return }
        self.pushBar(source.power())
      }
    }
  }

  /// One bar from a power reading in dB: -50 dB is silence, 0 dB full. Attack 0.55, release 0.18.
  private func pushBar(_ decibels: Float) {
    let target = min(1, max(0, (Double(decibels) + 50) / 50))
    level += (target - level) * (target > level ? 0.55 : 0.18)
    levels.removeFirst()
    levels.append(level)
  }

  private static var audioSteps: CallAudioSteps {
    CallAudioSteps(
      microphoneAllowed: {
        switch AVAudioApplication.shared.recordPermission {
        case .granted: true
        case .denied: false
        default: await AVAudioApplication.requestRecordPermission()
        }
      },
      inputAvailable: { AVAudioSession.sharedInstance().isInputAvailable },
      activateSession: {
        try await AudioQueue.run {
          let session = AVAudioSession.sharedInstance()
          try session.setCategory(.record, mode: .measurement, options: [.duckOthers])
          try session.setActive(true, options: .notifyOthersOnDeactivation)
        }
      },
      inputResponds: { await MicrophoneProbe.responds() },
      startCapture: {}
    )
  }

  private func fail(_ failure: Failure) {
    teardown()
    phase = .failed(failure)
  }

  private func teardown() {
    meterTask?.cancel()
    meterTask = nil
    resultsTask = nil
    runTask = nil
    analyzer = nil
    let source = self.source
    self.source = nil
    if let source { Task { await source.stop() } }
    levels = Array(repeating: 0, count: Self.barCount)
  }

  private func withTimeout(_ limit: Duration, _ work: @escaping @MainActor () async -> Void) async {
    await withTaskGroup(of: Void.self) { group in
      group.addTask { await work() }
      group.addTask { try? await Task.sleep(for: limit) }
      await group.next()
      group.cancelAll()
    }
  }
}

enum DictationSourceError: Error {
  case noMicrophone
}

/// Where dictation audio comes from, and how loud it is right now.
nonisolated protocol DictationSource: AnyObject, Sendable {
  associatedtype Inputs: AsyncSequence & Sendable where Inputs.Element == AnalyzerInput
  var inputs: Inputs { get }
  /// The latest power reading in dB.
  func power() -> Float
  func stop() async
}

/// iOS 27: the capture session hands audio to the analyzer in its own format; the level is the channel's power meter.
/// `startRunning` and `stopRunning` block until the session settles, so everything here runs off the main actor.
@available(iOS 27, *)
nonisolated final class CaptureDictationSource: DictationSource, @unchecked Sendable {
  private let provider: CaptureInputSequenceProvider

  private init(provider: CaptureInputSequenceProvider) {
    self.provider = provider
  }

  /// Nil when the device has no microphone the capture session can use.
  @concurrent static func make(modules: [any SpeechModule]) async throws -> CaptureDictationSource? {
    guard let device = AVCaptureDevice.default(for: .audio) else { return nil }
    let provider = try await CaptureInputSequenceProvider.providerWithSession(from: device, compatibleWith: modules)
    provider.captureSession.startRunning()
    return CaptureDictationSource(provider: provider)
  }

  var inputs: some AsyncSequence<AnalyzerInput, any Error> & Sendable { provider.analyzerInputs }

  func power() -> Float {
    provider.captureAudioDataOutput.connections.first?.audioChannels.first?.averagePowerLevel ?? -160
  }

  @concurrent func stop() async {
    provider.captureSession.stopRunning()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
}

private nonisolated final class PowerReading: Sendable {
  let value = Mutex<Float>(-160)
}

/// iOS 26: an engine tap, converted to the analyzer's format.
nonisolated final class TapDictationSource: DictationSource, @unchecked Sendable {
  private let engine = AVAudioEngine()
  private let latestPower = PowerReading()
  private let continuation: AsyncStream<AnalyzerInput>.Continuation
  let inputs: AsyncStream<AnalyzerInput>

  init(format: AVAudioFormat) throws {
    (inputs, continuation) = AsyncStream.makeStream(of: AnalyzerInput.self)
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.record, mode: .measurement, options: [.duckOthers])
    try session.setActive(true, options: .notifyOthersOnDeactivation)
    let input = engine.inputNode
    let inputFormat = input.outputFormat(forBus: 0)
    guard inputFormat.sampleRate > 0 else { throw DictationSourceError.noMicrophone }
    let converter = inputFormat == format ? nil : AVAudioConverter(from: inputFormat, to: format)
    input.installTap(onBus: 0, bufferSize: 4096, format: inputFormat, block: Self.tap(continuation: continuation, power: latestPower, converter: converter, format: format))
    engine.prepare()
    try engine.start()
  }

  func power() -> Float {
    latestPower.value.withLock { $0 }
  }

  func stop() async {
    engine.inputNode.removeTap(onBus: 0)
    engine.stop()
    continuation.finish()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private static func tap(continuation: AsyncStream<AnalyzerInput>.Continuation, power: PowerReading, converter: AVAudioConverter?, format: AVAudioFormat) -> AVAudioNodeTapBlock {
    { buffer, _ in
      let decibels = Self.decibels(buffer)
      power.value.withLock { $0 = decibels }
      guard let converted = convert(buffer, converter: converter, to: format) else { return }
      continuation.yield(AnalyzerInput(buffer: converted))
    }
  }

  private static func decibels(_ buffer: AVAudioPCMBuffer) -> Float {
    guard let samples = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return -160 }
    var sum: Float = 0
    for index in 0..<Int(buffer.frameLength) { sum += samples[index] * samples[index] }
    let rms = (sum / Float(buffer.frameLength)).squareRoot()
    return rms > 0 ? 20 * log10(rms) : -160
  }

  private static func convert(_ buffer: AVAudioPCMBuffer, converter: AVAudioConverter?, to format: AVAudioFormat) -> AVAudioPCMBuffer? {
    guard let converter else { return buffer }
    let capacity = AVAudioFrameCount(Double(buffer.frameLength) * format.sampleRate / buffer.format.sampleRate) + 1
    guard let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity) else { return nil }
    nonisolated(unsafe) var fed = false
    var error: NSError?
    converter.convert(to: output, error: &error) { _, status in
      if fed {
        status.pointee = .noDataNow
        return nil
      }
      fed = true
      status.pointee = .haveData
      return buffer
    }
    return error == nil ? output : nil
  }
}
