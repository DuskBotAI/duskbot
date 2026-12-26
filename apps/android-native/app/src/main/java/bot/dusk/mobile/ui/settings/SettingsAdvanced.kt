package bot.dusk.mobile.ui.settings

import android.util.Log
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.AdvancedGroup
import bot.dusk.core.data.AdvancedSwitches
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject

/**
 * Settings > Advanced: the top switch that turns on the usual set, then each piece on its own. They are the person's
 * settings, so they follow them to every place. A switch flips at once and goes back if the place refuses it.
 */
@Composable
internal fun AdvancedPane(session: PlaceSession?, onBack: () -> Unit) {
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val state by (session?.settings?.state ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    var pending by remember(session) { mutableStateOf<JsonObject?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var reading by remember { mutableStateOf(false) }
    val saved = AdvancedSwitches.features(state?.config)
    val features = pending?.let { AdvancedSwitches.applied(saved, it) } ?: saved
    val ready = state?.config != null

    fun save(patch: JsonObject) {
        val settings = session?.settings ?: return
        if (pending != null) return
        error = null
        pending = patch
        scope.launch {
            try {
                val answer = settings.patchConfig(AdvancedSwitches.body(patch))
                if (!AdvancedSwitches.kept(patch, answer)) error = "This place runs an older dusk bot that can't keep this yet. It will once it updates."
            } catch (e: DuskException) {
                Log.w(TAG, "advanced: ${e.javaClass.simpleName} ${e.detail}")
                haptics.play(Haptic.Error)
                error = if (ownerOnly(e)) OWNER_ONLY else "Could not save this setting."
            }
            pending = null
        }
    }

    fun readAgain() {
        val settings = session?.settings ?: return
        if (reading) return
        haptics.play(Haptic.Selection)
        reading = true
        scope.launch {
            try {
                settings.refresh()
            } catch (e: DuskException) {
                Log.w(TAG, "advanced read: ${e.javaClass.simpleName} ${e.detail}")
                haptics.play(Haptic.Error)
            }
            reading = false
        }
    }

    // the list could not read the settings: say so instead of a skeleton that never fills
    val unread = state?.config == null && (session == null || state?.error != null)

    SettingsPage("Advanced", onBack) {
        if (unread) {
            item(key = "error") {
                val owner = state?.error?.let(::ownerOnly) == true
                SettingsSection {
                    NoticeRow(
                        title = "Advanced didn't load",
                        body = if (owner) OWNER_ONLY else "Your computer didn't answer in time. Check it's online, then try again.",
                        action = if (owner || session == null) null else "Try again",
                        onAction = { readAgain() },
                        busy = reading,
                    )
                }
            }
            return@SettingsPage
        }
        item(key = "master") {
            val failure = error
            SettingsSection(hint = if (failure != null) ({ SectionHint(failure, danger = true) }) else null) {
                if (!ready) SkeletonRow(0.5f, dot = false)
                else SwitchRow(
                    "Advanced mode",
                    AdvancedSwitches.master(features),
                    { on -> save(AdvancedSwitches.masterPatch(on)) },
                    icon = R.drawable.settings_ic_tune,
                    detail = "Turns on everything below at once. Each one can still be changed on its own.",
                    enabled = pending == null,
                )
            }
        }
        if (ready) AdvancedGroup.entries.forEach { group ->
            item(key = group.name) {
                SettingsSection(Modifier.padding(top = 28.dp), title = GROUPS.getValue(group)) {
                    AdvancedSwitches.FEATURES.filter { it.group == group }.forEach { f ->
                        val (title, hint) = ROWS.getValue(f.key)
                        SwitchRow(
                            title,
                            AdvancedSwitches.on(features, f.key),
                            { save(AdvancedSwitches.togglePatch(features, f.key)) },
                            detail = f.needs?.let { "$hint Needs ${ROWS.getValue(it).first}, so turning this on turns it on too." } ?: hint,
                            enabled = pending == null,
                        )
                    }
                }
            }
        }
    }
}

private val GROUPS = mapOf(AdvancedGroup.See to "What you see", AdvancedGroup.Controls to "Controls", AdvancedGroup.Developer to "Developer")

private val ROWS = mapOf(
    "advancedSteps" to ("Every step" to "Each command, file change and search, with its output and time."),
    "advancedContext" to ("Context size" to "How many tokens a working bot is holding."),
    "advancedCompactions" to ("Context summaries" to "A row each time a chat is summarized to make room."),
    "advancedModelName" to ("Model on replies" to "The model that wrote each reply."),
    "advancedTurnUsage" to ("Tokens and cost" to "What each turn used, where the AI reports it."),
    "advancedTurnTiming" to ("Turn timing" to "How long until the first words, and the whole turn."),
    "advancedStopStep" to ("Stop one step" to "Stop a running step without stopping the bot."),
    "advancedStopInComposer" to ("Stop while working" to "Stop takes the call button's place while a bot works."),
    "advancedTrace" to ("View trace" to "A link to the full trace on each finished turn."),
    "acpPlanLines" to ("Agent plans as steps" to "An agent that plans its work shows the plan as a step."),
)

private const val TAG = "Dusk"
