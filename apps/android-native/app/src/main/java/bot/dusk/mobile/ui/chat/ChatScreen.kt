package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.model.WireMessage

/** Placeholder transcript and composer; the design pass replaces both. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatScreen(dusk: Dusk, botId: String, threadId: String, onBack: () -> Unit, onVoice: () -> Unit) {
    val vm = viewModel(key = "chat:$threadId") { ChatViewModel(dusk, botId, threadId) }
    val thread by vm.thread.collectAsStateWithLifecycle()
    val turn by vm.turn.collectAsStateWithLifecycle()
    var draft by remember { mutableStateOf("") }
    val working = turn.turnId != null && !turn.ended
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(turn.label ?: turn.status?.activity?.let { "Working: $it" } ?: "Chat") },
                navigationIcon = { TextButton(onClick = onBack) { Text("Back") } },
                actions = { TextButton(onClick = onVoice) { Text("Voice") } },
            )
        },
        contentWindowInsets = WindowInsets(0),
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            LazyColumn(Modifier.weight(1f).fillMaxWidth().testTag("transcript"), reverseLayout = true, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item(key = "live") { StreamingBubble(vm) }
                items(thread.rows.asReversed(), key = { it.id }, contentType = { it.role }) { m ->
                    Bubble(m, thread.sends[m.sendId], onRetry = { m.sendId?.let(vm::retry) })
                }
                if (thread.hasMore) item(key = "older") { TextButton(onClick = { vm.loadOlder() }) { Text("Load earlier") } }
            }
            Row(
                Modifier.fillMaxWidth()
                    .windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars).only(WindowInsetsSides.Bottom))
                    .padding(8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(draft, { draft = it }, Modifier.weight(1f).testTag("composer"), placeholder = { Text("Message") }, maxLines = 6)
                if (working && draft.isBlank()) Button(onClick = { vm.stop() }) { Text("Stop") }
                else Button(enabled = draft.isNotBlank(), onClick = { vm.send(draft.trim()); draft = "" }, modifier = Modifier.testTag("send")) { Text("Send") }
            }
        }
    }
}

/** The only composable that reads the streaming text. */
@Composable
private fun StreamingBubble(vm: ChatViewModel) {
    val reply by vm.reply.collectAsStateWithLifecycle()
    val text = reply?.text?.takeIf { it.isNotEmpty() } ?: return
    Text(text, Modifier.fillMaxWidth().padding(horizontal = 16.dp).testTag("streaming"), style = MaterialTheme.typography.bodyLarge)
}

@Composable
private fun Bubble(m: WireMessage, status: SendStatus?, onRetry: () -> Unit) {
    val mine = m.role == "user"
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
        Text(
            if (mine) m.text.orEmpty() else ChatRows.botTextForDisplay(m.text).ifEmpty { m.card?.title.orEmpty() },
            style = MaterialTheme.typography.bodyLarge,
            color = if (mine) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
        )
        when (status) {
            SendStatus.Sending -> Text("Sending", style = MaterialTheme.typography.labelSmall)
            SendStatus.Failed -> TextButton(onClick = onRetry) { Text("Not sent. Try again") }
            null -> Unit
        }
    }
}
