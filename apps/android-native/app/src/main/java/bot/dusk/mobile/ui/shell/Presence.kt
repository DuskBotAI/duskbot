package bot.dusk.mobile.ui.shell

import bot.dusk.core.Dusk
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.sessions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.collectLatest

/**
 * Tells the place whether this phone is in front and which chat it shows (protocol 2.11), so the place holds the push
 * for a chat the person is already reading. Sent at once on every change and every 25 s while in front.
 */
object Presence {
    private val inFront = MutableStateFlow(false)
    private val open = MutableStateFlow<List<String>>(emptyList())

    fun foreground(front: Boolean) { inFront.value = front }

    /** A chat on screen; call [left] with the same id when it goes. */
    fun showing(threadId: String) = open.update { it + threadId }

    fun left(threadId: String) = open.update { list -> list.toMutableList().also { it.remove(threadId) } }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun start(dusk: Dusk, scope: CoroutineScope) = scope.launch {
        combine(dusk.sessions(), inFront, open) { s, front, threads -> Triple(s, front, threads.lastOrNull()) }.collectLatest { (session, front, thread) ->
            session ?: return@collectLatest
            while (true) {
                try { session.push.presence(away = !front, threadId = thread.takeIf { front }) } catch (_: DuskException) {}
                if (!front) break
                delay(25_000)
            }
        }
    }
}
