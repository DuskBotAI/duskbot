import AVFAudio
import Foundation

/// How fast and in which language a bot's replies are spoken and heard, kept on this phone per bot.
enum BotVoicePrefs {
  static let speeds: [Double] = [0.5, 0.75, 1, 1.25, 1.5, 2]
  /// "auto" detects the language from what is said.
  static let languages = ["auto", "en", "ar-EG", "ar-SA", "ar-AE", "bn", "ca", "zh-CN", "da", "nl", "fi", "fr", "de", "hi", "hu", "id", "it",
                          "ja", "ko", "pl", "pt-BR", "pt-PT", "ru", "es-MX", "es-ES", "sv", "th", "tr", "vi"]

  private static func key(_ botId: String, _ name: String) -> String { "dusk.botVoice.\(botId).\(name)" }

  static func speed(_ botId: String?) -> Double {
    guard let botId else { return 1 }
    let value = UserDefaults.standard.double(forKey: key(botId, "speed"))
    return speeds.contains(value) ? value : 1
  }

  static func setSpeed(_ speed: Double, for botId: String) {
    if speed == 1 { UserDefaults.standard.removeObject(forKey: key(botId, "speed")) } else { UserDefaults.standard.set(speed, forKey: key(botId, "speed")) }
  }

  /// The chosen language, nil for auto-detect.
  static func language(_ botId: String?) -> String? {
    guard let botId, let value = UserDefaults.standard.string(forKey: key(botId, "language")), value != "auto", languages.contains(value) else { return nil }
    return value
  }

  static func setLanguage(_ language: String?, for botId: String) {
    if let language, language != "auto" { UserDefaults.standard.set(language, forKey: key(botId, "language")) } else { UserDefaults.standard.removeObject(forKey: key(botId, "language")) }
  }

  static func speedLabel(_ speed: Double) -> String {
    speed == speed.rounded() ? "\(Int(speed))x" : "\(speed.formatted(.number.precision(.fractionLength(0...2))))x"
  }

  static func languageName(_ code: String?) -> String {
    guard let code, code != "auto" else { return "Auto-detect" }
    return Locale.current.localizedString(forIdentifier: code) ?? code
  }

  /// The phone voice's rate for `speed`, inside what the synthesizer allows.
  static func utteranceRate(_ speed: Double) -> Float {
    min(AVSpeechUtteranceMaximumSpeechRate, max(AVSpeechUtteranceMinimumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(speed)))
  }
}
