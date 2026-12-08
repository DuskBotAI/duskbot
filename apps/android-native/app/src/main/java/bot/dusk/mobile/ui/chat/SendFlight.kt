package bot.dusk.mobile.ui.chat

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.IntOffset
import bot.dusk.mobile.ui.theme.BotFill
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

/**
 * A sent message's words leaving the composer: they lift out of the field where they were typed, the bubble forms
 * around them, and they ride into the bubble's place in the transcript, which stays hidden until they land.
 */
@Stable
class SendFlight {
    class Trip(val text: String, val fill: BotFill, val from: Offset) {
        /** The row this trip flies to, claimed by the first new row of the user's that carries its words. */
        internal var key: String? = null
        /** The landed bubble's layout, read every frame while the transcript glides it into place. */
        internal var target by mutableStateOf<LayoutCoordinates?>(null)
        internal var landed by mutableStateOf(false)
    }

    /** The field's first glyph in root space and whether it holds one line, kept current by the composer. */
    var fieldOrigin: Offset? = null
    var fieldOneLine = false

    var trip by mutableStateOf<Trip?>(null)
        private set

    /** Starts a trip for [text] when it can fly; false when it goes out with the usual entrance. */
    fun launch(text: String, fill: BotFill): Boolean {
        val from = fieldOrigin ?: return false
        if (!fieldOneLine || text.isBlank() || text.length > MAX_LENGTH || text.first().isWhitespace() || '\n' in text.trim()) return false
        if (ChatRowModel.emojiOnly(text.trim())) return false
        trip = Trip(text.trim(), fill, from)
        return true
    }

    /** A send that never went out lets its words go. */
    fun cancel() { trip = null }

    /** Called once as a new row of the user's first composes: true when this trip flies to it. */
    fun claim(key: String, text: String): Boolean {
        val t = trip ?: return false
        if (t.landed || t.key != null || t.text != text) return false
        t.key = key
        return true
    }

    /** The bubble this trip is still in the air toward. */
    fun hides(key: String): Boolean = trip?.let { !it.landed && it.key == key } == true

    fun arrive(key: String, at: LayoutCoordinates) {
        val t = trip ?: return
        if (t.key == key && !t.landed && t.target == null) t.target = at
    }

    internal fun land(t: Trip) { if (trip === t) t.landed = true }
    internal fun clear(t: Trip) { if (trip === t) trip = null }

    companion object {
        const val MAX_LENGTH = 600
        /** the fill blooms in over the first part of the trip */
        const val BLOOM = 0.35f
        /** a send that never reaches the transcript drops its words after this long */
        const val TARGET_WAIT_MS = 2_000L
        /** a send whose row never claims the trip (the transcript not yet loaded) shows the usual way */
        const val CLAIM_WAIT_MS = 250L
    }
}

/** Keeps a flown bubble hidden while its words are in the air, and tells the flight where it sits. */
fun Modifier.flightTarget(flight: SendFlight, key: String, flown: Boolean): Modifier =
    if (!flown) this else this
        .onGloballyPositioned { flight.arrive(key, it) }
        .graphicsLayer { alpha = if (flight.hides(key)) 0f else 1f }

/** Drawn over the whole chat, bars and composer included, so the words can leave the composer's glass. */
@Composable
fun SendFlightLayer(flight: SendFlight, modifier: Modifier = Modifier) {
    val trip = flight.trip
    val origin = remember { arrayOf(Offset.Zero) }
    BoxWithConstraints(modifier.fillMaxSize().onGloballyPositioned { origin[0] = it.positionInRoot() }.clearAndSetSemantics { }) {
        if (trip == null || trip.landed) return@BoxWithConstraints
        val maxBubble = maxWidth - ChatDims.side * 2 - ChatDims.userMaxInset
        androidx.compose.runtime.key(trip) { FlightBubble(flight, trip, origin, maxBubble) }
    }
}

@Composable
private fun FlightBubble(flight: SendFlight, trip: SendFlight.Trip, origin: Array<Offset>, maxBubble: androidx.compose.ui.unit.Dp) {
    val c = chatColors
    val progress = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        // the words hold where they were typed until the bubble they ride into has been laid out
        val start = withFrameMillis { it }
        while (trip.target == null) {
            val waited = withFrameMillis { it } - start
            if (waited > SendFlight.TARGET_WAIT_MS || (waited > SendFlight.CLAIM_WAIT_MS && trip.key == null)) {
                flight.clear(trip)
                return@LaunchedEffect
            }
        }
        progress.animateTo(1f, ChatMotion.sendFlight())
        // the real bubble shows and the words leave in the same frame: the same pixels, so nothing blinks
        flight.land(trip)
        delay(50)
        flight.clear(trip)
    }
    fun bloom() = (progress.value / SendFlight.BLOOM).coerceIn(0f, 1f)
    val shape = RoundedCornerShape(ChatDims.bubbleRadius)
    val style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine)
    Box(
        Modifier
            .offset {
                val padX = ChatDims.bubbleX.toPx()
                val padY = ChatDims.bubbleY.toPx()
                val start = trip.from - Offset(padX, padY) - origin[0]
                val end = trip.target?.takeIf { it.isAttached }?.localToRoot(Offset.Zero)?.minus(origin[0]) ?: start
                val p = progress.value
                IntOffset((start.x + (end.x - start.x) * p).roundToInt(), (start.y + (end.y - start.y) * p).roundToInt())
            }
            .widthIn(max = maxBubble),
    ) {
        Box(
            Modifier
                .matchParentSize()
                .graphicsLayer {
                    val b = bloom()
                    alpha = b
                    val s = 0.94f + 0.06f * b
                    scaleX = s; scaleY = s
                    transformOrigin = TransformOrigin(0f, 0.5f)
                }
                .clip(shape)
                .background(trip.fill.bubble)
                .gloss(if (c.dark) 0.01f else 0.06f)
                .innerRing(c.ink.copy(alpha = if (c.dark) 0.05f else 0.06f)),
        )
        Box(Modifier.padding(horizontal = ChatDims.bubbleX, vertical = ChatDims.bubbleY)) {
            Text(trip.text, style = style.copy(color = c.ink), modifier = Modifier.graphicsLayer { alpha = 1f - bloom() })
            Text(trip.text, style = style.copy(color = trip.fill.onFill), modifier = Modifier.graphicsLayer { alpha = bloom() })
        }
    }
}
