package bot.dusk.mobile.ui.home

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.HomeEntry

/** Placeholder list of chats grouped by folder; the design pass replaces it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(dusk: Dusk, onOpenChat: (botId: String, threadId: String) -> Unit, onOpenSettings: () -> Unit) {
    val vm = viewModel { HomeViewModel(dusk) }
    val place by vm.place.collectAsStateWithLifecycle()
    val home by vm.home.collectAsStateWithLifecycle()
    Scaffold(topBar = {
        TopAppBar(
            title = { Text(placeLabel(place)) },
            actions = { TextButton(onClick = onOpenSettings) { Text("Settings") } },
        )
    }) { padding ->
        when (val p = place) {
            is PlaceState.Ready, is PlaceState.Asleep -> LazyColumn(Modifier.fillMaxSize(), contentPadding = padding) {
                home.folders.forEach { folder ->
                    item(key = "folder:${folder.name}") {
                        Text(folder.name, Modifier.padding(start = 16.dp, top = 16.dp, bottom = 4.dp), style = MaterialTheme.typography.labelLarge)
                    }
                    items(folder.entries, key = { it.id }) { Row(it, onOpenChat) }
                }
                items(home.loose, key = { it.id }) { Row(it, onOpenChat) }
            }
            else -> Column(Modifier.fillMaxSize().padding(padding).padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(statusLine(p))
                if (p is PlaceState.Unreachable || p is PlaceState.Refused) TextButton(onClick = { vm.retryConnect() }) { Text("Try again") }
            }
        }
    }
}

@Composable
private fun Row(entry: HomeEntry, onOpenChat: (String, String) -> Unit) {
    Column(Modifier.fillMaxWidth().clickable { onOpenChat(entry.id, entry.threadId) }.padding(horizontal = 16.dp, vertical = 12.dp)) {
        Text(entry.name + if (entry.unread) "  •" else "", style = MaterialTheme.typography.titleMedium)
        entry.last?.let { m -> Text(ChatRows.botTextForDisplay(m.text), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium) }
    }
}

private fun placeLabel(p: PlaceState) = when (p) {
    is PlaceState.Ready -> p.record.label
    is PlaceState.Asleep -> p.record.label
    is PlaceState.Connecting -> p.record.label
    else -> "dusk bot"
}

private fun statusLine(p: PlaceState) = when (p) {
    is PlaceState.Connecting -> "Connecting…"
    is PlaceState.Refused -> "This phone needs to be paired again."
    is PlaceState.Unreachable -> "Can't reach your dusk bot right now."
    is PlaceState.Gone -> "This dusk cloud was deleted."
    else -> ""
}
