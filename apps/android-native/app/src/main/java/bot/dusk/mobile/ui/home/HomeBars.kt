package bot.dusk.mobile.ui.home

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.shell.pressScale
import bot.dusk.mobile.ui.theme.DuskElevation.floatShadow
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic

/**
 * The page-drawn top bar: the place you are in (always with its cloud or computer icon) and You and settings. Past 2px
 * of scroll the app colour fades in behind it so rows slide under softly.
 */
@Composable
fun HomeTopBar(
    place: PlaceRecord?,
    places: List<PlaceRecord>,
    activeId: String?,
    scrolled: Boolean,
    status: String?,
    onSwitchPlace: (String) -> Unit,
    onOpenSettings: () -> Unit,
    switcherOpen: Boolean,
    onSwitcherOpen: (Boolean) -> Unit,
) {
    val c = DuskTheme.colors
    val fade by animateFloatAsState(if (scrolled) 1f else 0f, tween(150), label = "edge")
    Box(
        Modifier.fillMaxWidth().background(
            Brush.verticalGradient(0f to c.app.copy(alpha = fade), 0.55f to c.app.copy(alpha = 0.6f * fade), 1f to c.app.copy(alpha = 0f)),
        ).padding(bottom = 8.dp),
    ) {
        Row(
            Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).height(64.dp).padding(start = 12.dp, end = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            PlaceSwitcher(place, places, activeId, switcherOpen, onSwitcherOpen, onSwitchPlace, Modifier)
            Box(Modifier.weight(1f)) {
                if (status != null) Text(status, Modifier.padding(start = 4.dp), style = DuskType.detail, color = c.inkTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Disc(R.drawable.home_person, "You and settings", onOpenSettings)
        }
    }
}

/** The place button: cloud or computer icon, its name, and a menu of the other places. */
@Composable
private fun PlaceSwitcher(place: PlaceRecord?, places: List<PlaceRecord>, activeId: String?, open: Boolean, onOpen: (Boolean) -> Unit, onSwitch: (String) -> Unit, modifier: Modifier) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val interaction = remember { MutableInteractionSource() }
    Box(modifier) {
        Row(
            Modifier.heightIn(min = DuskSize.touch).clip(CircleShape).background(c.tonal)
                .pressScale(interaction)
                .clickable(interaction, ripple(), role = Role.Button, onClickLabel = "Switch place") { onOpen(true) }
                .padding(start = 12.dp, end = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(painterResource(if (place?.isComputer == true) R.drawable.home_laptop_mac else R.drawable.home_cloud), null, Modifier.size(18.dp), tint = c.ink)
            Text(place?.label ?: "dusk bot", Modifier.widthIn(max = 200.dp), style = DuskType.chatTitle.copy(fontSize = DuskType.rowPreview.fontSize), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Icon(painterResource(R.drawable.home_expand_more), null, Modifier.size(18.dp), tint = c.inkTertiary)
        }
        DropdownMenu(
            expanded = open,
            onDismissRequest = { onOpen(false) },
            shape = DuskShapes.menu,
            containerColor = c.menu,
            shadowElevation = 8.dp,
            tonalElevation = 0.dp,
        ) {
            places.forEach { p ->
                DropdownMenuItem(
                    text = { Text(p.label, style = DuskType.rowPreview, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    leadingIcon = { Icon(painterResource(if (p.isComputer) R.drawable.home_laptop_mac else R.drawable.home_cloud), null, Modifier.size(20.dp), tint = c.ink) },
                    trailingIcon = { if (p.id == activeId) Icon(painterResource(R.drawable.home_check), "Current place", Modifier.size(20.dp), tint = c.accent) },
                    onClick = { onOpen(false); haptics.play(Haptic.Selection); onSwitch(p.id) },
                    colors = MenuDefaults.itemColors(textColor = c.ink),
                )
            }
        }
    }
}

/** A 44 tonal disc holding one icon. */
@Composable
fun Disc(icon: Int, label: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val interaction = remember { MutableInteractionSource() }
    Box(
        modifier.size(DuskSize.roundButton).clip(CircleShape).background(c.tonal).pressScale(interaction)
            .clickable(interaction, ripple(), role = Role.Button) { onClick() }.semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(22.dp), tint = c.ink) }
}

/**
 * Search and New chat, floating at the bottom and never hidden: Search opens into a field in place; New chat stays put
 * beside it with its label, keyboard or not.
 */
@Composable
fun HomeBottomBar(searching: Boolean, query: TextFieldState, onOpenSearch: () -> Unit, onCloseSearch: () -> Unit, onNewChat: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    Row(modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        val searchInteraction = remember { MutableInteractionSource() }
        Box(
            Modifier.weight(1f).height(DuskSize.button).floatShadow(CircleShape).clip(CircleShape).background(c.composer)
                .then(if (searching) Modifier else Modifier.pressScale(searchInteraction, DuskMotion.PRESS_SCALE_WIDE).clickable(searchInteraction, ripple(), role = Role.Button, onClickLabel = "Search") { haptics.play(Haptic.Light); onOpenSearch() }),
            contentAlignment = Alignment.CenterStart,
        ) {
            AnimatedContent(searching, transitionSpec = { fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast)) }, label = "search") { open ->
                if (open) SearchField(query, onCloseSearch) else Row(Modifier.padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkSecondary)
                    Text("Search", style = DuskType.field, color = c.inkSecondary)
                }
            }
        }
        val newInteraction = remember { MutableInteractionSource() }
        Row(
            Modifier.height(DuskSize.button).floatShadow(CircleShape).clip(CircleShape).background(c.ink).pressScale(newInteraction)
                .clickable(newInteraction, ripple(color = c.app), role = Role.Button) { haptics.play(Haptic.Light); onNewChat() }
                .padding(start = 16.dp, end = 20.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(painterResource(R.drawable.home_edit_square), null, Modifier.size(20.dp), tint = c.app)
            Text("New chat", style = DuskType.buttonLabel.copy(fontSize = DuskType.rowPreview.fontSize.times(16f / 15f)), color = c.app)
        }
    }
}

@Composable
private fun SearchField(query: TextFieldState, onClose: () -> Unit) {
    val c = DuskTheme.colors
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    // the keyboard comes up once, when Search opens; a recreate (dark mode, rotation) or coming back to home keeps the
    // field open without raising the keyboard again
    var raised by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (!raised) { raised = true; focus.requestFocus(); keyboard?.show() } }
    Row(Modifier.fillMaxWidth().padding(start = 18.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkTertiary)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (query.text.isEmpty()) Text("Search chats", style = DuskType.field, color = c.inkTertiary)
            BasicTextField(
                query, Modifier.fillMaxWidth().focusRequester(focus).semantics { contentDescription = "Search chats" },
                textStyle = DuskType.field.copy(color = c.ink), lineLimits = TextFieldLineLimits.SingleLine, cursorBrush = SolidColor(c.ink),
            )
        }
        Box(
            Modifier.size(DuskSize.touch).clip(CircleShape).clickable(role = Role.Button) { if (query.text.isEmpty()) onClose() else query.clearText() }
                .semantics { contentDescription = if (query.text.isEmpty()) "Close search" else "Clear search" },
            contentAlignment = Alignment.Center,
        ) { Icon(painterResource(R.drawable.home_close), null, Modifier.size(20.dp), tint = c.inkSecondary) }
    }
}
