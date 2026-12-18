package bot.dusk.core.model

import bot.dusk.core.net.DuskJson
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonObject

/** A runtime frame (shared/runtime-events.ts), flattened: `type` names it, the fields it carries are set. */
@Serializable
data class RuntimeEvent(
    val type: String,
    val threadId: String,
    val eventId: String? = null,
    val turnId: String? = null,
    val itemId: String? = null,
    val requestId: String? = null,
    // content.delta
    val streamKind: String? = null,
    val delta: String? = null,
    // turn.progress
    val activity: String? = null,
    val tool: String? = null,
    val file: String? = null,
    val bytes: Long? = null,
    val target: String? = null,
    val detail: String? = null,
    val quiet: JsonObject? = null,
    val tail: List<String>? = null,
    val label: String? = null,
    // item.*
    val itemType: String? = null,
    val title: String? = null,
    val summary: String? = null,
    val text: String? = null,
    // turn.completed / runtime.error / notices
    val ok: Boolean? = null,
    val stopReason: String? = null,
    val message: String? = null,
    val terminal: Boolean? = null,
    val partial: Boolean? = null,
    // request.opened
    val requestType: String? = null,
)

/** One `data:` frame of `/api/events` (shared/wire.ts ServerFrame). Kinds a phone does not use land in [Other]. */
sealed interface ServerFrame {
    data class Hello(val cursor: String?, val resumed: Boolean) : ServerFrame
    data object Ping : ServerFrame
    data class Message(val threadId: String, val message: WireMessage) : ServerFrame
    data class MessagePatch(val threadId: String, val message: WireMessage) : ServerFrame
    data class Thread(val threadId: String, val activeLeafId: String?) : ServerFrame
    data class Bot(val bot: WireBot) : ServerFrame
    data class BotDeleted(val botId: String) : ServerFrame
    data class BotsOrder(val botIds: List<String>) : ServerFrame
    data class Sections(val sections: List<String>) : ServerFrame
    data class Group(val group: WireGroup) : ServerFrame
    data class GroupDeleted(val groupId: String) : ServerFrame
    data class BotQueued(val queues: Map<String, List<QueuedFollowUp>>) : ServerFrame
    data class Notify(val notification: JsonObject) : ServerFrame
    data class NotificationsRead(val threadId: String?, val ids: List<String>) : ServerFrame
    data class Runtime(val event: RuntimeEvent) : ServerFrame
    data class Other(val kind: String, val raw: JsonObject) : ServerFrame

    companion object {
        /** Null when the frame is not JSON or misses the fields its kind needs; the stream skips it. */
        fun parse(data: String): ServerFrame? {
            val obj = runCatching { DuskJson.parseToJsonElement(data).jsonObject }.getOrNull() ?: return null
            val kind = obj.string("kind") ?: return null
            return runCatching { decode(kind, obj) }.getOrNull()
        }

        private fun decode(kind: String, obj: JsonObject): ServerFrame? = when (kind) {
            "hello" -> Hello(obj.string("cursor"), obj.bool("resumed") ?: false)
            "ping" -> Ping
            "message" -> Message(obj.string("threadId") ?: return null, obj.decode("message") ?: return null)
            "message.patch" -> MessagePatch(obj.string("threadId") ?: return null, obj.decode("message") ?: return null)
            "thread" -> Thread(obj.string("threadId") ?: return null, obj.string("activeLeafId"))
            "bot" -> Bot(obj.decode("bot") ?: return null)
            "bot.deleted" -> BotDeleted(obj.string("botId") ?: return null)
            "bots.order" -> BotsOrder(obj.decode("botIds") ?: return null)
            "sections" -> Sections(obj.decode("sections") ?: return null)
            "group" -> Group(obj.decode("group") ?: return null)
            "group.deleted" -> GroupDeleted(obj.string("groupId") ?: return null)
            "bot.queued" -> BotQueued(obj.decode("queues") ?: emptyMap())
            "notify" -> Notify((obj["notification"] as? JsonObject) ?: return null)
            "notifications.read" -> NotificationsRead(obj.string("threadId"), obj.decode("ids") ?: emptyList())
            "runtime" -> Runtime(obj.decode("event") ?: return null)
            else -> Other(kind, obj)
        }

        private fun JsonObject.string(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull
        private fun JsonObject.bool(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull
        private inline fun <reified T> JsonObject.decode(key: String): T? =
            this[key]?.let { DuskJson.decodeFromJsonElement<T>(it) }
    }
}
