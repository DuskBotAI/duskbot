@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.home

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import bot.dusk.core.Dusk
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotBodies
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.closeKey
import bot.dusk.mobile.ui.sheets.hideThen
import bot.dusk.mobile.ui.sheets.rememberDuskSheetState
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.launch

/** The colours a new bot can wear, in the picker's order. */
private val COLOURS = listOf("blue", "cyan", "teal", "green", "yellow", "orange", "coral", "red", "pink", "purple")
private const val DEFAULT_BODY = "kit"

/**
 * "New bot": a name, one of the twenty bodies and a colour, then Create, which opens the new bot's chat. A plan's bot
 * limit is said in the place's own sentence; anything else in one plain line.
 */
@Composable
fun CreateBotSheet(dusk: Dusk, onCreated: (WireBot) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val sheet = rememberDuskSheetState()
    var name by rememberSaveable { mutableStateOf("") }
    var body by rememberSaveable { mutableStateOf(DEFAULT_BODY) }
    var colour by rememberSaveable { mutableStateOf(COLOURS.first()) }
    var creating by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf<String?>(null) }
    val ink = botFill(colour, c.dark).mascot
    val create = create@{
        if (name.isBlank() || creating) return@create
        creating = true
        problem = null
        scope.launch {
            try {
                val bot = dusk.session?.home?.createBot(name, colour, body) ?: throw DuskException.Network(java.io.IOException("not connected"))
                haptics.play(Haptic.Success)
                sheet.hideThen(scope) { onDismiss(); onCreated(bot) }
            } catch (e: DuskException) {
                haptics.play(Haptic.Error)
                problem = when {
                    e is DuskException.Conflict && e.code == "bot_limit" -> e.detail.substringAfter(' ').trim().ifEmpty { "Your plan has no room for another bot. Upgrade it to add more." }
                    e is DuskException.Network -> "Couldn't reach your computer. Try again."
                    else -> "Couldn't create the bot. Try again."
                }
            } finally {
                creating = false
            }
        }
    }

    DuskSheet(onDismiss = onDismiss, state = sheet, title = "New bot", trailing = closeKey { sheet.hideThen(scope, onDismiss) }) {
        Column(
            Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Mascot(body, ink = ink, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.align(Alignment.CenterHorizontally).padding(top = 4.dp).size(88.dp).semantics { contentDescription = "Preview" })
            DuskField(
                name, { name = it.take(80) }, "Name",
                placeholder = "What should it be called?",
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
            )
            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Look", style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(horizontal = 16.dp))
                Column(Modifier.fillMaxWidth().clip(DuskShapes.groupedCard).background(c.menu).padding(horizontal = 8.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    MascotBodies.defs.keys.chunked(5).forEach { row ->
                        Row(Modifier.fillMaxWidth().selectableGroup(), horizontalArrangement = Arrangement.SpaceEvenly) {
                            row.forEach { id ->
                                BodyChoice(id, ink, selected = id == body) { if (id != body) { body = id; haptics.play(Haptic.Selection) } }
                            }
                        }
                    }
                    Row(Modifier.fillMaxWidth().padding(top = 4.dp).selectableGroup(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        COLOURS.chunked(5).first().forEach { id -> ColourChoice(id, selected = id == colour) { if (id != colour) { colour = id; haptics.play(Haptic.Selection) } } }
                    }
                    Row(Modifier.fillMaxWidth().selectableGroup(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        COLOURS.chunked(5).last().forEach { id -> ColourChoice(id, selected = id == colour) { if (id != colour) { colour = id; haptics.play(Haptic.Selection) } } }
                    }
                }
            }
            Column(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                PrimaryButton("Create", create, Modifier.fillMaxWidth(), enabled = name.isNotBlank(), busy = creating)
                val line = problem ?: if (name.isBlank()) "Give it a name to create it." else null
                if (line != null) {
                    Text(
                        line, style = DuskType.detail, color = if (problem != null) c.danger else c.inkSecondary, textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 10.dp, start = 8.dp, end = 8.dp).semantics { if (problem != null) liveRegion = LiveRegionMode.Assertive },
                    )
                }
            }
        }
    }
}

@Composable
private fun BodyChoice(id: String, ink: Color, selected: Boolean, onSelect: () -> Unit) {
    val c = DuskTheme.colors
    val ring by animateFloatAsState(if (selected) 1f else 0f, DuskMotion.fadeFast(), label = "body")
    Box(
        Modifier.size(DuskSize.touch).clip(CircleShape)
            .selectable(selected, role = Role.RadioButton, onClick = onSelect)
            .semantics { contentDescription = id.replaceFirstChar { it.uppercase() } },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(42.dp).graphicsLayer { alpha = ring }.border(2.dp, c.ink.copy(alpha = 0.24f), CircleShape))
        Mascot(id, ink = ink, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(32.dp))
    }
}

@Composable
private fun ColourChoice(id: String, selected: Boolean, onSelect: () -> Unit) {
    val c = DuskTheme.colors
    val ring by animateFloatAsState(if (selected) 1f else 0f, DuskMotion.fadeFast(), label = "colour")
    Box(
        Modifier.size(DuskSize.touch).clip(CircleShape)
            .selectable(selected, role = Role.RadioButton, onClick = onSelect)
            .semantics { contentDescription = id.replaceFirstChar { it.uppercase() } },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(38.dp).graphicsLayer { alpha = ring }.border(2.dp, c.ink, CircleShape))
        Box(Modifier.size(28.dp).clip(CircleShape).background(botFill(id, c.dark).mascot))
    }
}
