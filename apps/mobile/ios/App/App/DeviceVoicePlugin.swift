import AVFoundation
import Capacitor

/// The phone's own voice (AVSpeechSynthesizer) for a server with none. The web view's speechSynthesis is muted by the
/// silent switch and lists no Premium or Enhanced voices, so calls speak through this instead, on the app's audio
/// session in playback: it plays with the switch on and hands the session back to the recognizer between turns.
@objc(DeviceVoicePlugin)
public class DeviceVoicePlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "DeviceVoicePlugin"
    public let jsName = "DuskVoice"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    // all state below is touched on the main thread only
    private var synthesizer: AVSpeechSynthesizer?
    private var pending: [ObjectIdentifier: (call: CAPPluginCall, id: Int)] = [:]
    private var release: DispatchWorkItem?

    private func speaker() -> AVSpeechSynthesizer {
        if let synthesizer { return synthesizer }
        let made = AVSpeechSynthesizer()
        made.usesApplicationAudioSession = true
        made.delegate = self
        synthesizer = made
        return made
    }

    /// The most natural installed voice for a language in its region (a pt-PT voice reads Brazilian Portuguese with a
    /// Lisbon accent), then Premium, then Enhanced, then the default one, never a novelty or Personal Voice. A tag without a
    /// region prefers the phone's own region.
    static func voice(for identifier: String?) -> AVSpeechSynthesisVoice? {
        let wanted = Locale(identifier: (identifier?.isEmpty == false ? identifier! : AVSpeechSynthesisVoice.currentLanguageCode()))
        guard let language = wanted.language.languageCode?.identifier else { return nil }
        let region = wanted.region?.identifier ?? Locale.current.region?.identifier
        let voices = AVSpeechSynthesisVoice.speechVoices().filter { voice in
            !voice.voiceTraits.contains(.isNoveltyVoice) && !voice.voiceTraits.contains(.isPersonalVoice)
                && Locale(identifier: voice.language).language.languageCode?.identifier == language
        }
        func score(_ voice: AVSpeechSynthesisVoice) -> Int {
            let quality = voice.quality == .premium ? 30 : voice.quality == .enhanced ? 20 : 0
            let sameRegion = Locale(identifier: voice.language).region?.identifier == region ? 100 : 0
            return quality + sameRegion
        }
        return voices.max { score($0) < score($1) } ?? AVSpeechSynthesisVoice(language: wanted.identifier.replacingOccurrences(of: "_", with: "-"))
    }

    @objc func speak(_ call: CAPPluginCall) {
        let text = call.getString("text")?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let id = call.getInt("id") ?? 0
        let language = call.getString("language")
        let rate = Float(call.getDouble("rate") ?? 1)
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            guard !text.isEmpty else { return call.resolve(["status": "done"]) }
            self.release?.cancel()
            self.release = nil
            let audio = AVAudioSession.sharedInstance()
            do {
                if audio.category != .playback || audio.mode != .spokenAudio {
                    try audio.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
                }
                try audio.setActive(true)
            } catch {
                return call.resolve(["status": "failed"])
            }
            let utterance = AVSpeechUtterance(string: text)
            utterance.voice = Self.voice(for: language)
            utterance.rate = min(AVSpeechUtteranceMaximumSpeechRate, max(AVSpeechUtteranceMinimumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * rate))
            self.pending[ObjectIdentifier(utterance)] = (call, id)
            self.speaker().speak(utterance)
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return call.resolve() }
            self.synthesizer?.stopSpeaking(at: .immediate)
            for (_, waiting) in self.pending { waiting.call.resolve(["status": "stopped"]) }
            self.pending.removeAll()
            self.releaseSoon()
            call.resolve()
        }
    }

    private func settle(_ utterance: AVSpeechUtterance, _ status: String) {
        guard let waiting = pending.removeValue(forKey: ObjectIdentifier(utterance)) else { return }
        waiting.call.resolve(["status": status])
        if pending.isEmpty { releaseSoon() }
    }

    /// Other audio comes back once the voice has been quiet a moment, unless the recognizer has taken the session.
    private func releaseSoon() {
        release?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self, self.pending.isEmpty else { return }
            let audio = AVAudioSession.sharedInstance()
            guard audio.category == .playback, audio.mode == .spokenAudio else { return }
            try? audio.setActive(false, options: .notifyOthersOnDeactivation)
        }
        release = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5, execute: work)
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let waiting = self.pending[ObjectIdentifier(utterance)] else { return }
            self.notifyListeners("start", data: ["id": waiting.id])
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in self?.settle(utterance, "done") }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in self?.settle(utterance, "stopped") }
    }
}
