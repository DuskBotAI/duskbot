import AVFAudio
import Foundation
import Synchronization

/// The wrist's microphone for one turn: records 16 kHz mono WAV for the place to hear, meters it for the dial, and
/// decides by itself when the person started and stopped talking.
@MainActor
@Observable
final class WatchMic {
  enum Event {
    /// A voice that lasts started.
    case started
    /// They stopped talking; the take is ready.
    case finished
    /// Nobody spoke before the wait ran out.
    case silent
  }

  enum Failure: Error {
    case denied
    case unavailable
    /// Stopped, or started again, while the microphone was still being set up.
    case superseded
  }

  /// 0 to 1: how far the sound stands over the room, for the dial.
  @ObservationIgnored private(set) var level: Float = 0
  private(set) var heardSpeech = false
  private(set) var isOn = false
  @ObservationIgnored var onEvent: ((Event) -> Void)?

  /// How long to wait for a first word.
  @ObservationIgnored var patience: Duration = .seconds(8)
  /// The place takes 2 MB of sound at most (64 s of 16 kHz mono).
  static let longest: Duration = .seconds(60)

  @ObservationIgnored private var recorder: AVAudioRecorder?
  @ObservationIgnored private var script: WatchScript?
  @ObservationIgnored private var activity = WatchVoiceActivity()
  @ObservationIgnored private var loop: Task<Void, Never>?
  @ObservationIgnored private var startedAt = ContinuousClock.now
  /// Bumped by every start and stop, so a start that waited (the permission question, a slow route) never turns the
  /// microphone on after the person left.
  @ObservationIgnored private var turn = 0
  /// A start is still being set up.
  @ObservationIgnored private(set) var isStarting = false
  @ObservationIgnored private let file = FileManager.default.temporaryDirectory.appending(path: "dusk-turn.wav")

  /// Starts listening. A script stands in for the microphone in simulator runs.
  func start(script: WatchScript? = nil) async throws(Failure) {
    stop()
    let mine = turn
    heardSpeech = false
    activity = WatchVoiceActivity()
    self.script = script
    if script == nil {
      isStarting = true
      defer { if mine == turn { isStarting = false } }
      guard await AVAudioApplication.requestRecordPermission() else { throw .denied }
      guard mine == turn else { throw .superseded }
      let opened = await WatchAudio.hold(.mic)
      guard mine == turn else { throw .superseded }
      guard opened, let recorder = await WatchAudio.record(to: file) else {
        WatchAudio.release(.mic)
        throw .unavailable
      }
      guard mine == turn else {
        recorder.stop()
        throw .superseded
      }
      self.recorder = recorder
    }
    startedAt = .now
    isOn = true
    loop = Task { [weak self] in await self?.run() }
  }

  /// Ends the turn now; returns the recording (nil in a scripted run or when nothing was taken).
  @discardableResult
  func finish() -> Data? {
    let taken = recorder
    end()
    guard let taken else { return nil }
    let sound = try? Data(contentsOf: file)
    taken.deleteRecording()
    return sound
  }

  func stop() {
    let taken = recorder
    end()
    taken?.deleteRecording()
  }

  private func end() {
    turn += 1
    isStarting = false
    loop?.cancel()
    loop = nil
    isOn = false
    level = 0
    recorder?.stop()
    recorder = nil
    WatchAudio.release(.mic)
  }

  private func run() async {
    let frame = 0.05
    while !Task.isCancelled {
      let measure = sample()
      level = WatchVoiceActivity.follow(level, activity.gated(measure.db), frame)
      switch activity.feed(db: measure.db, crest: measure.crest, frameMs: frame * 1000) {
      case .start:
        if !heardSpeech { heardSpeech = true }
        onEvent?(.started)
      case .end:
        onEvent?(.finished)
        return
      case nil:
        break
      }
      let elapsed = ContinuousClock.now - startedAt
      if !heardSpeech && elapsed > patience {
        onEvent?(.silent)
        return
      }
      if elapsed > Self.longest {
        onEvent?(heardSpeech ? .finished : .silent)
        return
      }
      try? await Task.sleep(for: .milliseconds(Int(frame * 1000)))
    }
  }

  private func sample() -> (db: Float, crest: Float) {
    if let script { return script.measure(at: .now) }
    guard let recorder else { return (-100, 0) }
    recorder.updateMeters()
    let average = recorder.averagePower(forChannel: 0)
    let peak = recorder.peakPower(forChannel: 0)
    return (average, powf(10, (peak - average) / 20))
  }
}

/// Voice activity from levels, as the phone's call does it (`CallVoiceActivity`): learns the room's floor, starts a turn
/// on a voice that lasts, ends it on quiet.
struct WatchVoiceActivity {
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

  func gated(_ db: Float) -> Float {
    max(0, min(1, (db - floorDb - gateDb) / 30))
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

  /// An envelope follower: 40 ms attack, 180 ms release.
  static func follow(_ current: Float, _ target: Float, _ dt: TimeInterval) -> Float {
    let tau = target > current ? 0.04 : 0.18
    return current + (target - current) * Float(1 - exp(-max(0, dt) / tau))
  }
}

/// A scripted stand-in for the microphone (debug runs in the simulator, which has no wrist to talk into): room noise,
/// then about two seconds of speech-like level, then quiet; the words are the line itself.
struct WatchScript {
  let line: String
  let startedAt = Date()

  func measure(at instant: ContinuousClock.Instant) -> (db: Float, crest: Float) {
    let t = Date().timeIntervalSince(startedAt)
    guard t > 1.0, t < 3.0 else { return (-68, 2) }
    let syllable = 0.5 + 0.5 * sin(t * 2 * .pi * 4.2)
    let phrase = sin((t - 1.0) / 2 * .pi)
    return (Float(-58 + 34 * phrase * (0.55 + 0.45 * syllable)), 4)
  }
}

/// The audio session and recorder, set up off the main thread: the simulator and a busy watch can take a moment to
/// switch the route, and the dial must keep moving meanwhile. One play-and-record session serves the whole
/// conversation, so turns never wait on a category change; it closes shortly after nobody holds it.
nonisolated enum WatchAudio {
  enum Holder: Hashable {
    case mic
    case speaker
  }

  /// Every session change runs here in the order it was asked for.
  private static let queue = DispatchQueue(label: "bot.dusk.watch.audio", qos: .userInitiated)
  private static let holders = Mutex<Set<Holder>>([])
  /// Whether the session is active; touched only on `queue`.
  nonisolated(unsafe) private static var active = false
  /// Long enough for the bot's reply to start right after a short wait without the route going away in between.
  private static let linger: DispatchTimeInterval = .seconds(2)

  /// Opens the session for `holder`; false when the system refuses it (a call is using it).
  static func hold(_ holder: Holder) async -> Bool {
    holders.withLock { _ = $0.insert(holder) }
    return await withCheckedContinuation { done in
      queue.async {
        let session = AVAudioSession.sharedInstance()
        do {
          if session.category != .playAndRecord { try session.setCategory(.playAndRecord, mode: .default) }
          try session.setActive(true)
          active = true
          done.resume(returning: true)
        } catch {
          done.resume(returning: false)
        }
      }
    }
  }

  static func release(_ holder: Holder) {
    let last = holders.withLock { $0.remove(holder) != nil && $0.isEmpty }
    guard last else { return }
    queue.asyncAfter(deadline: .now() + linger) { closeIfUnused() }
  }

  /// Closes the session at once when nothing plays or records (the app leaves).
  static func closeNow() {
    queue.async { closeIfUnused() }
  }

  private static func closeIfUnused() {
    guard active, holders.withLock({ $0.isEmpty }) else { return }
    active = false
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    talkLog.info("audio closed")
  }

  /// A recorder already recording 16 kHz mono 16-bit WAV into `file`.
  @concurrent static func record(to file: URL) async -> sending AVAudioRecorder? {
    try? FileManager.default.removeItem(at: file)
    let settings: [String: Any] = [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVSampleRateKey: 16_000,
      AVNumberOfChannelsKey: 1,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsFloatKey: false,
      AVLinearPCMIsBigEndianKey: false,
    ]
    guard let recorder = try? AVAudioRecorder(url: file, settings: settings) else { return nil }
    recorder.isMeteringEnabled = true
    return recorder.record() ? recorder : nil
  }
}
