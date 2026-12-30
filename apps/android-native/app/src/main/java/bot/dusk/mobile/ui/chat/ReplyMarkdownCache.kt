package bot.dusk.mobile.ui.chat

import android.util.LruCache
import bot.dusk.core.model.WireMessage
import com.mikepenz.markdown.model.State
import com.mikepenz.markdown.model.parseMarkdown

/**
 * Finished replies parsed ahead of time, off the main thread, so a chat opening draws its replies without parsing
 * markdown in its first frames. A reply not in here is parsed in place as before.
 */
object ReplyMarkdownCache {
    private val parsed = LruCache<String, State>(160)

    fun get(text: String): State? = parsed.get(text)

    /** Parses the newest replies of [rows] that are not parsed yet. Call it off the main thread. */
    fun warm(rows: List<WireMessage>, newest: Int = 24) {
        for (row in ChatRowModel.rows(rows, emptyMap()).asReversed().asSequence().filter { !it.mine && it.text.isNotEmpty() }.take(newest)) {
            if (parsed.get(row.text) != null) continue
            runCatching { parseMarkdown(row.text) }.getOrNull()?.let { if (it is State.Success) parsed.put(row.text, it) }
        }
    }
}
