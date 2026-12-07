package bot.dusk.mobile.ui.settings

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateFloatAsState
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

/** The top bar every settings page shares: a 44 back key and the page's title, centred, over the grouped page. */
@Composable
internal fun SettingsTopBar(title: String, onBack: () -> Unit) {
    val c = DuskTheme.colors
    Box(
        Modifier.fillMaxWidth().background(c.sheetPage).windowInsetsPadding(WindowInsets.statusBars).height(DuskSize.sheetHeader + 8.dp).padding(horizontal = 12.dp),
        contentAlignment = Alignment.Center,
    ) {
        RoundIconButton(R.drawable.onb_ic_arrow_back, "Back", onBack, Modifier.align(Alignment.CenterStart), fill = c.menu)
        Text(title, style = DuskType.sheetTitle, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(horizontal = 56.dp).semantics { heading() })
    }
}

/** One group: a quiet title over rows 2 apart inside 16 corners, a hint under it. The page shows through the gaps. */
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
            Text(title, style = SectionTitle, color = c.inkSecondary, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 6.dp).semantics { heading() })
        }
        Column(Modifier.fillMaxWidth().clip(DuskShapes.groupedCard), verticalArrangement = Arrangement.spacedBy(2.dp), content = content)
        if (hint != null) Box(Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp)) { hint() }
    }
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
            .background(c.menu)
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
            .background(c.menu)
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
            .background(c.menu)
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
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).background(c.menu).padding(horizontal = 16.dp),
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
        Modifier.fillMaxWidth().background(c.menu).padding(horizontal = 16.dp, vertical = 12.dp).semantics(mergeDescendants = false) {},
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
            if (busy) WorkingDots(c.app, Modifier.semantics { contentDescription = "Working" })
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

/** A segmented choice: a tonal track and a thumb that slides under the chosen label on the settle spring. */
@Composable
internal fun Segmented(options: List<String>, selected: Int, onSelect: (Int) -> Unit, label: String, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val reduce = rememberReduceMotion()
    val at by animateFloatAsState(selected.toFloat(), if (reduce) snap<Float>() else DuskMotion.settle<Float>(0.001f), label = "segment")
    BoxWithConstraints(
        modifier
            .heightIn(min = 48.dp)
            .background(c.tonal, DuskShapes.capsule)
            .padding(4.dp)
            .semantics { contentDescription = label },
    ) {
        val cell = maxWidth / options.size
        Box(
            Modifier
                .offset(x = cell * at)
                .width(cell)
                .height(40.dp)
                .then(if (c.dark) Modifier else Modifier.dropShadow(DuskShapes.capsule, Shadow(radius = 3.dp, color = c.floatShadow, alpha = 0.06f, offset = DpOffset(0.dp, 1.dp))))
                .background(if (c.dark) c.ink.copy(alpha = 0.16f) else c.app, DuskShapes.capsule),
        )
        Row(Modifier.fillMaxWidth().height(40.dp).selectableGroup()) {
            options.forEachIndexed { i, text ->
                val source = remember { MutableInteractionSource() }
                Box(
                    Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .pressScale(source)
                        .clip(DuskShapes.capsule)
                        .selectable(i == selected, source, null, role = Role.Tab) { onSelect(i) },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(text, style = DuskType.quietButton, color = if (i == selected) c.ink else c.inkSecondary, maxLines = 1)
                }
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
        if (busy) WorkingDots(ink, Modifier.semantics { contentDescription = "Working" })
    }
}
