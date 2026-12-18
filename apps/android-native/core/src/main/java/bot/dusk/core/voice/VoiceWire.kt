package bot.dusk.core.voice

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class VoicePhase {
    @SerialName("missing") Missing,
    @SerialName("downloading") Downloading,
    @SerialName("ready") Ready,
    @SerialName("failed") Failed,
}

/** The two halves of the built-in voice: hearing (speech to text) and speaking (text to speech). */
enum class VoiceHalf { Hear, Speak }

/** The built-in voice's models (server/local-voice/models.ts DownloadState). */
@Serializable
data class VoiceModel(
    val phase: VoicePhase = VoicePhase.Missing,
    val hear: Boolean? = null,
    val speak: Boolean? = null,
    val received: Long? = null,
    val total: Long? = null,
    val error: String? = null,
    val background: Boolean? = null,
) {
    fun ready(half: VoiceHalf): Boolean =
        phase == VoicePhase.Ready || when (half) {
            VoiceHalf.Hear -> hear == true
            VoiceHalf.Speak -> speak == true
        }
}

@Serializable
data class BuiltInVoice(val id: String, val label: String? = null, val accent: String? = null)

/** `GET /api/voice/local`. */
@Serializable
data class VoiceStatus(
    val available: Boolean = false,
    val model: VoiceModel = VoiceModel(),
    val voices: List<BuiltInVoice> = emptyList(),
    val defaultVoice: String? = null,
)

@Serializable
data class VoiceCallRef(val callId: String)

/** A spoken line sent into the chat during a call: `POST /api/bots/:id/messages` with `voiceCall`. */
@Serializable
data class VoiceSendBody(val text: String, val threadId: String, val sendId: String, val voiceCall: VoiceCallRef)

/** Audio a voice answered with; [mime] is its content type (`audio/wav` from the built-in voice). */
class SpokenAudio(val bytes: ByteArray, val mime: String)

@Serializable
internal data class PrepareBody(val wait: Boolean? = null)

@Serializable
internal data class PrepareAnswer(val model: VoiceModel = VoiceModel())

@Serializable
internal data class Heard(val text: String? = null)

@Serializable
internal data class SpeakBody(val text: String, val voice: String? = null, val speed: Double? = null)

@Serializable
internal data class AccountSpeakBody(val text: String, val voiceId: String? = null)

@Serializable
internal data class PrepareTextBody(val text: String)

@Serializable
internal data class PreparedText(val utterances: List<String>? = null)
