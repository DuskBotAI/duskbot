package bot.dusk.mobile.ui.voice

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

/** Placeholder for take-turns voice (protocol 2.14); not wired yet. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VoiceScreen(botId: String, threadId: String, onBack: () -> Unit) {
    Scaffold(topBar = { TopAppBar(title = { Text("Voice") }, navigationIcon = { TextButton(onClick = onBack) { Text("Back") } }) }) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) { Text("Voice for $botId / $threadId") }
    }
}
