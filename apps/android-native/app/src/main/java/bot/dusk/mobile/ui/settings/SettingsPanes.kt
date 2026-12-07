package bot.dusk.mobile.ui.settings

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.data.ModelsState
import bot.dusk.core.model.Instance
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.TextSize

/** A settings page: the top bar over a scrolling grouped list on the sheet page colour. */
@Composable
internal fun SettingsPage(title: String, onBack: () -> Unit, content: LazyListScope.() -> Unit) {
    val c = DuskTheme.colors
    Column(Modifier.fillMaxSize().background(c.sheetPage)) {
        SettingsTopBar(title, onBack)
        LazyColumn(
            Modifier.fillMaxWidth().weight(1f),
            contentPadding = PaddingValues(top = 8.dp, bottom = 24.dp + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()),
            content = content,
        )
    }
}

internal val TextSize.label: String
    get() = when (this) {
        TextSize.System -> "Same as this phone"
        TextSize.Small -> "Small"
        TextSize.Default -> "Default"
        TextSize.Large -> "Large"
        TextSize.Larger -> "Larger"
    }

/** The scale [size] gives text on this phone, with the phone's own size held to 0.9 to 1.35 (design-spec 1.2). */
@Composable
internal fun textScale(size: TextSize): Float =
    if (size == TextSize.System) LocalConfiguration.current.fontScale.coerceIn(0.9f, 1.35f) else size.factor

/** Text size: a sample bubble drawn at the chosen size, then the five choices. */
@Composable
internal fun TextSizePane(prefs: PhonePrefs, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val size by prefs.textSize.collectAsStateWithLifecycle()
    val reduce = rememberReduceMotion()
    val scale by animateFloatAsState(textScale(size), if (reduce) snap<Float>() else DuskMotion.settle<Float>(0.001f), label = "textScale")
    val density = LocalDensity.current
    SettingsPage("Text size", onBack) {
        item(key = "sample") {
            CompositionLocalProvider(LocalDensity provides Density(density.density, scale)) {
                Text(
                    "Morning. Three things need you today, and the first is in your inbox.",
                    style = DuskType.sampleBubble.copy(lineHeight = 22.sp),
                    color = c.ink,
                    modifier = Modifier
                        .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp)
                        .fillMaxWidth()
                        .background(c.tonal, DuskShapes.longMessageMask)
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                )
            }
        }
        item(key = "choices") {
            SettingsSection {
                TextSize.entries.forEach { choice ->
                    ChoiceRow(choice.label, choice == size) {
                        if (choice != size) haptics.play(Haptic.Selection)
                        prefs.setTextSize(choice)
                    }
                }
            }
        }
    }
}

internal val Instance.name: String get() = displayName?.trim()?.ifEmpty { null } ?: instanceId

internal val Instance.statusLabel: String
    get() = when {
        available -> "Ready"
        snapshot.authenticated == false -> "Needs sign-in"
        else -> "Not connected"
    }

internal val Instance.defaultModelLabel: String?
    get() = models.options.firstOrNull { it.id == models.default }?.let { it.label ?: it.id } ?: models.default

/** The model the place answers with by default: its first ready AI's default model. */
internal fun ModelsState.headline(): String? = instances.firstOrNull { it.available }?.let { it.defaultModelLabel ?: it.name }

/**
 * Model: each AI the place has, with its models and the one it uses by default. Read only: the phone picks a model per
 * chat, from the chat's own menu.
 */
@Composable
internal fun ModelPane(state: ModelsState, loaded: Boolean, onRetry: () -> Unit, onBack: () -> Unit) {
    val c = DuskTheme.colors
    SettingsPage("Model", onBack) {
        when {
            state.instances.isNotEmpty() -> {
                val ready = state.instances.filter { it.available }
                val resting = state.instances.filterNot { it.available }
                ready.forEachIndexed { i, instance ->
                    item(key = instance.instanceId) {
                        SettingsSection(Modifier.padding(top = if (i == 0) 0.dp else 28.dp), title = instance.name) {
                            when {
                                instance.models.options.isEmpty() -> instance.defaultModelLabel?.let { ModelRow(it, true) } ?: SettingsRow("No models to show here yet.")
                                else -> instance.models.options.forEach { option -> ModelRow(option.label ?: option.id, option.id == instance.models.default) }
                            }
                        }
                    }
                }
                if (resting.isNotEmpty()) item(key = "resting") {
                    SettingsSection(Modifier.padding(top = if (ready.isEmpty()) 0.dp else 28.dp)) {
                        resting.forEach { instance -> SettingsRow(instance.name, icon = bot.dusk.mobile.R.drawable.settings_ic_memory, value = instance.statusLabel) }
                    }
                }
            }
            state.error != null -> item(key = "error") {
                SettingsSection {
                    NoticeRow("Couldn't load", "The check didn't go through. Try again in a moment.", "Try again", onRetry)
                }
            }
            !loaded || state.loading -> item(key = "loading") {
                SettingsSection(Modifier.semantics { contentDescription = "Looking for models…" }) {
                    listOf(0.46f, 0.34f, 0.4f).forEach { SkeletonRow(it, dot = false) }
                }
            }
            else -> item(key = "empty") {
                Box(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 48.dp).semantics { liveRegion = LiveRegionMode.Polite }) {
                    Text("No models to show here yet.", style = DuskType.emptyBody, color = c.inkSecondary)
                }
            }
        }
    }
}

/** A model the AI offers; the one it uses by default carries the accent check. Not a choice: the row does not press. */
@Composable
private fun ModelRow(label: String, isDefault: Boolean) {
    val c = DuskTheme.colors
    SettingsRow(
        label,
        trailing = {
            if (isDefault) {
                androidx.compose.material3.Icon(
                    androidx.compose.ui.res.painterResource(bot.dusk.mobile.R.drawable.onb_ic_check), "Default",
                    Modifier.size(20.dp), tint = c.accent,
                )
            }
        },
    )
}

/** "Sharing with your AI": who gets what is sent, and the one switch for it on this phone (design-spec 2.6). */
@Composable
internal fun SharingPane(prefs: PhonePrefs, computer: String?, providers: List<String>, onOpenPrivacy: () -> Unit, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    val covered = consent == AiConsent.Allowed
    val items = listOf(
        "${computer ?: "Your computer"}, where your bots run",
        if (providers.isNotEmpty()) "${providers.joinToString(", ")}, the AI your bots use, set up where your bots run. It reads what you send so it can reply."
        else "The AI your bots use, set up where your bots run. It reads what you send so it can reply.",
        "Apps you connected to your bots, like email or a calendar, when a bot uses them for you",
        "dusk bot's relay, only when your phone can't reach your bots directly. It's sealed, so we can't read it.",
    )
    SettingsPage("Sharing with your AI", onBack) {
        item(key = "body") {
            Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp)) {
                PixelArtImage(PixelArt.Key, 52.dp)
                Spacer(Modifier.height(12.dp))
                Text("What you send your bots, your messages and the photos and files you attach, goes to:", style = DuskType.body, color = c.ink)
                Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    items.forEach { line ->
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Box(Modifier.padding(top = 9.dp).size(6.dp).background(c.ink.copy(alpha = 0.4f), DuskShapes.capsule))
                            Text(line, style = DuskType.error, color = c.inkSecondary)
                        }
                    }
                }
                Text(
                    if (covered) "You can turn this off any time. Sending then asks again." else "Nothing goes out until you allow it. Without it you can still read your chats and change settings.",
                    style = DuskType.rowPreview,
                    color = c.inkSecondary,
                    modifier = Modifier.padding(top = 16.dp),
                )
                Text(
                    "Privacy policy",
                    style = DuskType.rowPreview.copy(textDecoration = TextDecoration.Underline),
                    color = c.inkSecondary,
                    modifier = Modifier.padding(top = 4.dp).clickable(role = Role.Button, onClick = onOpenPrivacy).padding(vertical = 12.dp),
                )
                Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (covered) {
                        PrimaryButton("Done", onBack)
                        QuietButton("Turn off", { haptics.play(Haptic.Selection); prefs.setAiConsent(AiConsent.Declined); onBack() }, Modifier.fillMaxWidth(), danger = true)
                    } else {
                        PrimaryButton("Allow", { haptics.play(Haptic.Success); prefs.setAiConsent(AiConsent.Allowed); onBack() })
                        QuietButton("Not now", { haptics.play(Haptic.Selection); prefs.setAiConsent(AiConsent.Declined); onBack() }, Modifier.fillMaxWidth())
                    }
                }
            }
        }
    }
}
