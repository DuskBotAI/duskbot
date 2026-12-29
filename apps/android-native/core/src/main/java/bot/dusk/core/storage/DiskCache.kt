package bot.dusk.core.storage

import bot.dusk.core.chat.ChatRows
import bot.dusk.core.model.HistoryPage
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/**
 * The last home list and the newest rows of recently opened threads of one place, kept in the app's cache directory,
 * so a cold open shows the chats and their transcripts at once while the place answers. Reads are small and run on the
 * caller's thread (never the main one); writes wait a beat, coalesce, and land atomically on [io]. The system may clear
 * caches at any time, which only costs a wait.
 */
class DiskCache(private val root: File, private val io: CoroutineScope) {
    @Serializable
    data class Home(
        val bots: List<WireBot> = emptyList(),
        val groups: List<WireGroup> = emptyList(),
        val sections: List<String> = emptyList(),
        val folderOrder: List<String> = emptyList(),
        /** The newest drawn row per bot or room, for the preview line. */
        val last: Map<String, WireMessage> = emptyMap(),
    )

    @Serializable
    data class Thread(val messages: List<WireMessage> = emptyList(), val hasMore: Boolean = false, val activeLeafId: String? = null) {
        val page get() = HistoryPage(messages, hasMore, activeLeafId)
    }

    private val threads = ConcurrentHashMap<String, Thread>()
    private val writes = ConcurrentHashMap<String, Job>()

    fun loadHome(): Home? = read(HOME, Home.serializer())

    fun saveHome(home: Home) = write(HOME, Home.serializer(), home, HOME_WAIT_MS)

    /** A thread already read this launch, without touching the disk (safe on the main thread). */
    fun peekThread(threadId: String): Thread? = threads[threadId]

    /** A thread's cached rows, from memory or the disk. */
    fun loadThread(threadId: String): Thread? =
        threads[threadId] ?: read(threadFile(threadId), Thread.serializer())?.also { threads.putIfAbsent(threadId, it) }

    /** Keeps the end of a thread's branch, oldest first: enough for [SHOWN] drawn rows, at most [ROWS] in all. */
    fun saveThread(threadId: String, branch: List<WireMessage>, hasMore: Boolean, activeLeafId: String?) {
        val kept = branch.filter { it.secret == null && it.signIn == null }
        var shown = 0
        var from = kept.size
        while (from > 0 && kept.size - from < ROWS && shown < SHOWN) { from--; if (ChatRows.draws(kept[from], null)) shown++ }
        val rows = kept.subList(from, kept.size).toList()
        if (rows.isEmpty()) return
        val thread = Thread(rows, hasMore || rows.size < kept.size, activeLeafId)
        if (threads[threadId] == thread) return
        threads[threadId] = thread
        write(threadFile(threadId), Thread.serializer(), thread, THREAD_WAIT_MS) { prune() }
    }

    /** Forgets this place's cache (the place was removed). */
    fun clear() {
        writes.values.forEach { it.cancel() }
        threads.clear()
        io.launch { root.deleteRecursively() }
    }

    private fun threadFile(threadId: String) = "thread-" + threadId.map { if (it.isLetterOrDigit() || it == '-') it else '_' }.joinToString("") + ".json"

    private fun <T> read(name: String, serializer: KSerializer<T>): T? {
        val file = File(root, name)
        if (!file.isFile) return null
        return runCatching { DuskJson.decodeFromString(serializer, file.readText()) }.getOrNull()
    }

    private fun <T> write(name: String, serializer: KSerializer<T>, value: T, waitMs: Long, after: () -> Unit = {}) {
        writes.remove(name)?.cancel()
        writes[name] = io.launch {
            delay(waitMs)
            runCatching {
                root.mkdirs()
                val tmp = File(root, "$name.tmp")
                tmp.writeText(DuskJson.encodeToString(serializer, value))
                if (!tmp.renameTo(File(root, name))) tmp.delete()
            }
            after()
        }
    }

    // only the threads opened most recently stay on disk
    private fun prune() {
        val files = root.listFiles { f -> f.name.startsWith("thread-") && f.name.endsWith(".json") } ?: return
        if (files.size <= MAX_THREADS) return
        files.sortedByDescending { it.lastModified() }.drop(MAX_THREADS).forEach { it.delete() }
    }

    companion object {
        /** Drawn rows kept per thread: a screenful and some scroll-back. */
        const val SHOWN = 40
        /** Rows kept per thread with the steps between them, which a working bot leaves by the dozen. */
        const val ROWS = 400
        const val MAX_THREADS = 24
        private const val HOME = "home.json"
        private const val HOME_WAIT_MS = 800L
        private const val THREAD_WAIT_MS = 500L

        /** One place's cache under the app's cache directory. */
        fun forPlace(cacheDir: File, placeId: String, io: CoroutineScope) =
            DiskCache(File(File(cacheDir, "dusk-cache"), placeId.map { if (it.isLetterOrDigit() || it == '-') it else '_' }.joinToString("")), io)
    }
}
