package bot.dusk.core.chat

import bot.dusk.core.model.HistoryPage
import bot.dusk.core.model.InterruptBody
import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.QueuedFollowUp
import bot.dusk.core.model.ReadBody
import bot.dusk.core.model.RespondBody
import bot.dusk.core.model.RuntimeEvent
import bot.dusk.core.model.SendAnswer
import bot.dusk.core.model.SendBody
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.TruncateAnswer
import bot.dusk.core.model.TruncateBody
import bot.dusk.core.model.Reaction
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.DiskCache
import bot.dusk.core.storage.KeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

enum class SendStatus { Sending, Failed }

/** One open conversation as a screen reads it. */
data class ThreadState(
    val threadId: String,
    val botId: String? = null,
    val loaded: Boolean = false,
    val loading: Boolean = false,
    val loadingOlder: Boolean = false,
    /** The last page of older rows didn't come; the chat offers it again instead of asking on its own without end. */
    val olderFailed: Boolean = false,
    val hasMore: Boolean = false,
    val activeLeafId: String? = null,
    /** The active branch, oldest first, every row (hidden ones too). */
    val branch: List<WireMessage> = emptyList(),
    /** What the chat draws, oldest first: [branch] without hidden rows, then sends still on their way. */
    val rows: List<WireMessage> = emptyList(),
    /** Sends not yet confirmed, by `sendId`. A row whose `sendId` is absent here has landed. */
    val sends: Map<String, SendStatus> = emptyMap(),
    val error: DuskException? = null,
    /** The rows came from the disk cache and the place has not answered for this thread yet. */
    val cached: Boolean = false,
)

@Serializable
private data class EditBody(val text: String, val threadId: String, val sendId: String)

@Serializable
private data class ReactBody(val emoji: String, val on: Boolean)

@Serializable
private data class ReactAnswer(val message: WireMessage? = null, val delivery: String? = null)

@Serializable
private data class BranchBody(val messageId: String, val threadId: String)

@Serializable
private data class QueueBody(val threadId: String)

/** `POST /api/bots/:id/queue/:queueId/steer`: the words joined the running turn, or the place kept them queued. */
@Serializable
data class SteerAnswer(
    val ok: Boolean = false,
    val steered: Boolean? = null,
    val queued: Boolean? = null,
    val threadId: String? = null,
    val messages: List<WireMessage> = emptyList(),
    val queueIds: List<String> = emptyList(),
    val blockedBy: String? = null,
)

/** A send the place holds behind the running turn until that turn ends or the person sends it now. */
data class QueuedSend(val queueId: String, val text: String, val reason: String? = null)

sealed interface SteerResult {
    /** The words joined the running turn and show as rows now. */
    data object Steered : SteerResult
    /** Still queued: [blockedBy] is `images` when pictures can't join a running turn, null when this engine can't steer. */
    data class StillQueued(val blockedBy: String?) : SteerResult
}

/**
 * One thread's queued sends, oldest first. [gone] remembers ids already sent or deleted, because the message a queued
 * send becomes (or a steer's answer) can land before the receipt that queued it.
 */
data class QueueState(val items: List<QueuedSend> = emptyList(), val gone: Set<String> = emptySet()) {
    fun queued(item: QueuedSend): QueueState = when {
        item.queueId in gone -> copy(gone = gone - item.queueId)
        items.any { it.queueId == item.queueId } -> this
        else -> copy(items = items + item)
    }

    fun consumed(ids: Collection<String>): QueueState {
        if (ids.isEmpty()) return this
        return QueueState(items.filterNot { it.queueId in ids }, remember(gone, ids))
    }

    /** The place's own list (a `bot.queued` frame or a snapshot) is the truth; what it no longer holds has gone. */
    fun server(entries: List<QueuedFollowUp>): QueueState {
        val live = entries.mapTo(HashSet()) { it.queueId }
        val dropped = items.map { it.queueId }.filterNot { it in live }
        return QueueState(entries.map { QueuedSend(it.queueId, it.text, it.reason) }, remember(gone - live, dropped))
    }

    private companion object {
        const val KEEP_GONE = 64
        fun remember(gone: Set<String>, ids: Collection<String>): Set<String> = LinkedHashSet(gone + ids).toList().takeLast(KEEP_GONE).toCollection(LinkedHashSet())
    }
}

@Serializable
data class OutboxEntry(
    val sendId: String,
    val botId: String,
    val threadId: String,
    val text: String,
    val at: Long,
    val followUp: String? = null,
    val replyToId: String? = null,
    val tries: Int = 0,
)

/**
 * Transcripts, sends and the live turn of every thread of one place. Each thread's state is its own [StateFlow];
 * streaming text and the status line are separate flows ([reply], [turn]) so a delta never rebuilds the row list.
 */
class ChatRepository(
    private val api: ApiClient,
    private val scope: CoroutineScope,
    private val prefs: KeyValueStore,
    private val placeId: String,
    private val clock: () -> Long = System::currentTimeMillis,
    frameMs: Long = 16,
    private val cache: DiskCache? = null,
) {
    private class Data(val threadId: String) {
        var botId: String? = null
        val byId = LinkedHashMap<String, WireMessage>()
        var leaf: String? = null
        var hasMore = false
        val pending = LinkedHashMap<String, WireMessage>()
        val status = LinkedHashMap<String, SendStatus>()
        /** A page from the place landed; until then the rows (if any) are the disk cache's. */
        var fetched = false
    }

    private val data = ConcurrentHashMap<String, Data>()
    private val flows = ConcurrentHashMap<String, MutableStateFlow<ThreadState>>()
    private val turns = ConcurrentHashMap<String, MutableStateFlow<TurnLive>>()
    private val lock = Mutex()
    private val outboxLock = Mutex()
    private val fetches = ConcurrentHashMap<String, Deferred<HistoryPage>>()
    private val queues = ConcurrentHashMap<String, MutableStateFlow<QueueState>>()
    /** Room threads: the place keeps their queues apart and never lists them in `bot.queued`. */
    private val roomThreads: MutableSet<String> = ConcurrentHashMap.newKeySet()
    val replies = LiveReplies(scope, frameMs)

    fun thread(threadId: String): StateFlow<ThreadState> = flow(threadId).asStateFlow()
    /** Sends of [threadId] waiting behind the running turn. */
    fun queued(threadId: String): StateFlow<QueueState> = queueFlow(threadId).asStateFlow()
    fun turn(threadId: String): StateFlow<TurnLive> = turnFlow(threadId).asStateFlow()
    fun reply(threadId: String): StateFlow<LiveReply?> = replies.reply(threadId)

    private fun flow(threadId: String) = flows[threadId] ?: flows.getOrPut(threadId) { MutableStateFlow(heldState(threadId) ?: ThreadState(threadId)) }

    // a thread already read from the disk shows its rows from the first frame; the place's page replaces them
    private fun heldState(threadId: String): ThreadState? {
        val held = cache?.peekThread(threadId) ?: return null
        val d = dataOf(threadId)
        // inside a publish the lock is already held and the thread has rows of its own
        if (lock.tryLock()) try { if (!d.fetched) fill(d, held.page) } finally { lock.unlock() }
        if (d.byId.isEmpty()) return null
        return stateOf(d, ThreadState(threadId), loaded = true).copy(cached = !d.fetched)
    }


    /**
     * Gets [threadId] ready before its screen opens (a finger is on its row): the cached rows from the disk, then the
     * place's newest page in the background. Returns the rows known now.
     */
    suspend fun prefetch(botId: String?, threadId: String): List<WireMessage> {
        val held = withContext(Dispatchers.IO) { cache?.loadThread(threadId) }
        if (held != null) lock.withLock {
            val d = dataOf(threadId)
            if (!d.fetched && flow(threadId).value.let { !it.loaded || it.cached }) {
                if (botId != null) d.botId = botId
                fill(d, held.page)
                flow(threadId).update { stateOf(d, it).copy(loaded = true, cached = true) }
            }
        }
        if (!flow(threadId).value.let { it.loaded && !it.cached } && fetches[threadId]?.isActive != true) {
            scope.launch { try { open(botId, threadId, markRead = false) } catch (_: DuskException) {} }
        }
        return flow(threadId).value.rows
    }

    private fun turnFlow(threadId: String) = turns.getOrPut(threadId) { MutableStateFlow(TurnLive.UNKNOWN) }
    private fun queueFlow(threadId: String) = queues.getOrPut(threadId) { MutableStateFlow(QueueState()) }
    private fun dataOf(threadId: String) = data.getOrPut(threadId) { Data(threadId) }

    /** Loads the newest page of a thread and marks it read. Safe to call again (pull to refresh, after a lost stream). */
    suspend fun open(botId: String?, threadId: String, limit: Int = 50, markRead: Boolean = true) {
        flow(threadId).update { it.copy(botId = botId ?: it.botId, loading = true, error = null) }
        try {
            // a fetch already on its way (a prefetch from the row press) is shared, not sent twice
            val running = fetches[threadId]?.takeIf { it.isActive }
            val page = running?.await() ?: scope.async {
                api.get<HistoryPage>("/api/threads/$threadId/messages", mapOf("limit" to limit.coerceIn(1, 200).toString()))
            }.also { fetches[threadId] = it }.await()
            seed(botId, threadId, page)
            if (markRead && botId != null) scope.launch {
                // best effort: a missed read mark only leaves the unread dot, and the next open or `bot` frame retries it
                try { api.json<ReadBody, OkAnswer>("POST", "/api/bots/$botId/read", ReadBody(threadId)) } catch (_: DuskException) {}
            }
        } catch (e: DuskException) {
            flow(threadId).update { it.copy(loading = false, error = e) }
            throw e
        }
    }

    /** A page that arrived with the snapshot or a thread switch. */
    suspend fun seed(botId: String?, threadId: String, page: HistoryPage) = lock.withLock {
        val d = dataOf(threadId)
        if (botId != null) d.botId = botId
        val known = d.byId.toMap()
        val older = olderThan(page, known)
        val moreBefore = d.hasMore
        d.byId.clear()
        older.forEach { d.byId[it.id] = it }
        page.messages.forEach { d.byId[it.id] = it }
        // keep newer rows that arrived over the stream while the page was in flight
        known.values.filter { it.id !in d.byId && (it.at >= (page.messages.lastOrNull()?.at ?: 0)) }.forEach { d.byId[it.id] = it }
        d.leaf = page.activeLeafId ?: d.leaf
        d.hasMore = if (older.isEmpty()) page.hasMore == true else moreBefore
        page.messages.forEach { m -> m.sendId?.let { settle(d, it) } }
        d.fetched = true
        publish(d, loaded = true)
    }

    /**
     * Brings the page before the oldest loaded row. The place counts rows, and most rows of a working bot are steps the
     * chat never draws, so a page can hold nothing to show: it goes on, in bigger pages, until [atLeast] more rows are
     * drawn or the thread ends. Rows show as each page lands.
     */
    suspend fun loadOlder(threadId: String, limit: Int = 50, atLeast: Int = OLDER_ROWS) {
        val d = dataOf(threadId)
        lock.withLock {
            if (!d.hasMore || flow(threadId).value.loadingOlder) return
            flow(threadId).update { it.copy(loadingOlder = true, olderFailed = false) }
        }
        var size = limit.coerceIn(1, MAX_PAGE)
        var going = true
        try {
            val had = lock.withLock { drawn(d) }
            while (going) {
                val oldest = lock.withLock { branchOf(d).firstOrNull()?.id } ?: break
                val page = api.get<HistoryPage>("/api/threads/$threadId/messages", mapOf("limit" to size.toString(), "before" to oldest))
                lock.withLock {
                    val merged = LinkedHashMap<String, WireMessage>()
                    page.messages.forEach { merged[it.id] = it }
                    merged.putAll(d.byId)
                    d.byId.clear(); d.byId.putAll(merged)
                    // a page that moves the start nowhere would be asked for again without end
                    d.hasMore = page.hasMore == true && branchOf(d).firstOrNull()?.id != oldest
                    going = d.hasMore && drawn(d) - had < atLeast
                    publish(d, older = going)
                }
                size = MAX_PAGE
            }
        } catch (e: DuskException) {
            flow(threadId).update { it.copy(olderFailed = true) }
            throw e
        } finally {
            flow(threadId).update { if (it.loadingOlder) it.copy(loadingOlder = false) else it }
        }
    }

    private fun drawn(d: Data): Int = branchOf(d).count { ChatRows.draws(it, d.botId) }

    /**
     * Sends at once with a client `sendId`: the row shows immediately, the place dedupes a repeat of the same id, and a
     * send that could not reach the place waits in the outbox for [flushOutbox]. Returns the `sendId`.
     */
    suspend fun send(botId: String, threadId: String, text: String, followUp: String? = null, replyToId: String? = null): String {
        require(text.isNotBlank() && !text.contains('\u0000')) { "empty message" }
        val entry = OutboxEntry(newSendId(), botId, threadId, text, clock(), followUp, replyToId)
        lock.withLock {
            val d = dataOf(threadId)
            d.botId = d.botId ?: botId
            d.pending[entry.sendId] = WireMessage(id = "local:${entry.sendId}", role = "user", kind = "text", text = text, at = entry.at, sendId = entry.sendId, replyToId = replyToId)
            d.status[entry.sendId] = SendStatus.Sending
            publish(d)
        }
        outboxPut(entry)
        deliver(entry)
        return entry.sendId
    }

    /** Try a failed send again, same `sendId`. */
    suspend fun retry(threadId: String, sendId: String) {
        val entry = outbox().firstOrNull { it.sendId == sendId } ?: return
        lock.withLock { dataOf(threadId).let { d -> d.status[sendId] = SendStatus.Sending; publish(d) } }
        deliver(entry.copy(tries = 0))
    }

    /** Drop a failed send for good. */
    suspend fun discard(threadId: String, sendId: String) {
        outboxRemove(sendId)
        lock.withLock { dataOf(threadId).let { d -> d.pending.remove(sendId); d.status.remove(sendId); publish(d) } }
    }

    /** Sends what waited while the place was out of reach. Call after the stream says hello and on resume. */
    suspend fun flushOutbox() {
        val now = clock()
        for (entry in outbox()) {
            if (now - entry.at > OUTBOX_KEEP_MS) {
                // failed long ago and never retried or discarded: let it go, so the outbox cannot grow without end
                outboxRemove(entry.sendId)
                lock.withLock { dataOf(entry.threadId).let { d -> d.pending.remove(entry.sendId); d.status.remove(entry.sendId); publish(d) } }
                continue
            }
            if (now - entry.at > OUTBOX_MAX_AGE_MS || entry.tries >= OUTBOX_MAX_TRIES) {
                lock.withLock { dataOf(entry.threadId).let { d -> d.status[entry.sendId] = SendStatus.Failed; publish(d) } }
                continue
            }
            lock.withLock {
                val d = dataOf(entry.threadId)
                if (entry.sendId !in d.pending) {
                    d.pending[entry.sendId] = WireMessage(id = "local:${entry.sendId}", role = "user", kind = "text", text = entry.text, at = entry.at, sendId = entry.sendId)
                }
                d.status[entry.sendId] = SendStatus.Sending
                publish(d)
            }
            deliver(entry)
        }
    }

    private suspend fun deliver(entry: OutboxEntry) {
        val tried = entry.copy(tries = entry.tries + 1)
        outboxPut(tried)
        try {
            val answer = api.json<SendBody, SendAnswer>(
                "POST", "/api/bots/${entry.botId}/messages",
                SendBody(entry.text, entry.threadId, entry.sendId, entry.replyToId, followUp = entry.followUp),
            )
            outboxRemove(entry.sendId)
            lock.withLock {
                val d = dataOf(answer.threadId ?: entry.threadId)
                answer.message?.let { upsert(d, it) }
                if (answer.queued == true || answer.command != null) d.pending.remove(entry.sendId)
                if (answer.queued == true) answer.queueId?.let { id -> queueFlow(d.threadId).update { it.queued(QueuedSend(id, entry.text, answer.reason)) } }
                settle(d, entry.sendId)
                publish(d)
                if (d.threadId != entry.threadId) dataOf(entry.threadId).let { old -> settle(old, entry.sendId); old.pending.remove(entry.sendId); publish(old) }
            }
        } catch (e: DuskException) {
            // a refusal the place will repeat waits for the person's Retry; anything else is sent again at the next flush
            if (!e.retryable) outboxPut(tried.copy(tries = OUTBOX_MAX_TRIES))
            lock.withLock { dataOf(entry.threadId).let { d -> d.status[entry.sendId] = SendStatus.Failed; publish(d, error = e) } }
        }
    }

    /** Every thread's queue as the place lists it (a `bot.queued` frame, or `botQueuedMessages` of a fresh snapshot). */
    fun syncQueues(all: Map<String, List<QueuedFollowUp>>) {
        (queues.keys + all.keys).filterNot { it in roomThreads }.forEach { t -> queueFlow(t).update { it.server(all[t].orEmpty()) } }
    }

    /** A room line the place queued behind the room's running turn; it leaves when its message lands or on [steerRoom]. */
    fun queueRoom(threadId: String, item: QueuedSend) {
        roomThreads += threadId
        queueFlow(threadId).update { it.queued(item) }
    }

    /**
     * The queue of [threadId] as the place last listed it (the home snapshot), taken only while this repository has
     * heard nothing about that thread's queue yet.
     */
    fun seedQueue(threadId: String, entries: List<QueuedFollowUp>) {
        if (queues.containsKey(threadId)) return
        queueFlow(threadId).update { it.server(entries) }
    }

    /**
     * "Send now": the queued send [queueId] joins the running turn without stopping it. Its rows show at once. An engine
     * that can't steer, or pictures that can't join a running turn, leave it queued ([SteerResult.StillQueued]).
     */
    suspend fun steer(botId: String, threadId: String, queueId: String): SteerResult = steerAt("/api/bots/$botId", threadId, queueId)

    /** "Send now" for a room's queued line (`POST /api/groups/:id/queue/:queueId/steer`); the room's turn is never stopped. */
    suspend fun steerRoom(groupId: String, threadId: String, queueId: String): SteerResult = steerAt("/api/groups/$groupId", threadId, queueId)

    private suspend fun steerAt(owner: String, threadId: String, queueId: String): SteerResult {
        val answer = api.json<QueueBody, SteerAnswer>("POST", "$owner/queue/$queueId/steer", QueueBody(threadId))
        if (answer.steered != true) return SteerResult.StillQueued(answer.blockedBy)
        val landed = answer.threadId ?: threadId
        lock.withLock {
            val d = dataOf(landed)
            answer.messages.forEach { upsert(d, it) }
            publish(d)
        }
        queueFlow(landed).update { it.consumed(answer.queueIds.ifEmpty { listOf(queueId) }) }
        return SteerResult.Steered
    }

    /**
     * Deletes the queued send [queueId] (`DELETE /api/bots/:id/queue/:queueId`). False when it had already gone into a
     * turn, so its words must not be handed back for sending again.
     */
    suspend fun cancelQueued(botId: String, threadId: String, queueId: String): Boolean = cancelAt("/api/bots/$botId", threadId, queueId)

    /** Deletes a room's queued line (`DELETE /api/groups/:id/queue/:queueId`); false when it had already gone out. */
    suspend fun cancelRoomQueued(groupId: String, threadId: String, queueId: String): Boolean = cancelAt("/api/groups/$groupId", threadId, queueId)

    private suspend fun cancelAt(owner: String, threadId: String, queueId: String): Boolean {
        val removed = try {
            api.send("DELETE", "$owner/queue/$queueId", body = api.jsonBody(QueueBody.serializer(), QueueBody(threadId)))
            true
        } catch (_: DuskException.NotFound) {
            false
        }
        queueFlow(threadId).update { it.consumed(listOf(queueId)) }
        return removed
    }

    /** Stop the running turn. The streamed text stays as it was at the press. */
    suspend fun stop(botId: String, threadId: String): OkAnswer {
        val said = replies.reply(threadId).value?.text
        replies.cut(threadId)
        val turnId = turnFlow(threadId).value.turnId
        return api.json<InterruptBody, OkAnswer>("POST", "/api/bots/$botId/interrupt", InterruptBody(threadId, turnId?.take(200), said?.take(100_000)))
    }

    /**
     * "Delete from here down": [messageId] and everything after it leave the branch, and the bot's next reply starts from
     * what is left. The place refuses the first message, a working thread, and lines someone else wrote after it.
     */
    suspend fun truncateFrom(botId: String, threadId: String, messageId: String) {
        val answer = api.json<TruncateBody, TruncateAnswer>("POST", "/api/bots/$botId/messages/$messageId/truncate", TruncateBody(threadId))
        val leaf = answer.activeLeafId ?: return
        lock.withLock {
            val d = dataOf(threadId)
            d.leaf = leaf
            publish(d)
        }
    }

    /**
     * Sends [text] in place of the person's message [messageId] (`POST /api/bots/:id/messages/:mid/edit`): the branch
     * forks there and the bot answers again. The same text is a regenerate. The new row shows at once and goes again,
     * with the branch as it was, when the place refuses.
     */
    suspend fun edit(botId: String, threadId: String, messageId: String, text: String) {
        val clean = text.trim()
        require(clean.isNotEmpty() && !clean.contains('\u0000')) { "empty message" }
        val sendId = newSendId()
        val local = "local:$sendId"
        val before = lock.withLock {
            val d = dataOf(threadId)
            val source = d.byId[messageId]
            val leaf = d.leaf
            d.byId[local] = WireMessage(id = local, role = "user", kind = "text", text = clean, at = clock(), sendId = sendId, parentId = source?.parentId, replyToId = source?.replyToId)
            d.leaf = local
            publish(d)
            leaf
        }
        try {
            val answer = api.json<EditBody, SendAnswer>("POST", "/api/bots/$botId/messages/$messageId/edit", EditBody(clean, threadId, sendId))
            lock.withLock {
                val d = dataOf(threadId)
                answer.message?.let { landed ->
                    upsert(d, landed)
                    if (d.byId.remove(local) != null && d.leaf == local) d.leaf = landed.id
                }
                publish(d)
            }
        } catch (e: DuskException) {
            lock.withLock {
                val d = dataOf(threadId)
                d.byId.remove(local)
                if (d.leaf == local) d.leaf = before
                publish(d)
            }
            throw e
        }
    }

    /**
     * Puts [emoji] on [messageId] for the person, or takes it off (`on` false). The chip shows at once; a refusal puts the
     * reactions back as they were. The place keys the person's reaction; [reactor] learns that key from its answer.
     */
    suspend fun react(threadId: String, messageId: String, emoji: String, on: Boolean) {
        val me = reactor
        val before = lock.withLock {
            val d = dataOf(threadId)
            val m = d.byId[messageId] ?: return
            d.byId[messageId] = m.copy(reactions = ownReaction(m.reactions, me, if (on) Reaction(emoji, me, at = clock()) else null))
            publish(d)
            m.reactions
        }
        try {
            val answer = api.json<ReactBody, ReactAnswer>("POST", "/api/threads/$threadId/messages/$messageId/reactions", ReactBody(emoji, on))
            val landed = answer.message ?: return
            if (on) landed.reactions?.filter { it.emoji == emoji && !it.by.startsWith(BOT_REACTOR) }?.maxByOrNull { it.at ?: 0 }?.let { reactor = it.by }
            lock.withLock { dataOf(threadId).let { d -> if (messageId in d.byId) { d.byId[messageId] = landed; publish(d) } } }
        } catch (e: DuskException) {
            lock.withLock {
                val d = dataOf(threadId)
                d.byId[messageId]?.let { d.byId[messageId] = it.copy(reactions = before) }
                publish(d)
            }
            throw e
        }
    }

    /** The key of this person's own reactions, as the place reported it; `user` on a personal install. */
    @Volatile var reactor: String = "user"
        private set

    /**
     * Makes sure [messageId] is loaded so the chat can land on it: the window `around` it when that window meets the rows
     * already here, else older pages until it shows (at most [maxPages]). True when it is in the thread's rows now.
     */
    suspend fun loadThrough(threadId: String, messageId: String, maxPages: Int = 20): Boolean {
        val d = dataOf(threadId)
        if (messageId in d.byId) return true
        val window = try {
            api.get<HistoryPage>("/api/threads/$threadId/messages", mapOf("around" to messageId, "limit" to "50"))
        } catch (e: DuskException.NotFound) {
            return false
        }
        val meets = lock.withLock { window.messages.any { it.id in d.byId } }
        if (meets) {
            lock.withLock {
                val merged = LinkedHashMap<String, WireMessage>()
                window.messages.forEach { merged[it.id] = it }
                merged.putAll(d.byId)
                d.byId.clear(); d.byId.putAll(merged)
                if (!window.hasMore.orFalse()) d.hasMore = false
                publish(d)
            }
            return true
        }
        repeat(maxPages) {
            if (messageId in d.byId) return true
            if (!d.hasMore) return false
            val oldest = lock.withLock { branchOf(d).firstOrNull()?.id } ?: return false
            val page = api.get<HistoryPage>("/api/threads/$threadId/messages", mapOf("limit" to "200", "before" to oldest))
            lock.withLock {
                val merged = LinkedHashMap<String, WireMessage>()
                page.messages.forEach { merged[it.id] = it }
                merged.putAll(d.byId)
                d.byId.clear(); d.byId.putAll(merged)
                d.hasMore = page.hasMore == true && page.messages.isNotEmpty()
                publish(d)
            }
        }
        return messageId in d.byId
    }

    /** Shows the branch that holds [messageId] (`POST /api/bots/:id/active-branch`), for a search hit on another branch. */
    suspend fun switchBranch(botId: String, threadId: String, messageId: String) {
        val answer = api.json<BranchBody, TruncateAnswer>("POST", "/api/bots/$botId/active-branch", BranchBody(messageId, threadId))
        val leaf = answer.activeLeafId ?: return
        lock.withLock { dataOf(threadId).let { d -> d.leaf = leaf; publish(d) } }
    }

    /** Answers a card from outside the chat (a notification's reply): `behavior` is allow, deny or answer. */
    suspend fun respond(threadId: String, requestId: String, behavior: String, message: String? = null): OkAnswer {
        if (!message.isNullOrEmpty()) api.requireAiAllowed()
        return api.json<RespondBody, OkAnswer>("POST", "/api/threads/$threadId/respond", RespondBody(requestId, behavior, message))
    }

    /** Live frames that touch transcripts or turns. */
    suspend fun apply(frame: ServerFrame) {
        when (frame) {
            is ServerFrame.Message -> {
                lock.withLock {
                    val d = dataOf(frame.threadId)
                    upsert(d, frame.message)
                    if (frame.message.role == "bot" && frame.message.kind == "text") replies.landed(frame.threadId, frame.message.id)
                    publish(d)
                }
                val queueId = frame.message.queueId
                if (frame.message.role == "user" && queueId != null) queueFlow(frame.threadId).update { it.consumed(listOf(queueId)) }
            }
            is ServerFrame.BotQueued -> syncQueues(frame.queues)
            is ServerFrame.MessagePatch -> lock.withLock {
                val d = dataOf(frame.threadId)
                if (frame.message.id in d.byId) { d.byId[frame.message.id] = frame.message; publish(d) }
            }
            is ServerFrame.Thread -> lock.withLock {
                val d = dataOf(frame.threadId)
                d.leaf = frame.activeLeafId
                publish(d)
            }
            is ServerFrame.Runtime -> onRuntime(frame.event)
            else -> Unit
        }
    }

    private fun onRuntime(event: RuntimeEvent) {
        turnFlow(event.threadId).update { TurnLive.reduce(it.takeUnless { s -> s === TurnLive.UNKNOWN }, event) }
        replies.onEvent(event)
    }

    /** The stream came back without the frames it missed: no live status or streaming text can be trusted. */
    fun forgetLive() {
        turns.values.forEach { it.value = TurnLive.UNKNOWN }
        replies.forgetAll()
    }

    /** Threads a screen has loaded, to refresh after a lost stream. */
    fun loadedThreads(): List<Pair<String?, String>> = data.values.filter { flow(it.threadId).value.loaded }.map { it.botId to it.threadId }

    private fun upsert(d: Data, m: WireMessage) {
        m.sendId?.let { sent ->
            val local = "local:$sent"
            if (d.byId.remove(local) != null && d.leaf == local) d.leaf = m.id
        }
        val isNew = m.id !in d.byId
        d.byId[m.id] = m
        if (isNew && (d.leaf == null || m.parentId == d.leaf || m.parentId == null)) d.leaf = m.id
        m.sendId?.let { settle(d, it) }
    }

    private fun settle(d: Data, sendId: String) {
        d.pending.remove(sendId)
        d.status.remove(sendId)
    }


    private fun publish(d: Data, loaded: Boolean? = null, error: DuskException? = null, older: Boolean? = null) {
        flow(d.threadId).update { was -> stateOf(d, was, loaded, error).let { if (older == null) it else it.copy(loadingOlder = older) } }
        if (d.fetched) cache?.saveThread(d.threadId, branchOf(d).filterNot { it.id.startsWith("local:") }, d.hasMore, d.leaf?.takeUnless { it.startsWith("local:") })
    }


    private suspend fun outbox(): List<OutboxEntry> = outboxLock.withLock { readOutbox() }

    private suspend fun readOutbox(): List<OutboxEntry> =
        prefs.get(outboxKey(placeId))?.let { runCatching { DuskJson.decodeFromString(OUTBOX, it) }.getOrNull() } ?: emptyList()

    private suspend fun outboxPut(entry: OutboxEntry) = outboxLock.withLock {
        val next = readOutbox().filterNot { it.sendId == entry.sendId } + entry
        prefs.put(outboxKey(placeId), DuskJson.encodeToString(OUTBOX, next))
    }

    private suspend fun outboxRemove(sendId: String) = outboxLock.withLock {
        val next = readOutbox().filterNot { it.sendId == sendId }
        prefs.put(outboxKey(placeId), if (next.isEmpty()) null else DuskJson.encodeToString(OUTBOX, next))
    }

    companion object {
        /** The most rows the place answers in one page (MESSAGE_PAGE_MAX). */
        private const val MAX_PAGE = 200
        /** Drawn rows one ask for older history brings, about a screen and a half. */
        const val OLDER_ROWS = 12
        const val OUTBOX_MAX_AGE_MS = 24 * 60 * 60_000L
        const val OUTBOX_MAX_TRIES = 6
        /** A failed send stays offered for Retry this long, then leaves the outbox. */
        const val OUTBOX_KEEP_MS = 7 * 24 * 60 * 60_000L
        fun outboxKey(placeId: String) = "dusk.mobile.outbox.$placeId"
        fun newSendId(): String = UUID.randomUUID().toString()
        private val OUTBOX = ListSerializer(OutboxEntry.serializer())
        private const val BOT_REACTOR = "bot:"

        /** [reactions] with [by]'s own entry replaced by [entry] (none when null); null when nothing is left. */
        fun ownReaction(reactions: List<Reaction>?, by: String, entry: Reaction?): List<Reaction>? =
            (reactions.orEmpty().filterNot { it.by == by } + listOfNotNull(entry)).ifEmpty { null }

        private fun Boolean?.orFalse() = this == true

        /** A thread's state from a cached page alone (no session yet): the same rows the session would show first. */
        fun cachedState(threadId: String, botId: String?, page: HistoryPage): ThreadState {
            val d = Data(threadId)
            d.botId = botId
            fill(d, page)
            return stateOf(d, ThreadState(threadId), loaded = true).copy(cached = true)
        }

        /**
         * The rows already here that come right before [page], oldest first: what the person scrolled back to stays when
         * the newest page is read again. Empty when the page doesn't reach them, since rows between would be missing.
         */
        private fun olderThan(page: HistoryPage, known: Map<String, WireMessage>): List<WireMessage> {
            val first = page.messages.firstOrNull() ?: return emptyList()
            if (page.hasMore != true) return emptyList()
            if (first.parentId == null) return if (first.id in known) known.values.filter { it.at < first.at }.sortedBy { it.at } else emptyList()
            val inPage = page.messages.mapTo(HashSet()) { it.id }
            val chain = ArrayList<WireMessage>()
            var cursor = known[first.parentId]
            while (cursor != null && inPage.add(cursor.id)) {
                chain += cursor
                cursor = cursor.parentId?.let { known[it] }
            }
            chain.reverse()
            return chain
        }

        private fun branchOf(d: Data): List<WireMessage> {
            val leaf = d.leaf?.let { d.byId[it] }
            val linked = d.byId.values.any { it.parentId != null }
            if (leaf == null || !linked) return d.byId.values.sortedBy { it.at }
            val chain = ArrayList<WireMessage>()
            var cursor: WireMessage? = leaf
            val seen = HashSet<String>()
            while (cursor != null && seen.add(cursor.id)) {
                chain += cursor
                cursor = cursor.parentId?.let { d.byId[it] }
            }
            chain.reverse()
            return chain
        }

        private fun stateOf(d: Data, it: ThreadState, loaded: Boolean? = null, error: DuskException? = null): ThreadState {
            val branch = branchOf(d)
            val botId = d.botId
            val unanswered = ChatRows.unanswered(branch)?.id
            val visible = if (botId == null) branch else branch.filterNot { it.id != unanswered && ChatRows.hidden(it, botId) }
            val landed = branch.mapNotNullTo(HashSet()) { it.sendId }
            val pending = d.pending.values.filter { it.sendId !in landed }
            return it.copy(
                botId = botId ?: it.botId,
                loaded = loaded ?: it.loaded,
                loading = if (loaded == true) false else it.loading,
                hasMore = d.hasMore,
                activeLeafId = d.leaf,
                branch = branch,
                rows = visible + pending,
                sends = d.status.toMap(),
                error = error ?: if (loaded == true) null else it.error,
                cached = it.cached && !d.fetched,
            )
        }

        // rows that came over the stream meanwhile are newer than the cache and stay
        private fun fill(d: Data, page: HistoryPage) {
            page.messages.forEach { d.byId.putIfAbsent(it.id, it) }
            d.leaf = d.leaf ?: page.activeLeafId
            d.hasMore = page.hasMore == true
        }
    }
}
