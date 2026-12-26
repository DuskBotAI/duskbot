package bot.dusk.mobile.ui.rooms

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import bot.dusk.core.chat.MemberDiff
import bot.dusk.core.chat.RoomNames
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.settings.NoticeRow
import bot.dusk.mobile.ui.settings.RowLabel
import bot.dusk.mobile.ui.settings.SectionHint
import bot.dusk.mobile.ui.settings.SettingsPage
import bot.dusk.mobile.ui.settings.SettingsRow
import bot.dusk.mobile.ui.settings.SettingsSection
import bot.dusk.mobile.ui.settings.rowColor
import bot.dusk.mobile.ui.settings.segment
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.launch

/**
 * A room's members page: its name, the bots in it and the bots that could join, each with a switch. A change shows at
 * once and goes back as it was when the place refuses it. A phone that may not change members ([canEdit] false) sees
 * the room's bots as a plain list.
 */
@Composable
internal fun RoomMembersPage(group: WireGroup, bots: List<WireBot>, room: RoomViewModel, canEdit: Boolean, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    // the list as switched here; a `group` frame with new members starts it again from the place's
    var members by remember(group.memberIds) { mutableStateOf(group.memberIds) }
    var saving by remember { mutableStateOf(false) }
    var outcome by remember { mutableStateOf<MembersChange?>(null) }
    var lastTry by remember { mutableStateOf<List<String>?>(null) }
    var renaming by remember { mutableStateOf(false) }
    val byId = remember(bots) { bots.associateBy { it.id } }
    val inRoom = members.mapNotNull { byId[it] }
    // a change names only bots the place still has: it refuses ids it no longer knows
    val known = inRoom.map { it.id }
    // the place keeps at least one active bot in a room
    val active = inRoom.count { it.hidden != true }
    val others = bots.filter { it.id !in members && it.hidden != true }

    fun save(next: List<String>) {
        if (next.isEmpty() || MemberDiff.of(known, next).empty) return
        val before = members
        members = next
        lastTry = next
        saving = true
        outcome = null
        scope.launch {
            val result = room.setMembers(next)
            saving = false
            outcome = result
            if (result == MembersChange.NotAllowed || result == MembersChange.Failed) members = before
        }
    }

    SettingsPage(title = "Members", onBack = onBack) {
        item("name") {
            SettingsSection(title = "Name") {
                SettingsRow(label = group.name, icon = R.drawable.onb_ic_edit, onClick = { renaming = true }, chevron = false)
            }
        }
        item("members") {
            SettingsSection(
                Modifier.padding(top = 28.dp),
                title = "In this room",
                hint = when {
                    !canEdit -> { { SectionHint("Only the owner's phone can change who is in this room.") } }
                    outcome == MembersChange.Queued -> { { SectionHint("The change applies once the room finishes what it is doing.") } }
                    else -> null
                },
            ) {
                when (outcome) {
                    MembersChange.NotAllowed -> NoticeRow(
                        title = "This phone can't change members",
                        body = "Change who is in this room in dusk bot on your computer.",
                        action = null,
                        onAction = {},
                    )
                    MembersChange.Failed -> NoticeRow(
                        title = "Members didn't change",
                        body = "Your computer didn't answer this time.",
                        action = "Try again",
                        busy = saving,
                        onAction = { lastTry?.let(::save) },
                    )
                    else -> Unit
                }
                inRoom.forEach { bot ->
                    if (!canEdit) MemberRow(bot) else {
                        MemberRow(bot, checked = true, enabled = !saving && (bot.hidden == true || active > 1)) { on -> save(MemberDiff.toggle(known, bot.id, on)) }
                    }
                }
            }
        }
        if (canEdit && others.isNotEmpty()) item("others") {
            SettingsSection(Modifier.padding(top = 28.dp), title = "Add to this room") {
                others.forEach { bot ->
                    MemberRow(bot, checked = false, enabled = !saving) { on -> save(MemberDiff.toggle(known, bot.id, on)) }
                }
            }
        }
    }

    if (renaming) RenameRoomDialog(group.name, rename = room::rename, onDismiss = { renaming = false })
}

/**
 * A bot with a switch for being in the room: its face, its name, the house switch. The whole row toggles. Without
 * [onChange] it is the bot alone, with no switch.
 */
@Composable
private fun MemberRow(bot: WireBot, checked: Boolean = true, enabled: Boolean = true, onChange: ((Boolean) -> Unit)? = null) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, rowColor(bot.name))
            .then(
                if (onChange == null) Modifier
                else Modifier.toggleable(checked, source, ripple(color = c.ink), enabled = enabled, role = Role.Switch) { on -> haptics.play(Haptic.Selection); onChange(on) },
            )
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Mascot(bot.mascotBody, ink = botFill(bot.color, c.dark).mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(24.dp))
        Column(Modifier.weight(1f)) {
            Text(bot.name, style = RowLabel, color = if (enabled || checked) c.ink else c.inkTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            bot.title?.takeIf { it.isNotBlank() }?.let {
                Text(it, style = DuskType.detail, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
            }
        }
        if (onChange != null) Switch(
            checked = checked,
            onCheckedChange = null,
            enabled = enabled,
            interactionSource = source,
            thumbContent = {
                AnimatedContent(
                    checked,
                    transitionSpec = { (fadeIn(DuskMotion.fadeFast()) + scaleIn(initialScale = 0.6f)) togetherWith (fadeOut(DuskMotion.fadeFast()) + scaleOut(targetScale = 0.6f)) },
                    label = "thumb",
                ) { on ->
                    Icon(
                        painterResource(if (on) R.drawable.onb_ic_check else R.drawable.onb_ic_close), null,
                        Modifier.size(SwitchDefaults.IconSize), tint = if (on) c.ink else c.inkSecondary,
                    )
                }
            },
            colors = SwitchDefaults.colors(
                checkedThumbColor = c.app,
                checkedTrackColor = c.ink,
                checkedBorderColor = Color.Transparent,
                uncheckedThumbColor = c.app,
                uncheckedTrackColor = c.ink.copy(alpha = 0.14f),
                uncheckedBorderColor = Color.Transparent,
            ),
        )
    }
}

/** Renames the room; a refusal stays in the dialog as one sentence. */
@Composable
private fun RenameRoomDialog(current: String, rename: suspend (String) -> Boolean, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf(current) }
    var busy by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    val clean = RoomNames.clean(text)
    val ok = clean.isNotEmpty() && clean != current && !busy
    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = c.menu,
        tonalElevation = 0.dp,
        title = { Text("Rename room", style = DuskType.emptyTitle, color = c.ink) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                DuskField(text, { text = it.replace('\n', ' ').take(RoomNames.MAX) }, "Name", autoFocus = true)
                if (failed) Text(
                    "The name didn't change. Try again.", style = DuskType.emptyBody, color = c.danger,
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    busy = true
                    failed = false
                    scope.launch {
                        val saved = rename(clean)
                        busy = false
                        if (saved) onDismiss() else failed = true
                    }
                },
                enabled = ok,
            ) { Text("Save", style = DuskType.quietButton, color = if (ok) c.ink else c.inkTertiary) }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !busy) { Text("Cancel", style = DuskType.quietButton, color = c.ink) } },
    )
}
