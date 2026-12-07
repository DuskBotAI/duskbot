package bot.dusk.mobile.ui.chat

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.platform.LocalGraphicsContext
import bot.dusk.mobile.ui.theme.ChatMotion
import kotlinx.coroutines.delay

/** Each chunk of a streamed reply fades in over this long, no slide and no blur. */
private const val CHUNK_FADE_MS = 180L

/** Streamed text reaches the screen at most this often, so a burst of deltas lands as one chunk. */
private const val CHUNK_BATCH_MS = 40L

/**
 * The streamed text as it should be drawn: updates batched to one every [CHUNK_BATCH_MS] and cut back to the last whole
 * word, so a chunk never ends mid-word. With [streaming] off it is the text itself.
 */
@Composable
fun rememberChunked(text: String, streaming: Boolean): String {
    var shown by remember { mutableStateOf(if (streaming) "" else text) }
    val latest by rememberUpdatedState(text)
    LaunchedEffect(streaming) {
        if (!streaming) return@LaunchedEffect
        snapshotFlow { latest }.collect { now ->
            val cut = now.lastIndexOfAny(charArrayOf(' ', '\n'))
            shown = if (cut > 0) now.substring(0, cut + 1) else shown
            delay(CHUNK_BATCH_MS)
        }
    }
    return if (streaming) shown else text
}

/**
 * Draws each new chunk fading in over the text before it. Every time [version] changes, the content as drawn then is
 * kept as a layer and laid over the ones before at its own opacity, rising 0 to 1 in [CHUNK_FADE_MS] on the standard
 * ease; text already there is drawn opaque underneath, so only the new words fade. Off: drawn as is.
 */
@Composable
fun Modifier.chunkFade(version: Int, enabled: Boolean): Modifier {
    if (!enabled) return this
    val graphics = LocalGraphicsContext.current
    val fades = remember { ArrayList<Pair<GraphicsLayer, Long>>() }
    var clock by remember { mutableLongStateOf(0L) }
    // plain holders: they change while drawing, which must not ask for another frame
    val drawn = remember { IntArray(1) { -1 } }
    // the frame clock only runs while a chunk is still fading
    LaunchedEffect(version) {
        val until = System.nanoTime() + CHUNK_FADE_MS * 1_000_000
        while (System.nanoTime() < until + 16_000_000) withFrameNanos { clock = it }
    }
    DisposableEffect(Unit) { onDispose { fades.forEach { graphics.releaseGraphicsLayer(it.first) }; fades.clear() } }
    return drawWithContent {
        @Suppress("UNUSED_EXPRESSION") clock
        val now = System.nanoTime()
        if (version != drawn[0]) {
            // the layer that held the last frame stops following the content and stays under the new chunk
            drawn[0] = version
            fades += graphics.createGraphicsLayer() to now
        }
        fades.last().first.record { this@drawWithContent.drawContent() }
        // everything under the newest fully faded layer is covered by it
        val base = fades.indexOfLast { (now - it.second) >= CHUNK_FADE_MS * 1_000_000 }
        if (base > 0) repeat(base) { graphics.releaseGraphicsLayer(fades.removeAt(0).first) }
        fades.forEachIndexed { i, (layer, start) ->
            val t = ((now - start) / (CHUNK_FADE_MS * 1_000_000f)).coerceIn(0f, 1f)
            layer.alpha = if (i == 0 && base >= 0) 1f else ChatMotion.easeOut.transform(t)
            drawLayer(layer)
        }
    }
}
