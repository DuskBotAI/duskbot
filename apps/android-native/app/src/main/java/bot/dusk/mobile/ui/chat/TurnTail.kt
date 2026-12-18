package bot.dusk.mobile.ui.chat

/** When the working line shows and when its words come (src/lib/turn-tail.ts, src/components/TurnPresence.tsx). */
object TurnTail {
    /** A turn still running this long after its reply landed shows the line again: it has more to do. */
    const val LINE_BACK_AFTER_REPLY_MS = 1_500L
    /** The mark comes alone; its first words follow this long after the turn's start, drawn per turn. */
    const val QUIET_MIN_MS = 1_800L
    const val QUIET_MAX_MS = 2_600L

    /** The same FNV-1a draw as the desktop line, so a turn's quiet beat is one length wherever it shows. */
    fun quietFor(seed: String): Long {
        var hash = 2166136261L.toInt()
        for (ch in seed) hash = (hash xor ch.code) * 16777619
        return QUIET_MIN_MS + (hash.toLong() and 0xffffffffL) % (QUIET_MAX_MS - QUIET_MIN_MS)
    }

    /** A reply that just landed takes the line's place; only a named step, or the turn still running a while later, brings it back. */
    fun replyHidesLine(sinceReplyMs: Long?, quietPhase: Boolean): Boolean =
        sinceReplyMs != null && sinceReplyMs < LINE_BACK_AFTER_REPLY_MS && quietPhase
}

/** When the turn the line belongs to started: a send from here, else the place's own start, else when this screen first saw it. */
class TurnClock {
    private var start: Long? = null
    private var turnId: String? = null

    fun since(active: Boolean, turnId: String?, sentAt: Long?, placeAt: Long?, now: Long): Long? {
        if (!active) { start = null; this.turnId = null; return null }
        // a next turn starting while the line is still up gets its own quiet beat
        if (turnId != null && this.turnId != null && turnId != this.turnId) start = null
        if (turnId != null) this.turnId = turnId
        start = start ?: when {
            sentAt != null && now - sentAt in 0..20_000 -> sentAt
            placeAt != null -> minOf(placeAt, now)
            else -> now
        }
        return start
    }
}

/** When the newest bot row landed; the rows already there when the chat opened did not land. */
class ReplyLanding {
    private var primed = false
    private var key: String? = null
    var at: Long = 0L
        private set

    fun sinceMs(lastBotKey: String?, loaded: Boolean, now: Long): Long? {
        if (!primed) {
            if (loaded) { primed = true; key = lastBotKey }
            return null
        }
        if (lastBotKey != key) {
            key = lastBotKey
            if (lastBotKey != null) at = now
        }
        return if (at > 0L) now - at else null
    }
}
