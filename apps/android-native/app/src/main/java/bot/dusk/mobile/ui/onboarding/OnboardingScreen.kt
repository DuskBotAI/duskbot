package bot.dusk.mobile.ui.onboarding

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import bot.dusk.core.Dusk
import bot.dusk.core.pairing.PairException
import kotlinx.coroutines.launch

/** Placeholder: the real first run is Get started, Sign in, Connect (owner-locked order). */
@Composable
fun OnboardingScreen(dusk: Dusk) {
    var code by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text("Connect your dusk bot", style = MaterialTheme.typography.headlineSmall)
        OutlinedTextField(code, { code = it }, Modifier.fillMaxWidth(), label = { Text("Pairing link or code") }, singleLine = true)
        Button(
            enabled = !busy && code.isNotBlank(),
            onClick = {
                busy = true; failed = null
                scope.launch {
                    runCatching { dusk.pair(code) }.onFailure { failed = (it as? PairException)?.failure?.name ?: "Couldn't connect" }
                    busy = false
                }
            },
        ) { Text("Connect") }
        failed?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}
