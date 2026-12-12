package bot.dusk.mobile.system

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.net.DuskException
import bot.dusk.core.PlaceState
import bot.dusk.core.chat.HomeState
import bot.dusk.mobile.ui.chat.ChatViewModel
import bot.dusk.mobile.ui.sessions
import bot.dusk.mobile.ui.theme.DuskMotion
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

/** Where a [Launch] lands, once the place and its home list are known. */
sealed interface Destination {
    /** [room] when [botId] names a group chat, so it opens as one before the home list has loaded. */
    data class Chat(val botId: String, val threadId: String, val room: Boolean = false) : Destination
    data class Call(val botId: String, val threadId: String) : Destination
}

/** Resolves this launch against the active place: picks the bot, its thread, and queues what the chat should do. */
suspend fun Launch.resolve(dusk: Dusk, context: Context): Destination? {
    if (dusk.state.value is PlaceState.NoPlace) return null
    val session = withTimeoutOrNull(WAIT_MS) { dusk.sessions().filterNotNull().first() } ?: return null
    val home = withTimeoutOrNull(WAIT_MS) { session.home.state.first { it.loaded } } ?: return null
    return when (this) {
        is Launch.Open -> {
            val (id, current, room) = home.pick(botId) ?: return null
            val thread = threadId ?: current
            shared?.text?.let { ComposeHandoff.putDraft(thread, it) }
            if (compose || shared != null) ComposeHandoff.put(thread, ComposeHandoff.Ask(focus = true, shared = shared))
            BotShortcuts.used(context, id)
            Destination.Chat(id, thread, room)
        }
        is Launch.Call -> {
            val (id, current) = home.pick(botId) ?: return null
            Destination.Call(id, threadId ?: current)
        }
        is Launch.NewChat -> {
            val (id, current, room) = home.pick(botId) ?: return null
            val thread = try { session.home.newThread(id).task.threadId } catch (_: DuskException) { current }
            ComposeHandoff.put(thread, ComposeHandoff.Ask(focus = true, shared = null))
            Destination.Chat(id, thread, room)
        }
    }
}

private data class Picked(val id: String, val threadId: String, val room: Boolean = false)

/** [id]'s bot or room with its open thread; no id means the default bot, else the one spoken to last. */
private fun HomeState.pick(id: String?): Picked? {
    if (id != null) {
        bots.firstOrNull { it.id == id }?.let { return Picked(it.id, it.threadId) }
        groups.firstOrNull { it.id == id }?.let { return Picked(it.id, it.threadId, room = true) }
        return null
    }
    val visible = bots.filter { it.hidden != true }
    val chosen = visible.firstOrNull { it.defaultBot != null }
        ?: RecentBots.from(this).firstOrNull()?.let { r -> visible.firstOrNull { it.id == r.id } }
        ?: visible.firstOrNull()
    return chosen?.let { Picked(it.id, it.threadId) }
}

/**
 * Runs once on a chat opened from outside the app: attaches shared files to the composer, then focuses the field and
 * raises the keyboard after the chat has finished arriving.
 */
@Composable
fun ComposeHandoffEffect(dusk: Dusk, botId: String, threadId: String) {
    val ask = remember(threadId) { ComposeHandoff.take(threadId) } ?: return
    val context = LocalContext.current
    val vm = viewModel(key = "chat:$threadId") { ChatViewModel(dusk, botId, threadId, context) }
    val focus = LocalFocusManager.current
    val keyboard = LocalSoftwareKeyboardController.current
    val window = LocalWindowInfo.current
    val view = LocalView.current
    LaunchedEffect(ask) {
        ask.shared?.uris?.takeIf { it.isNotEmpty() }?.let { vm.add(it) }
        if (ask.focus) {
            delay(DuskMotion.slow.toLong() + 120)
            // the keyboard only rises for a focused window, and an app opened from the launcher gets focus a beat late
            withTimeoutOrNull(2_000) { snapshotFlow { window.isWindowFocused }.first { it } }
            // in touch mode only text fields take focus, so the first one is the chat's composer
            if (focus.moveFocus(FocusDirection.Next)) {
                delay(120)
                keyboard?.show()
                ViewCompat.getWindowInsetsController(view)?.show(WindowInsetsCompat.Type.ime())
            }
        }
    }
}

private const val WAIT_MS = 15_000L
