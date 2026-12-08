package bot.dusk.mobile.ui.chat

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.graphics.TransformOrigin
import kotlinx.coroutines.launch
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.ui.theme.BotFill
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.chatColors
import kotlin.math.roundToInt

/**
 * One send's motion, on one 400ms clock: the list jumps to its end and the rows that were there slide up by what the
 * send added, while the words fly from the field into their bubble, which draws only once they land. The bubble forms
 * round the words from the tap, on its own short clock, so the wait for the row reads as it forming. Rows that arrive
 * meanwhile (a reply) wait for the clock to finish, so nothing relayouts under the flight.
 */
@Stable
class SendMotion {
    class Ghost(val text: String, val fill: BotFill, val field: Rect)

    /** The composer's field in root space and whether it holds one line, kept current by the composer. */
    var field: Rect? = null
    var fieldOneLine = false

    /** A send is moving: incoming rows and the working line wait, jump-to-latest stays away. */
    var busy by mutableStateOf(false)
        private set
    var ghost by mutableStateOf<Ghost?>(null)
        private set
    /** The clock, 0 to 1, linear. */
    var t by mutableFloatStateOf(0f)
        internal set
    /** How far below its place the list sits when the clock starts, in px. */
    var slideBy by mutableFloatStateOf(0f)
        private set
    /** The bubble forming round the words, 0 to 1, eased; from the tap. */
    var bloom by mutableFloatStateOf(0f)
        internal set
    internal var started by mutableStateOf(false)
    internal var run by mutableIntStateOf(0)

    internal var claimed: String? = null
    internal var target: LayoutCoordinates? = null
    private var held: List<ChatRow> = emptyList()
    private var heldKeys: Set<String> = emptySet()
    private var sentRow: ChatRow? = null
    private var anchor: LayoutCoordinates? = null
    private var anchorY = 0f

    /** The newest row's layout and the list's own, kept current by the transcript. */
    internal var newest: LayoutCoordinates? = null
    /** The most the list can slide without showing an empty band at its top. */
    var maxSlide = Float.MAX_VALUE
    internal var list: LayoutCoordinates? = null
    /** The composer's top in root space: the real row never shows while any of the bubble is below it. */
    var composerTop = Float.MAX_VALUE

    /** Starts a send's motion; [rows] are the rows on screen now, shown as they are until it ends. */
    fun arm(rows: List<ChatRow>) {
        held = rows
        heldKeys = rows.mapTo(HashSet()) { it.key }
        sentRow = null
        claimed = null
        target = null
        anchor = newest?.takeIf { it.isAttached }
        anchorY = anchor?.let { a -> list?.takeIf { it.isAttached }?.localPositionOf(a, Offset.Zero)?.y } ?: 0f
        slideBy = 0f
        t = 0f
        bloom = 0f
        started = false
        ghost = null
        busy = true
        run++
    }

    /** Lifts [text] out of the field when it can fly; false when the send only jumps and slides. */
    fun fly(text: String, fill: BotFill): Boolean {
        val from = field ?: return false
        if (!busy || !flies(text, fieldOneLine)) return false
        ghost = Ghost(text.trim(), fill, from)
        return true
    }

    /** A send that never went out. */
    fun cancel() = finish()

    /**
     * The rows to show. While a send moves the transcript holds still: the rows that were there as they were, and the
     * sent row as it first came; its status changes and any reply apply once the words have landed.
     */
    fun admit(rows: List<ChatRow>): List<ChatRow> {
        if (!busy) return rows
        sentRow?.let { return shown }
        val sent = rows.lastOrNull { it.mine && it.key !in heldKeys } ?: return held
        sentRow = sent
        shown = held + sent
        return shown
    }
    private var shown: List<ChatRow> = emptyList()

    /** Called once as a new row of the user's first composes: true when it is this send's row. */
    fun claim(key: String, text: String): Boolean {
        if (!busy || claimed != null || started) return false
        ghost?.let { if (it.text != text) return false }
        claimed = key
        return true
    }

    /** The sent row draws only once its words have landed. */
    fun hides(key: String): Boolean = ghost != null && claimed == key

    /** The sent row was laid out: the rows before it moved up by what it added, and the clock starts. */
    internal fun placed(key: String, at: LayoutCoordinates) {
        if (claimed != key || started) return
        target = at
        val l = list?.takeIf { it.isAttached }
        val a = anchor?.takeIf { it.isAttached }
        slideBy = if (l != null && a != null) (anchorY - l.localPositionOf(a, Offset.Zero).y).coerceIn(0f, maxSlide) else 0f
        started = true
    }

    /** Where the list sits below its place right now. */
    fun listOffset(): Float = if (!busy) 0f else slideBy * (1f - easeY(t))

    internal fun finish() {
        busy = false
        ghost = null
        started = false
        slideBy = 0f
        claimed = null
        target = null
        anchor = null
        t = 0f
        bloom = 0f
        held = emptyList()
        heldKeys = emptySet()
        sentRow = null
    }

    companion object {
        const val DURATION_MS = 400L
        const val BLOOM_MS = 140L
        /** a send whose row is not laid out by then only jumps */
        const val ROW_WAIT_MS = 300L
        internal const val SETTLE_FRAMES = 4
        internal const val ON_TIME_NS = 20_000_000L

        /** The list's slide and the words' vertical path. */
        val easeY = CubicBezierEasing(0.1992f, 0.0106f, 0.2792f, 0.9103f)
        /** The words' horizontal path and the bubble's sides: ahead of y, so the path arcs, with no lurch at the start. */
        private val easeX = CubicBezierEasing(0.33f, 0.6f, 0.25f, 1f)
        private val bloomEase = CubicBezierEasing(0f, 0f, 0.58f, 1f)
        fun easeY(t: Float) = easeY.transform(t)
        fun easeX(t: Float) = easeX.transform(t)
        /** The fill coming in and the ink turning to the bubble's white, over [BLOOM_MS] from the tap. */
        fun bloomAt(ms: Float) = bloomEase.transform((ms / BLOOM_MS).coerceIn(0f, 1f))
        /** The fill leads and the ink turns white only once it is mostly there, so the words never sit pale on pale. */
        fun fillShown(bloom: Float) = (bloom * 1.6f).coerceAtMost(1f)
        fun inkToWhite(bloom: Float) = ((bloom - 0.4f) / 0.6f).coerceIn(0f, 1f)
        /** A little smaller while it forms, growing back to full size on the way up. */
        fun scale(bloom: Float, t: Float) = 1f - 0.04f * bloom * (1f - easeY(t))

        fun flies(text: String, oneLine: Boolean): Boolean =
            oneLine && text.isNotBlank() && !text.first().isWhitespace() && '\n' !in text.trim() && !ChatRowModel.emojiOnly(text.trim())
    }
}

/** Marks the row a send lands in: it reports where it sits and draws only once the words are in. */
fun Modifier.sendTarget(motion: SendMotion, key: String, claimed: Boolean): Modifier =
    if (!claimed) this else this
        .onGloballyPositioned { motion.placed(key, it) }
        .graphicsLayer { alpha = if (motion.hides(key)) 0f else 1f }

/**
 * Runs the clock and draws the words over the whole chat, composer included; they are cut at [listTop] (px from this
 * layer's top), where the list's visible area begins.
 */
@Composable
fun SendMotionLayer(motion: SendMotion, listTop: () -> Int, modifier: Modifier = Modifier) {
    LaunchedEffect(motion.run) {
        if (!motion.busy) return@LaunchedEffect
        val armed = withFrameNanos { it }
        if (motion.ghost != null) launch {
            while (true) {
                val now = withFrameNanos { it }
                motion.bloom = SendMotion.bloomAt((now - armed) / 1_000_000f)
                if (motion.bloom >= 1f) break
            }
        }
        while (!motion.started) {
            val now = withFrameNanos { it }
            if ((now - armed) / 1_000_000 > SendMotion.ROW_WAIT_MS) { motion.finish(); return@LaunchedEffect }
        }
        // the row's first frame and the jump are slow ones: the clock starts on the first frame that comes on time, so
        // none of the trip is skipped
        var start = withFrameNanos { it }
        for (i in 0 until SendMotion.SETTLE_FRAMES) {
            val now = withFrameNanos { it }
            val onTime = now - start < SendMotion.ON_TIME_NS
            start = now
            if (onTime) break
        }
        while (true) {
            val now = withFrameNanos { it }
            val t = ((now - start) / 1_000_000f / SendMotion.DURATION_MS).coerceAtMost(1f)
            motion.t = t
            if (t >= 1f) break
        }
        // one frame with the words exactly over their bubble, then the bubble in their place, the same pixels; never while
        // any of it is still under the composer, where the real row would show through the glass
        withFrameNanos { }
        for (i in 0 until SendMotion.SETTLE_FRAMES) {
            val t = motion.target?.takeIf { it.isAttached } ?: break
            if (t.localToRoot(Offset(0f, t.size.height.toFloat())).y <= motion.composerTop) break
            withFrameNanos { }
        }
        motion.bloom = 1f
        motion.finish()
    }
    val ghost = motion.ghost ?: return
    val origin = remember { arrayOf(Offset.Zero) }
    BoxWithConstraints(
        modifier
            .fillMaxSize()
            .onGloballyPositioned { origin[0] = it.positionInRoot() }
            .clearAndSetSemantics { }
            .drawWithContent { clipRect(top = listTop().toFloat()) { this@drawWithContent.drawContent() } },
    ) {
        val maxText = (constraints.maxWidth - with(androidx.compose.ui.platform.LocalDensity.current) {
            (ChatDims.side * 2 + ChatDims.userMaxInset + ChatDims.bubbleX * 2).roundToPx()
        }).coerceAtLeast(0)
        androidx.compose.runtime.key(ghost) { Words(motion, ghost, origin, maxText) }
    }
}

@Composable
private fun Words(motion: SendMotion, ghost: SendMotion.Ghost, origin: Array<Offset>, maxText: Int) {
    val c = chatColors
    val style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine)
    val ink = c.ink
    val onFill = ghost.fill.onFill
    val ring = c.ink.copy(alpha = if (c.dark) 0.05f else 0.06f)
    val gloss = if (c.dark) 0.01f else 0.06f
    val measurer = rememberTextMeasurer()
    val words = remember(ghost, maxText) { measurer.measure(ghost.text, style, constraints = Constraints(maxWidth = maxText)).size }

    // the bubble's box this frame: from the field's box to the bubble's live place, sides on the x path, edges on the y path
    fun box(padX: Float, padY: Float): Rect {
        // read before anything can return early, so the layout follows the clock from its first pass
        val t = motion.t
        // the bubble round the words where they sat in the field
        val from = ghost.field.translate(-origin[0]).let { Rect(it.left - padX, it.top - padY, it.left + words.width + padX, it.top + words.height + padY) }
        val to = motion.target?.takeIf { it.isAttached }?.let { Rect(it.localToRoot(Offset.Zero) - origin[0], Size(it.size.width.toFloat(), it.size.height.toFloat())) }
            ?: return from
        val x = SendMotion.easeX(t)
        val y = SendMotion.easeY(t)
        return Rect(
            from.left + (to.left - from.left) * x, from.top + (to.top - from.top) * y,
            from.right + (to.right - from.right) * x, from.bottom + (to.bottom - from.bottom) * y,
        )
    }

    Box(
        Modifier
            .layout { m, _ ->
                val b = box(ChatDims.bubbleX.toPx(), ChatDims.bubbleY.toPx())
                val w = b.width.roundToInt().coerceAtLeast(0)
                val h = b.height.roundToInt().coerceAtLeast(0)
                val p = m.measure(Constraints.fixed(w, h))
                layout(w, h) { p.place(b.left.roundToInt(), b.top.roundToInt()) }
            }
            .graphicsLayer {
                val s = SendMotion.scale(motion.bloom, motion.t)
                scaleX = s; scaleY = s
                transformOrigin = TransformOrigin(1f, 1f)
            }
            .drawBehind {
                val a = SendMotion.fillShown(motion.bloom)
                if (a <= 0f) return@drawBehind
                val r = CornerRadius(ChatDims.bubbleRadius.toPx())
                drawRoundRect(ghost.fill.bubble, cornerRadius = r, alpha = a)
                drawRoundRect(Brush.verticalGradient(listOf(Color.White.copy(alpha = gloss), Color.Transparent)), cornerRadius = r, alpha = a)
                val s = 0.5.dp.toPx()
                drawRoundRect(ring, topLeft = Offset(s / 2, s / 2), size = Size(size.width - s, size.height - s), cornerRadius = CornerRadius(r.x - s / 2), style = Stroke(s), alpha = a)
            },
    ) {
        BasicText(
            ghost.text,
            style = style,
            color = { lerp(ink, onFill, SendMotion.inkToWhite(motion.bloom)) },
            modifier = Modifier.layout { m, k ->
                // the words keep the bubble's line breaks however narrow the box is on the way
                val p = m.measure(Constraints(maxWidth = maxText))
                layout(k.maxWidth, k.maxHeight) { p.place(ChatDims.bubbleX.roundToPx(), ChatDims.bubbleY.roundToPx()) }
            },
        )
    }
}
