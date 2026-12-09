@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.profile

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.chat.orderedThreads
import bot.dusk.core.data.ModelsState
import bot.dusk.core.data.Routine
import bot.dusk.core.data.scheduleWords
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireTask
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.chat.ModelSheet
import bot.dusk.mobile.ui.chat.labelOf
import bot.dusk.mobile.ui.computer.hasComputer
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.settings.RowLabel
import bot.dusk.mobile.ui.settings.SettingsRow
import bot.dusk.mobile.ui.settings.SettingsSection
import bot.dusk.mobile.ui.settings.SkeletonValue
import bot.dusk.mobile.ui.settings.SmallInkButton
import bot.dusk.mobile.ui.settings.segment
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonPrimitive

private const val SHOWN = 5
internal const val SEARCH_FROM = 6

@Composable
private fun TabList(content: androidx.compose.foundation.lazy.LazyListScope.() -> Unit) {
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(top = 16.dp, bottom = 32.dp + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()),
        verticalArrangement = Arrangement.spacedBy(24.dp),
        content = content,
    )
}

@Composable
internal fun DetailsTab(model: ProfileModel, bot: WireBot, models: ModelsState, push: (ProfileKey) -> Unit, onOpenChat: ((String) -> Unit)?) {
    val haptics = DuskTheme.haptics
    var picking by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { model.loadRoutines() }
    val selection = bot.tasks?.firstOrNull { it.threadId == model.threadId }?.modelSelection ?: bot.modelSelection
    val levels = models.effortLevels(selection)
    val conversations = orderedThreads(bot.tasks.orEmpty().filter { !it.apart && it.archivedAt == null })
    TabList {
        section("routines", "Routines") {
            Loaded(model.routines, "Routines", { model.loadRoutines(keep = false) }, rows = 1) { list ->
                if (list.isEmpty()) QuietRow("Routines are recurring tasks this bot runs on a schedule. Ask it in chat to set one up.")
                else list.forEach { r -> RoutineRow(r, onToggle = { on -> haptics.play(Haptic.Selection); model.setRoutineEnabled(r.id, on) }) { push(ProfileKey.Routine(r.id)) } }
            }
        }
        if (conversations.size >= 2) item("conversations") { Conversations(model, bot, conversations, onOpenChat) }
        section("model") {
            SettingsRow("Model", value = models.labelOf(selection) ?: "Default", onClick = { haptics.play(Haptic.Light); picking = true })
            if (levels.isNotEmpty()) {
                val current = selection?.effort?.takeIf { it in levels }
                SettingsRow("Thinking", value = current?.let(::effortLabel) ?: "Default", onClick = { push(ProfileKey.Thinking) })
            }
        }
    }
    if (picking) {
        ModelSheet(
            models, selection,
            onRetry = { model.refreshModels() },
            onPick = { pick -> model.selectModel(pick, busy = bot.busy == true) },
            onDismiss = { picking = false },
        )
    }
}

/** A routine: its name and when it runs, a switch that pauses it, and the row opening its page. */
@Composable
private fun RoutineRow(routine: Routine, onToggle: (Boolean) -> Unit, onOpen: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu)
            .combinedClickable(source, ripple(color = c.ink), role = Role.Button, onClick = onOpen)
            .padding(start = 16.dp, end = 12.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(routine.name, style = RowLabel, color = c.ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(routine.scheduleWords(), style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
        }
        HouseSwitch(routine.enabled, onToggle, Modifier.semantics { contentDescription = "Run ${routine.name} on its schedule" })
    }
}

@Composable
internal fun HouseSwitch(checked: Boolean, onChange: (Boolean) -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    val c = DuskTheme.colors
    Switch(
        checked = checked,
        onCheckedChange = onChange,
        enabled = enabled,
        modifier = modifier,
        thumbContent = {
            Icon(painterResource(if (checked) R.drawable.onb_ic_check else R.drawable.onb_ic_close), null, Modifier.size(SwitchDefaults.IconSize), tint = if (checked) c.ink else c.inkSecondary)
        },
        colors = SwitchDefaults.colors(
            checkedThumbColor = c.app, checkedTrackColor = c.ink, checkedBorderColor = Color.Transparent,
            uncheckedThumbColor = c.app, uncheckedTrackColor = c.ink.copy(alpha = 0.14f), uncheckedBorderColor = Color.Transparent,
        ),
    )
}

@Composable
private fun Conversations(model: ProfileModel, bot: WireBot, all: List<WireTask>, onOpenChat: ((String) -> Unit)?) {
    var expanded by remember { mutableStateOf(false) }
    val query = rememberTextFieldState()
    val needle = if (all.size >= SEARCH_FROM) query.text.toString().trim() else ""
    val hidden = if (needle.isNotEmpty()) 0 else (all.size - SHOWN).coerceAtLeast(0)
    val listed = when {
        needle.isNotEmpty() -> all.filter { titleOf(it).contains(needle, ignoreCase = true) }
        expanded || hidden == 0 -> all
        else -> all.filterIndexed { i, t -> i < SHOWN || t.threadId == model.threadId }
    }
    var renaming by remember { mutableStateOf<WireTask?>(null) }
    var deleting by remember { mutableStateOf<WireTask?>(null) }
    val editable = bot.yourAccess != "view"
    SettingsSection(title = "Conversations") {
        if (all.size >= SEARCH_FROM) SearchRow(query, "Search ${bot.name}'s conversations")
        if (needle.isNotEmpty() && listed.isEmpty()) QuietRow("No conversation matches “$needle”")
        listed.forEach { t ->
            ConversationRow(
                task = t,
                main = t.threadId == (bot.mainThreadId ?: bot.threadId),
                here = t.threadId == model.threadId,
                editable = editable,
                onOpen = { onOpenChat?.invoke(t.threadId) },
                onSetMain = { model.patchBot(mapOf("mainThreadChoice" to JsonPrimitive(t.threadId))) },
                onRename = { renaming = t },
                onArchive = { model.patchThread(t.threadId, mapOf("archivedAt" to JsonPrimitive(System.currentTimeMillis())), "Couldn't archive that. Try again.") },
                onDelete = { deleting = t },
            )
        }
        if (hidden > 0) SettingsRow(if (expanded) "Show fewer" else "Show ${all.size - listed.size} more", onClick = { expanded = !expanded }, chevron = false)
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
            onAction = { deleting = null; model.deleteThread(t.threadId) },
            onDismiss = { deleting = null },
        )
    }
}

internal fun titleOf(t: WireTask) = t.title.trim().ifEmpty { "New conversation" }

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun ConversationRow(
    task: WireTask,
    main: Boolean,
    here: Boolean,
    editable: Boolean,
    onOpen: () -> Unit,
    onSetMain: () -> Unit,
    onRename: () -> Unit,
    onArchive: () -> Unit,
    onDelete: () -> Unit,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val source = remember { MutableInteractionSource() }
    var menu by remember { mutableStateOf(false) }
    val detail = listOfNotNull("Main chat".takeIf { main }, "Open now".takeIf { here }).joinToString(" · ").ifEmpty { null }
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu)
            .combinedClickable(
                source, ripple(color = c.ink), role = Role.Button,
                onLongClickLabel = "Actions",
                onLongClick = if (editable) ({ haptics.play(Haptic.Medium); menu = true }) else null,
                onClick = onOpen,
            )
            .padding(start = 16.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(titleOf(task), style = RowLabel, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
        }
        if (editable) {
            Box {
                Box(
                    Modifier.size(DuskSize.touch).clip(CircleShape).combinedClickable(role = Role.Button, onClick = { menu = true })
                        .semantics { contentDescription = "Actions for ${titleOf(task)}" },
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(R.drawable.onb_ic_more_horiz), null, Modifier.size(20.dp), tint = c.inkSecondary) }
                DropdownMenu(menu, onDismissRequest = { menu = false }, containerColor = c.menu, shape = DuskShapes.groupedCard) {
                    if (!main) MenuItem("Set as main", R.drawable.home_keep) { menu = false; onSetMain() }
                    MenuItem("Rename", R.drawable.onb_ic_edit) { menu = false; onRename() }
                    MenuItem("Archive", R.drawable.home_drive_file_move) { menu = false; onArchive() }
                    MenuItem("Delete", R.drawable.onb_ic_delete, danger = true) { menu = false; onDelete() }
                }
            }
        }
    }
}

@Composable
internal fun MenuItem(text: String, icon: Int, danger: Boolean = false, onClick: () -> Unit) {
    val c = DuskTheme.colors
    val ink = if (danger) c.danger else c.ink
    DropdownMenuItem(
        text = { Text(text, style = DuskType.rowPreview, color = ink) },
        leadingIcon = { Icon(painterResource(icon), null, Modifier.size(20.dp), tint = ink) },
        onClick = onClick,
        modifier = Modifier.heightIn(min = 48.dp),
    )
}

@Composable
internal fun SearchRow(state: androidx.compose.foundation.text.input.TextFieldState, label: String) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkSecondary)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (state.text.isEmpty()) Text("Search conversations", style = DuskType.rowPreview, color = c.inkTertiary)
            BasicTextField(
                state,
                Modifier.fillMaxWidth().semantics { contentDescription = label },
                textStyle = DuskType.rowPreview.copy(color = c.ink),
                lineLimits = TextFieldLineLimits.SingleLine,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                cursorBrush = SolidColor(c.ink),
            )
        }
    }
}

@Composable
internal fun RenameDialog(current: String, onDismiss: () -> Unit, onSave: (String) -> Unit) {
    val c = DuskTheme.colors
    var text by remember { mutableStateOf(current) }
    val ok = text.trim().isNotEmpty()
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = c.menu,
        tonalElevation = 0.dp,
        title = { Text("Rename conversation", style = DuskType.emptyTitle, color = c.ink) },
        text = { DuskField(text, { text = it.take(200) }, "Name", autoFocus = true) },
        confirmButton = { TextButton(onClick = { onSave(text.trim()) }, enabled = ok) { Text("Save", style = DuskType.quietButton, color = if (ok) c.ink else c.inkTertiary) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", style = DuskType.quietButton, color = c.ink) } },
    )
}

@Composable
internal fun ComputerTab(bot: WireBot, onOpenComputer: (() -> Unit)?) {
    val c = DuskTheme.colors
    val fill = botFill(bot.color, c.dark)
    val on = bot.hasComputer()
    TabList {
        item("screen") {
            Column(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(c.menu).padding(16.dp)) {
                Box(
                    Modifier.fillMaxWidth().aspectRatio(16f / 10f).clip(RoundedCornerShape(12.dp)).background(c.sheetPage),
                    contentAlignment = Alignment.Center,
                ) {
                    Mascot(bot.mascotBody, ink = fill.mascot.copy(alpha = if (on) 1f else 0.4f), eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(40.dp))
                }
                Spacer(Modifier.height(14.dp))
                Text("Screen of ${bot.name}", style = RowLabel, color = c.ink)
                Text(
                    if (on) "Watch what it does on its computer, or take over for a moment." else "Its computer is switched off. Turn it on in dusk bot on your computer.",
                    style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp),
                )
                if (on && onOpenComputer != null) SmallInkButton("Open screen", onOpenComputer, modifier = Modifier.padding(top = 10.dp))
            }
        }
    }
}

@Composable
internal fun AdvancedTab(
    model: ProfileModel,
    bot: WireBot,
    push: (ProfileKey) -> Unit,
    duplicate: () -> Unit,
    duplicating: Boolean,
    afterDeleteAll: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val prefs by model.voicePrefs.of(bot.id).collectAsStateWithLifecycle()
    var askingDelete by remember { mutableStateOf(false) }
    var deletingAll by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        model.loadMemory()
        model.loadSkills()
        model.loadVoices(bot.voice)
    }
    val editable = bot.yourAccess != "view"
    val voiceName = bot.voice?.takeIf { it.isNotEmpty() }?.let { id -> model.voices.ready?.firstOrNull { it.id == id }?.name ?: "Current voice" } ?: "Default"
    val memoryValue = when {
        bot.memoryEnabled == false -> "Off"
        else -> model.memory.ready?.notes?.size?.let { n -> if (n == 0) "Nothing yet" else if (n == 1) "1 note" else "$n notes" }
    }
    val skillsValue = when (val s = model.skills) {
        is Load.Failed -> "Couldn't load"
        is Load.Ready -> s.value.count { it.enabled }.let { if (it > 0) "$it on" else "None" }
        Load.Loading -> null
    }
    TabList {
        section("voice", "Voice chat") {
            SettingsRow("Voice", value = voiceName, onClick = { push(ProfileKey.Voice) })
            SettingsRow("Speed", value = BotVoicePrefs.speedLabel(prefs.first), onClick = { push(ProfileKey.Speed) })
            SettingsRow("Language", value = BotVoicePrefs.languageLabel(prefs.second), onClick = { push(ProfileKey.Language) })
        }
        section("bot", "This bot") {
            SettingsRow("Name and role", value = bot.title?.trim()?.ifEmpty { null }, onClick = { push(ProfileKey.Identity) })
            SettingsRow("Instructions", value = if (bot.soul.isNullOrBlank()) "None" else null, onClick = { push(ProfileKey.Instructions) })
            SettingsRow("What it remembers", value = memoryValue, onClick = { push(ProfileKey.Memory) }, trailing = if (memoryValue == null) ({ SkeletonValue() }) else null)
            SettingsRow("Skills", value = skillsValue, onClick = { push(ProfileKey.Skills) }, trailing = if (skillsValue == null) ({ SkeletonValue() }) else null)
            SettingsRow("Sessions", value = sessionsValue(bot), onClick = { push(ProfileKey.Sessions) })
        }
        section("access", "Access") {
            SettingsRow("Working folder", value = bot.cwd?.let(::shortPath) ?: "Private", onClick = { push(ProfileKey.Folder) })
            SettingsRow("Backup AIs", value = bot.fallback?.size?.takeIf { it > 0 }?.let { "$it set up" } ?: "None", onClick = { push(ProfileKey.Backups) })
            SettingsRow("When the AI hits a limit", value = limitModeTitle(bot.limitMode), onClick = { push(ProfileKey.Limit) })
        }
        if (editable) section("actions", "Actions") {
            SettingsRow(
                if (bot.chiefOfStaff == true) "Remove chief of staff" else "Make chief of staff",
                onClick = { model.patchBot(mapOf("chiefOfStaff" to JsonPrimitive(bot.chiefOfStaff != true))) },
                chevron = false,
            )
            SettingsRow("Duplicate bot", onClick = duplicate, chevron = false, value = if (duplicating) "Making a copy…" else null)
            SettingsRow("Delete all conversations…", onClick = { askingDelete = true }, chevron = false, danger = true)
        }
    }
    if (askingDelete) {
        Confirm(
            title = "Delete all conversations?",
            body = "Every conversation with ${bot.name} and its messages go. Its memory, skills and settings stay. This can't be undone.",
            action = "Delete all", busy = deletingAll,
            onAction = {
                deletingAll = true
                scope.launch {
                    val done = model.deleteAllThreads(bot)
                    deletingAll = false
                    askingDelete = false
                    if (done) afterDeleteAll()
                }
            },
            onDismiss = { askingDelete = false },
        )
    }
}
