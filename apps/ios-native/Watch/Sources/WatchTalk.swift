import AVFAudio
import DuskKit
import Foundation
import OSLog
import WatchKit

nonisolated let talkLog = Logger(subsystem: "bot.dusk.watch", category: "talk")

/// A question or approval the bot is waiting on (the `card` of a row, protocol.md 2.4).
struct WatchAsk: Equatable {
  var requestId: String
  var title: String
  var detail: String?
  var options: [String]
  /// Nil for a question.
  var approval: WatchApproval?
  var isPermission: Bool { approval != nil }

  init?(_ message: WireMessage) {
    guard let card = message.card, let requestId = WatchQuestion.requestId(message) else { return nil }
    self.requestId = requestId
    title = card["title"]?.stringValue ?? message.text ?? "Your bot has a question"
    detail = card["subtitle"]?.stringValue
    options = card["options"]?.arrayValue?.compactMap(\.stringValue) ?? []
    approval = WatchApproval(message)
    // what it costs is said beside Confirm: the order under it may need a turn of the crown
    if let total = approval?.total { title = "Confirm \(total)" }
  }

  /// The place's stock titles, which say no more than the state row does.
  var titleIsGeneric: Bool { ["Approval needed", "Your bot has a question"].contains(title) }

  /// What to say aloud: the title, the question under it and, for a short list, its choices.
  var spoken: String {
    var line = [title, detail].compactMap { part -> String? in
      guard let part = part?.trimmingCharacters(in: .whitespacesAndNewlines), !part.isEmpty else { return nil }
      return part.hasSuffix("?") || part.hasSuffix(".") ? part : part + "."
    }.joined(separator: " ")
    if !isPermission, (2...4).contains(options.count) {
      line += " " + options.dropLast().joined(separator: ", ") + " or " + (options.last ?? "") + "?"
    }
    return line
  }

  /// The answer the words pick: allow or deny for an approval, a named choice, or the words themselves. Nil when an
  /// approval got words that are not a clear yes or no: nothing is decided and the card stays.
  func answer(for words: String, spoken: Bool) -> (behavior: String, message: String?)? {
    if let approval { return approval.decision(for: words, spoken: spoken).map { ($0 ? "allow" : "deny", nil) } }
    return ("answer", SpokenAnswer.option(options, in: words) ?? words)
  }
}

/// Something that went wrong, said as a title, one plain sentence and a fix.
struct WatchProblem: Equatable {
  enum Fix: Equatable {
    case retrySend(String)
    /// Words that never reached the chat (it could not open): sent again from the start.
    case resend(String)
    /// The recording never reached the place: heard again from the kept take.
    case hearAgain
    /// The answer to a card never reached the place.
    case answerAgain(WatchAsk, behavior: String, message: String?)
    case type
    case listen
  }

  var title: String
  var message: String
  var fix: Fix
  var fixLabel: String

  static func notSent(_ sendId: String) -> WatchProblem {
    WatchProblem(title: "Not sent", message: "Your computer didn't answer. It's kept and goes out when it's back.", fix: .retrySend(sendId), fixLabel: "Try again")
  }

  static func notReached(_ words: String) -> WatchProblem {
    WatchProblem(title: "Not sent", message: "Your computer didn't answer. Try again once it's back.", fix: .resend(words), fixLabel: "Try again")
  }

  static let takeNotReached = WatchProblem(title: "Not sent", message: "Your computer didn't answer. Try again once it's back.", fix: .hearAgain, fixLabel: "Try again")

  static func answerNotReached(_ ask: WatchAsk, behavior: String, message: String?) -> WatchProblem {
    WatchProblem(title: "Not sent", message: "Your computer didn't answer. Try again once it's back.", fix: .answerAgain(ask, behavior: behavior, message: message), fixLabel: "Try again")
  }

  /// The turn ended without a word (the bot stopped or its AI failed).
  static func noReply(_ words: String?) -> WatchProblem {
    WatchProblem(title: "No reply", message: "Your bot stopped before it answered.", fix: words.map { .resend($0) } ?? .listen, fixLabel: "Try again")
  }

  static let micBusy = WatchProblem(title: "Can't listen now", message: "Something else is using the microphone. Try again in a moment.", fix: .listen, fixLabel: "Try again")
  static let cannotHear = WatchProblem(title: "Can't hear you here", message: "Your computer has no voice model ready yet. Type instead.", fix: .type, fixLabel: "Type")
  static let micDenied = WatchProblem(title: "Microphone is off", message: "Turn on the microphone for dusk bot in Settings, or type instead.", fix: .type, fixLabel: "Type")
  static let notAllowed = WatchProblem(title: "Allow on your iPhone", message: "Open dusk bot on your iPhone and allow sharing with your AI, then talk here.", fix: .listen, fixLabel: "Try again")
  static let notHeard = WatchProblem(title: "Didn't catch that", message: "Your computer couldn't make out the words.", fix: .listen, fixLabel: "Say it again")
}

/// One conversation on the wrist: it listens, sends what was said, follows the bot's reply as it streams, says it
/// aloud sentence by sentence, then listens again until the person goes quiet. Questions the bot asks are said aloud
/// and answered by voice or by a tap.
@MainActor
@Observable
final class WatchTalk {
  enum Phase: Equatable {
    case idle
    case listening
    /// The recording is with the place, being turned into words.
    case hearing
    case sending
    /// Sent; the bot is working on it.
    case waiting
    /// The reply is streaming in (and being said).
    case replying
    /// The bot is waiting on a question or an approval.
    case asking(WatchAsk)
    case failed(WatchProblem)

    /// For the log: which phase, never the words in it.
    var name: String {
      switch self {
      case .idle: "idle"
      case .listening: "listening"
      case .hearing: "hearing"
      case .sending: "sending"
      case .waiting: "waiting"
      case .replying: "replying"
      case .asking: "asking"
      case .failed(let problem): "failed: \(problem.title)"
      }
    }
  }

  private(set) var phase: Phase = .idle {
    didSet {
      guard phase != oldValue else { return }
      talkLog.info("phase \(self.phase.name, privacy: .public)")
      if case .failed = phase { Haptic.play(.failure) }
    }
  }
  private(set) var botId: String?
  /// What the person said this turn, shown under the dial.
  private(set) var said = ""
  /// The reply for this turn once it has landed whole, markdown.
  private(set) var reply = ""
  /// After a spoken reply, listen again without a tap.
  var handsFree = true
  /// The call's speaker key: replies and questions are said aloud. Kept across launches.
  var speakAloud = WatchCallKeys.speakAloud {
    didSet {
      guard speakAloud != oldValue else { return }
      WatchCallKeys.speakAloud = speakAloud
      Haptic.play(.click)
      if !speakAloud, speaker.speaking {
        speaker.stop()
        if case .replying = phase, sendId == nil { phase = .idle }
      }
    }
  }
  /// The last answer to an approval was neither a yes nor a no; the card is still waiting.
  private(set) var unclear = false
  /// The call's mute key: nothing listens until it is unmuted or the dial is tapped.
  private(set) var muted = false
  /// The person is reading the chat: replies stay quiet and nothing listens until they come back to the dial.
  var reading = false {
    didSet { if reading { hush() } }
  }

  @ObservationIgnored let session: DuskSession
  @ObservationIgnored let mic = WatchMic()
  @ObservationIgnored let speaker = WatchSpeaker()
  @ObservationIgnored private var sendId: String?
  @ObservationIgnored private var speech = SpokenText.Turn()
  @ObservationIgnored private var follow: Task<Void, Never>?
  @ObservationIgnored private var hearing: Task<Void, Never>?
  @ObservationIgnored private var answered: Set<String> = []
  @ObservationIgnored private var spokenAsk: String?
  /// Questions this conversation has put on screen.
  @ObservationIgnored private var shownAsks: Set<String> = []
  @ObservationIgnored private var answerTurn = WatchAnswerTurn()
  /// The question the last recording answers; nil for one that started before any was on screen.
  @ObservationIgnored private var takeAsk: WatchAsk?
  @ObservationIgnored private var script: String?
  @ObservationIgnored private var callId = "watch-" + UUID().uuidString.lowercased()
  @ObservationIgnored private var replyArrived = false
  @ObservationIgnored private var resend: Task<Void, Never>?
  /// The app is in front with the wrist up; the microphone never runs while it is not.
  @ObservationIgnored private var front = false
  /// The app left for the background: nothing follows, listens or speaks until it is back.
  @ObservationIgnored private var away = false
  /// The conversation is open (its screen, or the chat over it).
  @ObservationIgnored private var isOpen = false
  /// Listening was due, or cut short, while the app was not in front: it starts when it is again.
  @ObservationIgnored private var owesListening = false
  /// The last recording, kept until the place has turned it into words.
  @ObservationIgnored private var lastTake: Data?
  /// The place whose best voice `speaker.source` is.
  @ObservationIgnored private var voicePlace: String?
  /// The bot was seen working on this turn, and since when it no longer is without having said a word.
  @ObservationIgnored private var worked = false
  @ObservationIgnored private var quietSince: ContinuousClock.Instant?
  @ObservationIgnored private var observers: [any NSObjectProtocol] = []

  init(session: DuskSession) {
    self.session = session
    mic.onEvent = { [weak self] event in self?.micEvent(event) }
    speaker.onFinished = { [weak self] in self?.spoken() }
    speaker.client = { [weak self] in self?.session.client }
    // a call, Siri or a crashed audio server takes the microphone and speaker away without another word
    let center = NotificationCenter.default
    observers = [
      center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
        let began = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue
        if began { MainActor.assumeIsolated { self?.interrupted() } }
      },
      center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
        MainActor.assumeIsolated { self?.interrupted() }
      },
    ]
  }

  /// Where the conversation rests when nothing is heard or said: on the card waiting for an answer, on the reply still
  /// coming, or idle.
  private func rest() {
    if let answering {
      self.answering = nil
      phase = .asking(answering)
    } else {
      phase = sendId != nil ? .waiting : .idle
    }
  }

  private var chat: ChatStore { session.chat }

  /// The dial's level now: the person's voice while listening, the bot's while it speaks.
  var level: Float { mic.isOn ? mic.level : speaker.level }
  var isSpeaking: Bool { speaker.speaking }
  var isListening: Bool { phase == .listening }

  // MARK: open

  /// Opens a bot to talk to. `listen` starts the microphone at once (opening the app, a complication, double tap) once
  /// the person has answered the microphone question; before that the first tap on the dial asks it.
  func open(botId: String, listen: Bool, script: String? = nil) async {
    if self.botId != botId { reset() }
    self.botId = botId
    isOpen = true
    self.script = script ?? self.script
    WatchFocus.set(botId)
    if chat.botId != botId || chat.threadId == nil { await chat.open(botId: botId) }
    // left, or went on to the chat, while it loaded
    guard self.botId == botId, isOpen, !Task.isCancelled else { return }
    startFollowing()
    await awaitQuestion()
    guard self.botId == botId, isOpen, !Task.isCancelled else { return }
    if let ask = pendingAsk(behind: true, again: true) {
      present(ask)
    } else if listen, !muted, phase == .idle || phase == .failed(.micDenied) {
      if self.script == nil, AVAudioApplication.shared.recordPermission == .denied {
        phase = .failed(.micDenied)
      } else {
        await listenByItself()
      }
    }
  }

  /// A bot that needs the person is opened for its question: listening waits a moment for the card, or the answer would
  /// go out as a message beside it.
  private func awaitQuestion() async {
    var tries = 0
    while needsPerson, pendingAsk(behind: true, again: true) == nil, tries < 25, !Task.isCancelled {
      tries += 1
      try? await Task.sleep(for: .milliseconds(200))
    }
  }

  private var needsPerson: Bool { botId.flatMap { session.home.bot($0) }?.activity == "waiting-on-you" }

  /// Leaves the conversation (back to the list): nothing of it goes on.
  func leave() {
    isOpen = false
    owesListening = false
    muted = false
    hearing?.cancel()
    pause()
    if phase == .hearing { rest() }
  }

  /// Stops everything that uses the microphone, the speaker, a timer or the network.
  private func pause() {
    quiet()
    follow?.cancel()
    follow = nil
    resend?.cancel()
    resend = nil
    WatchAudio.closeNow()
  }

  /// The wrist went down or something came over the app: the microphone stops at once. Words already said are sent; a
  /// reply being said is said to its end.
  func lostFront() {
    front = false
    guard mic.isOn || mic.isStarting else { return }
    owesListening = true
    if mic.isOn, mic.heardSpeech {
      owesListening = false
      doneTalking()
    } else {
      stopListening()
    }
  }

  /// The app went to the background. A recording being turned into words, or a message on its way, may still get there.
  func wentAway() {
    lostFront()
    away = true
    pause()
  }

  /// The app is in front again. After it was away, or when listening was cut short, a resting conversation listens.
  func cameToFront() async {
    let listens = away || owesListening
    front = true
    away = false
    owesListening = false
    guard isOpen else { return }
    if case .failed(let problem) = phase, case .retrySend(let id) = problem.fix { keepResending(id) }
    startFollowing()
    if listens, phase == .idle { await listenByItself() }
  }

  /// A call or Siri took the audio: stop as if hushed. It does not start again by itself.
  private func interrupted() {
    talkLog.info("audio interrupted")
    owesListening = false
    quiet()
  }

  /// Whether a message or recording is on its way to the place.
  var isDelivering: Bool { phase == .hearing || phase == .sending }

  private func reset() {
    hearing?.cancel()
    answering = nil
    sendId = nil
    pause()
    phase = .idle
    lastTake = nil
    answered = []
    unclear = false
    anchorId = nil
    said = ""
    reply = ""
    speech = SpokenText.Turn()
    spokenAsk = nil
    shownAsks = []
    takeAsk = nil
    replyArrived = false
  }

  /// The phone said sharing with this place's AI is allowed ("Before you chat"); nothing is heard or sent before.
  private var aiAllowed: Bool {
    #if DEBUG
    if UserDefaults.standard.bool(forKey: "duskAIAllowed") { return true }
    #endif
    guard let placeId = session.place?.id else { return false }
    return WatchHandoff.aiAllowed(placeId: placeId, in: session.store)
  }

  /// Checked again right before anything leaves the watch: the phone may have taken its yes back since the words were
  /// said, or the place may be another one by now.
  private func stillAllowed() -> Bool {
    if aiAllowed { return true }
    lastTake = nil
    phase = .failed(.notAllowed)
    return false
  }

  // MARK: listening

  /// Listens without a tap: only in front, with the dial on screen, unmuted and once the microphone was allowed.
  private func listenByItself() async {
    guard isOpen, !reading, !muted else { return }
    guard front else {
      owesListening = true
      return
    }
    guard script != nil || AVAudioApplication.shared.recordPermission == .granted else { return }
    await listen(byItself: true)
  }

  func listen(byItself: Bool = false) async {
    talkLog.info("listen")
    guard botId != nil, !reading else { return }
    muted = false
    guard aiAllowed else {
      phase = .failed(.notAllowed)
      return
    }
    speaker.stop()
    hearing?.cancel()
    if case .failed = phase { rest() }
    if case .asking = phase { return await listenForAnswer() }
    do throws(WatchMic.Failure) {
      let line = script
      script = nil
      try await mic.start(script: line.map { WatchScript(line: $0) })
      pendingScript = line
      answerTurn.listening(to: nil)
      phase = .listening
      Haptic.play(.start)
    } catch {
      if error == .superseded { return }
      // a reply on screen is not taken away because the microphone did not start by itself
      if byItself, !reply.isEmpty { return rest() }
      phase = .failed(error == .denied ? .micDenied : .micBusy)
    }
  }

  @ObservationIgnored private var pendingScript: String?

  /// Ends the turn now (tap on the dial, double tap): send what was heard.
  func doneTalking() {
    guard mic.isOn else { return }
    if mic.heardSpeech || pendingScript != nil { take() } else { stopListening() }
  }

  func stopListening() {
    let wasOn = mic.isOn || mic.isStarting
    mic.stop()
    pendingScript = nil
    // a take already with the place keeps the question it answers
    if phase == .listening || (wasOn && answering != nil) { rest() }
  }

  private func micEvent(_ event: WatchMic.Event) {
    switch event {
    case .started: break
    case .finished: take()
    case .silent:
      stopListening()
      Haptic.play(.stop)
    }
  }

  private func take() {
    let wav = mic.finish()
    let question = answerTurn.taken()
    takeAsk = answering.flatMap { $0.requestId == question ? $0 : nil }
    if let line = pendingScript {
      pendingScript = nil
      Task { await deliver(line, spoken: true) }
      return
    }
    guard let wav else {
      phase = .failed(.micBusy)
      return
    }
    lastTake = wav
    hearTake()
  }

  /// Has the place turn the last recording into words, and sends them.
  func hearTake() {
    guard let wav = lastTake else { return }
    phase = .hearing
    hearing?.cancel()
    hearing = Task {
      await reconnectIfLost()
      guard !Task.isCancelled, stillAllowed() else { return }
      guard let client = session.client else {
        phase = .failed(.takeNotReached)
        return
      }
      do throws(WatchHearing.Failure) {
        let words = try await WatchHearing(client: client).transcribe(wav).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !Task.isCancelled else { return }
        lastTake = nil
        if words.isEmpty { phase = .failed(.notHeard) } else { await deliver(words, spoken: true) }
      } catch {
        guard !Task.isCancelled else { return }
        phase = switch error {
        case .cannotHear: .failed(.cannotHear)
        case .failed(.consentNeeded): .failed(.notAllowed)
        case .failed(.network): .failed(.takeNotReached)
        case .failed: .failed(.notHeard)
        }
      }
    }
  }

  // MARK: sending

  /// Sends typed or dictated words, or a quick reply. While the bot asks something, the words answer it.
  func send(_ text: String) async {
    await deliver(text, spoken: false)
  }

  private func deliver(_ text: String, spoken: Bool) async {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty, let botId else { return }
    guard aiAllowed else {
      mic.stop()
      phase = .failed(.notAllowed)
      return
    }
    mic.stop()
    speaker.stop()
    // typed words answer the card on screen; spoken ones only the card they were recorded for
    let asked: WatchAsk? = if spoken { takeAsk } else if case .asking(let ask) = phase { ask } else { answering }
    answering = nil
    takeAsk = nil
    if let ask = asked {
      guard let (behavior, message) = ask.answer(for: words, spoken: spoken) else {
        said = words
        unclear = true
        phase = .asking(ask)
        Haptic.play(.retry)
        return
      }
      await respond(ask, behavior: behavior, message: message, said: words)
      return
    }
    said = words
    reply = ""
    speech = SpokenText.Turn()
    replyArrived = false
    worked = false
    quietSince = nil
    sendId = nil
    anchorId = nil
    phase = .sending
    await reconnectIfLost()
    guard stillAllowed() else { return }
    if chat.botId != botId || chat.threadId == nil { await chat.open(botId: botId) }
    Haptic.play(.click)
    let id = await chat.send(words, voiceCall: spoken ? VoiceCallRef(callId: callId) : nil)
    sendId = id
    phase = id == nil ? .failed(.notReached(words)) : .waiting
    speaker.begin()
    startFollowing()
  }

  func retry(_ sendId: String) async {
    guard !sendId.isEmpty, stillAllowed() else { return }
    worked = false
    quietSince = nil
    phase = .waiting
    retrying = true
    defer { retrying = false }
    await reconnectIfLost()
    guard stillAllowed() else { return }
    await chat.retry(sendId: sendId)
  }

  /// The earlier failure stays on record while a retry redials; it must not end the turn again meanwhile.
  @ObservationIgnored private var retrying = false

  /// A place that could not be reached is dialled again before a send; one still connecting (the app just opened) is
  /// waited for.
  private func reconnectIfLost() async {
    if case .unreachable = session.phase { await session.retry() }
    var tries = 0
    while session.phase == .connecting, tries < 75, !Task.isCancelled {
      tries += 1
      try? await Task.sleep(for: .milliseconds(200))
    }
  }

  /// A message that was not sent goes out by itself once the place answers again: the place is redialled on a backoff
  /// (its hello sends what failed) and, while it is reachable, the message is sent again with its own `sendId`, which
  /// the place never stores twice. The card stays until the send lands, without a new tap or haptic per try.
  private func keepResending(_ id: String) {
    resend?.cancel()
    resend = Task { [weak self] in
      var wait = 2
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(wait))
        wait = min(wait * 2, 30)
        guard let self, !Task.isCancelled, self.phase == .failed(.notSent(id)) else { return }
        guard self.stillAllowed() else { return }
        if case .unreachable = self.session.phase {
          await self.session.retry()
        } else if case .connected = self.session.phase, case .failed = self.chat.sendStates[id] {
          await self.chat.retry(sendId: id)
        }
      }
    }
  }

  /// The phone allowed sharing with this place's AI ("Before you chat"): the card asking for it goes.
  func consentChanged() {
    guard phase == .failed(.notAllowed), aiAllowed else { return }
    phase = .idle
    Haptic.play(.success)
  }

  /// Answers the bot's question or approval.
  func answer(_ ask: WatchAsk, behavior: String, message: String?) async {
    if message != nil, !aiAllowed {
      phase = .failed(.notAllowed)
      return
    }
    await respond(ask, behavior: behavior, message: message, said: message ?? (behavior == "allow" ? "Allow" : "Deny"))
  }

  private func respond(_ ask: WatchAsk, behavior: String, message: String?, said words: String) async {
    answered.insert(ask.requestId)
    unclear = false
    speaker.stop()
    said = words
    reply = ""
    speech = SpokenText.Turn()
    replyArrived = false
    worked = false
    quietSince = nil
    phase = .sending
    Haptic.play(.click)
    await reconnectIfLost()
    guard let client = session.client, let threadId = chat.threadId else {
      answered.remove(ask.requestId)
      phase = .failed(.answerNotReached(ask, behavior: behavior, message: message))
      return
    }
    do throws(DuskError) {
      try await client.respond(threadId: threadId, requestId: ask.requestId, behavior: behavior, message: message)
      sendId = nil
      anchorId = chat.visibleMessages.last?.id
      phase = .waiting
      speaker.begin()
      startFollowing()
    } catch {
      answered.remove(ask.requestId)
      if case .network = error {
        phase = .failed(.answerNotReached(ask, behavior: behavior, message: message))
      } else {
        phase = .asking(ask)
        Haptic.play(.failure)
      }
    }
  }

  @ObservationIgnored private var anchorId: String?

  // MARK: following the reply

  private func startFollowing() {
    guard follow == nil, isOpen, !away else { return }
    follow = Task { [weak self] in
      while !Task.isCancelled {
        guard let self else { return }
        self.tick()
        // with the wrist down only a turn on its way is worth waking for; coming back starts this again
        if !self.front, !self.inFlight {
          if !Task.isCancelled { self.follow = nil }
          return
        }
        try? await Task.sleep(for: self.inFlight ? .milliseconds(80) : self.phase == .listening ? .milliseconds(150) : .milliseconds(500))
      }
    }
  }

  /// A message is on its way or its reply is.
  private var inFlight: Bool {
    switch phase {
    case .sending, .waiting, .replying: true
    default: false
    }
  }

  /// The place's best voice, asked for once per place and never in the way of listening.
  private func findVoice() {
    guard session.phase == .connected, let client = session.client, let place = session.place?.id, place != voicePlace else { return }
    voicePlace = place
    speaker.source = .device
    Task {
      let source = await WatchVoiceSource.best(client)
      if voicePlace == place { speaker.source = source }
    }
  }

  /// The rows after what this turn answers: the person's message, or the card they answered.
  private func rowsAfterTurn() -> ArraySlice<WireMessage>? {
    let rows = chat.visibleMessages
    if let sendId {
      guard let index = rows.lastIndex(where: { $0.isUser && $0.sendId == sendId }) else { return nil }
      return rows[(index + 1)...]
    }
    if let anchorId, let index = rows.lastIndex(where: { $0.id == anchorId }) {
      return rows[(index + 1)...]
    }
    return nil
  }

  /// The question waiting for an answer. Rows kept from an earlier launch may show one long since answered, so it
  /// counts only once the place has said how the chat stands.
  /// `behind`: also one the bot wrote more after, while the place still says it needs the person.
  private func pendingAsk(behind: Bool = false, again: Bool = false) -> WatchAsk? {
    guard session.isLive, !chat.isLoading else { return nil }
    return WatchQuestion.pending(in: chat.visibleMessages, answered: answered, needsPerson: behind && needsPerson, shown: again ? [] : shownAsks)
      .flatMap(WatchAsk.init)
  }

  private func tick() {
    guard chat.botId == botId else { return }
    findVoice()
    if let sendId, !retrying, case .failed = chat.sendStates[sendId] {
      if phase == .waiting || phase == .sending {
        phase = .failed(.notSent(sendId))
        keepResending(sendId)
      }
      return
    }
    switch phase {
    case .failed(let problem):
      // the message went out on its own (a reconnect sent it): follow the reply as if it had never failed
      if case .retrySend(let id) = problem.fix, id == sendId, Self.delivered(chat.sendStates[id]) {
        resend?.cancel()
        resend = nil
        phase = .waiting
        Haptic.play(.click)
      } else if case .resend = problem.fix, sendId != nil, let after = rowsAfterTurn(),
                chat.isWorking || after.contains(where: { $0.isBot && $0.kind == "text" }) {
        // the bot carried on after all
        worked = false
        quietSince = nil
        phase = .waiting
      }
      return
    case .listening:
      // a question that shows up before the first word goes first
      if !mic.heardSpeech, let ask = pendingAsk(behind: true) {
        mic.stop()
        present(ask)
      }
      return
    case .hearing: return
    case .idle:
      if let ask = pendingAsk(behind: true) { present(ask) }
      return
    case .asking(let ask):
      if session.isLive, !chat.isLoading, pendingAsk(behind: true, again: true)?.requestId != ask.requestId {
        // answered somewhere else
        speaker.stop()
        if answering != nil {
          answering = nil
          mic.stop()
        }
        unclear = false
        rest()
      }
      return
    case .sending, .waiting, .replying:
      break
    }
    // a question from before this turn counts too: the turn waits behind it
    if let ask = pendingAsk() {
      present(ask)
      return
    }
    guard let after = rowsAfterTurn() else { return }
    let landed = after.filter { $0.isBot && $0.kind == "text" && !($0.text ?? "").isEmpty }
    let live = chat.streamingReply.flatMap { $0.text.isEmpty ? nil : $0.text }
    let text = live ?? landed.last?.text ?? ""
    let finished = !landed.isEmpty && live == nil && !chat.isWorking
    guard !text.isEmpty else {
      if endedWithoutWords() { phase = .failed(.noReply(turnWords)) }
      return
    }
    // the words show once the reply is whole, as on the desktop; speaking may start on the live words before that
    if let whole = landed.last?.text, !whole.isEmpty, whole != reply {
      if !replyArrived {
        replyArrived = true
        Haptic.play(.notification)
      }
      reply = whole
    }
    phase = .replying
    let sentences = speech.next(landed: landed.map { ($0.id, $0.text ?? "") }, live: live)
    if !reading && speakAloud { for sentence in sentences { speaker.enqueue(sentence) } }
    if finished {
      sendId = nil
      anchorId = nil
      speaker.close()
    }
  }

  /// What this turn said, when it was a message: an answered card cannot be said again.
  private var turnWords: String? { sendId == nil ? nil : said }

  /// The bot worked on this turn and has been still for a moment without a reply or a question.
  private func endedWithoutWords() -> Bool {
    if chat.isWorking {
      worked = true
      quietSince = nil
      return false
    }
    guard session.isLive, !chat.isLoading else { return false }
    if let sendId, !(chat.sendStates[sendId] == nil) { return false }
    guard let since = quietSince else {
      quietSince = .now
      return false
    }
    // a turn that ended while nobody watched was never seen working
    return ContinuousClock.now - since > (failedRow() ? .seconds(1) : worked ? .seconds(3) : .seconds(25))
  }

  /// The place stored an error row for this turn (the chat hides those).
  private func failedRow() -> Bool {
    let start = chat.messages.lastIndex { sendId != nil ? $0.sendId == sendId : $0.id == anchorId }
    guard let start else { return false }
    return chat.messages[(start + 1)...].contains { $0.isBot && $0.kind == "activity" && ($0.tool?.name.hasPrefix("error:") ?? false) }
  }

  private static func delivered(_ state: SendState?) -> Bool {
    switch state {
    case nil, .queued: true
    case .sending, .failed: false
    }
  }

  private func present(_ ask: WatchAsk) {
    guard phase != .asking(ask) else { return }
    unclear = false
    shownAsks.insert(ask.requestId)
    pendingScript = nil
    phase = .asking(ask)
    Haptic.play(.notification)
    if spokenAsk != ask.requestId, !reading, speakAloud {
      spokenAsk = ask.requestId
      speaker.begin()
      speaker.enqueue(ask.spoken)
      speaker.close()
    }
  }

  /// The reply (or question) was said in full.
  private func spoken() {
    switch phase {
    case .replying:
      guard sendId == nil else { return }
      phase = .idle
      if handsFree { Task { await listenByItself() } }
    case .asking:
      if handsFree, !muted, !mic.isOn, script != nil || AVAudioApplication.shared.recordPermission == .granted { Task { await listenForAnswer() } }
    default:
      break
    }
  }

  /// Listens for a spoken answer while the question stays on screen.
  private func listenForAnswer() async {
    guard case .asking(let ask) = phase, ask.approval?.needsTap != true, !reading, front, aiAllowed, WatchAnswerTurn.mayListen(speaking: speaker.speaking) else { return }
    do throws(WatchMic.Failure) {
      let line = script
      script = nil
      try await mic.start(script: line.map { WatchScript(line: $0) })
      pendingScript = line
      unclear = false
      Haptic.play(.start)
      answerTurn.listening(to: ask.requestId)
      answering = ask
    } catch {
      // the card keeps its buttons
      if error != .superseded { Haptic.play(.failure) }
    }
  }

  @ObservationIgnored private var answering: WatchAsk?

  /// Stops speaking and listening; the conversation waits for a tap.
  func hush() {
    owesListening = false
    quiet()
  }

  private func quiet() {
    speaker.stop()
    stopListening()
    if phase == .replying, sendId == nil { phase = .idle }
  }

  /// The call's mute key: stops the microphone and keeps it off, or turns it back on and listens.
  func toggleMute() async {
    if muted {
      await listen()
    } else {
      muted = true
      Haptic.play(.stop)
      stopListening()
    }
  }

  /// Hangs up: the conversation stops, forgets this turn and waits for the next one.
  func end() {
    reset()
    leave()
    Haptic.play(.stop)
  }
}

/// The call keys that outlive a launch.
enum WatchCallKeys {
  private static let speakKey = "dusk.watch.speakAloud"
  static var speakAloud: Bool {
    get { UserDefaults.standard.object(forKey: speakKey) as? Bool ?? true }
    set { UserDefaults.standard.set(newValue, forKey: speakKey) }
  }
}

/// The last bot talked to from the wrist, kept across launches.
enum WatchFocus {
  private static let key = "dusk.watch.focus"
  static var botId: String? { UserDefaults.standard.string(forKey: key) }
  static func set(_ id: String) { UserDefaults.standard.set(id, forKey: key) }
}

/// The watch's taps on the wrist, fired on the frame the thing they mark happens.
enum Haptic {
  static func play(_ type: WKHapticType) {
    WKInterfaceDevice.current().play(type)
  }
}
