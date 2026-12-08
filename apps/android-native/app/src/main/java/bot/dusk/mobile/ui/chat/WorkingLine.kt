package bot.dusk.mobile.ui.chat

import bot.dusk.mobile.ui.theme.*
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import bot.dusk.core.chat.LiveStatus
import bot.dusk.core.chat.TurnLive
import kotlinx.coroutines.delay
import kotlin.random.Random

/** The working line's words (design-spec 2.8, src/lib/friendly-activity.ts). */
object WorkingWords {
    val plain = listOf("Thinking", "Working", "On it", "Getting it done", "Figuring it out", "Almost there")
    val fun_ = listOf(
        "Pondering", "Mulling", "Noodling", "Percolating", "Simmering", "Marinating", "Brewing", "Cooking", "Tinkering", "Crafting",
        "Conjuring", "Hatching", "Whipping up", "Wrangling", "Rummaging", "Whirring", "Cogitating", "Synthesizing", "Triangulating",
        "Calibrating", "Combobulating", "Discombobulating", "Shenaniganing", "Bamboozling", "Doodling", "Stargazing", "Sleuthing", "Scheming",
    )
    val typing = listOf("Writing", "Wrapping up")

    /** A single step's word and the mascot's mood for it, from the live status. */
    fun step(status: LiveStatus?): Pair<String, MascotMood>? {
        status ?: return null
        val a = status.activity.lowercase()
        val tool = status.tool?.lowercase().orEmpty()
        val hay = "$a $tool"
        return when {
            a == "reply" -> "Writing" to MascotMood.Replying
            a == "thinking" -> null
            "search" in hay && ("web" in hay || "google" in hay) || a == "web" -> "Searching" to MascotMood.Searching
            "fetch" in hay || "read_page" in hay || a == "page" -> "Reading" to MascotMood.Reading
            "click" in hay -> "Clicking" to MascotMood.Writing
            "form" in hay || "fill" in hay -> "Filling a form" to MascotMood.Writing
            "navigate" in hay || "open_page" in hay || "goto" in hay -> "Opening a page" to MascotMood.Reading
            "browser" in hay || "browse" in hay -> "Browsing" to MascotMood.Reading
            "screenshot" in hay || "screen" in hay -> "Looking at the screen" to MascotMood.Reading
            "computer" in hay -> "Using the computer" to MascotMood.Reading
            "edit" in hay -> "Editing files" to MascotMood.Writing
            "write" in hay || "save" in hay -> "Saving" to MascotMood.Writing
            "read" in hay || "grep" in hay || "glob" in hay || "file" in hay || "search" in hay -> "Checking files" to MascotMood.Reading
            "bash" in hay || "command" in hay || "shell" in hay || "exec" in hay -> "Running a command" to MascotMood.Running
            "memory" in hay || "remember" in hay -> "Remembering" to MascotMood.Thinking
            "publish" in hay -> "Publishing a page" to MascotMood.Writing
            "teammate" in hay || "room" in hay || "handoff" in hay -> "Asking a teammate" to MascotMood.Waiting
            else -> null
        }
    }
}

private const val STEP_HOLD = 880L + 5_000L
private const val SHIMMER_MS = 2200
private val Steps = androidx.compose.animation.core.Easing { kotlin.math.floor(it * 60f) / 60f }
private const val PLAIN_AFTER = 15_000L
private const val FUN_FULL = 60_000L

/**
 * The phrase the line shows, held by the rules of design-spec 2.8: nothing while the turn's quiet beat runs (the mark
 * alone, unless the reply is already being written), then "Thinking", a step's word for at least 880 + 5000ms, plain
 * words rotating only after 15s (each 880 + 7000 to 9000ms), fun words after 15s at 1 in 4 rising to 1 in 2 by a
 * minute, the typing pool only moving forward. [since] is the turn's start in wall-clock ms.
 */
@Composable
private fun rememberPhrase(turn: TurnLive, streaming: Boolean, since: Long): Pair<String, MascotMood> {
    var phrase by remember { mutableStateOf<Pair<String, MascotMood>?>(null) }
    val live by rememberUpdatedState(Triple(turn.label, turn.status, streaming))
    LaunchedEffect(since) {
        val quietUntil = since + TurnTail.quietFor("$since|quiet")
        var shownAt = System.currentTimeMillis()
        var isStep = false
        var typingIndex = -1
        var nextPlainAt = since + PLAIN_AFTER
        while (true) {
            val now = System.currentTimeMillis()
            val (label, status, writing) = live
            val typing = writing || status?.activity == "reply"
            val held = now - shownAt
            val want: Pair<String, MascotMood>? = when {
                label != null -> label to MascotMood.Thinking
                typing -> {
                    val i = if (typingIndex < 0) 0 else if (held > 9_000 && typingIndex == 0) 1 else typingIndex
                    WorkingWords.typing[i] to MascotMood.Replying
                }
                else -> WorkingWords.step(status)
            }
            val current = phrase
            if (current == null) {
                if (!typing && now < quietUntil) { delay((quietUntil - now).coerceIn(16L, 250L)); continue }
                phrase = want ?: ("Thinking" to MascotMood.Thinking)
                shownAt = now
                isStep = want != null
                if (typing) typingIndex = 0
                nextPlainAt = maxOf(nextPlainAt, now + STEP_HOLD + 7_000)
            } else if (want != null && want.first != current.first) {
                if (!isStep || held >= STEP_HOLD || want.second == MascotMood.Replying) {
                    phrase = want
                    shownAt = now
                    isStep = true
                    if (want.second == MascotMood.Replying) typingIndex = WorkingWords.typing.indexOf(want.first)
                    nextPlainAt = now + STEP_HOLD + 7_000
                }
            } else if (want == null && now >= nextPlainAt && (!isStep || held >= STEP_HOLD)) {
                val elapsed = now - since
                val funChance = if (elapsed < PLAIN_AFTER) 0f else 0.25f + 0.25f * ((elapsed - PLAIN_AFTER).toFloat() / (FUN_FULL - PLAIN_AFTER)).coerceIn(0f, 1f)
                val pool = if (Random.nextFloat() < funChance) WorkingWords.fun_ else WorkingWords.plain
                val word = pool.filter { it != current.first }.random()
                phrase = word to MascotMood.Thinking
                shownAt = now
                isStep = false
                nextPlainAt = now + 880 + Random.nextLong(7_000, 9_000)
            }
            delay(250)
        }
    }
    return phrase ?: ("" to MascotMood.Thinking)
}

/**
 * The bot at the end of the transcript while it works: its mascot (28) and the phrase at 15/20, the words swapping by a
 * 4px blur crossfade over 880ms (the first words blur in from none after the quiet beat), a shimmer passing through the text every 2.2s.
 */
@Composable
fun WorkingLine(turn: TurnLive, streaming: Boolean, since: Long, body: String?, fill: BotFill, reduceMotion: Boolean, modifier: Modifier = Modifier) {
    val (word, mood) = rememberPhrase(turn, streaming, since)
    val mascotRise = remember { Animatable(if (reduceMotion) 0f else 1f) }
    LaunchedEffect(Unit) { mascotRise.animateTo(0f, tween(476, easing = ChatMotion.easeOutB)) }
    Row(
        modifier.height(36.dp).padding(start = 8.dp).semantics { liveRegion = LiveRegionMode.Polite },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Mascot(
            body = body, ink = fill.mascot, eye = Color.White, mood = mood, still = reduceMotion,
            modifier = Modifier.size(28.dp).graphicsLayer {
                translationY = mascotRise.value * size.height * 0.15f
                alpha = 1f - mascotRise.value
            },
        )
        Spacer(Modifier.width(8.5.dp))
        BlurSwapText(word, reduceMotion)
    }
}

/** The old word blurs 0 to 4px while fading out as the new one fades in from 4px, in one cell whose width tweens. */
@Composable
private fun BlurSwapText(word: String, reduceMotion: Boolean, modifier: Modifier = Modifier) {
    var current by remember { mutableStateOf(word) }
    var previous by remember { mutableStateOf<String?>(null) }
    val progress = remember { Animatable(1f) }
    LaunchedEffect(word) {
        if (word == current) return@LaunchedEffect
        previous = current
        current = word
        progress.snapTo(0f)
        progress.animateTo(1f, tween(ChatMotion.WORD_SWAP_MS, easing = ChatMotion.easeOut))
        previous = null
    }
    Box(modifier.animateContentSize(tween(ChatMotion.WORD_SWAP_MS, easing = ChatMotion.easeOut)), contentAlignment = Alignment.CenterStart) {
        previous?.let { old ->
            ShimmerText(old, reduceMotion, Modifier.graphicsLayer { alpha = 1f - progress.value }.blur((4 * progress.value).dp))
        }
        ShimmerText(current, reduceMotion, Modifier.graphicsLayer { alpha = progress.value }.blur((4 * (1f - progress.value)).dp))
    }
}

/**
 * A band of full ink through text held at 40%: stops 40 / 40 / 100 / 40 / 40 at 0 / 25 / 60 / 75 / 100% of a gradient
 * twice the text's width, crossing it every 2.2s in 60 steps, read only at draw time. Reduced motion: flat secondary.
 */
@Composable
private fun ShimmerText(text: String, reduceMotion: Boolean, modifier: Modifier = Modifier) {
    val c = chatColors
    val style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink)
    if (reduceMotion) {
        Text(text, style = style.copy(color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = modifier)
        return
    }
    val shift = rememberInfiniteTransition(label = "shimmer").animateFloat(0f, 1f, infiniteRepeatable(tween(SHIMMER_MS, easing = Steps), RepeatMode.Restart), label = "shift")
    val low = c.ink.copy(alpha = 0.4f)
    val high = c.ink
    Text(
        text, style = style, maxLines = 1, softWrap = false,
        modifier = modifier
            .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
            .drawWithContent {
                drawContent()
                // the band's peak crosses from 30% before the start to 30% past the end
                val w = size.width * 2
                val x = size.width * (-1.5f + 1.6f * shift.value)
                drawRect(
                    Brush.horizontalGradient(0f to low, 0.25f to low, 0.6f to high, 0.75f to low, 1f to low, startX = x, endX = x + w),
                    blendMode = BlendMode.SrcIn,
                )
            },
    )
}
