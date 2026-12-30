@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.profile

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.core.data.ModelsState
import bot.dusk.core.model.FreshSession
import bot.dusk.core.model.Instance
import bot.dusk.core.model.LimitMode
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.settings.NoticeRow
import bot.dusk.mobile.ui.settings.RowLabel
import bot.dusk.mobile.ui.settings.SettingsSection
import bot.dusk.mobile.ui.settings.SkeletonRow
import bot.dusk.mobile.ui.settings.segment
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import kotlin.math.roundToInt

private val PageBar = 56.dp
private val PageTitle = DuskType.chatTitle.copy(fontSize = 16.sp, lineHeight = 22.sp)

/** A page pushed inside the profile sheet: a round back key and its title, then its list on the sheet's grey. */
@Composable
internal fun ProfilePage(title: String, onBack: () -> Unit, content: LazyListScope.() -> Unit) {
    val c = DuskTheme.colors
    Column(Modifier.fillMaxSize().background(c.sheetPage).imePadding()) {
        Row(
            Modifier.fillMaxWidth().padding(top = 12.dp).height(PageBar).padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            FilledIconButton(
                onClick = onBack,
                modifier = Modifier.size(DuskSize.roundButton),
                shapes = IconButtonDefaults.shapes(),
                colors = IconButtonDefaults.filledIconButtonColors(containerColor = c.menu, contentColor = c.ink),
            ) { Icon(painterResource(R.drawable.onb_ic_arrow_back), "Back", Modifier.size(22.dp)) }
            Text(title, style = PageTitle, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.semantics { heading() })
        }
        LazyColumn(
            Modifier.fillMaxSize(),
            contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()),
            verticalArrangement = Arrangement.spacedBy(24.dp),
            content = content,
        )
    }
}

/** One choice of a few, with a line under it saying what it does, and the accent check on the chosen one. */
@Composable
internal fun RadioRow(label: String, selected: Boolean, detail: String? = null, enabled: Boolean = true, onSelect: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val shown by animateFloatAsState(if (selected) 1f else 0f, DuskMotion.fadeFast(), label = "check")
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, c.menu)
            .selectable(selected, source, ripple(color = c.ink), enabled = enabled, role = Role.RadioButton, onClick = onSelect)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(label, style = RowLabel, color = if (enabled) c.ink else c.inkTertiary)
            if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
        }
        Icon(painterResource(R.drawable.onb_ic_check), null, Modifier.size(20.dp).graphicsLayer { alpha = shown }, tint = c.accent)
    }
}

/** A plain sentence standing in a group, for an empty list. */
@Composable
internal fun QuietRow(text: String) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Box(Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, c.menu).padding(horizontal = 16.dp, vertical = 14.dp), contentAlignment = Alignment.CenterStart) {
        Text(text, style = DuskType.rowPreview, color = c.inkSecondary)
    }
}

/** The loading and failed states every list in the profile shares; [ready] draws the list. */
@Composable
internal fun <T> Loaded(load: Load<T>, what: String, onRetry: () -> Unit, rows: Int = 2, ready: @Composable (T) -> Unit) {
    when (load) {
        Load.Loading -> repeat(rows) { i -> SkeletonRow(if (i % 2 == 0) 0.55f else 0.4f, dot = false) }
        is Load.Failed -> NoticeRow(
            title = "$what didn't load",
            body = if (load.error is DuskException.Network) "Your computer didn't answer this time." else "Something went wrong reading them.",
            action = "Try again",
            onAction = onRetry,
        )
        is Load.Ready -> ready(load.value)
    }
}

internal fun LazyListScope.section(key: String, title: String? = null, hint: String? = null, content: @Composable () -> Unit) {
    item(key) {
        SettingsSection(title = title, hint = hint?.let { { bot.dusk.mobile.ui.settings.SectionHint(it) } }) { content() }
    }
}

fun effortLabel(level: String): String = when (level) {
    "off" -> "Off"; "quick" -> "Quick"; "balanced" -> "Balanced"; "deep" -> "Deep"; "deeper" -> "Deeper"; "max" -> "Max"
    "none" -> "None"; "low" -> "Low"; "medium" -> "Medium"; "high" -> "High"; "xhigh" -> "X-high"; "minimal" -> "Minimal"
    else -> level.replaceFirstChar { it.uppercase() }
}

/**
 * The thinking levels [selection]'s model takes, or none. A place that lists levels per model leaves the instance's own
 * list for models that name none.
 */
internal fun ModelsState.effortLevels(selection: ModelSelection?): List<String> {
    selection ?: return emptyList()
    val instance = instances.firstOrNull { it.instanceId == selection.instanceId } ?: return emptyList()
    val option = instance.models.options.firstOrNull { it.id == selection.model }
    option?.effortLevels?.let { return it }
    val perModel = instance.capabilities?.effortByModel != null || instance.models.options.any { it.effortLevels != null }
    return if (perModel) emptyList() else instance.capabilities?.effortLevels.orEmpty()
}

internal fun Instance.name(): String = displayName ?: driverKind ?: instanceId

internal fun ModelsState.modelName(instanceId: String, model: String): String =
    instances.firstOrNull { it.instanceId == instanceId }?.models?.options?.firstOrNull { it.id == model }?.label ?: model

internal fun percent(fraction: Double) = "${(fraction * 100).roundToInt()}%"

internal fun freshLabel(f: FreshSession?): String = when {
    f == null -> "Never"
    f.daily -> "Every day"
    f.idleHours != null -> "After ${f.idleHours!!.let { if (it % 1.0 == 0.0) it.toInt().toString() else it.toString() }} hours idle"
    else -> "Never"
}

internal fun sessionsValue(bot: WireBot): String? = when {
    bot.freshSession != null -> freshLabel(bot.freshSession)
    bot.compactAt != null -> percent(bot.compactAt!!)
    else -> null
}

internal fun limitModeTitle(mode: String?): String = when (mode) {
    LimitMode.ASK -> "Ask me"
    LimitMode.FREE -> "Switch to the free model"
    else -> "Wait and continue"
}

internal fun limitModeHint(mode: String): String = when (mode) {
    LimitMode.ASK -> "Asks whether to use the free model or wait"
    LimitMode.FREE -> "Carries on with the free model until the limit resets"
    else -> "Pauses and carries on by itself when the limit resets"
}

/** A folder path as a person reads it: the last two parts, the home folder as ~. */
internal fun shortPath(path: String): String {
    val home = Regex("^(/Users/[^/]+|/home/[^/]+|[A-Za-z]:\\\\Users\\\\[^\\\\]+)").find(path)?.value
    val p = if (home != null) "~" + path.removePrefix(home) else path
    val parts = p.split('/', '\\').filter { it.isNotEmpty() }
    return if (parts.size <= 2) p else "…/" + parts.takeLast(2).joinToString("/")
}
