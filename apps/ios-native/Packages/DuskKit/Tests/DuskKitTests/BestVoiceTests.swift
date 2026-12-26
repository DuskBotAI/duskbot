import Foundation
import Testing
@testable import DuskKit

@Suite struct BestVoiceTests {
  // MARK: language

  @Test(arguments: [
    ("Sure, I moved the meeting to Thursday afternoon and told everyone.", "en"),
    ("Claro, he movido la reunión al jueves por la tarde y avisé a todos.", "es"),
    ("Bien sûr, j'ai déplacé la réunion à jeudi après-midi et prévenu tout le monde.", "fr"),
    ("Klar, ich habe das Treffen auf Donnerstagnachmittag verschoben.", "de"),
    ("好的，我已经把会议改到星期四下午，并通知了大家。", "zh-CN"),
    ("はい、会議を木曜日の午後に移動して、皆さんに伝えました。", "ja"),
    ("मैंने मीटिंग को गुरुवार दोपहर में बदल दिया है और सबको बता दिया है।", "hi"),
  ])
  func `a reply's language is read from its words`(text: String, language: String) {
    #expect(BestVoice.language(of: text) == language)
  }

  @Test func `a few words keep the reply's language`() {
    #expect(BestVoice.language(of: "OK.", hint: "es") == "es")
    #expect(BestVoice.language(of: "Sí.", hint: "es") == "es")
  }

  @Test func `a clear sentence wins over the hint`() {
    #expect(BestVoice.language(of: "Je pense que nous devrions partir demain matin très tôt.", hint: "en") == "fr")
  }

  // MARK: choosing

  private let voices = [
    VoiceCandidate(identifier: "com.apple.voice.compact.en-US.Samantha", name: "Samantha", language: "en-US", quality: .compact),
    VoiceCandidate(identifier: "com.apple.voice.enhanced.en-GB.Serena", name: "Serena", language: "en-GB", quality: .enhanced),
    VoiceCandidate(identifier: "com.apple.voice.premium.en-US.Zoe", name: "Zoe", language: "en-US", quality: .premium),
    VoiceCandidate(identifier: "com.apple.voice.premium.en-GB.Jamie", name: "Jamie", language: "en-GB", quality: .premium),
    VoiceCandidate(identifier: "com.apple.speech.synthesis.voice.Bubbles", name: "Bubbles", language: "en-US", quality: .premium, excluded: true),
    VoiceCandidate(identifier: "com.apple.voice.compact.es-ES.Monica", name: "Mónica", language: "es-ES", quality: .compact),
    VoiceCandidate(identifier: "com.apple.voice.enhanced.es-MX.Paulina", name: "Paulina", language: "es-MX", quality: .enhanced),
    VoiceCandidate(identifier: "com.apple.voice.compact.zh-CN.Tingting", name: "Tingting", language: "zh-CN", quality: .compact),
    VoiceCandidate(identifier: "com.apple.voice.enhanced.zh-TW.Meijia", name: "Meijia", language: "zh-TW", quality: .enhanced),
  ]

  @Test func `premium beats enhanced beats compact`() {
    #expect(BestVoice.choose(for: "es", from: voices)?.name == "Paulina")
    #expect(BestVoice.choose(for: "en", from: Array(voices.prefix(2)))?.name == "Serena")
  }

  @Test func `the person's region breaks a tie in quality`() {
    #expect(BestVoice.choose(for: "en", from: voices, region: "US")?.name == "Zoe")
    #expect(BestVoice.choose(for: "en", from: voices, region: "GB")?.name == "Jamie")
    #expect(BestVoice.choose(for: "en-GB", from: voices)?.name == "Jamie")
  }

  @Test func `the voice the person chose wins a tie`() {
    #expect(BestVoice.choose(for: "en", from: voices, preferred: "com.apple.voice.premium.en-GB.Jamie", region: "US")?.name == "Jamie")
  }

  @Test func `the person's choice never beats a better voice`() {
    #expect(BestVoice.choose(for: "en", from: voices, preferred: "com.apple.voice.compact.en-US.Samantha")?.name != "Samantha")
  }

  @Test func `a super-compact voice loses to a compact one, accent or not`() {
    let small = [
      VoiceCandidate(identifier: "com.apple.voice.super-compact.en-IN.Rishi", name: "Rishi", language: "en-IN", quality: .compact),
      VoiceCandidate(identifier: "com.apple.voice.compact.en-US.Samantha", name: "Samantha", language: "en-US", quality: .compact),
    ]
    #expect(BestVoice.choose(for: "en", from: small, region: "IN")?.name == "Samantha")
  }

  @Test func `the old synthesizers are a last resort`() {
    let old = [
      VoiceCandidate(identifier: "com.apple.speech.synthesis.voice.Fred", name: "Fred", language: "en-US", quality: .compact),
      VoiceCandidate(identifier: "com.apple.eloquence.en-US.Eddy", name: "Eddy", language: "en-US", quality: .compact),
      VoiceCandidate(identifier: "com.apple.voice.super-compact.en-IN.Rishi", name: "Rishi", language: "en-IN", quality: .compact),
    ]
    #expect(BestVoice.choose(for: "en", from: old, preferred: "com.apple.speech.synthesis.voice.Fred")?.name == "Rishi")
  }

  @Test func `novelty and personal voices are never picked`() {
    let onlyBubbles = [voices[4], voices[0]]
    #expect(BestVoice.choose(for: "en", from: onlyBubbles)?.name == "Samantha")
  }

  @Test func `Mandarin and Taiwanese Mandarin are different voices`() {
    #expect(BestVoice.choose(for: "zh-CN", from: voices)?.name == "Tingting")
    #expect(BestVoice.choose(for: "zh-TW", from: voices)?.name == "Meijia")
  }

  @Test func `no voice for the language is nil`() {
    #expect(BestVoice.choose(for: "ko", from: voices) == nil)
  }

  @Test func `compact only asks for a better voice`() {
    #expect(BestVoice.needsBetterVoice(for: "zh-CN", from: voices))
    #expect(!BestVoice.needsBetterVoice(for: "en", from: voices))
    #expect(BestVoice.needsBetterVoice(for: "ko", from: voices))
  }

  // MARK: markdown

  @Test func `markdown is said as words`() {
    let markdown = """
    ## Plan
    - **Move** the [meeting](https://x.com/a) to `Thursday`.
    ```swift
    let x = 1
    ```
    > Note: ~~old~~ new.
    """
    let plain = SpokenText.plain(markdown)
    #expect(!plain.contains("**"))
    #expect(!plain.contains("https"))
    #expect(!plain.contains("let x"))
    #expect(!plain.contains("#"))
    #expect(!plain.contains("`"))
    #expect(plain.contains("Move the meeting to Thursday."))
    #expect(plain.contains("Note: old new."))
  }

  @Test func `tables lose their rules`() {
    let plain = SpokenText.plain("| a | b |\n|---|---|\n| 1 | 2 |")
    #expect(!plain.contains("|"))
    #expect(!plain.contains("---"))
  }

  @Test func `a finished reply splits into sentences`() {
    #expect(SpokenText.sentences(of: "Hi there. **Done** now!\nNext line") == ["Hi there.", "Done now!", "Next line"])
    #expect(SpokenText.sentences(of: "好的。我改好了！") == ["好的。", "我改好了！"])
  }

  @Test func `a streaming reply holds its unfinished sentence`() {
    let (sentences, offset) = SpokenText.sentences(in: "One. Two", from: 0, final: false)
    #expect(sentences == ["One."])
    #expect(offset == 4)
  }
}
