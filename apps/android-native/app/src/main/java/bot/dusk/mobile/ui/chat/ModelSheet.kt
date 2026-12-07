package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import bot.dusk.core.data.ModelsState
import bot.dusk.core.model.Instance
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch

/** The model a chat answers with, as a person reads it: the option's label, else its id. */
fun ModelsState.labelOf(selection: ModelSelection?): String? {
    selection ?: return instances.firstOrNull { it.available }?.let { i -> i.models.options.firstOrNull { it.id == i.models.default }?.label ?: i.models.default }
    val instance = instances.firstOrNull { it.instanceId == selection.instanceId }
    return instance?.models?.options?.firstOrNull { it.id == selection.model }?.label ?: selection.model
}

/**
 * "Choose model": every AI the place has with its models; the chat's current one carries a check. Picking one sets this
 * chat's model and closes; while the bot works the change applies from its next turn.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun ModelSheet(state: ModelsState, current: ModelSelection?, onRetry: () -> Unit, onPick: suspend (ModelSelection) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val scope = rememberCoroutineScope()
    var saving by remember { mutableStateOf<String?>(null) }
    var failed by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { onRetry() }
    // an AI that is not connected where the bots run has nothing to pick from here
    val ready = state.instances.filter { it.available }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheet,
        shape = DuskShapes.sheet,
        containerColor = c.sheetPage,
        scrimColor = c.scrim.copy(alpha = 0.30f),
        dragHandle = { BottomSheetDefaults.DragHandle(color = c.ink.copy(alpha = 0.14f), width = 36.dp, height = 5.dp) },
    ) {
        Text("Choose model", Modifier.fillMaxWidth().padding(bottom = 16.dp), style = DuskType.sheetTitle, color = c.ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        Column(Modifier.verticalScroll(rememberScrollState())) {
            when {
                ready.isEmpty() && state.instances.isEmpty() && (state.loading || state.error == null) -> Box(Modifier.fillMaxWidth().height(120.dp), contentAlignment = Alignment.Center) {
                    LoadingIndicator(Modifier.size(40.dp), color = c.ink)
                }
                ready.isEmpty() && state.error != null -> Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Models didn't load", style = DuskType.emptyTitle, color = c.ink)
                    Text("Your computer didn't answer this time.", style = DuskType.emptyBody, color = c.inkSecondary)
                    TextButton(onClick = onRetry) { Text("Try again", style = DuskType.quietButton, color = c.ink) }
                }
                ready.isEmpty() -> Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("No AI is connected", style = DuskType.emptyTitle, color = c.ink)
                    Text("Sign in to an AI in dusk bot on your computer, then pick its model here.", style = DuskType.emptyBody, color = c.inkSecondary, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                }
                else -> ready.forEach { instance ->
                    InstanceGroup(instance, current, saving) { option ->
                        if (saving != null) return@InstanceGroup
                        val pick = ModelSelection(instance.instanceId, option)
                        if (pick.instanceId == current?.instanceId && pick.model == current.model) { onDismiss(); return@InstanceGroup }
                        haptics.play(Haptic.Selection)
                        saving = option
                        failed = false
                        scope.launch {
                            try {
                                onPick(pick)
                                sheet.hide()
                                onDismiss()
                            } catch (_: DuskException) {
                                haptics.play(Haptic.Error)
                                failed = true
                            }
                            saving = null
                        }
                    }
                }
            }
            if (failed) {
                Text(
                    "Couldn't change the model. Check your connection and try again.",
                    Modifier.padding(horizontal = 24.dp, vertical = 8.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                    style = DuskType.detail, color = c.danger,
                )
            }
            Spacer(Modifier.height(24.dp))
            Spacer(Modifier.windowInsetsBottomHeight(WindowInsets.navigationBars))
        }
    }
}

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun InstanceGroup(instance: Instance, current: ModelSelection?, saving: String?, onPick: (String) -> Unit) {
    val c = DuskTheme.colors
    val options = instance.models.options.map { it.id to (it.label ?: it.id) }.ifEmpty { listOfNotNull(instance.models.default?.let { it to it }) }
    val currentModel = when {
        current == null -> instance.models.default.takeIf { instance.available }
        current.instanceId == instance.instanceId -> current.model
        else -> null
    }
    Text(
        instance.displayName ?: instance.driverKind ?: instance.instanceId,
        Modifier.padding(start = 32.dp, end = 32.dp, top = 8.dp, bottom = 8.dp),
        style = DuskType.detail, color = c.inkSecondary,
    )
    Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 12.dp).clip(DuskShapes.groupedCard).background(c.menu)) {
        options.forEachIndexed { i, (id, label) ->
            if (i > 0) HorizontalDivider(Modifier.padding(start = 16.dp), thickness = 0.5.dp, color = c.edge)
            val here = id == currentModel
            Row(
                Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow)
                    .clickable(role = Role.Button) { onPick(id) }
                    .semantics { selected = here }
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(label, Modifier.weight(1f), style = DuskType.rowPreview.copy(fontSize = DuskType.body.fontSize, fontWeight = DuskType.chatTitle.fontWeight), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                when {
                    saving == id -> LoadingIndicator(Modifier.size(24.dp), color = c.ink)
                    here -> Icon(painterResource(R.drawable.home_check), "Current model", Modifier.size(20.dp), tint = c.accent)
                }
            }
        }
    }
}
