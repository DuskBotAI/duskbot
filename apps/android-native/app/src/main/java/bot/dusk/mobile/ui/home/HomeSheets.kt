package bot.dusk.mobile.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import bot.dusk.core.chat.HomeEntry
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch

/** A chat's long-press menu. No destructive items. */
@Composable
fun RowMenu(
    entry: HomeEntry,
    open: Boolean,
    canReorderFolders: Boolean,
    onDismiss: () -> Unit,
    onPin: (Boolean) -> Unit,
    onRead: (Boolean) -> Unit,
    onMove: () -> Unit,
    onReorder: () -> Unit,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    DropdownMenu(
        expanded = open,
        onDismissRequest = onDismiss,
        offset = DpOffset(72.dp, (-12).dp),
        shape = DuskShapes.menu,
        containerColor = c.menu,
        shadowElevation = 8.dp,
        tonalElevation = 0.dp,
    ) {
        @Composable
        fun item(label: String, icon: Int, action: () -> Unit) = DropdownMenuItem(
            text = { Text(label, style = DuskType.rowPreview, color = c.ink) },
            leadingIcon = { Icon(painterResource(icon), null, Modifier.size(20.dp), tint = c.ink) },
            onClick = { onDismiss(); haptics.play(Haptic.Selection); action() },
            colors = MenuDefaults.itemColors(textColor = c.ink),
            modifier = Modifier.heightIn(min = 46.dp),
        )
        if (entry is HomeEntry.Bot && !entry.isDefaultBot) {
            item(if (entry.pinned) "Unpin" else "Pin", if (entry.pinned) R.drawable.home_keep_off else R.drawable.home_keep) { onPin(!entry.pinned) }
        }
        if (entry is HomeEntry.Bot || entry.unread) {
            item(if (entry.unread) "Mark as read" else "Mark as unread", if (entry.unread) R.drawable.home_mark_chat_read else R.drawable.home_mark_chat_unread) { onRead(entry.unread) }
        }
        if (entry is HomeEntry.Bot) item("Move to", R.drawable.home_drive_file_move, onMove)
        if (canReorderFolders) item("Reorder folders", R.drawable.home_swap_vert, onReorder)
    }
}

/** "Move to": every folder plus Chats (no folder); the current one carries a check. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MoveToSheet(entry: HomeEntry, folders: List<String>, onPick: (String?) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val scope = rememberCoroutineScope()
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = state,
        shape = DuskShapes.sheet,
        containerColor = c.sheetPage,
        scrimColor = c.scrim.copy(alpha = 0.30f),
        dragHandle = { BottomSheetDefaults.DragHandle(color = c.ink.copy(alpha = 0.14f), width = 36.dp, height = 5.dp) },
    ) {
        SheetTitle("Move to", entry.name)
        val current = entry.section?.trim().orEmpty()
        Column(Modifier.padding(horizontal = 16.dp).clip(DuskShapes.groupedCard).background(c.menu)) {
            (folders.map { it to it } + ("Chats" to null)).forEachIndexed { i, (label, folder) ->
                if (i > 0) HorizontalDivider(Modifier.padding(start = 16.dp), thickness = 0.5.dp, color = c.edge)
                val here = current == (folder ?: "")
                Row(
                    Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow)
                        .clickable(role = Role.Button) {
                            haptics.play(Haptic.Selection)
                            scope.launch { state.hide() }.invokeOnCompletion { onDismiss(); if (!here) onPick(folder) }
                        }
                        .semantics { selected = here }
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(label, Modifier.weight(1f), style = DuskType.rowPreview.copy(fontSize = DuskType.body.fontSize, fontWeight = DuskType.chatTitle.fontWeight), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (here) Icon(painterResource(R.drawable.home_check), "Current folder", Modifier.size(20.dp), tint = c.accent)
                }
            }
        }
        Spacer(Modifier.height(24.dp))
        Spacer(Modifier.windowInsetsBottomHeight(WindowInsets.navigationBars))
    }
}

/** "New chat": pick the bot, get a fresh thread with it. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun NewChatSheet(entries: List<HomeEntry>, starting: String?, onPick: (HomeEntry) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(),
        shape = DuskShapes.sheet,
        containerColor = c.sheetPage,
        scrimColor = c.scrim.copy(alpha = 0.30f),
        dragHandle = { BottomSheetDefaults.DragHandle(color = c.ink.copy(alpha = 0.14f), width = 36.dp, height = 5.dp) },
    ) {
        SheetTitle("New chat", "Pick who it's with")
        LazyColumn(Modifier.padding(horizontal = 16.dp).clip(DuskShapes.groupedCard).background(c.menu)) {
            items(entries.filterIsInstance<HomeEntry.Bot>(), key = { it.id }) { entry ->
                val subtitle = (entry.bot.title?.takeIf { it.isNotBlank() } ?: entry.bot.description)?.trim()?.takeIf { it.isNotEmpty() }
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 60.dp).clickable(enabled = starting == null, role = Role.Button) { onPick(entry) }.padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    BotSwatch(entry, 40.dp, working = false)
                    Column(Modifier.weight(1f)) {
                        Text(entry.name, style = DuskType.rowName, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        if (subtitle != null) Text(subtitle, style = DuskType.detail, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    if (starting == entry.id) LoadingIndicator(Modifier.size(28.dp), color = c.ink)
                }
            }
        }
        Spacer(Modifier.height(24.dp))
        Spacer(Modifier.windowInsetsBottomHeight(WindowInsets.navigationBars))
    }
}

@Composable
private fun SheetTitle(title: String, detail: String?) {
    val c = DuskTheme.colors
    Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, bottom = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(title, style = DuskType.sheetTitle, color = c.ink)
        if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** A failure: its title, one plain sentence, and the fix. */
@Composable
fun ProblemDialog(problem: HomeProblem, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = c.menu,
        shape = DuskShapes.tile,
        title = { Text(problem.title, style = DuskType.emptyTitle, color = c.ink) },
        text = { Text(problem.message, style = DuskType.emptyBody, color = c.inkSecondary) },
        confirmButton = {
            if (problem.retry != null) TextButton(onClick = { onDismiss(); problem.retry.invoke() }) { Text("Try again", style = DuskType.quietButton, color = c.ink) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("OK", style = DuskType.quietButton, color = c.inkSecondary) } },
    )
}

/** Title, one sentence and an optional fix, centred in the list's place. */
@Composable
fun HomeNotice(title: String, body: String, action: String? = null, onAction: (() -> Unit)? = null, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    Column(modifier.padding(horizontal = 32.dp).width(300.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, style = DuskType.emptyTitle, color = c.ink)
        Text(body, style = DuskType.emptyBody, color = c.inkSecondary, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        if (action != null && onAction != null) {
            Spacer(Modifier.height(10.dp))
            Box(
                Modifier.heightIn(min = DuskSize.touch).clip(CircleShape).background(c.ink).clickable(role = Role.Button, onClick = onAction).padding(horizontal = 24.dp),
                contentAlignment = Alignment.Center,
            ) { Text(action, style = DuskType.quietButton, color = c.app) }
        }
    }
}
