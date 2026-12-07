package bot.dusk.mobile.system

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.IntentCompat
import androidx.core.content.pm.ShortcutManagerCompat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.ConcurrentHashMap

/** What someone shared into dusk bot from another app. */
data class Shared(val text: String?, val uris: List<Uri>)

/** A way into the app from outside it. A null bot means the default bot (else the most recent one). */
sealed interface Launch {
    /** A bot's chat; [compose] puts the cursor in the composer with the keyboard up, [shared] lands in it. */
    data class Open(val botId: String?, val threadId: String?, val compose: Boolean = false, val shared: Shared? = null) : Launch
    /** A voice call with a bot. */
    data class Call(val botId: String?, val threadId: String?) : Launch
    /** A fresh chat with a bot, composer focused. */
    data class NewChat(val botId: String?) : Launch
}

/** Links the system surfaces build, and the one queue the app shell drains. */
object Launches {
    private const val SCHEME = "duskbot"

    fun openLink(botId: String, threadId: String? = null, compose: Boolean = false): Uri = Uri.Builder().scheme(SCHEME).authority("open")
        .appendQueryParameter("bot", botId)
        .apply { threadId?.let { appendQueryParameter("thread", it) } }
        .apply { if (compose) appendQueryParameter("compose", "1") }
        .build()

    fun callLink(botId: String?): Uri = Uri.Builder().scheme(SCHEME).authority("call")
        .apply { botId?.let { appendQueryParameter("bot", it) } }
        .build()

    fun newChatLink(): Uri = Uri.parse("$SCHEME://new")

    fun view(context: Context, link: Uri): Intent = Intent(Intent.ACTION_VIEW, link).setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    private val _pending = MutableStateFlow<Launch?>(null)
    val pending: StateFlow<Launch?> = _pending.asStateFlow()

    /** Hands [launch] to the shell; a newer one replaces one not yet taken. */
    fun post(launch: Launch) { _pending.value = launch }

    fun take(launch: Launch) { _pending.compareAndSet(launch, null) }

    /** The launch [intent] asks for, or null when it is not one of ours (pairing, sign-in and debug links stay where they are). */
    fun parse(intent: Intent): Launch? = when (intent.action) {
        Intent.ACTION_SEND, Intent.ACTION_SEND_MULTIPLE -> shared(intent)
        Intent.ACTION_VIEW -> intent.data?.takeIf { it.scheme == SCHEME }?.let(::link)
        else -> null
    }

    private fun link(uri: Uri): Launch? {
        val bot = (uri.getQueryParameter("bot") ?: uri.getQueryParameter("group"))?.takeIf(ID::matches)
        val thread = uri.getQueryParameter("thread")?.takeIf(ID::matches)
        return when (uri.host) {
            "open" -> Launch.Open(bot, thread, compose = uri.getQueryParameter("compose") == "1")
            "call" -> Launch.Call(bot, thread)
            "new" -> Launch.NewChat(bot)
            else -> null
        }
    }

    private fun shared(intent: Intent): Launch? {
        val text = listOfNotNull(intent.getStringExtra(Intent.EXTRA_SUBJECT), intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString())
            .map(String::trim).filter(String::isNotEmpty).distinct().joinToString("\n").ifEmpty { null }
        val uris = if (intent.action == Intent.ACTION_SEND_MULTIPLE) {
            IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
        } else {
            listOfNotNull(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java))
        }
        if (text == null && uris.isEmpty()) return null
        val bot = intent.getStringExtra(ShortcutManagerCompat.EXTRA_SHORTCUT_ID)?.let(BotShortcuts::botOf)
        return Launch.Open(bot, null, compose = true, shared = Shared(text, uris))
    }

    private val ID = Regex("^[A-Za-z0-9_.:-]{1,200}$")
}

/**
 * What a chat opened from outside should do once it is on screen: focus the composer, attach shared files, and
 * fill in shared words. Keyed by thread, taken once.
 */
object ComposeHandoff {
    data class Ask(val focus: Boolean, val shared: Shared?)

    private val asks = ConcurrentHashMap<String, Ask>()

    fun put(threadId: String, ask: Ask) { asks[threadId] = ask }

    fun take(threadId: String): Ask? = asks.remove(threadId)

    private val drafts = ConcurrentHashMap<String, String>()

    /** Shared words waiting for [threadId]'s composer; the chat screen takes them as its starting draft. */
    fun takeDraft(threadId: String): String? = drafts.remove(threadId)

    internal fun putDraft(threadId: String, text: String) { drafts[threadId] = text }
}
