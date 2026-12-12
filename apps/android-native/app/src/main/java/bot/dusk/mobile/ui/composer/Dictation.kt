package bot.dusk.mobile.ui.composer

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat

/**
 * On-device dictation through [SpeechRecognizer]: partial words fill the field live, [level] drives the strip. Main
 * thread only (a SpeechRecognizer rule).
 */
@Stable
class Dictation(private val context: Context) {
    enum class Phase { Idle, Listening, Transcribing, Failed }

    var phase by mutableStateOf(Phase.Idle)
        private set
    /** words heard so far in this session, partial ones included */
    var heard by mutableStateOf("")
        private set
    /** 0 to 1, smoothed: attack .55, release .18 */
    var level by mutableFloatStateOf(0f)
        private set

    private var recognizer: SpeechRecognizer? = null
    private var finished: ((String) -> Unit)? = null

    /** The manifest declares the microphone; without it the system's own speech screen is the way in. */
    val declared: Boolean by lazy {
        runCatching {
            context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions?.contains(Manifest.permission.RECORD_AUDIO) == true
        }.getOrDefault(false)
    }

    val granted: Boolean get() = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    val available: Boolean get() = SpeechRecognizer.isRecognitionAvailable(context)

    fun start(onFinal: (String) -> Unit) {
        stopListening()
        finished = onFinal
        heard = ""
        level = 0f
        val r = runCatching { SpeechRecognizer.createSpeechRecognizer(context) }.getOrNull()
        if (r == null) { phase = Phase.Failed; return }
        recognizer = r
        r.setRecognitionListener(listener)
        phase = Phase.Listening
        r.startListening(intent())
    }

    /** Keep: stop listening and let the last words arrive. */
    fun keep() {
        if (phase != Phase.Listening) return
        phase = Phase.Transcribing
        recognizer?.stopListening()
    }

    /** Discard: nothing heard is kept. */
    fun discard() {
        finished = null
        stopListening()
        heard = ""
        phase = Phase.Idle
    }

    fun reset() { if (phase == Phase.Failed) phase = Phase.Idle }

    private fun stopListening() {
        recognizer?.setRecognitionListener(null)
        recognizer?.cancel()
        recognizer?.destroy()
        recognizer = null
    }

    private fun done(text: String) {
        val give = finished
        finished = null
        stopListening()
        level = 0f
        phase = Phase.Idle
        give?.invoke(text)
        heard = ""
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {
            val target = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f)
            level += (target - level) * if (target > level) 0.55f else 0.18f
        }
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() { if (phase == Phase.Listening) phase = Phase.Transcribing }
        override fun onError(error: Int) {
            if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { done(heard); return }
            stopListening()
            finished = null
            phase = Phase.Failed
        }
        override fun onResults(results: Bundle?) {
            done(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: heard)
        }
        override fun onPartialResults(partialResults: Bundle?) {
            partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.let { heard = it }
        }
        override fun onEvent(eventType: Int, params: Bundle?) {}
    }

    companion object {
        fun intent(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
    }
}
