package bot.dusk.mobile.ui.chat

import bot.dusk.core.chat.TurnLive
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sign

/** What a sideways drag on the transcript turned out to be, once it moved far enough to tell. */
enum class DragIntent { Reply, Times, Other }

/** The pull past a limit, eased so it slows the further it goes and never passes [limit]. */
fun rubberband(overshoot: Float, limit: Float, coefficient: Float = 0.55f): Float {
    if (overshoot == 0f) return 0f
    val distance = abs(overshoot)
    return sign(overshoot) * (1f - 1f / ((distance * coefficient) / limit + 1f)) * limit
}

/**
 * Drag a message to the right to reply to it. All values in dp: the reply arms at [threshold] (45 for the bot's, 60 for
 * the person's own), follows 1:1 up to it, then resists and stops at [MAX].
 */
object SwipeReply {
    const val INCOMING = 45f
    const val OUTGOING = 60f
    const val MAX = 180f
    /** a drag this far either way says what it is */
    const val DECIDE = 10f
    /** drags starting this close to either side of the screen belong to the system's back gesture */
    const val EDGE = 24f
    const val MARK = 36f
    const val MARK_GAP = 6f
    private const val RUBBER_RANGE = 100f
    private const val RUBBER_COEFFICIENT = 0.4f

    fun threshold(mine: Boolean): Float = if (mine) OUTGOING else INCOMING

    fun offset(dx: Float, threshold: Float): Float = when {
        dx <= 0f -> 0f
        dx <= threshold -> dx
        else -> min(MAX, threshold + rubberband(dx - threshold, RUBBER_RANGE, RUBBER_COEFFICIENT))
    }

    fun progress(offset: Float, threshold: Float): Float = if (threshold <= 0f) 0f else (offset / threshold).coerceIn(0f, 1f)

    fun armed(offset: Float, threshold: Float): Boolean = threshold > 0f && offset >= threshold

    /** Clearly sideways and to the right. Null: not far enough yet. */
    fun decide(dx: Float, dy: Float): DragIntent? {
        if (abs(dx) < DECIDE && abs(dy) < DECIDE) return null
        return if (dx > 0f && abs(dx) > abs(dy) * 2f) DragIntent.Reply else DragIntent.Other
    }
}

/** Drag the transcript to the left and each message's time shows in the gutter it uncovers (dp). */
object MessageTimes {
    const val GUTTER = 76f
    const val DECIDE = 10f
    const val EDGE = 24f
    const val SETTLE_MS = 260
    private const val RUBBER_RANGE = 24f

    /** The transcript's slide for a finger [dx] along: left only, to the gutter, then resisting. Zero or negative. */
    fun offset(dx: Float): Float {
        if (dx >= 0f) return 0f
        val pulled = -dx
        return -(if (pulled <= GUTTER) pulled else GUTTER + rubberband(pulled - GUTTER, RUBBER_RANGE))
    }

    /** Clearly sideways and to the left. Null: not far enough yet. */
    fun decide(dx: Float, dy: Float): DragIntent? {
        if (abs(dx) < DECIDE && abs(dy) < DECIDE) return null
        return if (dx < 0f && abs(dx) > abs(dy) * 1.5f) DragIntent.Times else DragIntent.Other
    }
}

/** A drag starting at [x] on a surface [width] wide is free for the chat's own gestures (not the back gesture's edge). */
fun clearOfEdges(x: Float, width: Float, edge: Float): Boolean = x >= edge && x <= width - edge

/** A queued message as one line: the attachment tags it carries are left out. */
fun plainQueued(text: String): String =
    text.replace(Regex("""<attached-(?:image|file)\s[^>]*>"""), " ")
        .lineSequence().map { it.trim() }.filter { it.isNotEmpty() }.joinToString(" ").ifEmpty { "Attachment" }

/**
 * Send now stops a running turn only when the turn seen running before it asked ([seen]) is still the one running
 * ([now]): once it ended, the turn after it is the queued message itself.
 */
fun stopsSeenTurn(seen: TurnLive, now: TurnLive): Boolean =
    seen.turnId != null && !seen.ended && now.turnId == seen.turnId && !now.ended
