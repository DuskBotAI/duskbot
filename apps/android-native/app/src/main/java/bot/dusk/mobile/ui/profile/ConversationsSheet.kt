@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.profile

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.chat.orderedThreads
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireTask
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.settings.SettingsRow
import bot.dusk.mobile.ui.settings.SettingsSection
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.DuskSheetSize
import bot.dusk.mobile.ui.sheets.closeKey
import bot.dusk.mobile.ui.sheets.hideThen
import bot.dusk.mobile.ui.sheets.rememberDuskSheetState
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonPrimitive

/** The conversations a chat header switches between: the main one first, then the newest. */
fun conversationsOf(bot: WireBot): List<WireTask> {
    val open = bot.tasks.orEmpty().filter { !it.apart && it.archivedAt == null }
    val main = bot.mainThreadId ?: bot.threadId
    return open.filter { it.threadId == main } + orderedThreads(open.filterNot { it.threadId == main })
}

/**
 * A bot's conversations, from the chat header: open one, start a new one, or hold one to rename it, make it the main
 * chat, archive or delete it. Every change shows at once and goes back with one line when the place refuses.
 */
@Composable
fun ConversationsSheet(dusk: Dusk, botId: String, threadId: String, onOpen: (String) -> Unit, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val sheet = rememberDuskSheetState()
    val model = remember(botId, threadId) { ProfileModel(dusk, botId, threadId, scope, context) }
    val botFlow = remember(dusk, botId) { dusk.fromSession<WireBot?>(null) { s -> s.home.state.map { h -> h.bots.firstOrNull { it.id == botId } } } }
    val bot by botFlow.collectAsStateWithLifecycle(null)
    var starting by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<WireTask?>(null) }
    var deleting by remember { mutableStateOf<WireTask?>(null) }
    val query = rememberTextFieldState()
    val go: (String) -> Unit = { t -> sheet.hideThen(scope) { onDismiss(); if (t != threadId) onOpen(t) } }

    DuskSheet(onDismiss = onDismiss, state = sheet, size = DuskSheetSize.Full, title = "Conversations", detail = bot?.name, trailing = closeKey { sheet.hideThen(scope, onDismiss) }) {
        Box(Modifier.weight(1f)) {
            val b = bot
            if (b != null) {
                val all = conversationsOf(b)
                val editable = b.yourAccess != "view"
                val needle = if (all.size >= SEARCH_FROM) query.text.toString().trim() else ""
                val listed = if (needle.isEmpty()) all else all.filter { titleOf(it).contains(needle, ignoreCase = true) }
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(top = 4.dp, bottom = 8.dp)) {
                    if (editable) SettingsSection {
                        SettingsRow(
                            "New conversation",
                            icon = R.drawable.home_edit_square,
                            value = if (starting) "Starting…" else null,
                            chevron = false,
                            onClick = {
                                if (!starting) {
                                    starting = true
                                    haptics.play(Haptic.Light)
                                    scope.launch {
                                        val fresh = try { dusk.session?.home?.newThread(botId)?.task?.threadId } catch (_: bot.dusk.core.net.DuskException) { null }
                                        starting = false
                                        if (fresh == null) model.say("Couldn't start a new conversation. Try again.", error = true) else go(fresh)
                                    }
                                }
                            },
                        )
                    }
                    SettingsSection(Modifier.padding(top = if (editable) 20.dp else 0.dp)) {
                        if (all.size >= SEARCH_FROM) SearchRow(query, "Search ${b.name}'s conversations")
                        if (needle.isNotEmpty() && listed.isEmpty()) QuietRow("No conversation matches “$needle”")
                        listed.forEach { t ->
                            ConversationRow(
                                task = t,
                                main = t.threadId == (b.mainThreadId ?: b.threadId),
                                here = t.threadId == threadId,
                                editable = editable,
                                onOpen = { haptics.play(Haptic.Light); go(t.threadId) },
                                onSetMain = { model.patchBot(mapOf("mainThreadChoice" to JsonPrimitive(t.threadId)), "Couldn't make that the main chat. Try again.") },
                                onRename = { renaming = t },
                                onArchive = { model.patchThread(t.threadId, mapOf("archivedAt" to JsonPrimitive(System.currentTimeMillis())), "Couldn't archive that. Try again.") },
                                onDelete = { deleting = t },
                            )
                        }
                    }
                }
            }
            NotePill(model, Modifier.align(Alignment.TopCenter).padding(top = 8.dp))
        }
    }
    renaming?.let { t ->
        RenameDialog(titleOf(t), onDismiss = { renaming = null }) { title ->
            renaming = null
            model.patchThread(t.threadId, mapOf("title" to JsonPrimitive(title)), "Couldn't rename that. Try again.")
        }
    }
    deleting?.let { t ->
        Confirm(
            title = "Delete conversation?",
            body = "“${titleOf(t)}” and its messages go too. This can't be undone.",
            action = "Delete", busy = false,
            onAction = {
                deleting = null
                scope.launch {
                    val gone = model.deleteThreadNow(t.threadId)
                    val main = bot?.let { it.mainThreadId ?: it.threadId }
                    if (gone && t.threadId == threadId && main != null && main != threadId) go(main)
                }
            },
            onDismiss = { deleting = null },
        )
    }
}
