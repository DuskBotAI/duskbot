package bot.dusk.mobile.system

import android.content.Context
import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.chat.HomeState
import bot.dusk.mobile.ui.chat.MascotBodies
import bot.dusk.mobile.ui.home.color
import bot.dusk.mobile.ui.home.initial
import bot.dusk.mobile.ui.home.lastAt
import bot.dusk.mobile.ui.home.previewLine
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** One bot as the launcher, the widget and the tile see it: enough to draw its swatch and open its chat. */
@Serializable
data class RecentBot(
    val id: String,
    val name: String,
    val initial: String,
    val color: String?,
    val threadId: String,
    val preview: String,
    val at: Long,
    val unread: Boolean,
    /** Its mascot; null draws the initial. */
    val body: String? = null,
)

/**
 * The home list's bots, most recent first, kept on disk so the widget and the tile can draw while the app is closed
 * and nothing is connected yet.
 */
object RecentBots {
    private const val FILE = "system_surfaces"
    private const val KEY = "recent"
    private val json = Json { ignoreUnknownKeys = true }

    fun from(home: HomeState): List<RecentBot> = (home.loose + home.folders.flatMap { it.entries })
        .filterIsInstance<HomeEntry.Bot>()
        .filter { it.bot.hidden != true }
        .map { e -> RecentBot(e.id, e.name, e.initial, e.color, e.threadId, e.previewLine(), e.lastAt(), e.unread, MascotBodies.resolve(e.bot.mascotBody)) }
        .sortedByDescending { it.at }

    fun read(context: Context): List<RecentBot> =
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(KEY, null)
            ?.let { runCatching { json.decodeFromString<List<RecentBot>>(it) }.getOrNull() }
            .orEmpty()

    /** True when [bots] differ from what is stored. */
    fun write(context: Context, bots: List<RecentBot>): Boolean {
        val text = json.encodeToString(bots)
        val prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        if (prefs.getString(KEY, null) == text) return false
        prefs.edit().putString(KEY, text).apply()
        return true
    }

    fun clear(context: Context) = write(context, emptyList())
}
