package bot.dusk.mobile.system.call

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import bot.dusk.mobile.system.RecentBots

/**
 * While a call screen with [botId] is up, the call runs as a foreground service with its ongoing notification;
 * the notification's Hang up runs [onHangUp]. Starts once the microphone is allowed (the screen asks first).
 */
@Composable
fun OngoingCallEffect(botId: String, onHangUp: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val hangUp = rememberUpdatedState(onHangUp)
    val since = remember(botId) { System.currentTimeMillis() }
    LaunchedEffect(botId) {
        // RESUMED again after the permission dialog closes; starting twice only refreshes the notification
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            val bot = RecentBots.read(context).firstOrNull { it.id == botId }
            CallService.start(context, botId, bot?.name ?: "Your bot", bot?.color, since)
        }
    }
    LaunchedEffect(Unit) { OngoingCall.hangUps.collect { hangUp.value() } }
    DisposableEffect(botId) { onDispose { CallService.stop(context) } }
}
