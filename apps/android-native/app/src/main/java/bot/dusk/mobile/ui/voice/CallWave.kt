package bot.dusk.mobile.ui.voice

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * The call's moving parts, advanced once per display frame from [CallModel.sample]: an envelope-followed level, who it
 * belongs to, a short history the wave ripples out from, and the avatar's bounce and lean. Nothing here recomposes:
 * readers subscribe to [frame] inside draw or layer blocks only.
 */
@Stable
internal class CallMeter(private val bars: Int = BARS) {
    var frame by mutableLongStateOf(0L)
        private set
    var level = 0f
        private set
    /** 0 the person's voice, 1 the bot's, eased. */
    var botMix = 0f
        private set
    /** 0 silence, 1 a voice, eased. */
    var voiced = 0f
        private set
    var bob = 0f
        private set
    var tilt = 0f
        private set
    val heights = FloatArray(bars) { DOT }
    var nowMs = 0L
        private set
    private val history = FloatArray(bars / 2 + 2)
    private var sinceStep = 0f

    /** True while anything still moves away from rest. */
    val moving: Boolean get() = level > 0.002f || bob > 0.002f || tilt > 0.002f || voiced > 0.01f || heights.any { abs(it - DOT) > 0.05f }

    fun advance(nowMs: Long, dtMs: Float, raw: Float, who: Floor, reduce: Boolean) {
        this.nowMs = nowMs
        val dt = min(64f, dtMs)
        level = followLevel(level, raw.coerceIn(0f, 1f), dt)
        if (who != Floor.None) botMix = easeToward(botMix, if (who == Floor.Bot) 1f else 0f, dt, 110f)
        voiced = easeToward(voiced, if (level > 0.03f) 1f else 0f, dt, 140f)
        bob = easeToward(bob, botMix * voiced * level, dt, 45f)
        tilt = easeToward(tilt, if ((1f - botMix) * voiced > 0.3f) 1f else 0f, dt, 160f)
        sinceStep += dt
        while (sinceStep >= HISTORY_STEP_MS) {
            sinceStep -= HISTORY_STEP_MS
            history.copyInto(history, 1, 0, history.size - 1)
        }
        history[0] = level
        val mid = (bars - 1) / 2f
        for (i in 0 until bars) {
            val away = abs(i - mid)
            val l = history[min(history.size - 1, away.roundToInt())]
            val taper = 1f - (away / (mid + 1f)) * 0.45f
            val target = (DOT + l * taper * (HEIGHT - DOT)).coerceIn(DOT, HEIGHT)
            val rest = DOT + if (reduce) 0f else breath(i, nowMs) * (1f - voiced)
            val t = maxOf(rest, target)
            heights[i] = if (reduce) t else easeToward(heights[i], t, dt, 55f)
        }
        frame++
    }

    /** Hang up or a problem: the voice lets go and the bars settle back to dots. */
    fun quiet(nowMs: Long, dtMs: Float, reduce: Boolean) = advance(nowMs, dtMs, 0f, Floor.None, reduce)

    companion object {
        const val BARS = 16
        const val BAR_W = 3f
        const val GAP = 2.5f
        const val DOT = 3f
        const val HEIGHT = 30f
        /** A level is kept this often, so a sound takes about a third of a second to ripple to the ends. */
        const val HISTORY_STEP_MS = 36f
        val width: Dp get() = (BARS * BAR_W + (BARS - 1) * GAP).dp

        /** Silence: the dots swell and settle in a slow wave, one breath about every 3.2 s. */
        fun breath(index: Int, timeMs: Long, amount: Float = 1.6f): Float =
            amount * (0.5f + 0.5f * sin((timeMs / 3200.0) * PI * 2 - index * 0.32).toFloat())
    }
}

/** Runs the meter while the call is live or anything is still settling; stops itself at rest. */
@Composable
internal fun rememberCallMeter(model: CallModel, live: Boolean, reduce: Boolean): CallMeter {
    val meter = remember { CallMeter() }
    val current by rememberUpdatedState(model)
    LaunchedEffect(live, reduce) {
        var last = withFrameNanos { it } / 1_000_000L
        while (true) {
            val now = withFrameNanos { it } / 1_000_000L
            val dt = (now - last).toFloat()
            last = now
            if (live) {
                val (level, who) = current.sample()
                meter.advance(now, dt, level, who, reduce)
            } else {
                meter.quiet(now, dt, reduce)
                if (!meter.moving) break
            }
        }
    }
    return meter
}

/** Sixteen bars that ripple out from whoever is talking: the bot in its colour, the person in ink, silence as dots. */
@Composable
internal fun CallWave(meter: CallMeter, bot: Color, ink: Color, modifier: Modifier = Modifier) {
    val idle = ink.copy(alpha = ink.alpha * 0.32f)
    Canvas(modifier.size(CallMeter.width, CallMeter.HEIGHT.dp)) {
        meter.frame
        val voice = lerp(ink, bot, meter.botMix)
        val color = if (meter.voiced < 0.5f) lerp(idle, voice, meter.voiced * 2f) else voice
        val w = CallMeter.BAR_W.dp.toPx()
        val pitch = (CallMeter.BAR_W + CallMeter.GAP).dp.toPx()
        val r = CornerRadius(w / 2f, w / 2f)
        for (i in meter.heights.indices) {
            val h = meter.heights[i].dp.toPx()
            drawRoundRect(color, Offset(i * pitch, (size.height - h) / 2f), Size(w, h), r)
        }
    }
}

/** The bot's face on the stage: it bobs and squashes with its voice and leans in, tilting back, while the person talks. */
@Composable
internal fun BobbingAvatar(meter: CallMeter, size: Dp, reduce: Boolean, content: @Composable () -> Unit) {
    Box(
        Modifier.size(size).graphicsLayer {
            meter.frame
            if (reduce) return@graphicsLayer
            val bob = meter.bob
            transformOrigin = TransformOrigin(0.5f, 1f)
            translationY = -bob * 3.2f * (size.value / 40f) * density
            scaleX = 1f + bob * 0.05f
            scaleY = 1f - bob * 0.035f
            rotationZ = -7f * meter.tilt
        },
    ) { content() }
}
