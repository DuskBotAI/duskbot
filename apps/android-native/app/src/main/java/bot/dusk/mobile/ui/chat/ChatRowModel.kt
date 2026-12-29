package bot.dusk.mobile.ui.chat

import androidx.compose.runtime.Immutable
import bot.dusk.core.cards.ReplyPart
import bot.dusk.core.chat.AskCard
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.links.LocalPaths
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.chat.WaitCard
import bot.dusk.core.model.WireMessage

/** A file or picture a message carries, from its `attachments` or the tags its text holds (protocol 2.6). */
@Immutable
data class RowAttachment(val image: Boolean, val path: String, val name: String, val messageId: String = "")

/** One transcript row as the list draws it. [key] stays the same when a sent row lands under its server id. */
@Immutable
data class ChatRow(
    val key: String,
    val id: String,
    val mine: Boolean,
    val text: String,
    val attachments: List<RowAttachment>,
    val sendId: String?,
    val status: SendStatus?,
    /** a new speaker starts here: 16 above it, else 4 */
    val groupStart: Boolean,
    val at: Long,
    /** a session starts here (the first row, or an hour after the last): the centred time above it */
    val sessionStart: Boolean = false,
    /** Reactions on it, one chip per emoji in the picker's order. */
    val reactions: List<ReactionChip> = emptyList(),
    /** The emoji the person put on it, if any. */
    val myReaction: String? = null,
    /** A permission or question, waiting or answered: drawn as a card in place of a bubble. */
    val ask: AskCard? = null,
    /** A step only the person can take (a secret, a sign-in, an app to connect), waiting or done. */
    val wait: WaitCard? = null,
    /** A step this app doesn't know: what it is. */
    val waiting: String? = null,
    /** A reply that holds a chat card, in the parts to draw; [text] stays its plain lines, for copying, quoting and reading. */
    val parts: List<ReplyPart>? = null,
    /** The newest turn ended with no reply. */
    val failed: FailedTurn? = null,
) {
    /** A card or a notice: nothing to hold, swipe or quote. */
    val bubble: Boolean get() = ask == null && wait == null && waiting == null && failed == null
}

/** A turn that ended with no reply; [resetsAt] is when the AI's usage limit ends, when that was the reason. */
@Immutable
data class FailedTurn(val resetsAt: Long?)

@Immutable
data class ReactionChip(val emoji: String, val count: Int, val mine: Boolean)

/** Every reaction the place takes, in the order the picker shows them (shared/reactions.ts REACTIONS). */
val REACTIONS = listOf("👍", "👎", "❤️", "😂", "🎉", "👀")

object ChatRowModel {
    private val tag = Regex("<attached-(image|file) path=\"([^\"]*)\" name=\"([^\"]*)\"\\s*/>")
    private val pasted = Regex("<pasted-text index=\"\\d+\">[\\s\\S]*?</pasted-text>")

    fun rows(messages: List<WireMessage>, sends: Map<String, SendStatus>, reactor: String = "user", botName: String = ""): List<ChatRow> {
        var lastMine: Boolean? = null
        return messages.map { m ->
            val mine = m.role == "user"
            // only a send this phone is still holding may point at a file on the phone; a path a message names never does
            val ownPending = mine && m.id.startsWith("local:") && m.sendId != null && m.sendId in sends
            val ask = if (mine) null else AskCard.of(m, botName)
            // a step's row says itself in its card, never as words
            val step = !mine && m.kind in STEPS
            val (stripped, found) = if (ask != null || step) "" to emptyList() else body(m, mine, ownPending)
            val row = ChatRow(
                key = if (mine && m.sendId != null) "s:${m.sendId}" else m.id,
                id = m.id,
                mine = mine,
                text = stripped,
                attachments = found,
                sendId = m.sendId,
                status = m.sendId?.let { sends[it] },
                groupStart = lastMine != mine,
                at = m.at,
                reactions = chips(m, reactor),
                myReaction = m.reactions?.firstOrNull { it.by == reactor }?.emoji,
                ask = ask,
                parts = if (mine || ask != null || step) null else parts(m),
                wait = if (step) WaitCard.of(m, botName) else null,
                waiting = if (mine) null else ChatRows.waitingElsewhere(m),
                failed = m.tool?.takeIf { m.kind == "activity" && ChatRows.failedTurnCause(it.name) != null }?.let { FailedTurn(it.limitResetsAt) },
            )
            lastMine = mine
            row
        }.filter { it.text.isNotEmpty() || it.attachments.isNotEmpty() || !it.bubble }.let(::markSessions)
    }

    /** A reply's cards, read once per message as it is. */
    private val cards = object : LinkedHashMap<String, List<ReplyPart>?>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, List<ReplyPart>?>) = size > 200
    }

    private fun parts(m: WireMessage): List<ReplyPart>? {
        val written = m.written ?: return null
        synchronized(cards) { if (written in cards) return cards[written] }
        return ReplyPart.of(written).also { synchronized(cards) { cards[written] = it } }
    }

    private data class BodyKey(val id: String, val text: String?, val attachments: Any?, val card: String?, val mine: Boolean, val ownPending: Boolean)

    /** A message's shown text and attachments, parsed once per message as it is: a send's status changing reuses them. */
    private val bodies = object : LinkedHashMap<BodyKey, Pair<String, List<RowAttachment>>>(256, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<BodyKey, Pair<String, List<RowAttachment>>>) = size > 2_000
    }

    private fun body(m: WireMessage, mine: Boolean, ownPending: Boolean): Pair<String, List<RowAttachment>> {
        val key = BodyKey(m.id, m.text, m.attachments, m.card?.title, mine, ownPending)
        synchronized(bodies) { bodies[key] }?.let { return it }
        val raw = if (mine) m.text.orEmpty() else ChatRows.botTextForDisplay(m.text).ifEmpty { m.card?.title.orEmpty() }
        val found = ArrayList<RowAttachment>()
        m.attachments.orEmpty().forEach { a ->
            if (a.kind == "image" || a.kind == "file") found += RowAttachment(a.kind == "image", a.path, a.name ?: a.path.substringAfterLast('/'), m.id)
        }
        val stripped = tag.replace(raw) { r ->
            val path = unescape(r.groupValues[2])
            if (found.none { it.path == path }) found += RowAttachment(r.groupValues[1] == "image", path, unescape(r.groupValues[3]), m.id)
            ""
        }.let { pasted.replace(it, "") }.trim()
        found.removeAll { !LocalPaths.attachmentAllowed(it.path, ownPending) }
        val parsed = stripped to (found as List<RowAttachment>)
        synchronized(bodies) { bodies[key] = parsed }
        return parsed
    }

    private fun chips(m: WireMessage, reactor: String): List<ReactionChip> {
        val all = m.reactions ?: return emptyList()
        return all.groupBy { it.emoji }
            .map { (emoji, by) -> ReactionChip(emoji, by.size, by.any { it.by == reactor }) }
            .sortedBy { REACTIONS.indexOf(it.emoji).let { i -> if (i < 0) REACTIONS.size else i } }
    }

    /** The first drawn row, and any an hour after the one before it, start a session. */
    private fun markSessions(rows: List<ChatRow>): List<ChatRow> {
        var last = 0L
        return rows.map { r ->
            val start = r.at > 0 && (last <= 0 || r.at - last >= SESSION_GAP_MS)
            if (r.at > 0) last = r.at
            if (start) r.copy(sessionStart = true) else r
        }
    }

    private val STEPS = setOf("secret", "signin", "connector")
    private const val SESSION_GAP_MS = 60 * 60 * 1000L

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
