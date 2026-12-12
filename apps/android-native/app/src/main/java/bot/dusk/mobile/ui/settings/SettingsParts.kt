@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.settings

import androidx.compose.material3.LoadingIndicator
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.snapshotFlow
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonGroupDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.LargeFlexibleTopAppBar
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ToggleButton
import androidx.compose.material3.ToggleButtonDefaults
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.role
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.glass.duskGlassSource
import bot.dusk.mobile.ui.onboarding.parts.pressedCorner
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.snap
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.AlertDialog
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.RoundIconButton
import bot.dusk.mobile.ui.onboarding.parts.WorkingDots
import bot.dusk.mobile.ui.onboarding.parts.pressScale
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic

// type for the grouped list (design-spec 1.2, the web Settings row)
internal val RowLabel = DuskType.body.copy(fontWeight = FontWeight(500), lineHeight = 22.sp)
internal val RowValue = DuskType.rowPreview
internal val SectionTitle = DuskType.section.copy(fontSize = 14.sp, fontWeight = FontWeight(500))

/**
 * A settings page: a round back key and a small left-aligned title on a bar that turns to glass as rows slide under
 * it, over the page's lazy list on the grey sheet ground. [content] is the page's lazy list.
 */
@Composable
internal fun SettingsPage(
    title: String,
    onBack: () -> Unit,
    state: LazyListState = rememberLazyListState(),
    action: (@Composable RowScope.() -> Unit)? = null,
    content: LazyListScope.() -> Unit,
) {
    val c = DuskTheme.colors
    val fadePx = with(LocalDensity.current) { 24.dp.toPx() }
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding() + PageBar
    Box(Modifier.fillMaxSize().background(c.sheetPage)) {
        LazyColumn(
            Modifier.fillMaxSize().duskGlassSource(),
            state = state,
            contentPadding = PaddingValues(
                top = top + 4.dp,
                bottom = 32.dp + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding(),
            ),
            content = content,
        )
        Row(
            Modifier.fillMaxWidth().duskGlass(DuskGlassStyle.Bar, progress = { state.coveredFraction(fadePx) })
                .windowInsetsPadding(WindowInsets.statusBars).height(PageBar).padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            BackKey(onBack)
            Text(title, style = PageTitle, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).semantics { heading() })
            action?.invoke(this)
        }
    }
}

private val PageBar = 60.dp
private val PageTitle = DuskType.chatTitle.copy(fontSize = 16.sp, lineHeight = 22.sp)

/** How far rows have slid under the bar: 0 at the top of the list, 1 after 24 of travel. Read while drawing. */
private fun LazyListState.coveredFraction(fadePx: Float): Float =
    if (firstVisibleItemIndex > 0) 1f else (firstVisibleItemScrollOffset / fadePx).coerceIn(0f, 1f)

/** The back key of a settings page: a 44 disc in the row colour that squares off a little while held. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun BackKey(onBack: () -> Unit) {
    val c = DuskTheme.colors
    FilledIconButton(
        onClick = onBack,
        modifier = Modifier.size(DuskSize.roundButton),
        shapes = IconButtonDefaults.shapes(),
        colors = IconButtonDefaults.filledIconButtonColors(containerColor = c.menu, contentColor = c.ink),
    ) { Icon(painterResource(R.drawable.onb_ic_arrow_back), "Back", Modifier.size(22.dp)) }
}

/**
 * One group: a quiet title over rows 2 apart, the group's outer corners 20 and the corners between rows 4, so each row
 * reads as its own segment of one card. A hint sits under it. The page shows through the gaps.
 */
@Composable
internal fun SettingsSection(
    modifier: Modifier = Modifier,
    title: String? = null,
    hint: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = DuskTheme.colors
    Column(modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
        if (title != null) {
            Text(title, style = SectionTitle, color = c.inkSecondary, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 8.dp).semantics { heading() })
        }
        Column(Modifier.fillMaxWidth().clip(GroupShape), verticalArrangement = Arrangement.spacedBy(SegmentGap), content = content)
        if (hint != null) Box(Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp)) { hint() }
    }
}

private val GroupShape = RoundedCornerShape(20.dp)
private val SegmentGap = 2.dp
private val SegmentCorner = 4.dp

/**
 * A segment's own corners: 4 at rest, opening to 16 while pressed on the fast spatial spring, so a held row lifts out
 * of its group. The group clips the outer corners. Read in the layer, so the morph never recomposes the row.
 */
@Composable
internal fun Modifier.segment(source: InteractionSource, color: Color): Modifier {
    val corner = pressedCorner(source, rest = SegmentCorner)
    return graphicsLayer { shape = RoundedCornerShape(corner.value); clip = true }.background(color)
}

/** A row's fill: the row colour, tinting for a moment when a search hit lands on it. */
@Composable
internal fun rowColor(label: String): Color {
    val c = DuskTheme.colors
    val lit = LocalRowHighlight.current == label
    val color by animateColorAsState(if (lit) c.menuActive else c.menu, tween(if (lit) DuskMotion.base else DuskMotion.slow, easing = DuskMotion.easeOutB), label = "highlight")
    return color
}

@Composable
internal fun SectionHint(text: String, danger: Boolean = false) {
    val c = DuskTheme.colors
    Text(
        text,
        style = DuskType.detail,
        color = if (danger) c.danger else c.inkSecondary,
        modifier = if (danger) Modifier.semantics { liveRegion = LiveRegionMode.Polite } else Modifier,
    )
}

@Composable
private fun RowIcon(@DrawableRes icon: Int, tint: Color) {
    Icon(painterResource(icon), null, Modifier.size(20.dp), tint = tint)
}

/** A plain row: icon, label (with an optional detail under it), a value and a chevron. Rows ripple; they never scale. */
@Composable
internal fun SettingsRow(
    label: String,
    modifier: Modifier = Modifier,
    @DrawableRes icon: Int? = null,
    detail: String? = null,
    value: String? = null,
    onClick: (() -> Unit)? = null,
    chevron: Boolean = onClick != null,
    danger: Boolean = false,
    bold: Boolean = false,
    leading: (@Composable () -> Unit)? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null,
) {
    val c = DuskTheme.colors
    val ink = if (danger) c.danger else c.ink
    val source = remember { MutableInteractionSource() }
    Row(
        modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, rowColor(label))
            .then(if (onClick != null) Modifier.clickable(source, ripple(color = c.ink), role = Role.Button, onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        when {
            leading != null -> leading()
            icon != null -> RowIcon(icon, if (danger) c.danger else c.inkSecondary)
        }
        Column(Modifier.weight(1f)) {
            Text(label, style = if (bold) RowLabel.copy(fontWeight = FontWeight(600)) else RowLabel, color = ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (detail != null) {
                AnimatedContent(detail, transitionSpec = { fadeIn(DuskMotion.fadeBase()) togetherWith fadeOut(DuskMotion.fadeFast()) }, label = "detail") { text ->
                    Text(text, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
                }
            }
        }
        if (value != null) {
            Text(value, style = RowValue, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 180.dp), textAlign = TextAlign.End)
        }
        trailing?.invoke(this)
        if (chevron) Icon(painterResource(R.drawable.onb_ic_chevron_right), null, Modifier.size(18.dp), tint = c.inkTertiary)
    }
}

/** A row that is a switch: the whole row toggles; the switch is drawn with the house colours, no outline. */
@Composable
internal fun SwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit, @DrawableRes icon: Int? = null, detail: String? = null, enabled: Boolean = true) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, rowColor(label))
            .toggleable(checked, source, ripple(color = c.ink), enabled = enabled, role = Role.Switch) { on -> haptics.play(Haptic.Selection); onChange(on) }
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (icon != null) RowIcon(icon, c.inkSecondary)
        Column(Modifier.weight(1f)) {
            Text(label, style = RowLabel, color = c.ink)
            if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
        }
        Switch(
            checked = checked,
            onCheckedChange = null,
            enabled = enabled,
            interactionSource = source,
            thumbContent = {
                // the thumb carries the state as a mark, so on and off read without colour
                AnimatedContent(
                    checked,
                    transitionSpec = { (fadeIn(DuskMotion.fadeFast()) + scaleIn(initialScale = 0.6f)) togetherWith (fadeOut(DuskMotion.fadeFast()) + scaleOut(targetScale = 0.6f)) },
                    label = "thumb",
                ) { on ->
                    Icon(
                        painterResource(if (on) R.drawable.onb_ic_check else R.drawable.onb_ic_close),
                        null,
                        Modifier.size(SwitchDefaults.IconSize),
                        tint = if (on) c.ink else c.inkSecondary,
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

/** One choice in a list of choices: the label, and the accent check on the one chosen. */
@Composable
internal fun ChoiceRow(label: String, selected: Boolean, onSelect: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val shown by animateFloatAsState(if (selected) 1f else 0f, DuskMotion.fadeFast(), label = "check")
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, c.menu)
            .selectable(selected, source, ripple(color = c.ink), role = Role.RadioButton, onClick = onSelect)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(label, style = RowLabel, color = c.ink, modifier = Modifier.weight(1f))
        Icon(painterResource(R.drawable.onb_ic_check), null, Modifier.size(20.dp).graphicsLayer { alpha = shown }, tint = c.accent)
    }
}

/** A row of the same height as the one it stands in for, with a dot and a bar, while its data loads. */
@Composable
internal fun SkeletonRow(width: Float, dot: Boolean = true) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).clip(RoundedCornerShape(SegmentCorner)).background(c.menu).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (dot) Box(Modifier.size(20.dp), contentAlignment = Alignment.Center) { Box(Modifier.size(8.dp).background(c.tonalStrong, DuskShapes.capsule)) }
        Box(Modifier.fillMaxWidth(width).height(16.dp).background(c.tonal, DuskShapes.capsule))
    }
}

/** A short bar standing in for a row's value while it loads. */
@Composable
internal fun SkeletonValue() {
    Box(Modifier.width(72.dp).height(14.dp).background(DuskTheme.colors.tonal, DuskShapes.capsule))
}

/** A problem inside a group: an icon, a title, one plain sentence and the one button that fixes it. */
@Composable
internal fun NoticeRow(
    title: String,
    body: String,
    action: String?,
    onAction: () -> Unit,
    @DrawableRes icon: Int = R.drawable.onb_ic_error,
    busy: Boolean = false,
) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(SegmentCorner)).background(c.menu).padding(horizontal = 16.dp, vertical = 12.dp).semantics(mergeDescendants = false) {},
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Icon(painterResource(icon), null, Modifier.padding(top = 1.dp).size(20.dp), tint = c.inkSecondary)
        Column(Modifier.weight(1f)) {
            Text(title, style = RowLabel, color = c.ink)
            AnimatedContent(body, transitionSpec = { fadeIn(DuskMotion.fadeBase()) togetherWith fadeOut(DuskMotion.fadeFast()) }, label = "notice") { text ->
                Text(text, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp).semantics { liveRegion = LiveRegionMode.Polite })
            }
            if (action != null) SmallInkButton(action, onAction, busy, Modifier.padding(top = 10.dp))
        }
    }
}

/** The small ink capsule a notice card fixes things with: 15 semibold app-coloured label, pressed in to .96. */
@Composable
internal fun SmallInkButton(text: String, onClick: () -> Unit, busy: Boolean = false, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    // drawn 36 tall, touched over 44
    Box(
        modifier.heightIn(min = DuskSize.touch).clickable(source, null, enabled = !busy, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            Modifier
                .heightIn(min = 36.dp)
                .pressScale(source)
                .clip(DuskShapes.capsule)
                .background(c.ink)
                .indication(source, ripple(color = c.app))
                .padding(horizontal = 14.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(text, style = DuskType.quietButton, color = c.app, modifier = Modifier.graphicsLayer { alpha = if (busy) 0f else 1f })
            if (busy) LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Working" }, color = c.app)
        }
    }
}

enum class PlaceStatus { Online, Asleep, Offline }

/** Online: a success dot in a 3 halo; asleep: ink 28%; offline: a 1.5 ink 34% ring. */
@Composable
internal fun StatusDot(status: PlaceStatus) {
    val c = DuskTheme.colors
    Box(Modifier.size(20.dp), contentAlignment = Alignment.Center) {
        when (status) {
            PlaceStatus.Online -> Box(Modifier.size(14.dp).background(c.success.copy(alpha = 0.18f), DuskShapes.capsule), contentAlignment = Alignment.Center) {
                Box(Modifier.size(8.dp).background(c.success, DuskShapes.capsule))
            }
            PlaceStatus.Asleep -> Box(Modifier.size(8.dp).background(c.ink.copy(alpha = 0.28f), DuskShapes.capsule))
            PlaceStatus.Offline -> Box(Modifier.size(8.dp).border(1.5.dp, c.ink.copy(alpha = 0.34f), DuskShapes.capsule))
        }
    }
}

/**
 * A choice of a few: Material's connected button group. Each option is a toggle button; the chosen one fills with ink
 * and rounds into a full pill while its neighbours keep their inner corners, every morph on the group's own spring.
 */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
internal fun Segmented(options: List<String>, selected: Int, onSelect: (Int) -> Unit, label: String, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    Row(
        modifier.selectableGroup().semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(ButtonGroupDefaults.ConnectedSpaceBetween),
    ) {
        options.forEachIndexed { i, text ->
            ToggleButton(
                checked = i == selected,
                onCheckedChange = { if (i != selected) onSelect(i) },
                modifier = Modifier.weight(1f).heightIn(min = 44.dp).semantics { role = Role.Tab },
                shapes = when (i) {
                    0 -> ButtonGroupDefaults.connectedLeadingButtonShapes()
                    options.lastIndex -> ButtonGroupDefaults.connectedTrailingButtonShapes()
                    else -> ButtonGroupDefaults.connectedMiddleButtonShapes()
                },
                colors = ToggleButtonDefaults.colors(
                    containerColor = c.tonal,
                    contentColor = c.inkSecondary,
                    checkedContainerColor = c.ink,
                    checkedContentColor = c.app,
                ),
                contentPadding = PaddingValues(horizontal = 8.dp),
            ) {
                Text(text, style = DuskType.quietButton, maxLines = 1)
            }
        }
    }
}

/** The house alert: title, one paragraph, Cancel and the one action; a failure shows as a sentence under the paragraph. */
@Composable
internal fun SettingsAlert(
    title: String,
    body: String,
    action: String,
    onAction: () -> Unit,
    onDismiss: () -> Unit,
    danger: Boolean = true,
    busy: Boolean = false,
    failure: String? = null,
) {
    val c = DuskTheme.colors
    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = c.menu,
        tonalElevation = 0.dp,
        title = { Text(title, style = DuskType.emptyTitle, color = c.ink) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(body, style = DuskType.emptyBody, color = c.inkSecondary)
                if (failure != null) {
                    Text(failure, style = DuskType.emptyBody, color = c.danger, modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive })
                }
            }
        },
        confirmButton = { AlertButton(action, onAction, danger = danger, busy = busy) },
        dismissButton = { AlertButton("Cancel", onDismiss, enabled = !busy) },
    )
}

/**
 * [SettingsAlert] that asks for a few words: a short title and line, one field, then Cancel and [action]. [failure]
 * reads under the field; Cancel and outside taps do nothing while [busy].
 */
@Composable
internal fun SettingsAskText(
    title: String,
    body: String,
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    action: String,
    onAction: () -> Unit,
    onDismiss: () -> Unit,
    busy: Boolean = false,
    failure: String? = null,
    canAct: Boolean = value.isNotBlank(),
) {
    val c = DuskTheme.colors
    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = c.menu,
        tonalElevation = 0.dp,
        title = { Text(title, style = DuskType.emptyTitle, color = c.ink) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(body, style = DuskType.emptyBody, color = c.inkSecondary)
                DuskField(
                    value,
                    onValueChange,
                    label,
                    invalid = failure != null,
                    enabled = !busy,
                    autoFocus = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { if (canAct && !busy) onAction() }),
                )
                if (failure != null) {
                    Text(failure, style = DuskType.emptyBody, color = c.danger, modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive })
                }
            }
        },
        confirmButton = { AlertButton(action, onAction, busy = busy, enabled = canAct) },
        dismissButton = { AlertButton("Cancel", onDismiss, enabled = !busy) },
    )
}

/** What a pane says when the place refuses this phone because it lacks the owner's rights. */
internal const val OWNER_ONLY = "Only the owner's phone can change this."

/** A refusal for want of the owner's rights (403), not a team's policy about one app. */
internal fun ownerOnly(e: bot.dusk.core.net.DuskException): Boolean =
    e is bot.dusk.core.net.DuskException.Forbidden && e.code != "managed_policy"

@Composable
private fun AlertButton(text: String, onClick: () -> Unit, danger: Boolean = false, busy: Boolean = false, enabled: Boolean = true) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val ink = when {
        !enabled -> c.inkTertiary
        danger -> c.danger
        else -> c.ink
    }
    Box(
        Modifier
            .heightIn(min = DuskSize.touch)
            .clip(DuskShapes.capsule)
            .clickable(source, ripple(color = ink), enabled = enabled && !busy, role = Role.Button, onClick = onClick)
            .padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, style = DuskType.quietButton, color = ink, modifier = Modifier.graphicsLayer { alpha = if (busy) 0f else 1f })
        if (busy) LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Working" }, color = ink)
    }
}
