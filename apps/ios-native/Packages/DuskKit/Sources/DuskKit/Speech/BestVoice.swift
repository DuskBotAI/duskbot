import AVFAudio
import Foundation
import NaturalLanguage
import os

/// One voice the device can speak with, reduced to what choosing needs.
public struct VoiceCandidate: Sendable, Equatable {
  public enum Quality: Int, Sendable, Comparable {
    case compact = 1, enhanced = 2, premium = 3
    public static func < (a: Quality, b: Quality) -> Bool { a.rawValue < b.rawValue }
  }

  public var identifier: String
  public var name: String
  /// BCP 47, as the system names it ("en-US", "zh-CN").
  public var language: String
  public var quality: Quality
  /// Novelty voices (Bells, Bubbles…) and the person's own Personal Voice are never picked.
  public var excluded: Bool

  public init(identifier: String, name: String, language: String, quality: Quality, excluded: Bool = false) {
    self.identifier = identifier
    self.name = name
    self.language = language
    self.quality = quality
    self.excluded = excluded
  }
}

/// Picks the most natural on-device voice for what is about to be said: the reply's language is read from its words,
/// then premium beats enhanced beats compact, the voice the person chose in Spoken Content wins a tie, then their region.
public enum BestVoice {
  private static let log = Logger(subsystem: "bot.dusk.mobile", category: "voice")

  // MARK: language

  /// The language `text` is written in as a voice language ("en", "es", "zh-CN"), or `hint` when the text is too short
  /// or too mixed to tell.
  public static func language(of text: String, hint: String? = nil) -> String? {
    let sample = text.trimmingCharacters(in: .whitespacesAndNewlines)
    let recognizer = NLLanguageRecognizer()
    recognizer.processString(String(sample.prefix(600)))
    guard let (found, confidence) = recognizer.languageHypotheses(withMaximum: 1).first else { return hint }
    let letters = sample.unicodeScalars.filter { CharacterSet.letters.contains($0) }.count
    let ideographic = sample.unicodeScalars.contains { $0.properties.isIdeographic }
    let enough = ideographic ? letters >= 2 : letters >= 12
    if !enough || confidence < 0.5 { return hint ?? (confidence >= 0.3 ? voiceLanguage(found) : nil) }
    return voiceLanguage(found)
  }

  /// NaturalLanguage's codes in the shape voices use.
  static func voiceLanguage(_ language: NLLanguage) -> String {
    switch language {
    case .simplifiedChinese: "zh-CN"
    case .traditionalChinese: "zh-TW"
    case .norwegian: "nb"
    default: language.rawValue
    }
  }

  static func base(_ language: String) -> String {
    String(language.split(separator: "-").first ?? Substring(language)).lowercased()
  }

  // MARK: choosing

  /// The best voice in `voices` for `language`. `preferred` is the identifier the system offers as that language's
  /// voice (the person's Spoken Content choice); `region` is the person's region ("US"), used to keep their accent.
  public static func choose(for language: String, from voices: [VoiceCandidate], preferred: String? = nil,
                            region: String? = nil) -> VoiceCandidate? {
    let want = language.lowercased()
    let wantBase = base(language)
    let wantRegion = want.contains("-") ? String(want.split(separator: "-").last ?? "") : region?.lowercased()
    let usable = voices.filter { !$0.excluded && base($0.language) == wantBase }
    let exact = usable.filter { $0.language.lowercased() == want }
    // a script or country the language names ("zh-TW") is a different spoken language, not an accent
    let pool = want.contains("-") && wantBase == "zh" && !exact.isEmpty ? exact : usable
    return pool.max { a, b in ranks(a, below: b, preferred: preferred, region: wantRegion) }
  }

  /// Quality first, then the person's own pick, then their accent; the identifier keeps the order stable.
  private static func ranks(_ a: VoiceCandidate, below b: VoiceCandidate, preferred: String?, region: String?) -> Bool {
    func key(_ voice: VoiceCandidate) -> (Int, Int, Int, Int) {
      let voiceRegion = voice.language.split(separator: "-").dropFirst().first.map { $0.lowercased() }
      return (voice.quality.rawValue, tier(voice.identifier), voice.identifier == preferred ? 1 : 0, region != nil && voiceRegion == region ? 1 : 0)
    }
    let (ka, kb) = (key(a), key(b))
    return ka != kb ? ka < kb : a.identifier > b.identifier
  }

  /// The system reports its smallest voices and its old synthesizers (Fred, Albert, the Eloquence set) with the same
  /// quality as compact ones, but they sound far more robotic.
  static func tier(_ identifier: String) -> Int {
    if identifier.hasPrefix("com.apple.speech.synthesis.") || identifier.hasPrefix("com.apple.eloquence.") { return 0 }
    return identifier.contains("super-compact") ? 1 : 2
  }

  /// Whether the best voice for `language` is only a compact one, so a download in Settings would sound better.
  public static func needsBetterVoice(for language: String, from voices: [VoiceCandidate]) -> Bool {
    guard let best = choose(for: language, from: voices) else { return true }
    return best.quality == .compact
  }

  // MARK: the device

  /// The device's voices, read once and again whenever the system's set changes (a download finishes).
  @MainActor public static var installed: [VoiceCandidate] {
    if let cached = Installed.voices { return cached }
    let voices = AVSpeechSynthesisVoice.speechVoices().map(candidate)
    Installed.voices = voices
    Installed.watch()
    return voices
  }

  /// Reads the device's voices again on next use.
  @MainActor public static func reloadVoices() {
    Installed.voices = nil
  }

  @MainActor private enum Installed {
    static var voices: [VoiceCandidate]?
    static var observer: (any NSObjectProtocol)?

    static func watch() {
      guard observer == nil else { return }
      observer = NotificationCenter.default.addObserver(forName: AVSpeechSynthesizer.availableVoicesDidChangeNotification,
                                                        object: nil, queue: .main) { _ in
        MainActor.assumeIsolated { voices = nil }
      }
    }
  }

  static func candidate(_ voice: AVSpeechSynthesisVoice) -> VoiceCandidate {
    let quality: VoiceCandidate.Quality = switch voice.quality {
    case .premium: .premium
    case .enhanced: .enhanced
    default: .compact
    }
    let excluded = voice.voiceTraits.contains(.isNoveltyVoice) || voice.voiceTraits.contains(.isPersonalVoice)
    return VoiceCandidate(identifier: voice.identifier, name: voice.name, language: voice.language, quality: quality, excluded: excluded)
  }

  /// The person's own language and region, for when a reply's language can't be told.
  public static var personLanguage: String { Locale.preferredLanguages.first ?? Locale.current.identifier(.bcp47) }

  /// The languages the person set on the phone, first choice first, each with the phone's region when it names none.
  /// `Locale.current` is no use here: iOS gives an app the language it is translated into, English, whatever the person speaks.
  public static var personLocales: [Locale] {
    let region = Locale.current.region?.identifier
    return Locale.preferredLanguages.map { tag in
      let locale = Locale(identifier: tag)
      guard locale.region == nil, let region else { return locale }
      return Locale(identifier: "\(tag)-\(region)")
    }
  }

  /// The device voice to say `text` with, its language read from the words (`hint` when they are too few).
  @MainActor public static func voice(for text: String, hint: String? = nil) -> AVSpeechSynthesisVoice? {
    let language = language(of: text, hint: hint) ?? personLanguage
    return voice(language: language)
  }

  @MainActor public static func voice(language: String) -> AVSpeechSynthesisVoice? {
    let personBase = base(personLanguage)
    let region = base(language) == personBase ? Locale.current.region?.identifier : nil
    let systemPick = AVSpeechSynthesisVoice(language: language)?.identifier
    if let best = choose(for: language, from: installed, preferred: systemPick, region: region) {
      log.info("voice for \(language, privacy: .public): \(best.identifier, privacy: .public) quality \(best.quality.rawValue)")
      return AVSpeechSynthesisVoice(identifier: best.identifier)
    }
    return AVSpeechSynthesisVoice(language: language) ?? AVSpeechSynthesisVoice(language: personLanguage)
  }

  /// Whether the person's own language only has compact voices on this device.
  @MainActor public static var needsBetterVoice: Bool {
    needsBetterVoice(for: personLanguage, from: installed)
  }

  /// One sentence ready to speak: the best voice, the person's Spoken Content rate and pitch when they set them.
  @MainActor public static func utterance(_ sentence: String, language: String?) -> AVSpeechUtterance {
    let utterance = AVSpeechUtterance(string: sentence)
    utterance.voice = language.map { voice(language: $0) } ?? voice(for: sentence)
    utterance.prefersAssistiveTechnologySettings = true
    utterance.postUtteranceDelay = 0.06
    return utterance
  }

  // MARK: the audio session

  #if !os(macOS)
  /// Plays speech over other audio, which is turned down while it talks.
  public static func activateReading() {
    let session = AVAudioSession.sharedInstance()
    try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
    try? session.setActive(true)
  }

  public static func deactivateReading() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
  #endif
}
