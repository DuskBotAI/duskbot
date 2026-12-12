package bot.dusk.mobile.ui.home

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import bot.dusk.core.chat.HomeEntry
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.shell.pressScale
import bot.dusk.mobile.ui.theme.DuskElevation.liftShadow
import bot.dusk.mobile.ui.theme.DuskHaptics
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic

/** The bots a chat can move among: one folder's, or the chats in no folder ([name] null). Rooms keep their own order. */
private class ChatGroup(val name: String?, val ids: List<String>) {
    val key get() = name?.let { "f:$it" } ?: "loose"
}

private fun chatGroups(layout: HomeLayout): List<ChatGroup> =
    layout.folders.map { f -> ChatGroup(f.name, f.entries.filterIsInstance<HomeEntry.Bot>().map { it.id }) }.filter { it.ids.isNotEmpty() } +
        listOf(ChatGroup(null, layout.loose.filterIsInstance<HomeEntry.Bot>().map { it.id })).filter { it.ids.isNotEmpty() }

/** True when some folder (or the chats in no folder) has two bots or more to put in order. */
internal fun canReorderChats(layout: HomeLayout): Boolean = chatGroups(layout).any { it.ids.size > 1 }

private fun dragName(id: String) = "bot:$id"

/**
 * Reorder chats: a hint, Done, then each folder's bots and the bots in no folder. Hold a chat a moment (medium haptic,
 * it lifts) and drag it inside its block; the others slide out of its way, and the drop (a selection tick) saves the
 * order the desktop sidebar uses too. Pinned bots and rooms stay where they are.
 */
@Composable
internal fun ChatReorderList(
    layout: HomeLayout,
    list: LazyListState,
    padding: PaddingValues,
    reduceMotion: Boolean,
    onDone: () -> Unit,
    onDrop: (List<String>) -> Unit,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val groups = remember(layout) { chatGroups(layout) }
    val byId = remember(layout) { layout.all.associateBy { it.id } }
    val drop by rememberUpdatedState(onDrop)
    val states = groups.map { g -> key(g.key) { rememberFolderDragState(list) { order -> drop(order.map { it.removePrefix("bot:") }) } } }
    LaunchedEffect(groups) { groups.forEachIndexed { i, g -> states[i].reset(g.ids.map(::dragName)) } }
    val base = LocalViewConfiguration.current
    val config = remember(base) { object : ViewConfiguration by base { override val longPressTimeoutMillis = DuskMotion.FOLDER_HOLD_MS } }
    CompositionLocalProvider(LocalViewConfiguration provides config) {
        LazyColumn(Modifier.fillMaxSize(), state = list, contentPadding = padding) {
            item(key = "reorder:bar") {
                Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 12.dp, top = 4.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Hold a chat for a moment, then drag it.", Modifier.weight(1f), style = DuskType.rowPreview, color = c.inkSecondary)
                    val interaction = remember { MutableInteractionSource() }
                    Box(
                        Modifier.heightIn(min = 36.dp).clip(CircleShape).background(c.ink).pressScale(interaction)
                            .combinedClickable(interaction, ripple(color = c.app), role = Role.Button, onClick = onDone).padding(horizontal = 16.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text("Done", style = DuskType.pill.copy(fontSize = DuskType.rowPreview.fontSize), color = c.app) }
                }
            }
            groups.forEachIndexed { i, group ->
                val drag = states.getOrNull(i) ?: return@forEachIndexed
                if (groups.size > 1 || group.name != null) item(key = "reorder:h:${group.key}") { HomeHeading(group.name ?: "Chats") }
                items(drag.order.toList(), key = { reorderKey(it) }) { name ->
                    val entry = byId[name.removePrefix("bot:")] ?: return@items
                    val held = drag.dragging == name
                    val moving = held || drag.settling == name
                    val at = drag.order.indexOf(name)
                    val last = drag.order.lastIndex
                    val lift by animateFloatAsState(if (held && !reduceMotion) DuskMotion.FOLDER_LIFT else 1f, DuskMotion.lift(), label = "lift")
                    Box(
                        Modifier
                            .then(
                                if (moving) Modifier.zIndex(1f).graphicsLayer { translationY = drag.offset.value; scaleX = lift; scaleY = lift }
                                else Modifier.animateItem(placementSpec = if (reduceMotion) snap<IntOffset>() else tween<IntOffset>(DuskMotion.FOLDER_SLIDE_MS, easing = DuskMotion.easeOut)),
                            )
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                            .then(if (held) Modifier.liftShadow(DuskShapes.lifted) else Modifier)
                            .clip(DuskShapes.lifted).background(if (held) c.menu else c.app)
                            .chatDragHandle(drag, name, haptics)
                            .semantics {
                                contentDescription = "${entry.name}. Hold, then drag to reorder."
                                customActions = listOfNotNull(
                                    if (at > 0) CustomAccessibilityAction("Move up") { drag.step(name, -1) } else null,
                                    if (at in 0 until last) CustomAccessibilityAction("Move down") { drag.step(name, 1) } else null,
                                )
                            },
                    ) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.weight(1f)) { HomeRowContent(entry) }
                            Icon(painterResource(R.drawable.home_drag_indicator), null, Modifier.padding(end = 16.dp).size(22.dp), tint = c.inkTertiary)
                        }
                    }
                }
            }
        }
    }
}

/** Hold then drag inside the row's block; letting go plays a selection tick wherever it lands. */
private fun Modifier.chatDragHandle(state: FolderDragState, name: String, haptics: DuskHaptics): Modifier = pointerInput(name, state) {
    detectDragGesturesAfterLongPress(
        onDragStart = { state.start(name, it.y) },
        onDrag = { change, amount -> change.consume(); state.drag(amount.y) },
        onDragEnd = { state.end(); haptics.play(Haptic.Selection) },
        onDragCancel = { state.end(); haptics.play(Haptic.Selection) },
    )
}
