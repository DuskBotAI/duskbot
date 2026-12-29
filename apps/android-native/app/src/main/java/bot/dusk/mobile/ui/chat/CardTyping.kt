package bot.dusk.mobile.ui.chat

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.gestures.BringIntoViewSpec
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.exclude
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imeAnimationTarget
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import bot.dusk.mobile.ui.theme.ChatMotion
import kotlin.math.roundToInt
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first

/**
 * Typing in a chat's card. The chat hangs from its bottom edge, so the keyboard lifts it by its whole height, and would
 * carry a card's field off the top. As the list's bottom inset this lifts it only until the field is at the bar.
 */
@Stable
class CardTyping internal constructor(private val keyboard: WindowInsets) : WindowInsets {
    /** Someone is typing in a card: the chat follows nothing new meanwhile. */
    var typing by mutableStateOf(false)
        private set
    /** Where the bar over the chat ends, from the top of the screen. */
    var top: () -> Float = { 0f }
    private var field: Any? = null
    private var room by mutableIntStateOf(FREE)

    override fun getBottom(density: Density) = minOf(keyboard.getBottom(density), room)
    override fun getTop(density: Density) = 0
    override fun getLeft(density: Density, layoutDirection: LayoutDirection) = 0
    override fun getRight(density: Density, layoutDirection: LayoutDirection) = 0

    internal fun focus(of: Any, on: Boolean, y: Float, density: Density) {
        if (!on) { if (field === of) { field = null; typing = false }; return }
        room = (getBottom(density) + y - top()).roundToInt().coerceAtLeast(0)
        field = of
        typing = true
    }

    /** A reply that grows under the card lifts it too: the keyboard gives way. */
    internal fun placed(of: Any, y: Float, density: Density) {
        val over = (top() - y).roundToInt()
        if (field === of && over > 0) room = (getBottom(density) - over).coerceAtLeast(0)
    }

    /** After the typing the chat comes down with the keyboard; when the composer keeps it up, the chat goes up to its end. */
    internal suspend fun letGo(density: Density, target: WindowInsets) {
        if (room == FREE) return
        delay(120)
        val end = target.getBottom(density)
        if (end > room) animate(room.toFloat(), end.toFloat(), animationSpec = tween(280, easing = ChatMotion.easeOut)) { v, _ -> room = v.roundToInt() }
        else snapshotFlow { keyboard.getBottom(density) <= room }.first { it }
        room = FREE
    }

    private companion object { const val FREE = Int.MAX_VALUE }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun rememberCardTyping(): CardTyping {
    val density = LocalDensity.current
    val keyboard = WindowInsets.ime.exclude(WindowInsets.navigationBars)
    val target = WindowInsets.imeAnimationTarget.exclude(WindowInsets.navigationBars)
    val card = remember { CardTyping(keyboard) }
    LaunchedEffect(card.typing) { if (!card.typing) card.letGo(density, target) }
    return card
}

/** A card's field: [card] keeps it in sight while it is typed in. */
@Composable
internal fun Modifier.typedIn(card: CardTyping): Modifier {
    val me = remember { arrayOfNulls<LayoutCoordinates>(1) }
    val density = LocalDensity.current
    fun y() = me[0]?.takeIf { it.isAttached }?.positionInRoot()?.y ?: card.top()
    DisposableEffect(card) { onDispose { card.focus(me, false, 0f, density) } }
    return onGloballyPositioned { me[0] = it; card.placed(me, y(), density) }.onFocusChanged { card.focus(me, it.isFocused, y(), density) }
}

/**
 * What a chat's list counts as on screen: the room between the bar and the composer. The list's own box runs under
 * both and reaches above the screen, so on its own it takes a field pushed off the top for one still in sight.
 */
@OptIn(ExperimentalFoundationApi::class)
internal class OnScreen(private val padding: PaddingValues, private val density: Density) : BringIntoViewSpec {
    override fun calculateScrollDistance(offset: Float, size: Float, containerSize: Float): Float {
        val top = with(density) { padding.calculateTopPadding().toPx() }
        val bottom = with(density) { padding.calculateBottomPadding().toPx() }
        return super.calculateScrollDistance(offset - top, size, containerSize - top - bottom)
    }
}
