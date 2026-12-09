package bot.dusk.mobile.ui.voice

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.PlaybackParams
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.voice.BestVoice
import bot.dusk.core.voice.VoiceOption
import bot.dusk.core.voice.VoiceClient
import bot.dusk.core.voice.VoiceHalf
import bot.dusk.core.voice.VoicePhase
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
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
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

/** The place's own voice (protocol.md 2.14), through core's [VoiceClient], plus what its settings say about account keys. */
internal class PlaceVoice(val api: ApiClient) {
    val client = VoiceClient(api)

    /** Whether the place has a built-in voice, and which halves of it are ready. */
    class Status(val available: Boolean, val hear: Boolean, val speak: Boolean, val failed: Boolean)

    /** What the place's settings say about hearing and speaking with an account key. */
    class Keys(val serverHears: Boolean, val accountSpeaks: Boolean)

    suspend fun status(): Status? = try {
        val s = client.status()
        Status(s.available, s.model.ready(VoiceHalf.Hear), s.model.ready(VoiceHalf.Speak), s.model.phase == VoicePhase.Failed)
    } catch (e: DuskException) {
        Log.w(TAG, "voice status: ${e.javaClass.simpleName}")
        null
    }

    suspend fun prepare() {
        try {
            client.prepare()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.w(TAG, "voice prepare: ${e.javaClass.simpleName}")
        }
    }

    suspend fun keys(): Keys = runCatching {
        val o = DuskJson.parseToJsonElement(api.send("GET", "/api/config", timeoutMs = 5_000).text).jsonObject
        val tts = o["tts"] as? JsonObject
        val listen = (o["listen"] as? JsonObject) ?: (tts?.get("listen") as? JsonObject)
        Keys(
            serverHears = listen?.get("ready")?.jsonPrimitive?.booleanOrNull == true,
            // the computer's own system voice standing in is no better than the phone's best voice, and slower
            accountSpeaks = tts?.get("ready")?.jsonPrimitive?.booleanOrNull == true && tts["standIn"] == null &&
                tts["provider"]?.jsonPrimitive?.contentOrNull != "system",
        )
    }.getOrDefault(Keys(serverHears = false, accountSpeaks = false))

    /** Speech in, text out: the built-in model, or the place's account key when [server]. */
    suspend fun transcribe(wav: ByteArray, server: Boolean, partial: Boolean = false): String =
        if (server) client.transcribeServer(wav, Locale.getDefault().language) else client.transcribe(wav, partial)

    /** Audio bytes of [text]: the built-in voice at [speed], or the account's voice when [account]. */
    suspend fun speak(text: String, account: Boolean, speed: Float = 1f): ByteArray =
        if (account) client.speakAccount(text, null).bytes else client.speak(text, speed = speed.toDouble()).bytes

    private companion object {
        const val TAG = "DuskCall"
    }
}

/**
 * Which of the place's voices says a reply in [language]: false the built-in one, which only speaks English, true the
 * voice the place's account set up, null the phone's.
 */
internal fun placeRoute(builtInSpeaks: Boolean, accountSpeaks: Boolean, language: String?): Boolean? {
    val english = (language ?: Locale.getDefault().toLanguageTag()).lowercase().startsWith("en")
    return when {
        builtInSpeaks && english -> false
        accountSpeaks -> true
        else -> null
    }
}

/**
 * Says the bot's reply sentence by sentence as it streams in: the place's voice when [placeVoice] gives one for the
 * reply's language, else the phone's most natural local voice for it. Exposes a 0 to 1 [level] of what plays now.
 */
internal class CallSpeaker(
    private val context: Context,
    private val scope: CoroutineScope,
    /**
     * Which of the place's voices says the next sentence, in the reply's language (BCP 47, null when unknown): null for
     * the phone's voice, true for the account key, false for the built-in voice.
     */
    private val placeVoice: suspend (language: String?) -> Boolean?,
    private val place: PlaceVoice?,
    private val attributes: AudioAttributes = CallAttributes,
    /** How fast it talks, 0.5 to 2, and the language it says replies in (BCP 47); null tells it from the words. */
    private val speed: Float = 1f,
    private val fixedLanguage: String? = null,
    private val onSentence: (String) -> Unit,
) {
    private var queue = Channel<String>(Channel.UNLIMITED)
    private var running: Job? = null
    private val device = DeviceVoice(context, attributes)
    private var said = StringBuilder()
    private var language: String? = null
    /** The place's voice failed or was slow once this reply; the rest is said on the phone, without a stutter. */
    private var placeGaveUp = false
    @Volatile private var meter: () -> Float = { 0f }
    @Volatile var speaking = false
        private set

    val level: Float get() = if (speaking) meter().coerceIn(0f, 1f) else 0f

    /** Checks the phone's voice loads; false when it can't. */
    suspend fun warm(): Boolean = device.ready()

    fun begin() {
        stop()
        said = StringBuilder()
        language = null
        placeGaveUp = false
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
        if (said.isNotEmpty()) said.append(' ')
        said.append(sentence)
        language = fixedLanguage ?: BestVoice.language(said.toString(), language ?: Locale.getDefault().toLanguageTag())
        val account = if (placeGaveUp) null else runCatching { placeVoice(language) }.getOrNull()
        Log.i(TAG, "say ${sentence.length} chars in $language with ${when (account) { null -> "the phone's voice"; true -> "the account voice"; false -> "the built-in voice" }}")
        if (account != null && place != null) {
            val started = SystemClock.uptimeMillis()
            val audio = try {
                place.speak(sentence, account, speed)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "place voice failed, the phone speaks: ${e.message}")
                null
            }
            if (audio == null || SystemClock.uptimeMillis() - started > SLOW_PLACE_MS) placeGaveUp = true
            // the account's voice has no speed of its own: the player sets it
            if (audio != null) { play(audio, if (account) speed else 1f); return }
        }
        device.say(sentence, language, speed) { meter = it }
    }

    private suspend fun play(bytes: ByteArray, rate: Float) {
        val wav = Wav.parse(bytes)
        if (wav != null) playPcm(wav, rate) else playEncoded(bytes, rate)
    }

    private suspend fun playPcm(wav: Wav, rate: Float) = withContext(Dispatchers.IO) {
        val channelMask = if (wav.channels == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO
        val min = AudioTrack.getMinBufferSize(wav.rate, channelMask, AudioFormat.ENCODING_PCM_16BIT)
        val track = AudioTrack.Builder()
            .setAudioAttributes(attributes)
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
            if (rate != 1f) runCatching { track.playbackParams = PlaybackParams().setSpeed(rate) }
            track.play()
            var at = 0
            while (at < wav.pcm.size && isActive) {
                val n = track.write(wav.pcm, at, min(chunk, wav.pcm.size - at))
                if (n <= 0) break
                at += n
            }
            val total = wav.pcm.size / frameBytes
            val deadline = SystemClock.uptimeMillis() + 2_000 + (total * 1000L / wav.rate / rate.coerceAtLeast(0.25f)).toLong()
            while (isActive && track.playbackHeadPosition < total && SystemClock.uptimeMillis() < deadline) delay(20)
        } finally {
            meter = { 0f }
            runCatching { track.pause(); track.flush() }
            track.release()
        }
    }

    private suspend fun playEncoded(bytes: ByteArray, rate: Float) {
        val file = withContext(Dispatchers.IO) { File.createTempFile("call-", ".audio", context.cacheDir).apply { writeBytes(bytes) } }
        val player = MediaPlayer()
        val started = SystemClock.uptimeMillis()
        try {
            player.setAudioAttributes(attributes)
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
                if (rate != 1f) runCatching { player.playbackParams = player.playbackParams.setSpeed(rate) }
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
        /** A sentence that takes longer than this to arrive hands the rest of the reply to the phone's voice. */
        const val SLOW_PLACE_MS = 4_000L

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

/**
 * The phone's own text to speech on [attributes]' route, with Google's engine when it is installed (its local voices
 * are the most natural), the best local voice picked per language. Its level is a pulse on each word, as it is spoken.
 */
internal class DeviceVoice(private val context: Context, private val attributes: AudioAttributes = CallAttributes) {
    private var tts: TextToSpeech? = null
    private var ready: CompletableDeferred<Boolean>? = null
    private val waiting = HashMap<String, (Unit) -> Unit>()
    @Volatile private var pulse = 0f
    @Volatile private var pulseAt = 0L

    suspend fun ready(): Boolean {
        val pending = ready ?: CompletableDeferred<Boolean>().also { d ->
            ready = d
            withContext(Dispatchers.Main) {
                val google = runCatching { context.packageManager.getPackageInfo(GOOGLE_TTS, 0) }.isSuccess
                tts = if (google) TextToSpeech(context, { status -> d.complete(status == TextToSpeech.SUCCESS) }, GOOGLE_TTS)
                else TextToSpeech(context) { status -> d.complete(status == TextToSpeech.SUCCESS) }
            }
        }
        val ok = withTimeoutOrNull(6_000) { pending.await() } ?: false
        if (ok) tts?.let { t ->
            t.setAudioAttributes(attributes)
            if (t.isLanguageAvailable(Locale.getDefault()) >= TextToSpeech.LANG_AVAILABLE) t.language = Locale.getDefault()
            t.setOnUtteranceProgressListener(progress)
        } else {
            ready = null
            tts?.shutdown()
            tts = null
        }
        return ok
    }

    /** The voice picked for [language] (BCP 47), as name and quality, for logs and the review notes. */
    var picked: String? = null
        private set

    suspend fun say(text: String, language: String?, speed: Float = 1f, setMeter: (() -> Float) -> Unit) {
        if (!ready()) return
        val t = tts ?: return
        use(t, language ?: Locale.getDefault().toLanguageTag())
        t.setSpeechRate(speed)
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

    private var usedLanguage: String? = null

    /** Sets the best local voice for [language] once per language change. */
    private fun use(t: TextToSpeech, language: String) {
        if (language == usedLanguage) return
        usedLanguage = language
        val voices = runCatching { t.voices.orEmpty().toList() }.getOrDefault(emptyList())
        val options = voices.map { v ->
            VoiceOption(v.name, v.locale.toLanguageTag(), v.quality, v.isNetworkConnectionRequired,
                v.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true)
        }
        val locale = Locale.forLanguageTag(language)
        val enginePick = runCatching { t.defaultVoice?.takeIf { it.locale.language == locale.language }?.name }.getOrNull()
        val region = if (locale.language == Locale.getDefault().language) Locale.getDefault().country else null
        val best = BestVoice.choose(language, options, enginePick, region)
        val voice = best?.let { b -> voices.firstOrNull { it.name == b.name } }
        if (voice != null && t.setVoice(voice) == TextToSpeech.SUCCESS) {
            picked = "${voice.name} (quality ${voice.quality})"
        } else {
            if (t.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE) t.language = locale
            picked = "engine default for $language"
        }
        Log.i(TAG, "phone voice for $language: $picked")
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

    private companion object {
        const val TAG = "DuskVoice"
        const val GOOGLE_TTS = "com.google.android.tts"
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
