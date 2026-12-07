package bot.dusk.mobile.ui.chat

import androidx.compose.runtime.Immutable
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.model.WireMessage

/** A file or picture a message carries, from its `attachments` or the tags its text holds (protocol 2.6). */
@Immutable
data class RowAttachment(val image: Boolean, val path: String, val name: String)

/** One transcript row as the list draws it. [key] stays the same when a sent row lands under its server id. */
@Immutable
data class ChatRow(
    val key: String,
    val id: String,
    val mine: Boolean,
    val text: String,
    val blocks: List<MdBlock>,
    val attachments: List<RowAttachment>,
    val sendId: String?,
    val status: SendStatus?,
    /** a new speaker starts here: 16 above it, else 4 */
    val groupStart: Boolean,
    val at: Long,
)

object ChatRowModel {
    private val tag = Regex("<attached-(image|file) path=\"([^\"]*)\" name=\"([^\"]*)\"\\s*/>")
    private val pasted = Regex("<pasted-text index=\"\\d+\">[\\s\\S]*?</pasted-text>")
    private val blocksCache = object : android.util.LruCache<String, List<MdBlock>>(400) {}

    fun rows(messages: List<WireMessage>, sends: Map<String, SendStatus>): List<ChatRow> {
        var lastMine: Boolean? = null
        return messages.map { m ->
            val mine = m.role == "user"
            val raw = if (mine) m.text.orEmpty() else ChatRows.botTextForDisplay(m.text).ifEmpty { m.card?.title.orEmpty() }
            val found = ArrayList<RowAttachment>()
            m.attachments.orEmpty().forEach { a ->
                if (a.kind == "image" || a.kind == "file") found += RowAttachment(a.kind == "image", a.path, a.name ?: a.path.substringAfterLast('/'))
            }
            val stripped = tag.replace(raw) { r ->
                val path = unescape(r.groupValues[2])
                if (found.none { it.path == path }) found += RowAttachment(r.groupValues[1] == "image", path, unescape(r.groupValues[3]))
                ""
            }.let { pasted.replace(it, "") }.trim()
            val blocks = if (mine) emptyList() else blocksCache.get("${m.id}:${stripped.hashCode()}") ?: Md.parse(stripped).also { blocksCache.put("${m.id}:${stripped.hashCode()}", it) }
            val row = ChatRow(
                key = if (mine && m.sendId != null) "s:${m.sendId}" else m.id,
                id = m.id,
                mine = mine,
                text = stripped,
                blocks = blocks,
                attachments = found,
                sendId = m.sendId,
                status = m.sendId?.let { sends[it] },
                groupStart = lastMine != mine,
                at = m.at,
            )
            lastMine = mine
            row
        }.filter { it.text.isNotEmpty() || it.attachments.isNotEmpty() }
    }

    private fun unescape(v: String) = v.replace("&#10;", "\n").replace("&#13;", "\r").replace("&#9;", "\t")
        .replace("&quot;", "\"").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")

    /** 1 to 3 emoji and nothing else draw without a bubble, at 40/48. */
    fun emojiOnly(text: String): Boolean {
        if (text.isEmpty() || text.length > 24) return false
        var count = 0
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            val type = Character.getType(cp)
            val joiner = cp == 0x200D || cp == 0xFE0F || type == Character.NON_SPACING_MARK.toInt() || cp in 0x1F3FB..0x1F3FF
            if (!joiner) {
                if (type != Character.OTHER_SYMBOL.toInt() && type != Character.SURROGATE.toInt() && cp !in 0x1F000..0x1FAFF && cp !in 0x2600..0x27BF) return false
                if (i == 0 || text.codePointBefore(i) != 0x200D) count++
            }
            i += Character.charCount(cp)
        }
        return count in 1..3
    }
}
