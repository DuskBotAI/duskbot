package bot.dusk.mobile.ui.chat

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay

/**
 * The quiet row under the latest reply: copy, read aloud and, when the shell can open another chat, continue in a new
 * one. Icons only, in the tertiary ink; it fades in 120ms after the reply lands.
 */
@Composable
fun ReplyActions(speaking: Boolean, onCopy: () -> Unit, onSpeak: () -> Unit, onContinue: (() -> Unit)?, modifier: Modifier = Modifier) {
    val shown = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(120); shown.animateTo(1f, tween(220, easing = ChatMotion.easeOut)) }
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) { if (copied) { delay(1600); copied = false } }
    // the first icon's glyph lines up with the bubble's text, not its edge
    Row(modifier.offset(x = 4.dp).graphicsLayer { alpha = shown.value }, verticalAlignment = Alignment.CenterVertically) {
        ActionKey(if (copied) R.drawable.chat_check else R.drawable.chat_copy, if (copied) "Copied" else "Copy reply") { onCopy(); copied = true }
        ActionKey(if (speaking) R.drawable.onb_ic_volume_off else R.drawable.onb_ic_volume_up, if (speaking) "Stop reading aloud" else "Read aloud", onClick = onSpeak)
        if (onContinue != null) ActionKey(R.drawable.chat_continue, "Continue in new chat", onClick = onContinue)
    }
}

@Composable
private fun ActionKey(icon: Int, label: String, onClick: () -> Unit) {
    val c = chatColors
    Box(
        Modifier
            .size(36.dp)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, indication = ripple(bounded = true), interactionSource = null, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), contentDescription = null, tint = c.inkTertiary, modifier = Modifier.size(18.dp)) }
}

/** Reads a reply aloud with the phone's own voice; one utterance at a time, keyed by the row it reads. */
@Stable
class ReadAloud(context: Context) {
    var speaking: String? by mutableStateOf(null)
        private set
    private var ready = false
    private var pending: Pair<String, String>? = null
    private val tts = TextToSpeech(context.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        pending?.let { (key, text) -> pending = null; if (ready) speak(key, text) else speaking = null }
    }.apply {
        setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) = Unit
            override fun onDone(id: String?) { if (speaking == id) speaking = null }
            @Deprecated("still the one older engines call")
            override fun onError(id: String?) { if (speaking == id) speaking = null }
        })
    }

    /** Starts [text] for [key], or stops it when [key] is already speaking. */
    fun toggle(key: String, text: String) {
        if (speaking == key) { tts.stop(); speaking = null; return }
        speaking = key
        if (!ready) { pending = key to text; return }
        speak(key, text)
    }

    private fun speak(key: String, text: String) {
        tts.speak(spoken(text), TextToSpeech.QUEUE_FLUSH, null, key)
    }

    fun stop() { tts.stop(); speaking = null }
    fun release() = tts.shutdown()
}

@Composable
fun rememberReadAloud(): ReadAloud {
    val context = LocalContext.current
    val voice = remember { ReadAloud(context) }
    DisposableEffect(voice) { onDispose { voice.stop(); voice.release() } }
    return voice
}

/** Markdown as it should sound: no fences, marks, links or table rules. */
internal fun spoken(markdown: String): String = markdown
    .replace(Regex("```[\\s\\S]*?```"), " ")
    .replace(Regex("`([^`]*)`"), "$1")
    .replace(Regex("!?\\[([^\\]]*)]\\([^)]*\\)"), "$1")
    .replace(Regex("(?m)^\\s{0,3}(#{1,6}|>|[-*+]|\\d+[.)])\\s+"), "")
    .replace(Regex("[*_~|]+"), "")
    .replace(Regex("\\s+"), " ")
    .trim()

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
