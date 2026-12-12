package bot.dusk.core.chat

import bot.dusk.core.model.BotAnswer
import bot.dusk.core.model.BotOrder
import bot.dusk.core.model.BotPatch
import bot.dusk.core.model.BotsSnapshot
import bot.dusk.core.model.NewThread
import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.QueuedFollowUp
import bot.dusk.core.model.ReadBody
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.SyncedPrefWrite
import bot.dusk.core.model.SyncedPrefs
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.core.model.WireMessage
import bot.dusk.core.model.WireTask
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.DiskCache
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject

/** One row of the home list: a bot or a room. */
sealed interface HomeEntry {
    val id: String
    val name: String
    val threadId: String
    val unread: Boolean
    val section: String?
    val pinned: Boolean
    val busy: Boolean
    /** The newest drawn row of its current thread, for the preview line. */
    val last: WireMessage?

    data class Bot(val bot: WireBot, override val last: WireMessage?) : HomeEntry {
        override val id get() = bot.id
        override val name get() = bot.name
        override val threadId get() = bot.threadId
        override val unread get() = bot.unread
        override val section get() = bot.section
        override val pinned get() = bot.pinned == true
        override val busy get() = bot.busy == true
        /** Threads a list shows, pinned first then newest (shared/wire.ts orderedThreadList). */
        val threads: List<WireTask> get() = orderedThreads(bot.tasks.orEmpty().filterNot { it.apart })
    }

    data class Room(val group: WireGroup, override val last: WireMessage?) : HomeEntry {
        override val id get() = group.id
        override val name get() = group.name
        override val threadId get() = group.threadId
        override val unread get() = group.unread
        override val section get() = group.section
        override val pinned get() = false
        override val busy get() = group.working == true
    }
}

data class Folder(val name: String, val entries: List<HomeEntry>, val unread: Int)

data class HomeState(
    val loaded: Boolean = false,
    val loading: Boolean = false,
    /** Bots in workspace order, hidden ones too ([folders] and [loose] leave them out). */
    val bots: List<WireBot> = emptyList(),
    val groups: List<WireGroup> = emptyList(),
    /** Folder names in workspace order. */
    val sections: List<String> = emptyList(),
    /** Folder order shared with the desktop sidebar, names only. */
    val folderOrder: List<String> = emptyList(),
    val folders: List<Folder> = emptyList(),
    /** Chats in no folder. */
    val loose: List<HomeEntry> = emptyList(),
    val queues: Map<String, List<QueuedFollowUp>> = emptyMap(),
    val error: DuskException? = null,
    /** The list came from the disk cache and the place has not answered yet. */
    val cached: Boolean = false,
)

fun orderedThreads(tasks: List<WireTask>): List<WireTask> = tasks.withIndex().sortedWith { a, b ->
    val pin = (if (b.value.pinned == true) 1 else 0) - (if (a.value.pinned == true) 1 else 0)
    if (pin != 0) return@sortedWith pin
    val recency = (b.value.lastThreadOrderAt ?: b.value.createdAt).compareTo(a.value.lastThreadOrderAt ?: a.value.createdAt)
    if (recency != 0) recency else a.index.compareTo(b.index)
}.map { it.value }

/** Port of src/mobile/home-folders.ts: folders in `order` (by name for any it does not name), then chats in no folder. */
fun homeFolders(entries: List<HomeEntry>, order: List<String>): Pair<List<Folder>, List<HomeEntry>> {
    val byName = LinkedHashMap<String, MutableList<HomeEntry>>()
    val loose = mutableListOf<HomeEntry>()
    for (entry in entries) {
        val name = entry.section?.trim()
        if (name.isNullOrEmpty()) loose += entry else byName.getOrPut(name) { mutableListOf() } += entry
    }
    val rank = { name: String -> order.indexOf(name).let { if (it < 0) order.size else it } }
    val folders = byName.map { (name, list) -> Folder(name, list, list.count { it.unread }) }
        .sortedWith(compareBy<Folder> { rank(it.name) }.thenBy(String.CASE_INSENSITIVE_ORDER) { it.name })
    return folders to loose
}

class HomeRepository(private val api: ApiClient, private val cache: DiskCache? = null, cached: DiskCache.Home? = null) {
    private val lastByBot = HashMap<String, WireMessage>().apply { cached?.let { putAll(it.last) } }
    private val _state = MutableStateFlow(cached?.let { cachedState(it) } ?: HomeState())
    val state: StateFlow<HomeState> = _state.asStateFlow()
    /** The place answered at least once; only then is the list worth keeping on disk. */
    private var fetched = false

    /**
     * `GET /api/bots`. The selected bot's page comes back too, for the caller to seed its thread; without one only the
     * newest few rows per chat come back, which is all the preview lines need.
     */
    suspend fun refresh(selected: String? = null, messages: Int = if (selected == null) PREVIEW_ROWS else 50): BotsSnapshot {
        _state.update { it.copy(loading = true) }
        val snapshot = try {
            api.get<BotsSnapshot>("/api/bots", mapOf("messages" to messages.coerceIn(0, 200).toString(), "selected" to selected))
        } catch (e: DuskException) {
            _state.update { it.copy(loading = false, error = e) }
            throw e
        }
        val order = runCatching { readFolderOrder() }.getOrNull()
        synchronized(lastByBot) {
            snapshot.bots.forEach { b -> b.messages?.let { lastDrawn(it, b.id) }?.let { lastByBot[b.id] = it } }
            snapshot.groups.forEach { g -> g.messages?.let { lastDrawn(it, g.id) }?.let { lastByBot[g.id] = it } }
        }
        _state.update {
            rebuild(it.copy(
                loaded = true, loading = false, error = null,
                bots = snapshot.bots.map { b -> b.copy(messages = null) },
                groups = snapshot.groups.map { g -> g.copy(messages = null) },
                sections = snapshot.sections,
                folderOrder = order ?: it.folderOrder,
                queues = snapshot.botQueuedMessages,
                cached = false,
            ))
        }
        fetched = true
        keep()
        return snapshot
    }

    fun apply(frame: ServerFrame) {
        when (frame) {
            is ServerFrame.Bot -> _state.update { s ->
                val bot = frame.bot.copy(messages = null)
                val at = s.bots.indexOfFirst { it.id == bot.id }
                rebuild(s.copy(bots = if (at < 0) s.bots + bot else s.bots.toMutableList().also { it[at] = bot }))
            }
            is ServerFrame.BotDeleted -> _state.update { s -> rebuild(s.copy(bots = s.bots.filterNot { it.id == frame.botId })) }
            is ServerFrame.BotsOrder -> _state.update { s ->
                val rank = frame.botIds.withIndex().associate { it.value to it.index }
                rebuild(s.copy(bots = s.bots.sortedBy { rank[it.id] ?: Int.MAX_VALUE }))
            }
            is ServerFrame.Sections -> _state.update { rebuild(it.copy(sections = frame.sections)) }
            is ServerFrame.Group -> _state.update { s ->
                val group = frame.group.copy(messages = null)
                val at = s.groups.indexOfFirst { it.id == group.id }
                rebuild(s.copy(groups = if (at < 0) s.groups + group else s.groups.toMutableList().also { it[at] = group }))
            }
            is ServerFrame.GroupDeleted -> _state.update { s -> rebuild(s.copy(groups = s.groups.filterNot { it.id == frame.groupId })) }
            is ServerFrame.BotQueued -> _state.update { it.copy(queues = frame.queues) }
            is ServerFrame.Message -> {
                val s = _state.value
                val owner = s.bots.firstOrNull { it.threadId == frame.threadId }?.id ?: s.groups.firstOrNull { it.threadId == frame.threadId }?.id ?: return
                if (ChatRows.hidden(frame.message, owner)) return
                synchronized(lastByBot) { lastByBot[owner] = frame.message }
                _state.update { rebuild(it) }
            }
            else -> return
        }
        keep()
    }

    suspend fun moveToFolder(botId: String, folder: String?) = patchBot(botId, BotPatch(section = folder?.trim()?.take(60) ?: ""))
    suspend fun setPinned(botId: String, pinned: Boolean) = patchBot(botId, BotPatch(pinned = pinned))
    suspend fun markUnread(botId: String) = patchBot(botId, BotPatch(unread = true))

    suspend fun markRead(botId: String, threadId: String?) {
        clearUnread(botId, threadId)
        val answer = api.json<ReadBody, BotAnswer>("POST", "/api/bots/$botId/read", ReadBody(threadId))
        answer.bot?.let { apply(ServerFrame.Bot(it)) }
    }

    /** A new thread in [botId], or the empty one it already has ([NewThread.kept]); the home list takes its bot. */
    suspend fun newThread(botId: String): NewThread {
        val answer = api.json<JsonObject, NewThread>("POST", "/api/bots/$botId/tasks", JsonObject(emptyMap()))
        apply(ServerFrame.Bot(answer.bot))
        return answer
    }

    /**
     * `POST /api/bots {name, settings: {color, mascotBody}}`: a new bot in that look, put on the list at once. A Starter plan's limit
     * answers 409 with code `bot_limit` and a sentence meant for the person.
     */
    suspend fun createBot(name: String, color: String, mascotBody: String): WireBot {
        val answer = api.json<NewBotBody, BotAnswer>("POST", "/api/bots", NewBotBody(name.trim(), NewBotLook(color, mascotBody)))
        val bot = answer.bot ?: throw DuskException.Protocol("bot create answered without a bot")
        apply(ServerFrame.Bot(bot))
        return bot
    }

    suspend fun markRoomRead(groupId: String) {
        clearUnread(groupId, null)
        api.json<ReadBody, OkAnswer>("POST", "/api/groups/$groupId/read", ReadBody())
    }

    /** [threadId] of the bot or room [id] is on screen: the list drops its unread mark now and the place hears of it. */
    suspend fun markSeen(id: String, threadId: String) =
        if (_state.value.groups.any { it.id == id }) markRoomRead(id) else markRead(id, threadId)

    /** True while [threadId] of the bot or room [id] carries an unread mark. */
    fun unread(id: String, threadId: String): Flow<Boolean> = state.map { h ->
        val bot = h.bots.firstOrNull { it.id == id }
        val group = h.groups.firstOrNull { it.id == id }
        when {
            bot != null -> bot.tasks?.firstOrNull { it.threadId == threadId }?.unread ?: (bot.threadId == threadId && bot.unread)
            group != null -> group.threadId == threadId && group.unread
            else -> false
        }
    }.distinctUntilChanged()

    // the read answer or `bot` frame lands later; the list must not wait for it
    private fun clearUnread(id: String, threadId: String?) = _state.update { s ->
        val bots = s.bots.map { b ->
            if (b.id != id) return@map b
            val read = threadId ?: b.threadId
            val tasks = b.tasks?.map { t -> if (t.threadId == read) t.copy(unread = false) else t }
            b.copy(tasks = tasks, unread = tasks?.any { it.unread == true && !it.apart } ?: (b.unread && read != b.threadId))
        }
        val groups = s.groups.map { g -> if (g.id == id) g.copy(unread = false) else g }
        if (bots == s.bots && groups == s.groups) s else rebuild(s.copy(bots = bots, groups = groups))
    }.also { keep() }

    /**
     * Puts [botIds] (one folder's bots, or the bots in no folder) in that order in the places they held together; every
     * other bot keeps its place, here and on the place (shared/bot-order.ts), so only the group is sent. The list shows
     * it at once; a refused save puts the old order back unless a newer order landed meanwhile, and rethrows.
     */
    suspend fun reorderBots(botIds: List<String>) {
        if (botIds.toSet().size != botIds.size) throw DuskException.Protocol("bot order must be distinct")
        // a bot deleted meanwhile would make the place refuse the whole order
        val known = _state.value.bots.mapTo(HashSet()) { it.id }
        val group = botIds.filter { it in known }
        if (group.size < 2) return
        var before = emptyList<String>()
        var after = emptyList<String>()
        _state.update { s ->
            before = s.bots.map { it.id }
            after = stableOrder(before, group)
            if (after == before) s else rebuild(s.copy(bots = sortedAs(s.bots, after)))
        }
        if (after == before) return
        keep()
        val answer = try {
            api.json<BotOrder, BotOrder>("PUT", "/api/bots/order", BotOrder(group))
        } catch (e: DuskException) {
            var restored = false
            _state.update { s ->
                restored = s.bots.map { it.id } == after
                if (restored) rebuild(s.copy(bots = sortedAs(s.bots, before))) else s
            }
            if (restored) keep()
            throw e
        }
        // a newer drop already shows its own order; its answer brings the place's
        if (_state.value.bots.map { it.id } == after) apply(ServerFrame.BotsOrder(answer.botIds))
    }

    /**
     * Re-reads the folder order the desktop sidebar shares, as a `ui-prefs` frame says it changed somewhere. A failed
     * read keeps the order shown.
     */
    suspend fun refreshFolderOrder() {
        val order = try { readFolderOrder() } catch (_: DuskException) { return }
        _state.update { if (it.folderOrder == order) it else rebuild(it.copy(folderOrder = order)) }
        keep()
    }

    /** Folder order, shared live with the desktop sidebar around its built-in groups. */
    suspend fun reorderFolders(names: List<String>, now: Long = System.currentTimeMillis()) {
        val current = runCatching { readSidebarIds() }.getOrNull().orEmpty()
        val builtins = current.filter { it.startsWith("builtin:") }.ifEmpty { listOf("builtin:pinned") }
        val ids = builtins.take(1) + names.map { "section:$it" } + builtins.drop(1)
        api.json<SyncedPrefWrite, OkAnswer>("PUT", "/api/settings-sync/ui", SyncedPrefWrite(FOLDER_ORDER_PREF, DuskJson.encodeToString(IDS, ids), now))
        _state.update { rebuild(it.copy(folderOrder = names)) }
        keep()
    }

    /**
     * `PATCH /api/bots/:id` with any partial bot fields. The list shows the change at once; a refused patch puts the bot
     * back as it was (unless something newer landed meanwhile) and rethrows. Returns the place's bot, which the list takes.
     */
    suspend fun patchBot(botId: String, fields: JsonObject): WireBot? {
        val undo = optimistic(botId) { merged(WireBot.serializer(), it, fields) }
        val answer = try {
            api.json<JsonObject, BotAnswer>("PATCH", "/api/bots/$botId", fields)
        } catch (t: Throwable) {
            undo()
            throw t
        }
        answer.bot?.let { apply(ServerFrame.Bot(it)) }
        return answer.bot
    }

    /**
     * Shows [change] of bot [botId] on the list now. The returned undo restores the bot as it was, only while the list
     * still holds this change (a newer bot from the place is never rolled back).
     */
    fun optimistic(botId: String, change: (WireBot) -> WireBot): () -> Unit {
        var before: WireBot? = null
        var after: WireBot? = null
        _state.update { s ->
            val at = s.bots.indexOfFirst { it.id == botId }
            if (at < 0) return@update s.also { before = null; after = null }
            val old = s.bots[at]
            val new = change(old)
            before = old
            after = new
            if (new == old) s else rebuild(s.copy(bots = s.bots.toMutableList().also { it[at] = new }))
        }
        if (before != null && before != after) keep()
        return undo@{
            val old = before ?: return@undo
            val new = after ?: return@undo
            if (old == new) return@undo
            var restored = false
            _state.update { s ->
                val at = s.bots.indexOfFirst { it.id == botId }
                restored = at >= 0 && s.bots[at] == new
                if (!restored) s else rebuild(s.copy(bots = s.bots.toMutableList().also { it[at] = old }))
            }
            if (restored) keep()
        }
    }

    private suspend fun patchBot(botId: String, patch: BotPatch) {
        val answer = api.json<BotPatch, BotAnswer>("PATCH", "/api/bots/$botId", patch)
        answer.bot?.let { apply(ServerFrame.Bot(it)) }
    }

    private suspend fun readSidebarIds(): List<String> {
        val prefs = api.get<SyncedPrefs>("/api/settings-sync/ui", background = true)
        val raw = prefs.prefs[FOLDER_ORDER_PREF]?.value ?: return emptyList()
        return runCatching { DuskJson.decodeFromString(IDS, raw) }.getOrDefault(emptyList())
    }

    private suspend fun readFolderOrder(): List<String> =
        readSidebarIds().filter { it.startsWith("section:") }.map { it.removePrefix("section:") }

    /** The list as it stands, in the cache's shape; null before the place first answered. */
    fun held(): DiskCache.Home? {
        if (!fetched) return null
        val s = _state.value
        return DiskCache.Home(s.bots, s.groups, s.sections, s.folderOrder, synchronized(lastByBot) { HashMap(lastByBot) })
    }

    // the list as it stands, for the next cold open (the cache waits a beat and keeps only the last of a burst)
    private fun keep() {
        val c = cache ?: return
        held()?.let(c::saveHome)
    }

    private fun lastDrawn(messages: List<WireMessage>, ownerId: String) = messages.lastOrNull { !ChatRows.hidden(it, ownerId) }

    private fun rebuild(s: HomeState): HomeState = build(s, synchronized(lastByBot) { HashMap(lastByBot) })

    companion object {
        const val FOLDER_ORDER_PREF = "duskbot.sidebarSectionOrder.simple.v1"
        /** Rows per chat a plain snapshot asks for: the preview line needs the newest drawn one. */
        const val PREVIEW_ROWS = 6
        private val IDS = ListSerializer(String.serializer())

        /**
         * [all] with [group]'s ids, in [group]'s order, in the places they held together; every other id stays put and
         * ids [all] lacks are ignored (shared/bot-order.ts reorderStable).
         */
        fun stableOrder(all: List<String>, group: List<String>): List<String> {
            val rank = group.withIndex().associate { it.value to it.index }
            val moved = all.filter { it in rank }.sortedBy { rank[it] }.iterator()
            return all.map { if (it in rank) moved.next() else it }
        }

        private fun sortedAs(bots: List<WireBot>, ids: List<String>): List<WireBot> {
            val rank = ids.withIndex().associate { it.value to it.index }
            return bots.sortedBy { rank[it.id] ?: Int.MAX_VALUE }
        }

        /**
         * [value] with [fields] laid over it as the place would store them: a JSON null drops the field. Fields the type
         * does not know are ignored; a field of the wrong shape leaves [value] as it was.
         */
        fun <T> merged(serializer: KSerializer<T>, value: T, fields: JsonObject): T = try {
            val base = DuskJson.encodeToJsonElement(serializer, value) as JsonObject
            val next = (base + fields).filterValues { it !is JsonNull }
            DuskJson.decodeFromJsonElement(serializer, JsonObject(next))
        } catch (_: SerializationException) {
            value
        } catch (_: IllegalArgumentException) {
            value
        }

        /** The list as the cache last saw it, shown while the place answers. */
        fun cachedState(c: DiskCache.Home): HomeState =
            build(HomeState(loaded = true, bots = c.bots, groups = c.groups, sections = c.sections, folderOrder = c.folderOrder, cached = true), c.last)

        private fun build(s: HomeState, last: Map<String, WireMessage>): HomeState {
            val entries = s.bots.filterNot { it.hidden == true }.map { HomeEntry.Bot(it, last[it.id]) } +
                s.groups.map { HomeEntry.Room(it, last[it.id]) }
            val order = s.folderOrder.ifEmpty { s.sections }
            val (folders, loose) = homeFolders(entries, order)
            return s.copy(folders = folders, loose = loose)
        }
    }
}

@Serializable
private data class NewBotBody(val name: String, val settings: NewBotLook)

@Serializable
private data class NewBotLook(val color: String, val mascotBody: String)
