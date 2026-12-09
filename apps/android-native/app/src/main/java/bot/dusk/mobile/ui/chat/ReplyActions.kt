package bot.dusk.mobile.ui.chat

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.SystemClock
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import bot.dusk.core.PlaceState
import bot.dusk.core.voice.SpokenText
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.voice.CallSpeaker
import bot.dusk.mobile.ui.voice.PlaceVoice
import bot.dusk.mobile.ui.voice.placeRoute
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Reads a reply aloud with the voices a call uses: the place's own when it is ready and the network can carry it, else
 * the phone's best local voice for the reply's language. One reply at a time, keyed by the row it reads; other audio
 * ducks while it talks.
 */
@Stable
class ReadAloud(context: Context) {
    var speaking: String? by mutableStateOf(null)
        private set
    private val app = context.applicationContext
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var job: Job? = null
    private var speaker: CallSpeaker? = null
    private var routes: PlaceRoutes? = null
    private val audio = app.getSystemService(AudioManager::class.java)
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(ReadingAttributes).build()

    private class PlaceRoutes(val voice: PlaceVoice, val builtIn: Boolean, val account: Boolean, val at: Long)

    /** Starts [text] for [key] at [speed] in [language] (null: the reply's own), or stops it when [key] is already speaking. */
    fun toggle(key: String, text: String, speed: Float = 1f, language: String? = null) {
        if (speaking == key) { stop(); return }
        stop()
        speaking = key
        val sentences = SpokenText.sentencesOf(text)
        job = scope.launch {
            val place = place()
            val sp = CallSpeaker(app, scope, { lang -> place?.let { placeRoute(it.builtIn, it.account, lang) } }, place?.voice, ReadingAttributes, speed, language) {}
            speaker = sp
            audio?.requestAudioFocus(focus)
            try {
                sp.begin()
                sentences.forEach(sp::enqueue)
                sp.finish()
            } finally {
                audio?.abandonAudioFocusRequest(focus)
                sp.release()
                if (speaker === sp) speaker = null
                if (speaking == key) speaking = null
            }
        }
    }

    /** The place's voices, asked once a minute at most so a read starts at once; null offline or on a poor network. */
    private suspend fun place(): PlaceRoutes? {
        val ready = (app as? DuskApplication)?.dusk?.state?.value as? PlaceState.Ready ?: return null
        if (!networkCarriesVoice()) return null
        val now = SystemClock.uptimeMillis()
        routes?.let { if (now - it.at < 60_000 && it.voice.api === ready.session.api) return it }
        val place = PlaceVoice(ready.session.api)
        val status = withTimeoutOrNull(4_000) { place.status() }
        val keys = withTimeoutOrNull(4_000) { place.keys() }
        return PlaceRoutes(place, status?.speak == true, keys?.accountSpeaks == true, now).also { routes = it }
    }

    private fun networkCarriesVoice(): Boolean {
        val cm = app.getSystemService(ConnectivityManager::class.java) ?: return false
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    fun stop() {
        job?.cancel()
        job = null
        speaker?.release()
        speaker = null
        speaking = null
    }

    fun release() {
        stop()
        scope.cancel()
    }
}

private val ReadingAttributes: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ASSISTANT)
    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
    .build()

@Composable
fun rememberReadAloud(): ReadAloud {
    val context = LocalContext.current
    val voice = remember { ReadAloud(context) }
    DisposableEffect(voice) { onDispose { voice.release() } }
    return voice
}

/** Where the reader was in each chat: the newest row in view and how far it sat from the bottom, kept on this phone. */
object ChatPositions {
    data class At(val key: String, val offset: Int)

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences("chat-positions", Context.MODE_PRIVATE)

    fun read(context: Context, threadId: String): At? {
        val raw = prefs(context).getString(threadId, null) ?: return null
        val cut = raw.lastIndexOf('|')
        if (cut <= 0) return null
        return At(raw.substring(0, cut), raw.substring(cut + 1).toIntOrNull() ?: 0)
    }

    fun write(context: Context, threadId: String, at: At?) {
        prefs(context).edit().apply { if (at == null) remove(threadId) else putString(threadId, "${at.key}|${at.offset}") }.apply()
    }
}
