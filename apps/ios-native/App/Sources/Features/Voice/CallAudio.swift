import AVFAudio
import DuskKit
import Synchronization

/// The call's audio session: play and record in voice-chat mode, speaker by default, Bluetooth headsets allowed.
enum CallAudioSession {
  nonisolated static func activate(speaker: Bool) throws {
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP, .allowBluetoothA2DP])
    try session.setActive(true)
    try route(speaker: speaker)
  }

  nonisolated static func route(speaker: Bool) throws {
    try AVAudioSession.sharedInstance().overrideOutputAudioPort(speaker ? .speaker : .none)
  }

  /// The built-in speaker is playing (not the receiver, not headphones).
  static var onSpeaker: Bool {
    AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .builtInSpeaker }
  }

  nonisolated static func deactivate() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  /// Asks for the microphone once; false when the person said no (now or before).
  static func requestMicrophone() async -> Bool {
    switch AVAudioApplication.shared.recordPermission {
    case .granted: return true
    case .denied: return false
    default: return await AVAudioApplication.requestRecordPermission()
    }
  }
}

/// Where the audio session and the capture engine start and stop, one at a time and in the order asked: each call can
/// block for a few hundred milliseconds, which on the main thread freezes the falling keyboard.
enum AudioQueue {
  private nonisolated static let queue = DispatchQueue(label: "bot.dusk.audio", qos: .userInitiated)

  /// Nothing is queued for a cancelled task, so a stop posted after the cancel is always the last to run.
  static func run<T: Sendable>(_ work: @escaping @Sendable () throws -> T) async throws -> T {
    try Task.checkCancellation()
    return try await withCheckedThrowingContinuation { continuation in
      queue.async { continuation.resume(with: Result(catching: work)) }
    }
  }

  static func post(_ work: @escaping @Sendable () -> Void) {
    queue.async(execute: work)
  }
}

/// Microphone capture on its own engine. The tap runs on the audio thread: it measures each buffer and hands it to
/// whoever is transcribing; the call reads the latest measure from the main actor.
nonisolated final class CallMicrophone: @unchecked Sendable {
  struct Measure: Sendable {
    var db: Float = -100
    var crest: Float = 0
  }

  enum Failure: Error {
    case noInput
  }

  let engine = AVAudioEngine()
  private var running = false
  private let state = Mutex<(measure: Measure, sink: (@Sendable (AVAudioPCMBuffer) -> Void)?)>((Measure(), nil))

  var measure: Measure { state.withLock { $0.measure } }

  /// Where captured buffers go (a transcriber), or nil to drop them (muted, the bot talking).
  func setSink(_ sink: (@Sendable (AVAudioPCMBuffer) -> Void)?) {
    state.withLock { $0.sink = sink }
  }

  var format: AVAudioFormat { engine.inputNode.outputFormat(forBus: 0) }

  /// The engine still runs; the system stops it when the audio route changes.
  var isCapturing: Bool { engine.isRunning }

  /// Starts capture. The session must already be active: the input node takes its format from the session's route.
  func start() throws {
    let input = engine.inputNode
    if Self.usesVoiceProcessing, (try? input.setVoiceProcessingEnabled(true)) != nil {
      input.voiceProcessingOtherAudioDuckingConfiguration = .init(enableAdvancedDucking: false, duckingLevel: .min)
    }
    let format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0 else { throw Failure.noInput }
    input.removeTap(onBus: 0)
    input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
      self?.captured(buffer)
    }
    engine.prepare()
    do {
      try engine.start()
    } catch {
      input.removeTap(onBus: 0)
      throw error
    }
    running = true
  }

  func stop() {
    guard running else { return }
    running = false
    engine.inputNode.removeTap(onBus: 0)
    engine.stop()
    state.withLock { $0.measure = Measure() }
  }

  /// The simulator records through the Mac's audio system, where voice processing would set up the input a second
  /// time and there is no device echo path to cancel.
  private static var usesVoiceProcessing: Bool {
    #if targetEnvironment(simulator)
    false
    #else
    true
    #endif
  }

  private func captured(_ buffer: AVAudioPCMBuffer) {
    let measure = Self.measure(buffer)
    let sink = state.withLock { current in
      current.measure = measure
      return current.sink
    }
    sink?(buffer)
  }

  static func measure(_ buffer: AVAudioPCMBuffer) -> Measure {
    guard let channel = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return Measure() }
    let count = Int(buffer.frameLength)
    var sum: Float = 0
    var peak: Float = 0
    for index in 0..<count {
      let sample = channel[index]
      sum += sample * sample
      peak = max(peak, abs(sample))
    }
    let rms = (sum / Float(count)).squareRoot()
    return Measure(db: rms > 0 ? 20 * log10(rms) : -100, crest: rms > 0 ? peak / rms : 0)
  }
}

/// Voice activity from levels: learns the room's floor, starts a turn on a voice that lasts, ends it on quiet.
struct CallVoiceActivity {
  enum Event {
    case start
    case end
  }

  var marginDb: Float = 11
  var startMs: Double = 90
  var endMs: Double = 800
  var minLevelDb: Float = -52
  var calibrateMs: Double = 400
  var maxCrest: Float = 9
  var gateDb: Float = 7

  private(set) var floorDb: Float = -60
  private(set) var speaking = false
  private var voicedMs: Double = 0
  private var quietMs: Double = 0
  private var heardMs: Double = 0

  /// 0 to 1: how far a sound stands over the room.
  func gated(_ db: Float) -> Float {
    max(0, min(1, (db - floorDb - gateDb) / 30))
  }

  mutating func reset() {
    speaking = false
    voicedMs = 0
    quietMs = 0
  }

  mutating func feed(db: Float, crest: Float, frameMs: Double) -> Event? {
    if heardMs < calibrateMs {
      let weight = Float(frameMs / (heardMs + frameMs))
      floorDb = heardMs == 0 ? max(-80, min(-30, db)) : max(-80, min(-30, floorDb + (db - floorDb) * weight))
      heardMs += frameMs
      return nil
    }
    let loud = db >= max(floorDb + marginDb, minLevelDb)
    let voiced = loud && crest <= maxCrest
    if !loud && !speaking && db < floorDb { floorDb = max(-80, floorDb + (db - floorDb) * 0.25) }
    if voiced {
      voicedMs += frameMs
      quietMs = 0
      if !speaking && voicedMs >= startMs {
        speaking = true
        return .start
      }
      return nil
    }
    quietMs += frameMs
    if !speaking {
      voicedMs = max(0, voicedMs - frameMs * 2)
      return nil
    }
    if quietMs >= endMs {
      speaking = false
      voicedMs = 0
      return .end
    }
    return nil
  }
}
