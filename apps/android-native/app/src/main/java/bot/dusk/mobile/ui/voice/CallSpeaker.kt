package bot.dusk.mobile.ui.voice

import android.content.Context
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaPlayer
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.Locale
import java.util.UUID
import kotlin.coroutines.resume
import kotlin.math.exp
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/** The place's own voice routes (protocol.md 2.14). */
internal class PlaceVoice(private val api: ApiClient) {
    /** `GET /api/voice/local`: whether the place has a built-in voice, and which halves of it are ready. */
    class Status(val available: Boolean, val hear: Boolean, val speak: Boolean, val phase: String?)

    /** What the place's settings say about hearing and speaking with an account key. */
    class Keys(val serverHears: Boolean, val accountSpeaks: Boolean)

    suspend fun status(): Status? = runCatching {
        val o = DuskJson.parseToJsonElement(api.send("GET", "/api/voice/local", timeoutMs = 5_000).text).jsonObject
        val model = o["model"] as? JsonObject
        val phase = model?.get("phase")?.jsonPrimitive?.contentOrNull
        Status(
            available = o["available"]?.jsonPrimitive?.booleanOrNull == true,
            hear = phase == "ready" || model?.get("hear")?.jsonPrimitive?.booleanOrNull == true,
            speak = phase == "ready" || model?.get("speak")?.jsonPrimitive?.booleanOrNull == true,
            phase = phase,
        )
    }.onFailure { Log.w(TAG, "voice status: ${it.message}") }.getOrNull()

    suspend fun prepare() {
        runCatching { api.send("POST", "/api/voice/local/prepare", body = "{}".toRequestBody(ApiClient.JSON), timeoutMs = 10_000) }
            .onFailure { Log.w(TAG, "voice prepare: ${it.message}") }
    }

    suspend fun keys(): Keys = runCatching {
        val o = DuskJson.parseToJsonElement(api.send("GET", "/api/config", timeoutMs = 5_000).text).jsonObject
        val tts = o["tts"] as? JsonObject
        val listen = (o["listen"] as? JsonObject) ?: (tts?.get("listen") as? JsonObject)
        Keys(
            serverHears = listen?.get("ready")?.jsonPrimitive?.booleanOrNull == true,
            accountSpeaks = tts?.get("ready")?.jsonPrimitive?.booleanOrNull == true,
        )
    }.getOrDefault(Keys(serverHears = false, accountSpeaks = false))

    /** Speech in, text out: the built-in model, or the place's account key when [server]. */
    suspend fun transcribe(wav: ByteArray, server: Boolean, partial: Boolean = false): String {
        val path = if (server) "/api/tts/transcribe" else "/api/voice/local/transcribe"
        val query = if (server) mapOf("language" to Locale.getDefault().language) else mapOf("partial" to if (partial) "1" else null)
        val answer = api.send("POST", path, query, wav.toRequestBody(WAV), timeoutMs = 30_000)
        return DuskJson.parseToJsonElement(answer.text).jsonObject["text"]?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
    }

    /** Audio bytes of [text]: the built-in voice, or the account's voice when [account]. */
    suspend fun speak(text: String, account: Boolean): ByteArray {
        val body = JsonObject(buildMap {
            put("text", JsonPrimitive(text))
            if (!account) put("speed", JsonPrimitive(1))
        })
        return api.send("POST", if (account) "/api/tts/speak" else "/api/voice/local/speak", body = DuskJson.encodeToString(JsonObject.serializer(), body).toRequestBody(ApiClient.JSON), timeoutMs = 20_000).body
    }

    private companion object {
        const val TAG = "DuskCall"
        val WAV = "audio/wav".toMediaType()
    }
}

/**
 * Says the bot's reply sentence by sentence as it streams in: the place's voice when [placeVoice] gives one, else the
 * phone's own. Exposes a 0 to 1 [level] of what plays now.
 */
internal class CallSpeaker(
    private val context: Context,
    private val scope: CoroutineScope,
    /** Which of the place's voices to use for the next sentence: null for the phone's voice, true for the account key. */
    private val placeVoice: suspend () -> Boolean?,
    private val place: PlaceVoice?,
    private val onSentence: (String) -> Unit,
) {
    private var queue = Channel<String>(Channel.UNLIMITED)
    private var running: Job? = null
    private val device = DeviceVoice(context)
    @Volatile private var meter: () -> Float = { 0f }
    @Volatile var speaking = false
        private set

    val level: Float get() = if (speaking) meter().coerceIn(0f, 1f) else 0f

    /** Checks the phone's voice loads; false when it can't. */
    suspend fun warm(): Boolean = device.ready()

    fun begin() {
        stop()
        queue = Channel(Channel.UNLIMITED)
        val q = queue
        running = scope.launch {
            for (sentence in q) {
                speaking = true
                onSentence(sentence)
                say(sentence)
            }
            speaking = false
        }
    }

    fun enqueue(sentence: String) {
        val text = sentence.trim()
        if (text.isNotEmpty()) queue.trySend(text)
    }

    /** No more sentences for this reply; returns once everything queued was said. */
    suspend fun finish() {
        queue.close()
        running?.join()
        speaking = false
    }

    fun stop() {
        queue.close()
        running?.cancel()
        running = null
        device.stop()
        speaking = false
        meter = { 0f }
    }

    fun release() {
        stop()
        device.shutdown()
    }

    private suspend fun say(sentence: String) {
        val account = runCatching { placeVoice() }.getOrNull()
        Log.i(TAG, "say ${sentence.length} chars with ${when (account) { null -> "the phone's voice"; true -> "the account voice"; false -> "the built-in voice" }}")
        if (account != null && place != null) {
            val audio = try {
                place.speak(sentence, account)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "place voice failed, the phone speaks: ${e.message}")
                null
            }
            if (audio != null) { play(audio); return }
        }
        device.say(sentence) { meter = it }
    }

    private suspend fun play(bytes: ByteArray) {
        val wav = Wav.parse(bytes)
        if (wav != null) playPcm(wav) else playEncoded(bytes)
    }

    private suspend fun playPcm(wav: Wav) = withContext(Dispatchers.IO) {
        val channelMask = if (wav.channels == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO
        val min = AudioTrack.getMinBufferSize(wav.rate, channelMask, AudioFormat.ENCODING_PCM_16BIT)
        val track = AudioTrack.Builder()
            .setAudioAttributes(CallAttributes)
            .setAudioFormat(AudioFormat.Builder().setSampleRate(wav.rate).setChannelMask(channelMask).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
            .setBufferSizeInBytes(max(min, wav.rate / 5 * 2 * wav.channels))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        val chunk = wav.rate / 50 * 2 * wav.channels
        val frameBytes = 2 * wav.channels
        val levels = FloatArray((wav.pcm.size + chunk - 1) / chunk) { i -> chunkLevel(wav.pcm, i * chunk, min(wav.pcm.size, (i + 1) * chunk)) }
        meter = {
            val head = runCatching { track.playbackHeadPosition.toLong() * frameBytes }.getOrDefault(0L)
            levels.getOrElse((head / chunk).toInt()) { 0f }
        }
        try {
            track.play()
            var at = 0
            while (at < wav.pcm.size && isActive) {
                val n = track.write(wav.pcm, at, min(chunk, wav.pcm.size - at))
                if (n <= 0) break
                at += n
            }
            val total = wav.pcm.size / frameBytes
            val deadline = SystemClock.uptimeMillis() + 2_000 + total * 1000L / wav.rate
            while (isActive && track.playbackHeadPosition < total && SystemClock.uptimeMillis() < deadline) delay(20)
        } finally {
            meter = { 0f }
            runCatching { track.pause(); track.flush() }
            track.release()
        }
    }

    private suspend fun playEncoded(bytes: ByteArray) {
        val file = withContext(Dispatchers.IO) { File.createTempFile("call-", ".audio", context.cacheDir).apply { writeBytes(bytes) } }
        val player = MediaPlayer()
        val started = SystemClock.uptimeMillis()
        try {
            player.setAudioAttributes(CallAttributes)
            player.setDataSource(file.path)
            suspendCancellableCoroutine<Unit> { cont ->
                player.setOnPreparedListener { cont.resume(Unit) }
                player.setOnErrorListener { _, _, _ -> if (cont.isActive) cont.resume(Unit); true }
                player.prepareAsync()
            }
            meter = {
                val t = (SystemClock.uptimeMillis() - started) / 1000.0
                (0.35 + 0.3 * (0.5 + 0.5 * sin(t * 2 * Math.PI * 4.2))).toFloat()
            }
            suspendCancellableCoroutine<Unit> { cont ->
                player.setOnCompletionListener { if (cont.isActive) cont.resume(Unit) }
                player.setOnErrorListener { _, _, _ -> if (cont.isActive) cont.resume(Unit); true }
                cont.invokeOnCancellation { runCatching { player.stop() } }
                player.start()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "playback failed: ${e.message}")
        } finally {
            meter = { 0f }
            player.release()
            file.delete()
        }
    }

    private companion object {
        const val TAG = "DuskCall"

        fun chunkLevel(pcm: ByteArray, from: Int, to: Int): Float {
            var sum = 0.0
            var n = 0
            var i = from
            while (i + 1 < to) {
                val s = ((pcm[i + 1].toInt() shl 8) or (pcm[i].toInt() and 0xFF)).toShort() / 32768.0
                sum += s * s
                n++
                i += 2
            }
            if (n == 0) return 0f
            val rms = sqrt(sum / n)
            val db = if (rms > 0) 20 * log10(rms) else -100.0
            return ((db + 50) / 40).toFloat().coerceIn(0f, 1f)
        }
    }
}

/** The phone's own text to speech, on the call's audio route. Its level is a pulse on each word, as it is spoken. */
internal class DeviceVoice(private val context: Context) {
    private var tts: TextToSpeech? = null
    private var ready: CompletableDeferred<Boolean>? = null
    private val waiting = HashMap<String, (Unit) -> Unit>()
    @Volatile private var pulse = 0f
    @Volatile private var pulseAt = 0L

    suspend fun ready(): Boolean {
        val pending = ready ?: CompletableDeferred<Boolean>().also { d ->
            ready = d
            withContext(Dispatchers.Main) {
                tts = TextToSpeech(context) { status -> d.complete(status == TextToSpeech.SUCCESS) }
            }
        }
        val ok = withTimeoutOrNull(6_000) { pending.await() } ?: false
        if (ok) tts?.let { t ->
            t.setAudioAttributes(CallAttributes)
            if (t.isLanguageAvailable(Locale.getDefault()) >= TextToSpeech.LANG_AVAILABLE) t.language = Locale.getDefault()
            t.setOnUtteranceProgressListener(progress)
        } else {
            ready = null
            tts?.shutdown()
            tts = null
        }
        return ok
    }

    suspend fun say(text: String, setMeter: (() -> Float) -> Unit) {
        if (!ready()) return
        val t = tts ?: return
        val id = UUID.randomUUID().toString()
        pulse = 0.5f
        pulseAt = SystemClock.uptimeMillis()
        setMeter {
            val age = (SystemClock.uptimeMillis() - pulseAt) / 1000f
            pulse * max(0.25f, exp(-age / 0.22f))
        }
        try {
            suspendCancellableCoroutine<Unit> { cont ->
                synchronized(waiting) { waiting[id] = { if (cont.isActive) cont.resume(Unit) } }
                cont.invokeOnCancellation { synchronized(waiting) { waiting.remove(id) }; t.stop() }
                if (t.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) done(id)
            }
        } finally {
            setMeter { 0f }
        }
    }

    fun stop() {
        tts?.stop()
        val all = synchronized(waiting) { waiting.values.toList().also { waiting.clear() } }
        all.forEach { it(Unit) }
    }

    fun shutdown() {
        stop()
        tts?.shutdown()
        tts = null
        ready = null
    }

    private fun done(id: String) {
        val resume = synchronized(waiting) { waiting.remove(id) }
        resume?.invoke(Unit)
    }

    private val progress = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String) {}
        override fun onDone(utteranceId: String) = done(utteranceId)
        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String) = done(utteranceId)
        override fun onError(utteranceId: String, errorCode: Int) = done(utteranceId)
        override fun onStop(utteranceId: String, interrupted: Boolean) = done(utteranceId)
        override fun onRangeStart(utteranceId: String, start: Int, end: Int, frame: Int) {
            pulse = min(1f, 0.45f + (end - start) * 0.06f)
            pulseAt = SystemClock.uptimeMillis()
        }
    }
}

/** Splits a streaming reply into sayable sentences: markdown marks, code and links are dropped or cut to their words. */
internal object SpokenText {
    private val fence = Regex("```[\\s\\S]*?(```|$)")
    private val image = Regex("!\\[[^\\]]*]\\([^)]*\\)")
    private val link = Regex("\\[([^\\]]+)]\\([^)]*\\)")
    private val code = Regex("`([^`]*)`")
    private val marks = Regex("(\\*\\*|__|\\*|_|~~)")
    private val leaders = Regex("(?m)^\\s{0,3}(#{1,6}\\s+|>\\s?|[-*+]\\s+|\\d+[.)]\\s+)")
    private val tags = Regex("<[^>]+>")

    fun plain(markdown: String): String = markdown
        .replace(fence, " ")
        .replace(image, "")
        .replace(link) { it.groupValues[1] }
        .replace(code) { it.groupValues[1] }
        .replace(marks, "")
        .replace(leaders, "")
        .replace(tags, "")

    /** Complete sentences in [text] after [offset], and the offset after the last one. With [final], the rest counts too. */
    fun sentences(text: String, offset: Int, final: Boolean): Pair<List<String>, Int> {
        if (offset >= text.length) return emptyList<String>() to offset
        val out = ArrayList<String>()
        var start = offset
        var consumed = offset
        var i = offset
        while (i < text.length) {
            val ch = text[i]
            val next = i + 1
            val ends = ch == '\n' || (ch in ".!?…:;" && next < text.length && text[next].isWhitespace())
            if (ends) {
                val piece = text.substring(start, next).trim()
                if (piece.length > 1) out += piece
                consumed = next
                start = next
            }
            i = next
        }
        if (final) {
            val piece = text.substring(start).trim()
            if (piece.isNotEmpty()) out += piece
            consumed = text.length
        }
        return out to consumed
    }
}
