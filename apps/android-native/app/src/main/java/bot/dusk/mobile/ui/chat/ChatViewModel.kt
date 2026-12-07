package bot.dusk.mobile.ui.chat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import bot.dusk.core.Dusk
import bot.dusk.core.chat.LiveReply
import bot.dusk.core.chat.ThreadState
import bot.dusk.core.chat.TurnLive
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/**
 * One chat. [reply] is the streaming text and changes many times a second: read it in the one composable that draws
 * the streaming bubble, never in the list.
 */
class ChatViewModel(private val dusk: Dusk, val botId: String, val threadId: String) : ViewModel() {
    val thread: StateFlow<ThreadState> = dusk.fromSession(ThreadState(threadId)) { it.chats.thread(threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ThreadState(threadId))
    val reply: StateFlow<LiveReply?> = dusk.fromSession<LiveReply?>(null) { it.chats.reply(threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)
    val turn: StateFlow<TurnLive> = dusk.fromSession(TurnLive.UNKNOWN) { it.chats.turn(threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), TurnLive.UNKNOWN)

    init { refresh() }

    fun refresh() = viewModelScope.launch { catching { dusk.session?.chats?.open(botId, threadId) } }
    fun loadOlder() = viewModelScope.launch { catching { dusk.session?.chats?.loadOlder(threadId) } }
    fun send(text: String) = viewModelScope.launch { catching { dusk.session?.chats?.send(botId, threadId, text) } }
    fun retry(sendId: String) = viewModelScope.launch { catching { dusk.session?.chats?.retry(threadId, sendId) } }
    fun stop() = viewModelScope.launch { catching { dusk.session?.chats?.stop(botId, threadId) } }

    // failures already sit in ThreadState.error for the screen; nothing else to do with them here
    private inline fun catching(block: () -> Unit) = try { block() } catch (_: DuskException) {}
}
