package bot.dusk.core.data

import bot.dusk.core.model.OkAnswer
import bot.dusk.core.net.ApiClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

/** One `GET /api/notifications` entry (shared/notification.ts NotificationLogEntry). */
@Serializable
data class InboxEntry(
    val id: String,
    val kind: String = "",
    val botId: String = "",
    val botName: String = "",
    val threadId: String = "",
    val title: String = "",
    val body: String = "",
    val at: Long = 0,
    val read: Boolean = false,
    /** The room it came from; opening it opens the room's conversation. */
    val groupId: String? = null,
)

/**
 * The place's notification log: what it decided was worth interrupting someone for. Reads show at once and roll back
 * when the place refuses them.
 */
class NotificationsRepository(private val api: ApiClient) {
    private val _entries = MutableStateFlow<List<InboxEntry>?>(null)
    /** Newest first; null until the first load. */
    val entries: StateFlow<List<InboxEntry>?> = _entries.asStateFlow()

    suspend fun load(): List<InboxEntry> {
        val list = api.get<Answer>("/api/notifications").notifications.sortedByDescending { it.at }
        _entries.value = list
        return list
    }

    /** `POST /api/notifications/read-all`. */
    suspend fun readAll() {
        val unread = _entries.value.orEmpty().filterNot { it.read }.map { it.id }.toSet()
        mark(unread, true)
        try {
            api.json<JsonObject, OkAnswer>("POST", "/api/notifications/read-all", JsonObject(emptyMap()))
        } catch (t: Throwable) {
            mark(unread, false)
            throw t
        }
    }

    /** `POST /api/notifications/:id/read`. */
    suspend fun read(id: String) {
        if (_entries.value?.firstOrNull { it.id == id }?.read == true) return
        mark(setOf(id), true)
        try {
            api.json<JsonObject, OkAnswer>("POST", "/api/notifications/${ID.requireId(id)}/read", JsonObject(emptyMap()))
        } catch (t: Throwable) {
            mark(setOf(id), false)
            throw t
        }
    }

    /** Another device read these (`notifications.read` frame). */
    fun readElsewhere(ids: Collection<String>) = mark(ids.toSet(), true)

    private fun mark(ids: Set<String>, read: Boolean) {
        if (ids.isEmpty()) return
        _entries.update { list -> list?.map { if (it.id in ids) it.copy(read = read) else it } }
    }

    @Serializable
    private data class Answer(val notifications: List<InboxEntry> = emptyList())

    private object ID {
        private val SAFE = Regex("^[\\w-]{1,128}$")
        fun requireId(id: String) = id.also { require(SAFE.matches(it)) { "bad id" } }
    }
}
