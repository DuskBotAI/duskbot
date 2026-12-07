package bot.dusk.mobile.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.data.ModelsState
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import kotlinx.coroutines.flow.Flow

/** Placeholder: shows the place and its AIs so the data path is visible. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(dusk: Dusk, onBack: () -> Unit) {
    val models: Flow<ModelsState> = dusk.fromSession(ModelsState()) { it.models.state }
    val state by models.collectAsStateWithLifecycle(ModelsState())
    // a failed read is kept in ModelsState.error
    LaunchedEffect(Unit) { try { dusk.session?.models?.refresh() } catch (_: DuskException) {} }
    Scaffold(topBar = { TopAppBar(title = { Text("Settings") }, navigationIcon = { TextButton(onClick = onBack) { Text("Back") } }) }) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(dusk.places.active?.label.orEmpty())
            state.instances.forEach { Text("${it.displayName ?: it.instanceId}: ${if (it.available) "Connected" else "Disconnected"}") }
        }
    }
}
