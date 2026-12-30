package bot.dusk.core.chat

import bot.dusk.core.model.RuntimeEvent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

/** The reply a thread's engine is streaming right now (src/state/live-reply.ts). */
data class LiveReply(
    val text: String,
    val startedAt: Long,
    /** Stop was pressed: the text stays as it was, nothing more streams in. */
    val cut: Boolean = false,
)

/**
 * Streaming text, kept apart from the transcript so a delta touches only the one bubble that reads it. Deltas are
 * buffered and published at most once per [frameMs]; the landed bot message replaces the bubble.
 */
class LiveReplies(
    private val scope: CoroutineScope,
    private val frameMs: Long = 16,
    private val orphanMs: Long = 1_500,
    private val clock: () -> Long = System::currentTimeMillis,
) {
    private inner class Holder {
        val flow = MutableStateFlow<LiveReply?>(null)
        val buffer = StringBuilder()
        var startedAt = 0L
        var cut = false
        var publish: Job? = null
        var orphan: Job? = null

        fun schedule() {
            if (publish?.isActive == true) return
            publish = scope.launch {
                delay(frameMs)
                synchronized(this@Holder) { flow.value = LiveReply(buffer.toString(), startedAt, cut) }
            }
        }

        fun clear() {
            publish?.cancel(); orphan?.cancel()
            buffer.setLength(0); cut = false
            flow.value = null
        }
    }

    private val holders = ConcurrentHashMap<String, Holder>()
    private val streamed = java.util.Collections.newSetFromMap(object : LinkedHashMap<String, Boolean>() {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Boolean>?) = size > 200
    })

    private fun holder(threadId: String) = holders.getOrPut(threadId) { Holder() }

    fun reply(threadId: String): StateFlow<LiveReply?> = holder(threadId).flow.asStateFlow()

    fun onEvent(event: RuntimeEvent) {
        val h = holder(event.threadId)
        synchronized(h) {
            when (event.type) {
                "content.delta" -> {
                    if (event.streamKind != "assistant_text" || event.delta.isNullOrEmpty() || h.cut) return
                    h.orphan?.cancel()
                    if (h.buffer.isEmpty()) h.startedAt = clock()
                    h.buffer.append(event.delta)
                    h.schedule()
                }
                "turn.started" -> h.clear()
                "turn.completed", "cap.exhausted", "session.exited" -> {
                    if (h.buffer.isEmpty() && h.flow.value == null) return
                    h.orphan?.cancel()
                    h.orphan = scope.launch { delay(orphanMs); synchronized(h) { h.clear() } }
                }
            }
        }
    }

    /** Stop was pressed: what streamed so far stays, later words of that turn never join it. */
    fun cut(threadId: String) {
        val h = holder(threadId)
        synchronized(h) {
            if (h.cut) return
            h.publish?.cancel()
            h.cut = true
            if (h.buffer.isEmpty()) h.startedAt = clock()
            h.flow.value = LiveReply(h.buffer.toString(), h.startedAt, cut = true)
        }
    }

    /** A bot's words landed in the thread: they take the streaming bubble's place. */
    fun landed(threadId: String, messageId: String) {
        val h = holders[threadId] ?: return
        synchronized(h) {
            if (h.buffer.isNotEmpty()) streamed.add(messageId)
            if (h.cut) return
            h.clear()
        }
    }

    /** The message replaced a reply already on screen, so it should arrive without an entrance. */
    fun replacedLiveReply(messageId: String): Boolean = messageId in streamed

    /** The stream restarted without the frames it missed: no streaming text stands. */
    fun forgetAll() = holders.values.forEach { synchronized(it) { it.clear() } }
}
