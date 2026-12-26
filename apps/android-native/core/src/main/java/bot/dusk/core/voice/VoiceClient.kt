package bot.dusk.core.voice

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.model.SendAnswer
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.RawAnswer
import bot.dusk.core.voice.VoiceException.NotConfigured
import bot.dusk.core.voice.VoiceException.NotReady
import bot.dusk.core.voice.VoiceException.Unavailable
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.UUID

/**
 * The HTTP half of a take-turns voice call with one place (protocol 2.14): the built-in voice's status and models,
 * speech in, speech out, and the spoken lines sent into the chat.
 */
class VoiceClient(private val api: ApiClient, private val clock: () -> Long = System::currentTimeMillis) {

    suspend fun status(): VoiceStatus = api.get(LOCAL)

    /** Asks the place for the built-in voice's models; a call's request outranks the background download. */
    suspend fun prepare(wait: Boolean = false): VoiceModel = refusing(::Unavailable) {
        val body = api.jsonBody(PrepareBody.serializer(), PrepareBody(wait.takeIf { it }))
        val answer = api.send("POST", "$LOCAL/prepare", body = body, timeoutMs = if (wait) PREPARE_WAIT_MS else null)
        api.decode(PrepareAnswer.serializer(), answer).model
    }

    /**
     * Waits until [half] of the built-in voice is ready: true when it is, false after [timeoutMs]. A failed download is
     * asked for again once a minute. Throws [VoiceException.Unavailable] when the computer cannot run it.
     */
    suspend fun awaitReady(half: VoiceHalf, pollMs: Long = 1_000, timeoutMs: Long = 10 * 60_000): Boolean {
        val first = status()
        if (!first.available) throw VoiceException.Unavailable("the built-in voice can't run on this computer")
        if (first.model.ready(half)) return true
        ask()
        val askedAt = clock()
        return withTimeoutOrNull(timeoutMs) { poll(half, pollMs, askedAt) } ?: false
    }

    private suspend fun poll(half: VoiceHalf, pollMs: Long, firstAsk: Long): Boolean {
        var askedAt = firstAsk
        while (true) {
            delay(pollMs)
            val now = try {
                status()
            } catch (e: DuskException) {
                if (e is DuskException.Unauthorized) throw e
                null
            } ?: continue
            if (!now.available) throw VoiceException.Unavailable("the built-in voice can't run on this computer")
            if (now.model.ready(half)) return true
            if (now.model.phase == VoicePhase.Failed && clock() - askedAt > REPREPARE_MS) {
                askedAt = clock()
                ask()
            }
        }
    }

    private suspend fun ask() {
        try {
            prepare()
        } catch (e: DuskException) {
            if (e is DuskException.Unauthorized) throw e
        }
    }

    /** The built-in voice hears a turn ([partial]: a turn still being spoken). [wav] is from [Wav.encode]. */
    suspend fun transcribe(wav: ByteArray, partial: Boolean = false): String {
        limit(wav.size, LOCAL_TRANSCRIBE_MAX_BYTES, "audio")
        return refusing(::NotReady) {
            heard(api.send("POST", "$LOCAL/transcribe", mapOf("partial" to if (partial) "1" else null), wav.toRequestBody(WAV)))
        }
    }

    /** The place's own hearing key (Deepgram, OpenAI, ...) hears a turn. */
    suspend fun transcribeServer(wav: ByteArray, language: String?): String {
        limit(wav.size, SERVER_TRANSCRIBE_MAX_BYTES, "audio")
        return refusing(::NotConfigured) {
            heard(api.send("POST", "$TTS/transcribe", mapOf("language" to (language ?: "")), wav.toRequestBody(WAV)))
        }
    }

    /** The built-in voice says [text]; WAV bytes. [speed] is clamped by the place to 0.7..1.4. */
    suspend fun speak(text: String, voice: String? = null, speed: Double? = null): SpokenAudio {
        val line = line(text, LOCAL_SPEAK_MAX_CHARS)
        val body = SpeakBody(line, voice, speed?.takeIf { it.isFinite() })
        return refusing(::NotReady) { audio(api.send("POST", "$LOCAL/speak", body = api.jsonBody(SpeakBody.serializer(), body))) }
    }

    /** The voice the place's account set up (ElevenLabs, Fish, ...) says [text]; its bytes, often MP3. */
    suspend fun speakAccount(text: String, voiceId: String?): SpokenAudio {
        val line = line(text, ACCOUNT_SPEAK_MAX_CHARS)
        val body = AccountSpeakBody(line, voiceId)
        return refusing(::NotConfigured) { audio(api.send("POST", "$TTS/speak", body = api.jsonBody(AccountSpeakBody.serializer(), body))) }
    }

    /** A reply split into the lines to speak, the first one short; just [text] when the place does not split it. */
    suspend fun prepareText(text: String): List<String> = try {
        val answer = api.send("POST", "$TTS/prepare", body = api.jsonBody(PrepareTextBody.serializer(), PrepareTextBody(text)))
        api.decode(PreparedText.serializer(), answer).utterances ?: listOf(text)
    } catch (e: DuskException) {
        if (e is DuskException.Network || e is DuskException.Unauthorized) throw e
        listOf(text)
    }

    /** Sends what the person said during call [callId] into the chat, so the bot answers it as speech. */
    suspend fun sendSpoken(botId: String, threadId: String, text: String, callId: String, sendId: String = ChatRepository.newSendId()): SendAnswer {
        require(CALL_ID.matches(callId)) { "callId must match ${CALL_ID.pattern}" }
        require(text.isNotBlank()) { "text required" }
        return api.json<VoiceSendBody, SendAnswer>("POST", "/api/bots/$botId/messages", VoiceSendBody(text, threadId, sendId, VoiceCallRef(callId)))
    }

    private fun heard(answer: RawAnswer): String = api.decode(Heard.serializer(), answer).text.orEmpty().trim()

    private fun audio(answer: RawAnswer) = SpokenAudio(answer.body, answer.headers["content-type"] ?: "audio/wav")

    private inline fun <T> refusing(conflict: (String, Throwable) -> VoiceException, block: () -> T): T = try {
        block()
    } catch (e: DuskException.Conflict) {
        throw conflict(e.detail, e)
    } catch (e: DuskException.Http) {
        if (e.status == 413) throw VoiceException.TooLong(e.detail, null, e)
        throw e
    }

    companion object {
        private const val LOCAL = "/api/voice/local"
        private const val TTS = "/api/tts"
        private val WAV = "audio/wav".toMediaType()
        private const val PREPARE_WAIT_MS = 30 * 60_000L
        private const val REPREPARE_MS = 60_000L
        /** server/routes/local-voice.ts LOCAL_TRANSCRIBE_MAX_BYTES */
        const val LOCAL_TRANSCRIBE_MAX_BYTES = 2 * 1024 * 1024
        /** server/routes/tts.ts TRANSCRIBE_MAX_BYTES */
        const val SERVER_TRANSCRIBE_MAX_BYTES = 12 * 1024 * 1024
        /** server/routes/local-voice.ts LOCAL_SPEAK_MAX_CHARS */
        const val LOCAL_SPEAK_MAX_CHARS = 600
        /** server/routes/tts.ts, the hosted voice's per-line ceiling */
        const val ACCOUNT_SPEAK_MAX_CHARS = 500
        /** server/local-voice/call-note.ts CALL_ID */
        val CALL_ID = Regex("^[\\w-]{8,80}$")

        fun newCallId(): String = "vc-" + UUID.randomUUID().toString().replace("-", "")

        private fun limit(size: Int, max: Int, what: String) {
            if (size > max) throw VoiceException.TooLong("$what exceeds $max bytes", max)
        }

        private fun line(text: String, max: Int): String {
            val line = text.trim()
            require(line.isNotEmpty()) { "text required" }
            if (line.length > max) throw VoiceException.TooLong("spoken lines are limited to $max characters", max)
            return line
        }
    }
}
