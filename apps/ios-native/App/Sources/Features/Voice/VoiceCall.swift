import AVFAudio
import DuskKit
import Observation
import UIKit

/// One voice call with a bot, taking turns (protocol.md 2.14): listen on the device until the person stops, send what
/// they said to the bot's chat, say the reply as it streams, listen again.
@Observable
final class VoiceCall {
  enum Phase: Equatable {
    case connecting
    case listening
    case hearing
    case thinking
    case speaking
    case paused
    case failed(Problem)
    case ended
  }

  enum Problem: Error, Equatable {
    case microphoneOff
    case noMicrophone
    case microphoneFailed
    case speechOff
    case notConnected

    init(_ problem: CallAudioProblem) {
      switch problem {
      case .microphoneOff: self = .microphoneOff
      case .noMicrophone: self = .noMicrophone
      case .microphoneFailed: self = .microphoneFailed
      }
    }
  }

  let botId: String
  /// Sent with every spoken message (`voiceCall: {callId}`), so the place answers it as speech.
  let callId = "call-" + UUID().uuidString.lowercased()
  private(set) var phase: Phase = .connecting {
    didSet { if phase != oldValue, isLive || phase == .paused { LiveActivityCenter.update(status: status) } }
  }
  private(set) var muted = false {
    didSet { if muted != oldValue { LiveActivityCenter.update(muted: muted) } }
  }
  private(set) var speakerOn = true
  /// What the bot heard the person say this turn.
  private(set) var heard = ""
  /// What the bot is saying now.
  private(set) var caption = ""
  /// Haptic triggers.
  private(set) var connects = 0
  private(set) var ends = 0

  @ObservationIgnored let tape = CallTape()
  @ObservationIgnored private let session: DuskSession
  @ObservationIgnored private let microphone = CallMicrophone()
  @ObservationIgnored private var listener: (any CallListener)?
  @ObservationIgnored private var speaker: CallSpeaker?
  @ObservationIgnored private var activity = CallVoiceActivity()
  @ObservationIgnored private var loop: Task<Void, Never>?
  @ObservationIgnored private var observers: [NSObjectProtocol] = []
  @ObservationIgnored let script: CallScript?

  init(session: DuskSession, botId: String, script: CallScript? = nil) {
    self.session = session
    self.botId = botId
    self.script = script
    tape.source = { [weak self] in self?.tapeSample() ?? (0, .none) }
  }

  var bot: WireBot? { session.home.bot(botId) }
  var name: String { bot?.name ?? "Your bot" }
  var isLive: Bool {
    switch phase {
    case .listening, .hearing, .thinking, .speaking: true
    default: false
    }
  }

  /// The line under the name.
  var status: String {
    switch phase {
    case .connecting: "Connecting…"
    case .listening: muted ? "Muted" : "Listening"
    case .hearing: muted ? "Muted" : "Hearing you"
    case .thinking: "\(name) is thinking"
    case .speaking: "\(name) is talking"
    case .paused: "Call paused"
    case .failed: "Call stopped"
    case .ended: "Call ended"
    }
  }

  // MARK: start and stop

  func start() async {
    guard loop == nil else { return }
    phase = .connecting
    loop = Task { await run() }
  }

  func hangUp() {
    guard phase != .ended else { return }
    LiveActivityCenter.end()
    teardown()
    tape.flatten()
    phase = .ended
    ends += 1
  }

  /// Starts again after a problem or a pause.
  func retry() async {
    teardown()
    loop = nil
    await start()
  }

  func toggleMute() {
    muted.toggle()
    if muted {
      microphone.setSink(nil)
      activity.reset()
      if phase == .hearing { phase = .listening }
    } else if phase == .listening, let listener {
      microphone.setSink(listener.sink)
    }
  }

  func toggleSpeaker() {
    let next = !speakerOn
    if script == nil { try? CallAudioSession.route(speaker: next) }
    speakerOn = next
  }

  private func teardown() {
    loop?.cancel()
    loop = nil
    listener?.cancel()
    listener = nil
    speaker?.stop()
    speaker = nil
    microphone.setSink(nil)
    for observer in observers { NotificationCenter.default.removeObserver(observer) }
    observers = []
    let real = script == nil
    AudioQueue.post { [microphone] in
      microphone.stop()
      if real { CallAudioSession.deactivate() }
    }
  }

  // MARK: the turn loop

  private func run() async {
    guard session.client != nil else { return fail(.notConnected) }
    if session.chat.botId != botId { await session.chat.open(botId: botId) }
    do {
      try await connectAudio()
    } catch {
      guard !Task.isCancelled else { return }
      return fail(error as? Problem ?? .microphoneFailed)
    }
    let speaker = CallSpeaker(place: script == nil ? await PlaceVoice.ready(session.client) : nil)
    guard !Task.isCancelled else { return }
    speaker.silent = script != nil
    speaker.speed = BotVoicePrefs.speed(botId)
    speaker.fixedLanguage = BotVoicePrefs.language(botId)
    speaker.onSentence = { [weak self] sentence in self?.caption = sentence }
    self.speaker = speaker
    observeAudioSession()
    connects += 1
    showOnLockScreen()
    while !Task.isCancelled {
      guard let said = await listenTurn(), !Task.isCancelled else { break }
      await reply(to: said)
    }
  }

  private func connectAudio() async throws {
    if let script {
      listener = script.listener()
      return
    }
    if let problem = await CallAudioStart.run(audioSteps) { throw Problem(problem) }
    do {
      listener = try await makeCallListener(vocabulary: [name, "dusk bot"], language: BotVoicePrefs.language(botId))
    } catch CallListenerFailure.speechDenied {
      throw Problem.speechOff
    } catch {
      throw Problem.microphoneFailed
    }
  }

  private var audioSteps: CallAudioSteps {
    CallAudioSteps(
      microphoneAllowed: { await CallAudioSession.requestMicrophone() },
      inputAvailable: { AVAudioSession.sharedInstance().isInputAvailable },
      activateSession: { [speakerOn] in try await AudioQueue.run { try CallAudioSession.activate(speaker: speakerOn) } },
      inputResponds: { await MicrophoneProbe.responds() },
      startCapture: { [microphone] in try await AudioQueue.run { try microphone.start() } }
    )
  }

  /// Listens until the person has said something and gone quiet; nil when the call ended.
  private func listenTurn() async -> String? {
    guard let listener else { return nil }
    phase = .listening
    heard = ""
    activity.reset()
    do {
      let format = try await AudioQueue.run { [microphone] in microphone.format }
      try await listener.begin(inputFormat: format) {
        if !muted { microphone.setSink(listener.sink) }
      } onText: { [weak self] text in
        guard let self, !text.isEmpty, self.phase == .listening || self.phase == .hearing else { return }
        self.heard = text
      }
    } catch {
      guard !Task.isCancelled else { return nil }
      fail(.speechOff)
      return nil
    }
    var lastTick = Date()
    var quietSince: Date?
    var lastText = ""
    var textChangedAt = Date()
    while !Task.isCancelled {
      try? await Task.sleep(for: .milliseconds(20))
      let now = Date()
      let frameMs = now.timeIntervalSince(lastTick) * 1000
      lastTick = now
      guard !muted, phase == .listening || phase == .hearing else { continue }
      let measure = script?.measure(at: now) ?? microphone.measure
      switch activity.feed(db: measure.db, crest: measure.crest, frameMs: frameMs) {
      case .start:
        phase = .hearing
        quietSince = nil
      case .end:
        quietSince = now
      case nil:
        break
      }
      let text = heard.trimmingCharacters(in: .whitespacesAndNewlines)
      if text != lastText {
        lastText = text
        textChangedAt = now
      }
      let hold = Self.soundsUnfinished(text) ? Self.endpointMs : 0
      let quietEnough = quietSince.map { now.timeIntervalSince($0) * 1000 >= hold } ?? false
      let wordsStopped = now.timeIntervalSince(textChangedAt) * 1000 >= Self.endpointMs + hold
      if !text.isEmpty, !activity.speaking, quietEnough || wordsStopped {
        break
      }
      if activity.speaking { quietSince = nil }
    }
    guard !Task.isCancelled else { return nil }
    microphone.setSink(nil)
    let said = await listener.finish()
    let text = (said.isEmpty ? heard : said).trimmingCharacters(in: .whitespacesAndNewlines)
    if text.isEmpty { return await listenTurn() }
    heard = text
    return text
  }

  /// Sends what the person said and says the reply as it streams in.
  private func reply(to text: String) async {
    guard let speaker else { return }
    phase = .thinking
    caption = ""
    let chat = session.chat
    let sentAt = EpochMillis(Date().timeIntervalSince1970 * 1000)
    let known = Set(chat.messages.map(\.id))
    speaker.begin()
    guard let sendId = await chat.send(text, voiceCall: VoiceCallRef(callId: callId)) else { return fail(.notConnected) }
    if case .failed = chat.sendStates[sendId] { return fail(.notConnected) }
    var follower = SpokenText.Follower()
    let deadline = Date().addingTimeInterval(120)
    while !Task.isCancelled, Date() < deadline {
      let landed = chat.visibleMessages.last { $0.isBot && $0.kind == "text" && !known.contains($0.id) && $0.at >= sentAt - 2000 }
      let streaming = chat.streamingReply.map(\.text) ?? ""
      let source = landed?.text ?? streaming
      for sentence in follower.next(source, final: landed != nil) { speaker.enqueue(sentence) }
      if speaker.isSpeaking { phase = .speaking }
      if landed != nil { break }
      try? await Task.sleep(for: .milliseconds(80))
    }
    speaker.close()
    if speaker.isSpeaking { phase = .speaking }
    await speaker.waitUntilDone()
    caption = ""
  }

  private func fail(_ problem: Problem) {
    LiveActivityCenter.end()
    teardown()
    tape.flatten()
    phase = .failed(problem)
  }

  /// The Lock Screen and Dynamic Island show the call while it runs; their End and Mute keys drive this call.
  private func showOnLockScreen() {
    guard script == nil else { return }
    if let bot { LiveActivityCenter.startCall(bot: bot, status: status) }
    LiveActivityCenter.onEndCall = { [weak self] in self?.hangUp() }
    LiveActivityCenter.onToggleMute = { [weak self] in self?.toggleMute() }
  }

  // MARK: levels

  private func tapeSample() -> (Float, CallVoice) {
    switch phase {
    case .speaking:
      return (speaker?.level ?? 0, .bot)
    case .listening, .hearing:
      guard !muted else { return (0, .none) }
      let measure = script?.measure(at: Date()) ?? microphone.measure
      return (activity.gated(measure.db), .person)
    default:
      return (0, .none)
    }
  }

  /// No new words for this long ends a turn, as the system listener does (protocol.md 2.13).
  static let endpointMs: Double = 800

  /// A turn that stops on one of these words is usually a pause for thought, not the end.
  static func soundsUnfinished(_ text: String) -> Bool {
    let words = ["and", "but", "so", "or", "because", "um", "uh", "like", "the", "a", "an", "to", "with", "of", "for", "if", "then", "which", "that"]
    let last = text.lowercased().split(whereSeparator: { !$0.isLetter }).last.map(String.init) ?? ""
    return words.contains(last)
  }

  // MARK: interruptions and routes

  private func observeAudioSession() {
    guard script == nil else { return }
    let center = NotificationCenter.default
    observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
      let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init)
      let options = (note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt).map { AVAudioSession.InterruptionOptions(rawValue: $0) }
      MainActor.assumeIsolated { self?.interrupted(type, resume: options?.contains(.shouldResume) ?? false) }
    })
    observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.speakerOn = CallAudioSession.onSpeaker }
    })
    observers.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: microphone.engine, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.microphoneChanged() }
    })
    observers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.fail(.microphoneFailed) }
    })
  }

  /// The system stops the capture engine when a headset joins or leaves; without a restart the call stops hearing.
  private func microphoneChanged() {
    Task {
      guard isLive, !microphone.isCapturing else { return }
      do {
        try await AudioQueue.run { [microphone] in try microphone.start() }
      } catch {
        if isLive { fail(.microphoneFailed) }
      }
    }
  }

  private func interrupted(_ type: AVAudioSession.InterruptionType?, resume: Bool) {
    switch type {
    case .began:
      guard isLive else { return }
      teardown()
      tape.flatten()
      phase = .paused
    case .ended:
      if phase == .paused && resume { Task { await retry() } }
    default:
      break
    }
  }
}

/// A scripted stand-in for the microphone (debug runs in the simulator): the person "says" one line, everything else
/// (the send, the streamed reply, the voice) is real, with the voice silent.
struct CallScript {
  let line: String
  let startedAt = Date()

  /// Room noise for 1.2 s, then about 2 s of speech-like level, then quiet.
  func measure(at date: Date) -> CallMicrophone.Measure {
    let t = date.timeIntervalSince(startedAt).truncatingRemainder(dividingBy: 30)
    guard t > 1.2, t < 3.2 else { return .init(db: -68, crest: 2) }
    let syllable = 0.5 + 0.5 * sin(t * 2 * .pi * 4.2)
    let phrase = sin((t - 1.2) / 2 * .pi)
    return .init(db: Float(-58 + 34 * phrase * (0.55 + 0.45 * syllable)), crest: 4)
  }

  @MainActor
  func listener() -> any CallListener { ScriptedListener(line: line, startedAt: startedAt) }
}

@MainActor
private final class ScriptedListener: CallListener {
  let line: String
  let startedAt: Date
  private var feeding: Task<Void, Never>?
  private var used = false

  init(line: String, startedAt: Date) {
    self.line = line
    self.startedAt = startedAt
  }

  var sink: @Sendable (AVAudioPCMBuffer) -> Void { { _ in } }

  func begin(inputFormat: AVAudioFormat, onReady: () -> Void, onText: @escaping (String) -> Void) async throws {
    guard !used else { return }
    let words = line.split(separator: " ")
    let startedAt = startedAt
    feeding = Task {
      for count in 1...words.count {
        let at = startedAt.addingTimeInterval(1.3 + 1.8 * Double(count) / Double(words.count))
        try? await Task.sleep(for: .seconds(max(0, at.timeIntervalSinceNow)))
        guard !Task.isCancelled else { return }
        onText(words.prefix(count).joined(separator: " "))
      }
    }
  }

  func finish() async -> String {
    await feeding?.value
    guard !used else { return "" }
    used = true
    return line
  }

  func cancel() {
    feeding?.cancel()
  }
}
