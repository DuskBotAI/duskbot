package bot.dusk.mobile.ui.voice

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import bot.dusk.core.voice.Wav
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.selects.onTimeout
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume
import kotlin.math.sin

/** Hears one turn of the person's speech and gives back its text. */
internal interface CallListener {
    /**
     * Listens until the person has said something and gone quiet. [onVoice] fires when a voice starts, [onHeard] with
     * the words so far. Throws [MicFailure] when listening can't go on.
     */
    suspend fun listen(onVoice: () -> Unit, onHeard: (String) -> Unit): String

    /** 0 to 1 loudness of the person's voice now, nothing for the room. */
    val level: Float
    fun setMuted(muted: Boolean)
    fun release()
}

/** A trailing word like these is usually a pause for thought, not the end of a turn. */
internal fun soundsUnfinished(text: String): Boolean {
    val last = text.lowercase().split(Regex("[^\\p{L}']+")).lastOrNull { it.isNotEmpty() } ?: return false
    return last in UNFINISHED
}

private val UNFINISHED = setOf("and", "but", "so", "or", "because", "um", "uh", "like", "the", "a", "an", "to", "with", "of", "for", "if", "then", "which", "that")

/** Quiet after the last word before a turn goes, by how finished the words sound (`src/lib/voice-call/turn-end.ts`, trimmed). */
internal fun turnQuietMs(said: String): Long {
    val text = said.trim()
    if (text.isEmpty() || soundsUnfinished(text) || text.endsWith(":")) return 2_200
    if (text.last() in "?!？！") return 0
    val long = text.split(Regex("\\s+")).size >= 22
    if (text.last() in ".。") return if (long) 1_500 else 850
    return if (long) 1_500 else 1_200
}

/**
 * The phone's own recognizer (`SpeechRecognizer`, offline when it can be), for places with no voice of their own. It
 * owns the microphone while it listens. Main thread only.
 */
internal class SystemListener(private val context: Context, private val vocabulary: List<String>) : CallListener {
    private val muted = MutableStateFlow(false)
    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var shot: ((Outcome) -> Unit)? = null
    @Volatile private var rms = 0f
    @Volatile private var voiced = false

    private sealed interface Outcome {
        data class Said(val text: String) : Outcome
        data object Again : Outcome
        data class Busy(val waitMs: Long) : Outcome
        data class Fail(val problem: VoiceCall.Problem) : Outcome
    }

    override val level: Float get() = if (voiced && !muted.value) rms else 0f

    override fun setMuted(muted: Boolean) {
        this.muted.value = muted
        if (muted) end(Outcome.Again)
    }

    override suspend fun listen(onVoice: () -> Unit, onHeard: (String) -> Unit): String = withContext(Dispatchers.Main) {
        var failures = 0
        var said: String? = null
        while (said == null) {
            muted.first { !it }
            when (val o = once(onVoice, onHeard)) {
                is Outcome.Said -> if (o.text.isNotBlank()) said = o.text.trim()
                Outcome.Again -> failures = 0
                is Outcome.Busy -> { if (++failures > 6) throw MicFailure(VoiceCall.Problem.SpeechOff); delay(o.waitMs) }
                is Outcome.Fail -> throw MicFailure(o.problem)
            }
        }
        said
    }

    private suspend fun once(onVoice: () -> Unit, onHeard: (String) -> Unit): Outcome = suspendCancellableCoroutine { cont ->
        val r = runCatching { SpeechRecognizer.createSpeechRecognizer(context) }.getOrNull()
        if (r == null) { cont.resume(Outcome.Fail(VoiceCall.Problem.SpeechOff)); return@suspendCancellableCoroutine }
        recognizer = r
        voiced = false
        rms = 0f
        var heard = ""
        shot = { o -> if (cont.isActive) cont.resume(o) }
        cont.invokeOnCancellation { main.post { shot = null; teardown() } }
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() { voiced = true; onVoice() }
            override fun onRmsChanged(rmsdB: Float) {
                val target = ((rmsdB - 1f) / 9f).coerceIn(0f, 1f)
                rms += (target - rms) * if (target > rms) 0.55f else 0.18f
            }
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() { voiced = false }
            override fun onError(error: Int) {
                Log.i(TAG, "recognizer error $error")
                end(
                    when (error) {
                        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> if (heard.isNotBlank()) Outcome.Said(heard) else Outcome.Again
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> Outcome.Fail(VoiceCall.Problem.MicrophoneOff)
                        SpeechRecognizer.ERROR_AUDIO -> Outcome.Fail(VoiceCall.Problem.MicrophoneFailed)
                        ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE -> Outcome.Fail(VoiceCall.Problem.SpeechOff)
                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY, SpeechRecognizer.ERROR_CLIENT, ERROR_TOO_MANY_REQUESTS -> Outcome.Busy(400)
                        else -> Outcome.Busy(1_000)
                    },
                )
            }
            override fun onResults(results: Bundle?) {
                end(Outcome.Said(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() } ?: heard))
            }
            override fun onPartialResults(partialResults: Bundle?) {
                partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }?.let { heard = it; onHeard(it) }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        r.startListening(intent())
    }

    private fun intent(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1_000L)
        .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
        .apply { if (Build.VERSION.SDK_INT >= 33) putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, ArrayList(vocabulary)) }

    private fun end(outcome: Outcome) {
        val give = shot
        shot = null
        teardown()
        give?.invoke(outcome)
    }

    private fun teardown() {
        recognizer?.setRecognitionListener(null)
        recognizer?.cancel()
        recognizer?.destroy()
        recognizer = null
        voiced = false
        rms = 0f
    }

    override fun release() = end(Outcome.Again)

    private companion object {
        const val TAG = "DuskCall"
        const val ERROR_TOO_MANY_REQUESTS = 10
        const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
        const val ERROR_LANGUAGE_UNAVAILABLE = 13
    }
}

/**
 * Hears with the call's own microphone and the place's transcription ([PlaceVoice.transcribe]): voice activity
 * finds each stretch of speech, a short pre-roll keeps its first syllable, and the turn ends once the words sound done.
 */
internal class RecordedListener(
    private val mic: CallMicrophone,
    private val transcribe: suspend (ByteArray, Boolean) -> String,
    /** The built-in model can return words while the person still talks. */
    private val partials: Boolean,
) : CallListener {
    private val activity = VoiceActivity()
    private val frames = Channel<Pair<FloatArray, CallMicrophone.Measure>>(256, BufferOverflow.DROP_OLDEST)
    @Volatile private var muted = false
    @Volatile private var gatedLevel = 0f

    override val level: Float get() = if (muted) 0f else gatedLevel

    override fun setMuted(muted: Boolean) {
        this.muted = muted
        if (muted) { activity.reset(); gatedLevel = 0f }
    }

    override suspend fun listen(onVoice: () -> Unit, onHeard: (String) -> Unit): String = coroutineScope {
        while (frames.tryReceive().isSuccess) continue
        activity.reset()
        mic.sink = { frame, m -> frames.trySend(frame to m) }
        try {
            run(this, onVoice, onHeard)
        } finally {
            mic.sink = null
            gatedLevel = 0f
        }
    }

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    private suspend fun run(scope: CoroutineScope, onVoice: () -> Unit, onHeard: (String) -> Unit): String {
        val ring = ArrayDeque<FloatArray>()
        var utterance: MutableList<FloatArray>? = null
        var said = ""
        var pending: Deferred<String?>? = null
        var partial: Deferred<String?>? = null
        var lastPartialAt = 0L
        var holdUntil = Long.MAX_VALUE
        var failures = 0
        while (true) {
            val next = select<Pair<FloatArray, CallMicrophone.Measure>?> {
                frames.onReceive { it }
                onTimeout(100) { null }
            }
            val now = SystemClock.uptimeMillis()
            if (next != null) {
                val (frame, m) = next
                val event = if (muted) null else activity.feed(m.db, m.crest, FRAME_MS, now)
                gatedLevel = if (activity.speaking && !muted) activity.gated(m.db) else 0f
                if (utterance != null) utterance += frame else { ring.addLast(frame); if (ring.size > PRE_ROLL) ring.removeFirst() }
                when (event) {
                    VoiceActivity.Event.Start -> {
                        utterance = ring.toMutableList()
                        ring.clear()
                        holdUntil = Long.MAX_VALUE
                        onVoice()
                    }
                    VoiceActivity.Event.End -> {
                        val audio = join(utterance.orEmpty())
                        utterance = null
                        pending = scope.async { attempt { transcribe(Wav.encode(audio), false) } }
                    }
                    null -> Unit
                }
                if (muted && utterance != null) utterance = null
                val u = utterance
                if (partials && u != null && pending == null && partial == null && now - lastPartialAt > PARTIAL_EVERY_MS && u.size > 8) {
                    lastPartialAt = now
                    val audio = join(u)
                    partial = scope.async { attempt { transcribe(Wav.encode(audio), true) } }
                }
            }
            partial?.takeIf { it.isCompleted }?.let { d ->
                partial = null
                d.await()?.takeIf { it.isNotBlank() && utterance != null }?.let { onHeard(listOf(said, it).filter(String::isNotBlank).joinToString(" ")) }
            }
            pending?.takeIf { it.isCompleted }?.let { d ->
                pending = null
                val text = d.await()
                if (text == null) {
                    if (++failures >= 3) throw MicFailure(VoiceCall.Problem.SpeechOff)
                } else {
                    failures = 0
                    if (text.isNotBlank()) {
                        said = listOf(said, text).filter(String::isNotBlank).joinToString(" ")
                        onHeard(said)
                    }
                }
                holdUntil = activity.lastVoiceAt + VoiceActivity.END_MS.toLong() + (turnQuietMs(said) - VoiceActivity.END_MS.toLong()).coerceAtLeast(0)
            }
            if (utterance == null && pending == null && said.isNotBlank() && now >= holdUntil) return said
        }
    }

    private suspend fun attempt(block: suspend () -> String): String? = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.w("DuskCall", "transcription failed: ${e.message}")
        null
    }

    private fun join(list: List<FloatArray>): FloatArray {
        val out = FloatArray(list.sumOf { it.size })
        var at = 0
        for (f in list) { f.copyInto(out, at); at += f.size }
        return out
    }

    override fun release() {
        mic.sink = null
    }

    private companion object {
        /** About 320 ms kept before a voice starts. */
        const val PRE_ROLL = 10
        const val PARTIAL_EVERY_MS = 700L
    }
}

/** Debug lab only: the person "says" [line] (room noise, about two seconds of speech, then quiet); the rest is real. */
internal class ScriptedListener(private val line: String) : CallListener {
    @Volatile private var startedAt = 0L
    private var used = false

    override val level: Float get() {
        if (startedAt == 0L) return 0f
        val t = (SystemClock.uptimeMillis() - startedAt) / 1000.0
        if (t < 1.2 || t > 3.2) return 0f
        val syllable = 0.5 + 0.5 * sin(t * 2 * Math.PI * 4.2)
        val phrase = sin((t - 1.2) / 2 * Math.PI)
        return (phrase * (0.45 + 0.4 * syllable)).toFloat().coerceIn(0f, 1f)
    }

    override fun setMuted(muted: Boolean) {}

    override suspend fun listen(onVoice: () -> Unit, onHeard: (String) -> Unit): String {
        if (used) { kotlinx.coroutines.awaitCancellation() }
        used = true
        startedAt = SystemClock.uptimeMillis()
        delay(1_300)
        onVoice()
        val words = line.split(" ")
        for (count in 1..words.size) {
            delay(1_800L / words.size)
            onHeard(words.take(count).joinToString(" "))
        }
        delay(900)
        startedAt = 0L
        return line
    }

    override fun release() { startedAt = 0L }
}
