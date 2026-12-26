package bot.dusk.mobile.ui.chat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** One message's reply pull: how far its bubble is out, in px, and whether letting go now replies. */
@Stable
class SwipeReplyState(private val scope: CoroutineScope) {
    val offset = Animatable(0f)
    var armed by mutableStateOf(false)
        internal set

    internal fun pullTo(px: Float) { scope.launch { offset.snapTo(px) } }

    /** The bubble goes back under the finger's release: a k700 c50 spring (about 0.3s), or at once with less motion. */
    internal fun release(reduceMotion: Boolean) {
        armed = false
        scope.launch { if (reduceMotion) offset.snapTo(0f) else offset.animateTo(0f, ChatMotion.kc(700f, 50f)) }
    }
}

/**
 * Drag a message row to the right to reply to it. The drag starts only once it is clearly sideways (10dp, twice as far
 * across as down), never from the 24dp the back gesture owns at either side, and never once something inside took the
 * move (a code block or table scrolling sideways). Crossing the threshold calls [onArm] once; letting go past it calls
 * [onReply]. A bubble still springing back is caught where it is.
 */
internal fun Modifier.swipeToReply(
    state: SwipeReplyState,
    enabled: Boolean,
    mine: Boolean,
    reduceMotion: Boolean,
    onArm: () -> Unit,
    onReply: () -> Unit,
): Modifier = if (!enabled) this else pointerInput(mine, reduceMotion) {
    val threshold = SwipeReply.threshold(mine)
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false)
        if (!clearOfEdges(down.position.x, size.width.toFloat(), SwipeReply.EDGE.dp.toPx())) return@awaitEachGesture
        // a bubble on its way back is caught and pulled on from where it is
        val caught = state.offset.value.takeIf { it > 0f }?.toDp()?.value ?: 0f
        var intent: DragIntent? = if (caught > 0f) DragIntent.Reply else null
        var armed = false
        var lifted = false
        try {
            while (true) {
                val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                if (!change.pressed) { lifted = true; break }
                val dx = (change.position.x - down.position.x).toDp().value
                if (intent == null) {
                    if (change.isConsumed) return@awaitEachGesture
                    intent = SwipeReply.decide(dx, (change.position.y - down.position.y).toDp().value) ?: continue
                    if (intent != DragIntent.Reply) return@awaitEachGesture
                }
                change.consume()
                val pulled = SwipeReply.offset(dx + caught, threshold)
                state.pullTo(pulled.dp.toPx())
                val now = SwipeReply.armed(pulled, threshold)
                if (now && !armed) onArm()
                armed = now
                state.armed = now
            }
        } finally {
            if (intent == DragIntent.Reply) {
                state.release(reduceMotion)
                // only a finger that let go replies; a cancelled gesture just springs back
                if (armed && lifted) onReply()
            }
        }
    }
}

/**
 * The bubble side of [swipeToReply]: it slides by the pull, and a reply disc comes out from under its leading edge,
 * fading in and growing from .6 as the pull nears the threshold; armed, it fills with ink.
 */
@Composable
internal fun Modifier.replyPull(state: SwipeReplyState, mine: Boolean): Modifier {
    val c = chatColors
    val icon = painterResource(R.drawable.chat_reply)
    val fill by animateFloatAsState(if (state.armed) 1f else 0f, tween(120), label = "replyArmed")
    return graphicsLayer { translationX = state.offset.value }.drawBehind {
        val threshold = SwipeReply.threshold(mine).dp.toPx()
        val p = SwipeReply.progress(state.offset.value, threshold)
        if (p <= 0f) return@drawBehind
        val disc = SwipeReply.MARK.dp.toPx()
        val r = disc / 2f * (0.6f + 0.4f * p)
        val center = Offset(-(SwipeReply.MARK_GAP.dp.toPx() + disc / 2f), minOf(size.height / 2f, 40.dp.toPx()))
        drawCircle(lerp(c.ink.copy(alpha = 0.08f), c.ink, fill), r, center, alpha = p)
        val glyph = 18.dp.toPx() * (0.6f + 0.4f * p)
        translate(center.x - glyph / 2f, center.y - glyph / 2f) {
            with(icon) { draw(Size(glyph, glyph), alpha = p, colorFilter = ColorFilter.tint(lerp(c.inkSecondary, c.app, fill))) }
        }
    }
}

/** The transcript's slide to the left that shows each message's time, in px (zero or negative). */
@Stable
class TimesReveal(private val scope: CoroutineScope) {
    val offset = Animatable(0f)

    internal fun pullTo(px: Float) { scope.launch { offset.snapTo(px) } }

    /** Back over 260ms on a fast-out curve, or at once with less motion. */
    internal fun release(reduceMotion: Boolean) {
        scope.launch { if (reduceMotion) offset.snapTo(0f) else offset.animateTo(0f, tween(MessageTimes.SETTLE_MS, easing = SettleBack)) }
    }
}

private val SettleBack = androidx.compose.animation.core.CubicBezierEasing(0.2f, 0.9f, 0.3f, 1f)

/**
 * Drag the transcript to the left, as Messages does, and every row's time shows in the gutter; let go and it slides
 * back. Decided at 10dp (one and a half times as far across as down), then it owns the drag so the list can't scroll.
 */
internal fun Modifier.revealTimes(state: TimesReveal, reduceMotion: Boolean): Modifier = pointerInput(reduceMotion) {
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false)
        if (!clearOfEdges(down.position.x, size.width.toFloat(), MessageTimes.EDGE.dp.toPx())) return@awaitEachGesture
        var revealing = false
        try {
            while (true) {
                val change = awaitPointerEvent(if (revealing) PointerEventPass.Initial else PointerEventPass.Main)
                    .changes.firstOrNull { it.id == down.id } ?: break
                if (!change.pressed) break
                val dx = (change.position.x - down.position.x).toDp().value
                if (!revealing) {
                    if (change.isConsumed) return@awaitEachGesture
                    val intent = MessageTimes.decide(dx, (change.position.y - down.position.y).toDp().value) ?: continue
                    if (intent != DragIntent.Times) return@awaitEachGesture
                    revealing = true
                }
                change.consume()
                state.pullTo(MessageTimes.offset(dx).dp.toPx())
            }
        } finally {
            if (revealing) state.release(reduceMotion)
        }
    }
}

/**
 * A row's side of [revealTimes]: its content slides with the transcript and its time ([label]) fades in at the right
 * edge of the gutter. Draw only: nothing recomposes or relayouts while the finger moves.
 */
internal fun Modifier.rowTime(state: TimesReveal, label: String, measurer: TextMeasurer, style: TextStyle): Modifier = drawWithContent {
    val off = state.offset.value
    if (off == 0f) { drawContent(); return@drawWithContent }
    translate(left = off) { this@drawWithContent.drawContent() }
    val shown = (-off / MessageTimes.GUTTER.dp.toPx()).coerceIn(0f, 1f)
    val text = measurer.measure(label, style)
    drawText(
        text,
        topLeft = Offset(size.width - 8.dp.toPx() - text.size.width, (size.height - text.size.height) / 2f),
        alpha = shown,
    )
}
