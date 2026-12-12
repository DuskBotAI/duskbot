package bot.dusk.mobile.system

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.hideThen
import bot.dusk.mobile.ui.sheets.rememberDuskSheetState

/** The same launch, answered yes: it no longer needs asking. */
fun Launch.confirmed(): Launch = when (this) {
    is Launch.Call -> copy(confirm = false)
    is Launch.NewChat -> copy(confirm = false)
    is Launch.Open -> this
}

/** The name the question uses: the bot asked for, else the one a bare link lands on, else "your bot". */
fun askedBotName(dusk: Dusk, launch: Launch): String {
    val home = (dusk.state.value as? PlaceState.Ready)?.session?.home?.state?.value
    val id = when (launch) {
        is Launch.Call -> launch.botId
        is Launch.NewChat -> launch.botId
        is Launch.Open -> launch.botId
    }
    val bots = home?.bots.orEmpty()
    val named = id?.let { want -> bots.firstOrNull { it.id == want }?.name ?: home?.groups?.firstOrNull { it.id == want }?.name }
        ?: bots.firstOrNull { it.defaultBot != null }?.name
    return named?.trim()?.ifEmpty { null } ?: "your bot"
}

/**
 * "Call Nova?" / "Start a new chat with Nova?" for a call or a new chat another app or a web page asked for: the
 * microphone and the place only start after a yes. Closing the sheet counts as no.
 */
@Composable
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
fun LaunchAskSheet(launch: Launch, botName: String, onAnswer: (Boolean) -> Unit) {
    val state = rememberDuskSheetState()
    val scope = rememberCoroutineScope()
    var answered by remember { mutableStateOf(false) }
    fun answer(yes: Boolean) {
        if (answered) return
        answered = true
        state.hideThen(scope) { onAnswer(yes) }
    }
    val call = launch is Launch.Call
    DuskSheet(
        onDismiss = { if (!answered) { answered = true; onAnswer(false) } },
        state = state,
        title = if (call) "Call $botName?" else "Start a new chat with $botName?",
    ) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp).padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            PrimaryButton(if (call) "Call" else "Start chat", { answer(true) })
            QuietButton("Not now", { answer(false) }, Modifier.fillMaxWidth())
        }
    }
}
