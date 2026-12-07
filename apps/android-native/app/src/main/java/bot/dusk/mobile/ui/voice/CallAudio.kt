package bot.dusk.mobile.ui.voice

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

internal const val CAPTURE_RATE = 16_000
internal const val FRAME_SAMPLES = 512
internal const val FRAME_MS = FRAME_SAMPLES * 1000.0 / CAPTURE_RATE

internal val CallAttributes: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
    .build()

internal class MicFailure(val problem: VoiceCall.Problem, cause: Throwable? = null) : Exception(problem.name, cause)

/**
 * The call's audio route: communication mode, transient focus, and the loudspeaker or the earpiece. A headset, when
 * one is connected, wins over both.
 */
internal class CallRoute(context: Context, private val onLost: () -> Unit) {
    private val audio = context.getSystemService(AudioManager::class.java)
    private val main = Handler(Looper.getMainLooper())
    private var focus: AudioFocusRequest? = null
    private var active = false

    fun activate(speaker: Boolean): Boolean {
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(CallAttributes)
            .setOnAudioFocusChangeListener({ change ->
                // a ringing or answered phone call takes the line; a recognizer's own short focus request does not
                val phoneCall = audio.mode == AudioManager.MODE_RINGTONE || audio.mode == AudioManager.MODE_IN_CALL
                if (change == AudioManager.AUDIOFOCUS_LOSS || (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT && phoneCall)) onLost()
            }, main)
            .build()
        focus = request
        audio.requestAudioFocus(request)
        audio.mode = AudioManager.MODE_IN_COMMUNICATION
        active = true
        return route(speaker)
    }

    /** Routes to the loudspeaker or the earpiece; false when a headset carries the call instead. */
    fun route(speaker: Boolean): Boolean {
        if (Build.VERSION.SDK_INT >= 31) {
            val devices = audio.availableCommunicationDevices
            val headset = devices.firstOrNull { it.type in HEADSETS }
            val wanted = headset ?: devices.firstOrNull { it.type == if (speaker) AudioDeviceInfo.TYPE_BUILTIN_SPEAKER else AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
            if (wanted != null) audio.setCommunicationDevice(wanted) else audio.clearCommunicationDevice()
            return headset == null && speaker
        }
        @Suppress("DEPRECATION")
        audio.isSpeakerphoneOn = speaker
        return speaker
    }

    fun release() {
        if (!active) return
        active = false
        if (Build.VERSION.SDK_INT >= 31) audio.clearCommunicationDevice() else @Suppress("DEPRECATION") { audio.isSpeakerphoneOn = false }
        audio.mode = AudioManager.MODE_NORMAL
        focus?.let { audio.abandonAudioFocusRequest(it) }
        focus = null
    }

    private companion object {
        val HEADSETS = setOf(
            AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET,
            AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLE_HEADSET,
        )
    }
}

/**
 * Microphone capture for calls that send audio to the place: `VOICE_COMMUNICATION` (the platform's echo canceller),
 * 16 kHz mono in 32 ms frames, read on its own thread. Each frame is measured, then handed to the [sink].
 */
internal class CallMicrophone(private val context: Context) {
    class Measure(val db: Float = -100f, val crest: Float = 0f)

    @Volatile var measure = Measure()
        private set
    @Volatile var sink: ((FloatArray, Measure) -> Unit)? = null

    private var record: AudioRecord? = null
    private var thread: Thread? = null
    private var effects: List<android.media.audiofx.AudioEffect> = emptyList()
    @Volatile private var running = false

    @SuppressLint("MissingPermission")
    fun start() {
        if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE)) throw MicFailure(VoiceCall.Problem.NoMicrophone)
        val min = AudioRecord.getMinBufferSize(CAPTURE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (min <= 0) throw MicFailure(VoiceCall.Problem.NoMicrophone)
        val r = try {
            AudioRecord.Builder()
                .setAudioSource(MediaRecorder.AudioSource.VOICE_COMMUNICATION)
                .setAudioFormat(AudioFormat.Builder().setSampleRate(CAPTURE_RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
                .setBufferSizeInBytes(max(min, FRAME_SAMPLES * 2 * 8))
                .build()
        } catch (e: Exception) {
            throw MicFailure(if (e is SecurityException) VoiceCall.Problem.MicrophoneOff else VoiceCall.Problem.MicrophoneFailed, e)
        }
        if (r.state != AudioRecord.STATE_INITIALIZED) { r.release(); throw MicFailure(VoiceCall.Problem.MicrophoneFailed) }
        effects = listOfNotNull(
            if (AcousticEchoCanceler.isAvailable()) AcousticEchoCanceler.create(r.audioSessionId)?.apply { enabled = true } else null,
            if (NoiseSuppressor.isAvailable()) NoiseSuppressor.create(r.audioSessionId)?.apply { enabled = true } else null,
        )
        try {
            r.startRecording()
        } catch (e: IllegalStateException) {
            release(r)
            throw MicFailure(VoiceCall.Problem.MicrophoneFailed, e)
        }
        if (r.recordingState != AudioRecord.RECORDSTATE_RECORDING) { release(r); throw MicFailure(VoiceCall.Problem.MicrophoneFailed) }
        record = r
        running = true
        thread = Thread({ read(r) }, "dusk-call-mic").apply { priority = Thread.MAX_PRIORITY; start() }
    }

    private fun read(r: AudioRecord) {
        val shorts = ShortArray(FRAME_SAMPLES)
        while (running) {
            var filled = 0
            while (filled < FRAME_SAMPLES && running) {
                val n = r.read(shorts, filled, FRAME_SAMPLES - filled)
                if (n < 0) { Log.w(TAG, "mic read $n"); running = false; break }
                filled += n
            }
            if (filled < FRAME_SAMPLES) break
            val frame = FloatArray(FRAME_SAMPLES) { shorts[it] / 32768f }
            val m = measureOf(frame)
            measure = m
            sink?.invoke(frame, m)
        }
    }

    fun stop() {
        running = false
        thread?.join(300)
        thread = null
        record?.let { release(it) }
        record = null
        measure = Measure()
    }

    private fun release(r: AudioRecord) {
        effects.forEach { runCatching { it.release() } }
        effects = emptyList()
        runCatching { r.stop() }
        r.release()
    }

    companion object {
        private const val TAG = "DuskCall"

        fun measureOf(frame: FloatArray): Measure {
            var sum = 0f
            var peak = 0f
            for (s in frame) { sum += s * s; peak = max(peak, abs(s)) }
            val rms = sqrt(sum / max(1, frame.size))
            return Measure(if (rms > 0) 20 * log10(rms) else -100f, if (rms > 0) peak / rms else 0f)
        }
    }
}

/** Voice activity from levels (port of `src/lib/voice-call/vad.ts`): learns the room, starts on a voice that lasts, ends on quiet. */
internal class VoiceActivity {
    enum class Event { Start, End }

    var floorDb = -60f
        private set
    var speaking = false
        private set
    var lastVoiceAt = 0L
        private set
    private var voicedMs = 0.0
    private var quietMs = 0.0
    private var heardMs = 0.0
    private val quiet = FloatArray(FLOOR_FRAMES)
    private var quietCount = 0
    private var quietAt = 0

    fun reset() {
        speaking = false
        voicedMs = 0.0
        quietMs = 0.0
    }

    /** 0 to 1: how far a sound stands over the room, nothing for the room itself. */
    fun gated(db: Float): Float = ((db - floorDb - GATE_DB) / 30f).coerceIn(0f, 1f)

    private fun learn(db: Float) {
        quiet[quietAt] = db
        quietAt = (quietAt + 1) % FLOOR_FRAMES
        quietCount = min(FLOOR_FRAMES, quietCount + 1)
        if (quietCount < 8 || quietAt % 8 != 0) return
        val sorted = quiet.copyOfRange(0, quietCount).sorted()
        val target = sorted[floor((sorted.size - 1) * FLOOR_PERCENTILE).toInt()]
        floorDb = (floorDb + (target - floorDb) * 0.35f).coerceIn(-80f, -30f)
    }

    fun feed(db: Float, crest: Float, frameMs: Double, now: Long): Event? {
        if (heardMs < CALIBRATE_MS) {
            val weight = (frameMs / (heardMs + frameMs)).toFloat()
            floorDb = if (heardMs == 0.0) db.coerceIn(-80f, -30f) else (floorDb + (db - floorDb) * weight).coerceIn(-80f, -30f)
            heardMs += frameMs
            learn(db)
            return null
        }
        val loud = db >= max(floorDb + MARGIN_DB, MIN_LEVEL_DB)
        val voiced = loud && crest <= MAX_CREST
        if (!loud && !speaking) {
            if (db < floorDb) floorDb = max(-80f, floorDb + (db - floorDb) * 0.25f)
            learn(db)
        }
        if (voiced) {
            voicedMs += frameMs
            quietMs = 0.0
            lastVoiceAt = now
            if (!speaking && voicedMs >= START_MS) { speaking = true; return Event.Start }
            return null
        }
        quietMs += frameMs
        if (!speaking) { voicedMs = max(0.0, voicedMs - frameMs * 2); return null }
        if (quietMs >= END_MS) { speaking = false; voicedMs = 0.0; return Event.End }
        return null
    }

    companion object {
        const val MARGIN_DB = 11f
        const val START_MS = 90.0
        const val END_MS = 560.0
        const val MIN_LEVEL_DB = -52f
        const val CALIBRATE_MS = 400.0
        const val MAX_CREST = 9f
        const val GATE_DB = 7f
        private const val FLOOR_PERCENTILE = 0.2f
        private const val FLOOR_FRAMES = 96
    }
}

/** 16-bit mono WAV bytes of [samples] at [rate]. */
internal fun wavBytes(samples: FloatArray, rate: Int = CAPTURE_RATE): ByteArray {
    val data = samples.size * 2
    val b = ByteBuffer.allocate(44 + data).order(ByteOrder.LITTLE_ENDIAN)
    b.put("RIFF".toByteArray()); b.putInt(36 + data); b.put("WAVE".toByteArray())
    b.put("fmt ".toByteArray()); b.putInt(16); b.putShort(1); b.putShort(1); b.putInt(rate); b.putInt(rate * 2); b.putShort(2); b.putShort(16)
    b.put("data".toByteArray()); b.putInt(data)
    for (s in samples) b.putShort((s.coerceIn(-1f, 1f) * 32767f).toInt().toShort())
    return b.array()
}

/** PCM inside a WAV file, when it is plain 16-bit PCM; null for anything else (MP3, Opus…). */
internal class Wav(val rate: Int, val channels: Int, val pcm: ByteArray) {
    companion object {
        fun parse(bytes: ByteArray): Wav? {
            if (bytes.size < 44 || String(bytes, 0, 4) != "RIFF" || String(bytes, 8, 4) != "WAVE") return null
            val b = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            var at = 12
            var rate = 0
            var channels = 0
            var bits = 0
            var format = 0
            while (at + 8 <= bytes.size) {
                val id = String(bytes, at, 4)
                val size = b.getInt(at + 4)
                val body = at + 8
                if (id == "fmt " && body + 16 <= bytes.size) {
                    format = b.getShort(body).toInt()
                    channels = b.getShort(body + 2).toInt()
                    rate = b.getInt(body + 4)
                    bits = b.getShort(body + 14).toInt()
                } else if (id == "data") {
                    if (format != 1 || bits != 16 || rate <= 0 || channels !in 1..2) return null
                    val end = if (size < 0 || body + size > bytes.size) bytes.size else body + size
                    return Wav(rate, channels, bytes.copyOfRange(body, end))
                }
                if (size < 0) return null
                at = body + size + (size and 1)
            }
            return null
        }
    }
}

/** One step of an envelope follower: 40 ms attack, 180 ms release, the same at any frame rate. */
internal fun followLevel(current: Float, target: Float, dtMs: Float): Float {
    val tau = if (target > current) 40f else 180f
    return current + (target - current) * (1f - exp(-max(0f, dtMs) / tau))
}

/** Eases a value toward its target over roughly [ms], frame-rate independent. */
internal fun easeToward(current: Float, target: Float, dtMs: Float, ms: Float): Float =
    current + (target - current) * (1f - exp(-max(0f, dtMs) / ms))
