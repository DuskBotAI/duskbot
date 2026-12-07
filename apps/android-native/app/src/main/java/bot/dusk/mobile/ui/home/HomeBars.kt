package bot.dusk.mobile.ui.home

import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.layout.Spacer
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.BoundsTransform
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import bot.dusk.mobile.ui.settings.rememberReduceEffects
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.runtime.derivedStateOf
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import bot.dusk.core.Dusk
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.settings.SettingsJump
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.shell.RecomposeProbe
import bot.dusk.mobile.ui.shell.pressScale
import bot.dusk.mobile.ui.theme.DuskElevation.floatShadow
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic

/**
 * The top bar, with no title: you and settings on the left and the connected place top right. [glass] (0 clear, 1 full
 * glass, read while drawing) turns it to glass once the list slides under. Tapping the
 * place grows its control into the place card on the slow spatial spring (a plain fade with Reduce effects on); a tap
 * outside, back, or any action in the card shrinks it home. It fills the screen so the card can overlay the list,
 * but takes no touches outside its bar and card.
 */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun HomeTopBar(
    dusk: Dusk,
    glass: () -> Float,
    onSwitchPlace: (String) -> Unit,
    onRetry: () -> Unit,
    onOpenSettings: () -> Unit,
    onRelink: () -> Unit,
    open: Boolean,
    onOpen: (Boolean) -> Unit,
    onSearch: (() -> Unit)? = null,
    onNewChat: (() -> Unit)? = null,
) {
    RecomposeProbe("topBar")
    val c = DuskTheme.colors
    val context = LocalContext.current
    val board = rememberPlaceBoard(dusk)
    val style = rememberPlaceStyle()
    val reduce = rememberReduceEffects()
    val spatial = MaterialTheme.motionScheme.slowSpatialSpec<Rect>()
    val bounds = remember(spatial) { BoundsTransform { _, _ -> spatial } }
    val close = { onOpen(false) }
    BackHandler(open, close)
    SharedTransitionLayout(Modifier.fillMaxSize()) {
        Box(Modifier.fillMaxSize()) {
            Row(
                Modifier.fillMaxWidth().duskGlass(DuskGlassStyle.Bar, progress = glass).windowInsetsPadding(WindowInsets.statusBars).height(64.dp).padding(start = 12.dp, end = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                YouDisc(onOpenSettings)
                Spacer(Modifier.weight(1f))
                if (onSearch != null) BarDisc(R.drawable.home_search, "Search", onSearch)
                if (onNewChat != null) BarDisc(R.drawable.composer_add, "New chat", onNewChat)
                AnimatedVisibility(!open, enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeFast())) {
                    val shared = if (reduce) Modifier else Modifier.sharedBounds(
                        rememberSharedContentState(PLACE_KEY), this, boundsTransform = bounds,
                        resizeMode = SharedTransitionScope.ResizeMode.RemeasureToBounds,
                        clipInOverlayDuringTransition = OverlayClip(CircleShape),
                    )
                    Box(shared, contentAlignment = Alignment.TopEnd) {
                        PlaceControl(board.current, style, onClick = { onOpen(true) }, Modifier.wrapContentSize(Alignment.TopEnd, unbounded = true))
                    }
                }
            }
            AnimatedVisibility(open, enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeBase())) {
                Box(Modifier.fillMaxSize().background(c.scrim.copy(alpha = 0.22f)).pointerInput(Unit) { detectTapGestures { close() } })
            }
            BoxWithConstraints(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(top = 6.dp, start = 12.dp, end = 12.dp), contentAlignment = Alignment.TopEnd) {
                val width = minOf(maxWidth, 420.dp)
                AnimatedVisibility(open, enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeFast())) {
                    val shared = if (reduce) Modifier else Modifier.sharedBounds(
                        rememberSharedContentState(PLACE_KEY), this, boundsTransform = bounds,
                        resizeMode = SharedTransitionScope.ResizeMode.RemeasureToBounds,
                        clipInOverlayDuringTransition = OverlayClip(PlaceCardShape),
                    )
                    Box(
                        shared.width(width).placeSurface(PlaceCardShape)
                            .pointerInput(Unit) { detectTapGestures { } },
                        contentAlignment = Alignment.TopEnd,
                    ) {
                        PlaceCard(
                            board,
                            onSwitch = { id -> close(); onSwitchPlace(id) },
                            onWake = { id -> PlaceWake.wake(context.applicationContext as DuskApplication, dusk, id) },
                            onRetry = { onRetry() },
                            onLink = { close(); onRelink() },
                            onManage = { close(); SettingsJump.to("places"); onOpenSettings() },
                            modifier = Modifier.wrapContentSize(Alignment.TopEnd, unbounded = true).width(width),
                        )
                    }
                }
            }
        }
    }
}

private const val PLACE_KEY = "place"
private val PlaceCardShape = RoundedCornerShape(28.dp)

/** The waking line at the top of the list while a cloud comes up. */
@Composable
fun HomeStatusLine(status: String) {
    Text(status, Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 8.dp), style = DuskType.detail, color = DuskTheme.colors.inkTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
}

/** You and settings: the signed-in account's first letter, or a person when signed out, on the same round key as Search and New chat. */
@Composable
internal fun YouDisc(onClick: () -> Unit) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val account = remember { AccountStore.get(context) }
    val grant by account.grant.collectAsStateWithLifecycle()
    val initial = grant?.account?.let { a -> (a.name?.trim()?.ifEmpty { null } ?: a.email).firstOrNull { it.isLetterOrDigit() }?.uppercase() }
    val interaction = remember { MutableInteractionSource() }
    Box(
        Modifier.size(DuskSize.roundButton).pressScale(interaction).placeSurface(CircleShape)
            .clickable(interaction, ripple(), role = Role.Button) { onClick() }.semantics { contentDescription = "You and settings" },
        contentAlignment = Alignment.Center,
    ) {
        if (initial != null) Text(initial, style = DuskType.chatTitle, color = c.ink)
        else Icon(painterResource(R.drawable.home_person), null, Modifier.size(22.dp), tint = c.ink)
    }
}

/** A 44 round key on the place pill's own surface (white, hairline, soft drop): Search and New chat in the top bar. */
@Composable
private fun BarDisc(icon: Int, label: String, onClick: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val interaction = remember { MutableInteractionSource() }
    Box(
        Modifier.size(DuskSize.roundButton).pressScale(interaction).placeSurface(CircleShape)
            .clickable(interaction, ripple(), role = Role.Button) { haptics.play(Haptic.Light); onClick() }.semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(22.dp), tint = c.ink) }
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
 * The floating toolbar: a glass Search capsule and the solid New chat button, never hidden. Search opens into a field
 * in place; New chat stays put beside it with its label, keyboard or not.
 */
@Composable
fun HomeBottomBar(searching: Boolean, query: TextFieldState, onOpenSearch: () -> Unit, onCloseSearch: () -> Unit, onNewChat: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    Row(modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        val searchInteraction = remember { MutableInteractionSource() }
        Box(
            Modifier.weight(1f).height(DuskSize.button).floatShadow(CircleShape).duskGlass(DuskGlassStyle.Pill, CircleShape)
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
