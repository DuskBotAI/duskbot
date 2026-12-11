package bot.dusk.core.chat

import bot.dusk.core.model.InterruptBody
import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.SendAnswer
import bot.dusk.core.model.SendBody
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import java.util.concurrent.ConcurrentHashMap

/** A room line on its way: shown at once, gone once the place's row for it lands. */
data class RoomSend(
    val sendId: String,
    val groupId: String,
    val threadId: String,
    val text: String,
    val at: Long,
    val replyToId: String? = null,
    val mentions: List<String> = emptyList(),
    val status: SendStatus = SendStatus.Sending,
) {
    /** The row the transcript draws for it until it lands. */
    fun row(): WireMessage = WireMessage(id = "local:$sendId", role = "user", kind = "text", text = text, at = at, sendId = sendId, replyToId = replyToId)
}

/** What became of a room line: it landed as [message], or waits in the room's queue behind the running turn. */
sealed interface RoomSent {
    data class Landed(val message: WireMessage?) : RoomSent
    data class Queued(val queueId: String?) : RoomSent
}

/** `PATCH /api/groups/:id`: the room as it stands, and [queued] when a member change waits for the room's turns to end. */
@Serializable
data class GroupAnswer(val group: WireGroup? = null, val queued: Boolean? = null)

@Serializable
private data class GroupPatch(val name: String? = null, val memberIds: List<String>? = null)

@Serializable
private data class NewGroup(val memberIds: List<String>, val name: String? = null)

/**
 * Group chats (rooms) of one place: sends, rename, members, create and stop. A room's transcript is a thread like any
 * other, so its history and live rows stay in [chats] (opened with the room id as owner); only the sends still on their
 * way live here, per thread, in [pending].
 */
class RoomsRepository(
    private val api: ApiClient,
    private val chats: ChatRepository,
    private val home: HomeRepository,
    private val clock: () -> Long = System::currentTimeMillis,
) {
    private val pendingFlows = ConcurrentHashMap<String, MutableStateFlow<List<RoomSend>>>()

    private fun pendingFlow(threadId: String) = pendingFlows.getOrPut(threadId) { MutableStateFlow(emptyList()) }

    /** Lines of [threadId] not yet confirmed, oldest first. */
    fun pending(threadId: String): StateFlow<List<RoomSend>> = pendingFlow(threadId).asStateFlow()

    /** Loads the room's newest page into [chats]; the read mark is the screen's ([HomeRepository.markRoomRead]). */
    suspend fun open(groupId: String, threadId: String) = chats.open(groupId, threadId, markRead = false)

    /**
     * `POST /api/groups/:id/messages`. The line shows at once; [mentions] (bot ids picked from the @ list, at most
     * [Mentions.MAX]) tell same-named bots apart. A refusal leaves the line marked failed for [retry] or [discard].
     */
    suspend fun send(
        groupId: String,
        threadId: String,
        text: String,
        replyToId: String? = null,
        mentions: List<String> = emptyList(),
    ): RoomSent {
        require(text.isNotBlank() && !text.contains('\u0000')) { "empty message" }
        val entry = RoomSend(ChatRepository.newSendId(), groupId, threadId, text, clock(), replyToId, mentions.distinct().take(Mentions.MAX))
        pendingFlow(threadId).update { it + entry }
        return deliver(entry)
    }

    /** Sends a failed line again with the same `sendId`, so the place never takes it twice. */
    suspend fun retry(threadId: String, sendId: String): RoomSent? {
        val entry = pendingFlow(threadId).value.firstOrNull { it.sendId == sendId } ?: return null
        mark(threadId, sendId, SendStatus.Sending)
        return deliver(entry)
    }

    fun discard(threadId: String, sendId: String) = pendingFlow(threadId).update { list -> list.filterNot { it.sendId == sendId } }

    private suspend fun deliver(entry: RoomSend): RoomSent {
        val answer = try {
            api.json<SendBody, SendAnswer>(
                "POST", "/api/groups/${entry.groupId}/messages",
                SendBody(entry.text, entry.threadId, entry.sendId, entry.replyToId, mode = "chat", mentions = entry.mentions.ifEmpty { null }),
            )
        } catch (e: DuskException) {
            mark(entry.threadId, entry.sendId, SendStatus.Failed)
            throw e
        }
        // the row lands in the transcript before the stand-in leaves, so nothing blinks
        answer.message?.let { chats.apply(ServerFrame.Message(answer.threadId ?: entry.threadId, it)) }
        // a queued line has no row yet: it waits in the thread's queue, where Send now and Delete reach it
        if (answer.queued == true) answer.queueId?.let { chats.queueRoom(answer.threadId ?: entry.threadId, QueuedSend(it, entry.text)) }
        discard(entry.threadId, entry.sendId)
        return if (answer.queued == true) RoomSent.Queued(answer.queueId) else RoomSent.Landed(answer.message)
    }

    private fun mark(threadId: String, sendId: String, status: SendStatus) =
        pendingFlow(threadId).update { list -> list.map { if (it.sendId == sendId) it.copy(status = status) else it } }

    /** Renames the room (one line, at most 100 characters); the home list takes the answer. */
    suspend fun rename(groupId: String, name: String): WireGroup? {
        val clean = RoomNames.clean(name)
        require(clean.isNotEmpty()) { "empty room name" }
        return patch(groupId, GroupPatch(name = clean)).group
    }

    /**
     * Sets who is in the room. The place keeps at least one member and may hold the change until the room's turns end
     * ([GroupAnswer.queued]). A session without the admin scope is refused with 403.
     */
    suspend fun setMembers(groupId: String, memberIds: List<String>): GroupAnswer {
        val ids = memberIds.distinct()
        require(ids.isNotEmpty()) { "a room keeps at least one member" }
        return patch(groupId, GroupPatch(memberIds = ids))
    }

    private suspend fun patch(groupId: String, body: GroupPatch): GroupAnswer {
        val answer = api.json<GroupPatch, GroupAnswer>("PATCH", "/api/groups/$groupId", body)
        answer.group?.let { home.apply(ServerFrame.Group(it)) }
        return answer
    }

    /** `POST /api/groups`: a new room of [memberIds]; a blank [name] lets the place name it after its first member. */
    suspend fun create(memberIds: List<String>, name: String? = null): WireGroup {
        val ids = memberIds.distinct()
        require(ids.isNotEmpty()) { "a room needs at least one member" }
        val answer = api.json<NewGroup, GroupAnswer>("POST", "/api/groups", NewGroup(ids, name?.let(RoomNames::clean)?.ifEmpty { null }))
        val group = answer.group ?: throw DuskException.Protocol("room create answered without a room")
        home.apply(ServerFrame.Group(group))
        return group
    }

    /** "Send now": the room's first queued line joins the running turn; a room that can't take it keeps it queued. */
    suspend fun sendNow(groupId: String, threadId: String, queueId: String): SteerResult = chats.steerRoom(groupId, threadId, queueId)

    /** Deletes a queued line; false when it had already gone into a turn. */
    suspend fun deleteQueued(groupId: String, threadId: String, queueId: String): Boolean = chats.cancelRoomQueued(groupId, threadId, queueId)

    /** Stops every turn running in the room's [threadId] (all of them when null). */
    suspend fun interrupt(groupId: String, threadId: String? = null): OkAnswer =
        api.json<InterruptBody, OkAnswer>("POST", "/api/groups/$groupId/interrupt", InterruptBody(threadId = threadId))
}

/** Room names as the place takes them: trimmed, on one line, at most [MAX] characters. */
object RoomNames {
    const val MAX = 100
    fun clean(name: String): String = name.replace(Regex("\\s*[\\r\\n]+\\s*"), " ").trim().take(MAX).trim()
}

/** The bots of a room in its member order, leaving out ids the list no longer knows. */
fun roomMembers(group: WireGroup, bots: List<WireBot>): List<WireBot> {
    val byId = bots.associateBy { it.id }
    return group.memberIds.mapNotNull { byId[it] }
}

/** Who a member change adds and takes out, in the order the new list names them. */
data class MemberDiff(val added: List<String>, val removed: List<String>) {
    val empty: Boolean get() = added.isEmpty() && removed.isEmpty()

    companion object {
        fun of(before: List<String>, after: List<String>): MemberDiff =
            MemberDiff(after.filter { it !in before }.distinct(), before.filter { it !in after }.distinct())

        /** [members] with [botId] switched [on] or off, keeping the room's order and putting a newcomer last. */
        fun toggle(members: List<String>, botId: String, on: Boolean): List<String> =
            if (on) (if (botId in members) members else members + botId) else members.filterNot { it == botId }
    }
}

/**
 * The @ list of a room's composer: a port of src/lib/mentions.ts (`mentionQueryAt`, `mentionChoicesForQuery`) and of
 * shared/room-mentions.ts for the ids a send carries.
 */
object Mentions {
    /** shared/room-mentions.ts MENTION_PICKS_MAX */
    const val MAX = 20
    private const val QUERY_MAX = 24
    private const val OPENING = "(*_~[{<'\"‘“〈《「『【（"

    data class Query(val start: Int, val query: String)

    /** The @word being typed at [caret], or null when the caret is not in one. */
    fun queryAt(text: String, caret: Int): Query? {
        val upto = text.substring(0, caret.coerceIn(0, text.length))
        val at = upto.lastIndexOf('@')
        if (at < 0) return null
        if (at > 0 && !upto[at - 1].isWhitespace()) return null
        val query = upto.substring(at + 1)
        if (query.length > QUERY_MAX || '@' in query || '\n' in query) return null
        return Query(at, query)
    }

    /** Members whose name holds [query]; none once a whole name has been typed and followed by a space. */
    fun <T> choices(pool: List<T>, query: String, name: (T) -> String): List<T> {
        val q = query.trim().lowercase()
        if (query.endsWith(" ") && pool.any { name(it).lowercase() == q }) return emptyList()
        return pool.filter { q.isEmpty() || name(it).lowercase().contains(q) }
    }

    /** [text] with the @word at [query] replaced by `@name `, and where the caret goes after it. */
    fun insert(text: String, query: Query, caret: Int, name: String): Pair<String, Int> {
        val end = caret.coerceIn(query.start, text.length)
        val tag = "@$name "
        return text.substring(0, query.start) + tag + text.substring(end) to query.start + tag.length
    }

    /**
     * The ids a send carries: of the bots picked from the @ list ([picked], id to name), those whose name [text] still
     * @-tags as a whole word, in the order the text names them, at most [MAX].
     */
    fun picks(text: String, picked: Map<String, String>): List<String> {
        val candidates = picked.entries.filter { it.value.isNotBlank() }.sortedByDescending { it.value.length }
        if (candidates.isEmpty()) return emptyList()
        val out = LinkedHashSet<String>()
        var at = text.indexOf('@')
        while (at >= 0) {
            if (boundary(text, at)) {
                val rest = text.substring(at + 1)
                candidates.firstOrNull { (_, name) -> rest.regionMatches(0, name, 0, name.length, ignoreCase = true) && !continues(rest, name.length) }
                    ?.let { out += it.key }
            }
            at = text.indexOf('@', at + 1)
        }
        return out.take(MAX)
    }

    private fun boundary(text: String, at: Int): Boolean = at == 0 || text[at - 1].isWhitespace() || text[at - 1] in OPENING

    private fun continues(rest: String, from: Int): Boolean {
        if (from >= rest.length) return false
        val ch = rest[from]
        return ch.isLetterOrDigit() || ch == '_' || Character.getType(ch) == Character.NON_SPACING_MARK.toInt()
    }
}

/** Where a new speaker starts in a room's rows: the first row, and any whose speaker differs from the row before. */
fun speakerStarts(speakers: List<String?>): List<Boolean> = speakers.mapIndexed { i, s -> i == 0 || speakers[i - 1] != s }
