package bot.dusk.mobile.ui.settings

import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.VisibilityThreshold
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.Routine
import bot.dusk.core.data.RoutineRun
import bot.dusk.core.data.RoutineWords
import bot.dusk.core.data.RoutinesRepository
import bot.dusk.core.data.RoutinesSnapshot
import bot.dusk.core.data.scheduleWords
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.profile.HouseSwitch
import bot.dusk.mobile.ui.profile.QuietRow
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

/**
 * Every routine on the place, grouped under the bot that runs it: when it runs, how its last run went, and a switch
 * that pauses it. A row opens its page, where it runs now, opens its results or is deleted.
 */
@Composable
internal fun RoutinesPane(session: PlaceSession?, onBack: () -> Unit, onOpenChat: ((ownerId: String, threadId: String) -> Unit)? = null) {
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val repo = remember(session) { session?.api?.let(::RoutinesRepository) }
    val home by (session?.home?.state ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    var data by remember(session) { mutableStateOf<RoutinesSnapshot?>(null) }
    var failed by remember(session) { mutableStateOf(false) }
    var loading by remember(session) { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var line by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(emptySet<String>()) }
    var open by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(repo, attempt) {
        if (repo == null) { failed = true; return@LaunchedEffect }
        loading = true
        failed = try {
            data = repo.load()
            false
        } catch (e: DuskException) {
            Log.w(TAG, "routines: ${e.javaClass.simpleName} ${e.detail}")
            haptics.play(Haptic.Error)
            true
        }
        loading = false
    }
    val bots = home?.bots.orEmpty()

    fun replace(routine: Routine) { data = data?.let { d -> d.copy(routines = d.routines.map { if (it.id == routine.id) routine else it }) } }

    fun work(id: String, failure: String, then: (ok: Boolean) -> Unit = {}, block: suspend () -> Unit) {
        if (id in busy) return
        busy = busy + id
        line = null
        scope.launch {
            val ok = try {
                block()
                true
            } catch (e: DuskException) {
                Log.w(TAG, "routine: ${e.javaClass.simpleName} ${e.detail}")
                haptics.play(Haptic.Error)
                line = failure
                false
            }
            busy = busy - id
            then(ok)
        }
    }

    fun toggle(routine: Routine, on: Boolean) {
        val r = repo ?: return
        replace(routine.copy(enabled = on))
        work(routine.id, "Could not change this routine. Try again.") {
            try { replace(r.setEnabled(routine.id, on)) } catch (e: DuskException) { replace(routine); throw e }
        }
    }

    PaneStack(open, onClose = { open = null; line = null }, root = {
        SettingsPage("Routines", onBack) {
            line?.let { text -> item(key = "line") { PaneLine(text) } }
            val snapshot = data
            when {
                snapshot == null && failed -> item(key = "error") {
                    SettingsSection {
                        NoticeRow(
                            title = "Couldn't load routines",
                            body = "Your computer didn't answer in time. Check it's online, then try again.",
                            action = "Try again",
                            onAction = { haptics.play(Haptic.Selection); attempt++ },
                            busy = loading,
                        )
                    }
                }
                snapshot == null -> item(key = "loading") { SettingsSection { repeat(3) { SkeletonRow(listOf(0.55f, 0.4f, 0.5f)[it], dot = false) } } }
                snapshot.routines.isEmpty() -> item(key = "empty") {
                    SettingsSection { QuietRow("No routines yet. Ask a bot to do something on a schedule, like “every morning, summarise my inbox”.") }
                }
                else -> RoutineWords.byBot(snapshot.routines, bots.map { it.id to it.name }).forEachIndexed { i, (name, routines) ->
                    item(key = "group:$i") {
                        SettingsSection(Modifier.padding(top = if (i == 0) 0.dp else 24.dp), title = name) {
                            routines.forEach { r ->
                                RoutineRow(r, snapshot.runs, busy = r.id in busy, onToggle = { on -> haptics.play(Haptic.Selection); toggle(r, on) }) { line = null; open = r.id }
                            }
                        }
                    }
                }
            }
        }
    }) { id ->
        val allRuns = data?.runs.orEmpty()
        val routine = data?.routines?.firstOrNull { it.id == id }
        val runs = routine?.let { RoutineWords.runsOf(it, allRuns) }.orEmpty()
        val bot = bots.firstOrNull { it.id == routine?.botId }
        RoutinePage(
            routine = routine,
            runs = runs,
            busy = id in busy,
            line = line,
            onBack = { open = null; line = null },
            onToggle = { on -> routine?.let { toggle(it, on) } },
            onRun = { onDone ->
                repo?.let { r ->
                    work(id, "Could not start this routine. Try again.", then = onDone) {
                        val run = r.run(id)
                        data = data?.let { d -> d.copy(runs = listOf(run) + d.runs.filterNot { it.id == run.id }) }
                    }
                }
            },
            onOpenResults = if (onOpenChat != null && routine != null) {
                val thread = routine.resultsThreadId ?: runs.firstNotNullOfOrNull { it.resultsThreadId ?: it.threadId } ?: bot?.threadId
                thread?.let { t -> { onOpenChat(routine.groupId ?: routine.botId, t) } }
            } else null,
            onDelete = { onDone ->
                val r = repo
                if (r == null) onDone("Could not delete this routine. Try again.") else scope.launch {
                    val failure = try {
                        r.delete(id)
                        data = data?.let { d -> d.copy(routines = d.routines.filterNot { it.id == id }) }
                        open = null
                        null
                    } catch (e: DuskException) {
                        Log.w(TAG, "routine delete: ${e.javaClass.simpleName} ${e.detail}")
                        haptics.play(Haptic.Error)
                        "Could not delete this routine. Try again."
                    }
                    onDone(failure)
                }
            },
        )
    }
}

/** A routine: its name, when it runs and how it last went, a switch that pauses it, and the row opening its page. */
@Composable
private fun RoutineRow(routine: Routine, runs: List<RoutineRun>, busy: Boolean, onToggle: (Boolean) -> Unit, onOpen: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).segment(source, rowColor(routine.name))
            .clickable(source, ripple(color = c.ink), role = Role.Button, onClick = onOpen)
            .padding(start = 16.dp, end = 12.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(routine.name, style = RowLabel, color = c.ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(routine.scheduleWords(), style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 2.dp))
            Text(RoutineWords.lastRun(routine, runs) ?: RoutineWords.next(routine), style = DuskType.detail, color = c.inkSecondary)
        }
        HouseSwitch(routine.enabled, onToggle, Modifier.semantics { contentDescription = "Run ${routine.name} on its schedule" }, enabled = !busy)
    }
}

@Composable
private fun RoutinePage(
    routine: Routine?,
    runs: List<RoutineRun>,
    busy: Boolean,
    line: String?,
    onBack: () -> Unit,
    onToggle: (Boolean) -> Unit,
    onRun: (onDone: (ok: Boolean) -> Unit) -> Unit,
    onOpenResults: (() -> Unit)?,
    onDelete: (onDone: (failure: String?) -> Unit) -> Unit,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    var queued by remember { mutableStateOf(false) }
    var starting by remember { mutableStateOf(false) }
    var asking by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    SettingsPage(routine?.name ?: "Routine", onBack) {
        line?.let { text -> item(key = "line") { PaneLine(text) } }
        if (routine == null) {
            item(key = "gone") { SettingsSection { QuietRow("This routine is no longer here.") } }
            return@SettingsPage
        }
        item(key = "when") {
            SettingsSection(title = "When", hint = { SectionHint(RoutineWords.next(routine)) }) {
                SwitchRow("On schedule", routine.enabled, onToggle, detail = routine.scheduleWords(), enabled = !busy)
            }
        }
        if (routine.prompt.isNotBlank()) item(key = "what") {
            SettingsSection(Modifier.padding(top = 24.dp), title = "What it does") {
                val source = remember { MutableInteractionSource() }
                Box(Modifier.fillMaxWidth().segment(source, c.menu).padding(16.dp)) { Text(routine.prompt, style = DuskType.rowPreview, color = c.ink) }
            }
        }
        item(key = "actions") {
            SettingsSection(
                Modifier.padding(top = 24.dp),
                hint = if (queued) ({ SectionHint("Run queued. Check the runs below for progress.") }) else null,
            ) {
                SettingsRow(if (starting) "Starting…" else "Run now", chevron = false, onClick = {
                    if (!starting && !busy) { haptics.play(Haptic.Light); queued = false; starting = true; onRun { ok -> starting = false; queued = ok } }
                })
                if (onOpenResults != null) SettingsRow("Open results", onClick = onOpenResults)
                SettingsRow("Delete", danger = true, chevron = false, onClick = { failure = null; asking = true })
            }
        }
        item(key = "runs") {
            SettingsSection(Modifier.padding(top = 24.dp), title = "Last runs") {
                if (runs.isEmpty()) QuietRow("No runs yet")
                else runs.forEach { run -> SettingsRow(RoutineWords.runLabel(run), value = RoutineWords.dateTime(run.at)) }
            }
        }
    }
    if (asking && routine != null) {
        SettingsAlert(
            title = "Delete “${routine.name}”?",
            body = "It stops running and its schedule goes. This can't be undone.",
            action = "Delete",
            busy = deleting,
            failure = failure,
            onAction = {
                deleting = true
                onDelete { why -> deleting = false; failure = why; if (why == null) asking = false }
            },
            onDismiss = { asking = false },
        )
    }
}

/** One plain sentence over a pane's list when an action failed. */
@Composable
internal fun PaneLine(text: String) {
    Text(
        text, style = DuskType.detail, color = DuskTheme.colors.danger,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 32.dp).padding(bottom = 12.dp).semantics { liveRegion = LiveRegionMode.Assertive },
    )
}

/**
 * A pane with one page inside it: [root], and the page of [open] pushed over it on the system spring, as Settings pushes
 * its own panes. Back closes the page first.
 */
@Composable
internal fun PaneStack(open: String?, onClose: () -> Unit, root: @Composable () -> Unit, page: @Composable (String) -> Unit) {
    val reduce = rememberReduceMotion()
    BackHandler(open != null, onClose)
    val move = DuskMotion.system(IntOffset.VisibilityThreshold)
    AnimatedContent(
        open,
        modifier = Modifier.fillMaxSize(),
        transitionSpec = {
            when {
                reduce -> fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))
                targetState != null -> slideInHorizontally(move) { it } togetherWith slideOutHorizontally(move) { -it * 3 / 10 }
                else -> (slideInHorizontally(move) { -it * 3 / 10 } togetherWith slideOutHorizontally(move) { it }).apply { targetContentZIndex = -1f }
            }
        },
        label = "pane",
    ) { key -> if (key == null) root() else page(key) }
}

private const val TAG = "Dusk"
