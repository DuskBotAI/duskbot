package bot.dusk.mobile.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.navigation3.rememberViewModelStoreNavEntryDecorator
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.runtime.rememberSaveableStateHolderNavEntryDecorator
import androidx.navigation3.ui.NavDisplay
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.mobile.ui.chat.ChatScreen
import bot.dusk.mobile.ui.home.HomeScreen
import bot.dusk.mobile.ui.onboarding.OnboardingScreen
import bot.dusk.mobile.ui.settings.SettingsScreen
import bot.dusk.mobile.ui.voice.VoiceScreen
import kotlinx.serialization.Serializable

@Serializable data object Onboarding : NavKey
@Serializable data object Home : NavKey
@Serializable data class Chat(val botId: String, val threadId: String) : NavKey
@Serializable data object Settings : NavKey
@Serializable data class Voice(val botId: String, val threadId: String) : NavKey

@Composable
fun DuskApp(dusk: Dusk) {
    val place by dusk.state.collectAsStateWithLifecycle()
    val backStack = rememberNavBackStack(if (place is PlaceState.NoPlace) Onboarding else Home)

    // a place appearing (paired, debug extras) or disappearing swaps the root
    LaunchedEffect(place is PlaceState.NoPlace) {
        val root: NavKey = if (place is PlaceState.NoPlace) Onboarding else Home
        if (backStack.firstOrNull() != root) { backStack.clear(); backStack.add(root) }
    }

    NavDisplay(
        backStack = backStack,
        onBack = { backStack.removeLastOrNull() },
        entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator(), rememberViewModelStoreNavEntryDecorator()),
        entryProvider = entryProvider {
            entry<Onboarding> { OnboardingScreen(dusk) }
            entry<Home> {
                HomeScreen(
                    dusk = dusk,
                    onOpenChat = { botId, threadId -> backStack.add(Chat(botId, threadId)) },
                    onOpenSettings = { backStack.add(Settings) },
                )
            }
            entry<Chat> { key -> ChatScreen(dusk, key.botId, key.threadId, onBack = { backStack.removeLastOrNull() }, onVoice = { backStack.add(Voice(key.botId, key.threadId)) }) }
            entry<Settings> { SettingsScreen(dusk, onBack = { backStack.removeLastOrNull() }) }
            entry<Voice> { key -> VoiceScreen(key.botId, key.threadId, onBack = { backStack.removeLastOrNull() }) }
        },
    )
}
