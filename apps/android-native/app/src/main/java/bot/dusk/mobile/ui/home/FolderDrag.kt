package bot.dusk.mobile.ui.home

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.lazy.LazyListItemInfo
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.ui.theme.DuskHaptics
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

internal fun reorderKey(name: String) = "reorder:$name"

/**
 * Folder drag: hold 250ms, lift 1.02 with a medium haptic, the others slide 180ms, a folder passes
 * another when its edge crosses that folder's middle (selection haptic per slot), the list scrolls in a 48px edge band
 * at up to 14px a frame, and the drop settles 180ms into its slot.
 */
@Stable
class FolderDragState internal constructor(
    private val list: LazyListState,
    private val scope: CoroutineScope,
    private val haptics: DuskHaptics,
    private val edgeBand: Float,
    private val onDrop: (List<String>) -> Unit,
) {
    val order = mutableStateListOf<String>()
    var dragging by mutableStateOf<String?>(null)
        private set
    /** The held folder's distance from its slot, in px. */
    val offset = Animatable(0f)
    var settling by mutableStateOf<String?>(null)
        private set
    private var pointerY = 0f
    private var moved = false

    fun reset(names: List<String>) {
        if (dragging == null && order.toList() != names) { order.clear(); order.addAll(names) }
    }

    private fun info(name: String): LazyListItemInfo? = list.layoutInfo.visibleItemsInfo.firstOrNull { it.key == reorderKey(name) }

    fun start(name: String, y: Float) {
        // the row moved to another block (a folder change landed) since this handle was set up
        if (name !in order) return
        scope.launch { offset.snapTo(0f) }
        dragging = name
        pointerY = (info(name)?.offset ?: 0) + y
        moved = false
        haptics.play(Haptic.Medium)
    }

    fun drag(dy: Float) {
        val name = dragging ?: return
        pointerY += dy
        scope.launch { offset.snapTo(offset.value + dy); swapIfPassed(name) }
    }

    private suspend fun swapIfPassed(name: String) {
        val me = info(name) ?: return
        val at = order.indexOf(name)
        if (at < 0) return
        val top = me.offset + offset.value
        val bottom = top + me.size
        if (offset.value > 0 && at < order.lastIndex) {
            val next = info(order[at + 1]) ?: return
            if (bottom > next.offset + next.size / 2f) {
                order.add(at + 1, order.removeAt(at))
                offset.snapTo(offset.value - next.size)
                moved = true
                haptics.play(Haptic.Selection)
            }
        } else if (offset.value < 0 && at > 0) {
            val prev = info(order[at - 1]) ?: return
            if (top < prev.offset + prev.size / 2f) {
                order.add(at - 1, order.removeAt(at))
                offset.snapTo(offset.value + prev.size)
                moved = true
                haptics.play(Haptic.Selection)
            }
        }
    }

    /** One frame of edge scrolling while a folder is held near the top or bottom of the list. */
    suspend fun autoScroll() {
        val name = dragging ?: return
        val layout = list.layoutInfo
        val start = layout.viewportStartOffset + layout.beforeContentPadding
        val end = layout.viewportEndOffset - layout.afterContentPadding
        val step = when {
            pointerY < start + edgeBand -> -14f * ((start + edgeBand - pointerY) / edgeBand).coerceIn(0f, 1f)
            pointerY > end - edgeBand -> 14f * ((pointerY - (end - edgeBand)) / edgeBand).coerceIn(0f, 1f)
            else -> 0f
        }
        if (step == 0f) return
        val scrolled = list.scrollBy(step)
        if (scrolled != 0f) { offset.snapTo(offset.value + scrolled); swapIfPassed(name) }
    }

    /** Moves [name] one slot up ([by] -1) or down (1) and saves, as a screen reader's Move up and Move down do. */
    fun step(name: String, by: Int): Boolean {
        val at = order.indexOf(name)
        if (dragging != null || at < 0 || at + by !in order.indices) return false
        val next = HomeReorder.move(order.toList(), at, at + by)
        order.clear(); order.addAll(next)
        onDrop(next)
        return true
    }

    fun end() {
        val name = dragging ?: return
        dragging = null
        settling = name
        scope.launch {
            offset.animateTo(0f, tween(DuskMotion.FOLDER_SLIDE_MS, easing = DuskMotion.easeOut))
            if (settling == name) settling = null
        }
        if (moved) onDrop(order.toList())
    }
}

@Composable
internal fun rememberFolderDragState(list: LazyListState, onDrop: (List<String>) -> Unit): FolderDragState {
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val band = with(LocalDensity.current) { 48.dp.toPx() }
    val state = remember(list) { FolderDragState(list, scope, haptics, band, onDrop) }
    LaunchedEffect(state.dragging) {
        if (state.dragging == null) return@LaunchedEffect
        while (true) { withFrameNanos { }; state.autoScroll() }
    }
    return state
}

/** Hold then drag; the hold is the platform long press, shortened to 250ms by the caller's view configuration. */
internal fun Modifier.folderDragHandle(state: FolderDragState, name: String): Modifier = pointerInput(name, state) {
    detectDragGesturesAfterLongPress(
        onDragStart = { state.start(name, it.y) },
        onDrag = { change, amount -> change.consume(); state.drag(amount.y) },
        onDragEnd = { state.end() },
        onDragCancel = { state.end() },
    )
}
