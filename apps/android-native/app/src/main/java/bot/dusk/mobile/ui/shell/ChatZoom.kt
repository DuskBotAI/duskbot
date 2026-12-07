package bot.dusk.mobile.ui.shell

import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.navigation3.ui.LocalNavAnimatedContentScope
import bot.dusk.mobile.ui.theme.DuskMotion

/** The app's [SharedTransitionScope], or null where shared elements are off (two panes, previews). */
val LocalSharedTransitionScope = compositionLocalOf<SharedTransitionScope?> { null }

private fun zoomKey(botId: String) = "chat-zoom:$botId"

// on the way back the chat stays the visible side until the bounds are nearly swatch-sized, then hands over
private const val SWAP_MS = 320

// 24dp is a circle on the 48dp swatch and a soft corner on the full screen, so one shape carries the whole morph
private val ZoomShape = RoundedCornerShape(24.dp)

/**
 * The home swatch a chat grows out of and shrinks back into (Android's container transform; iOS zooms from the same
 * swatch). Pair with [chatZoomTarget] on the chat's root. Each side shows only near its own size: the swatch lets go
 * at once and comes back late, the chat arrives at once and lets go late, so neither is ever seen blown up.
 */
@Composable
fun Modifier.chatZoomSource(botId: String): Modifier {
    val shared = LocalSharedTransitionScope.current ?: return this
    val scope = LocalNavAnimatedContentScope.current
    return with(shared) {
        this@chatZoomSource.sharedBounds(
            rememberSharedContentState(zoomKey(botId)),
            animatedVisibilityScope = scope,
            enter = fadeIn(tween(90, delayMillis = SWAP_MS - 10)),
            exit = fadeOut(tween(90)),
            boundsTransform = { _, _ -> DuskMotion.settle() },
            // the swatch keeps its round shape while the bounds morph, so it never shows stretched
            resizeMode = SharedTransitionScope.ResizeMode.scaleToBounds(ContentScale.Fit, Alignment.Center),
            clipInOverlayDuringTransition = OverlayClip(ZoomShape),
        )
    }
}

/** The chat's whole screen as the other end of [chatZoomSource]. */
@Composable
fun Modifier.chatZoomTarget(botId: String): Modifier {
    val shared = LocalSharedTransitionScope.current ?: return this
    val scope = LocalNavAnimatedContentScope.current
    return with(shared) {
        this@chatZoomTarget.sharedBounds(
            rememberSharedContentState(zoomKey(botId)),
            animatedVisibilityScope = scope,
            enter = fadeIn(tween(DuskMotion.fast)),
            exit = fadeOut(tween(90, delayMillis = SWAP_MS)),
            boundsTransform = { _, _ -> DuskMotion.settle() },
            resizeMode = SharedTransitionScope.ResizeMode.scaleToBounds(ContentScale.Crop, Alignment.TopCenter),
            clipInOverlayDuringTransition = OverlayClip(ZoomShape),
        )
    }
}
