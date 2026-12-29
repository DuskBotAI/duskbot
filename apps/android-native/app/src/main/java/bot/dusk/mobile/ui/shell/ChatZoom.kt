package bot.dusk.mobile.ui.shell

import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.remember
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.navigation3.ui.LocalNavAnimatedContentScope
import androidx.navigationevent.NavigationEventTransitionState
import androidx.navigationevent.compose.LocalNavigationEventDispatcherOwner
import bot.dusk.mobile.ui.theme.DuskMotion
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

/** The app's [SharedTransitionScope], or null where shared elements are off (two panes, previews). */
val LocalSharedTransitionScope = compositionLocalOf<SharedTransitionScope?> { null }

private fun zoomKey(botId: String) = "chat-zoom:$botId"

// on the way back the chat stays the visible side until the bounds are nearly swatch-sized (about 94% of the way on
// the nav spring), then hands over
private const val SWAP_MS = 170

// 24dp is a circle on the 48dp swatch and a soft corner on the full screen, so one shape carries the whole morph
private val ZoomShape = RoundedCornerShape(24.dp)

private class Latch { var on = false }

/**
 * True from the moment a back gesture starts until the pop it drives has finished. The zoom steps aside then, so the
 * gesture's own preview (the chat shrinking aside, home sliding back under it) shows and the release ends it the same
 * way; a back tap still zooms the chat into its swatch.
 */
@Composable
private fun AnimatedVisibilityScope.scrubbing(): Boolean {
    val dispatcher = LocalNavigationEventDispatcherOwner.current?.navigationEventDispatcher ?: return false
    // the state is a new InProgress on every frame of the swipe: only whether one runs may reach composition, or every
    // home row recomposes each frame the finger moves
    val inProgress = remember(dispatcher) { dispatcher.transitionState.map { it is NavigationEventTransitionState.InProgress }.distinctUntilChanged() }
    val atFirst = remember(dispatcher) { dispatcher.transitionState.value is NavigationEventTransitionState.InProgress }
    val gesture = inProgress.collectAsState(atFirst).value
    val latch = remember { Latch() }
    if (gesture) latch.on = true else if (!transition.isRunning) latch.on = false
    return latch.on
}

/**
 * The home swatch a chat grows out of and shrinks back into (Android's container transform; iOS zooms from the same
 * swatch). Pair with [chatZoomTarget] on the chat's root. Each side shows only near its own size: the swatch lets go
 * at once and comes back late, the chat arrives at once and lets go late, so neither is ever seen blown up.
 */
@Composable
fun Modifier.chatZoomSource(botId: String): Modifier {
    val shared = LocalSharedTransitionScope.current ?: return this
    val scope = LocalNavAnimatedContentScope.current
    if (scope.scrubbing()) return this
    return with(shared) {
        this@chatZoomSource.sharedBounds(
            rememberSharedContentState(zoomKey(botId)),
            animatedVisibilityScope = scope,
            enter = fadeIn(tween(90, delayMillis = SWAP_MS - 10)),
            exit = fadeOut(tween(90)),
            boundsTransform = { _, _ -> DuskMotion.nav() },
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
    if (scope.scrubbing()) return this
    return with(shared) {
        this@chatZoomTarget.sharedBounds(
            rememberSharedContentState(zoomKey(botId)),
            animatedVisibilityScope = scope,
            enter = fadeIn(tween(DuskMotion.fast)),
            exit = fadeOut(tween(90, delayMillis = SWAP_MS)),
            boundsTransform = { _, _ -> DuskMotion.nav() },
            resizeMode = SharedTransitionScope.ResizeMode.scaleToBounds(ContentScale.Crop, Alignment.TopCenter),
            clipInOverlayDuringTransition = OverlayClip(ZoomShape),
        )
    }
}
