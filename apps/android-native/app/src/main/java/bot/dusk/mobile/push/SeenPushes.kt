package bot.dusk.mobile.push

import android.content.Context
import bot.dusk.core.Dusk
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.sessions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch

/**
 * Takes away notifications the person already saw on another device, each time the app comes to the front and while it
 * is there. A `read` push does the same while the app is closed; this covers one that never came.
 */
object SeenPushes {
    private val inFront = MutableStateFlow(false)

    fun foreground(front: Boolean) { inFront.value = front }

    @OptIn(ExperimentalCoroutinesApi::class)
    fun start(context: Context, dusk: Dusk, scope: CoroutineScope) = scope.launch {
        combine(dusk.sessions(), inFront) { session, front -> session.takeIf { front } }.collectLatest { session ->
            if (session == null) return@collectLatest
            if (ChatNotifications.shown(context).isNotEmpty()) try { session.inbox.load() } catch (_: DuskException) {}
            session.inbox.entries.filterNotNull().collect { entries ->
                val shown = ChatNotifications.shown(context)
                if (shown.isEmpty()) return@collect
                val read = entries.filter { it.read }.mapTo(HashSet()) { it.id }
                shown.forEach { (threadId, id) -> if (id in read) ChatNotifications.cancel(context, threadId) }
            }
        }
    }
}
