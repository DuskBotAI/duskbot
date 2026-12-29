package bot.dusk.core.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

// Wire shapes of the bot harness (shared/wire.ts). Only the fields a phone reads are typed; the rest is ignored.
// Fields whose presence alone decides behaviour (hiddenChatRow) are kept as raw JSON.

@Serializable
data class ModelSelection(
    val instanceId: String,
    val model: String,
    val effort: String? = null,
    val variant: String? = null,
)

@Serializable
data class WireTask(
    val threadId: String,
    val title: String = "",
    val createdAt: Long = 0,
    val updatedAt: Long? = null,
    val lastThreadOrderAt: Long? = null,
    val pinned: Boolean? = null,
    val archivedAt: Long? = null,
    val snoozedUntil: Long? = null,
    val unread: Boolean? = null,
    val lastReadMessageId: String? = null,
    val busy: Boolean? = null,
    val turnStartedAt: Long? = null,
    val activity: String? = null,
    val modelSelection: ModelSelection? = null,
    val followsBotModel: Boolean? = null,
    val projectId: String? = null,
    val background: Boolean? = null,
    val routineRunId: String? = null,
    /** The message pinned over this conversation; absent when none. Patch `""` to unpin. */
    val pinnedMessageId: String? = null,
) {
    /** A run's own thread or one the bot works in apart: no list shows it. */
    val apart: Boolean get() = routineRunId != null || background == true
}

@Serializable
data class WireBot(
    val id: String,
    val threadId: String,
    val mainThreadId: String? = null,
    val tasks: List<WireTask>? = null,
    val name: String,
    val title: String? = null,
    val description: String? = null,
    val color: String? = null,
    val avatarUrl: String? = null,
    val unread: Boolean = false,
    val modelSelection: ModelSelection? = null,
    val pinned: Boolean? = null,
    val hidden: Boolean? = null,
    val section: String? = null,
    val busy: Boolean? = null,
    val activity: String? = null,
    val createdAt: Long? = null,
    val chiefOfStaff: Boolean? = null,
    // an object on the wire (the default-bot marker and its settings), not a flag
    val defaultBot: JsonElement? = null,
    val approvalMode: String? = null,
    /** What the bot no longer asks about ("Always allow"). */
    val alwaysAllow: List<String>? = null,
    // present only on snapshot / switch answers
    val messages: List<WireMessage>? = null,
    val hasMore: Boolean? = null,
    val activeLeafId: String? = null,
    /** Mascot look (shared/wire.ts): body id, expression and face ink `white`|`black`; null keeps the defaults. */
    val mascotBody: String? = null,
    val mascotExpression: String? = null,
    val mascotFaceColor: String? = null,
    /** `mascot` draws the mascot in [color]; `circle`, `rounded`, `square` crop [avatarUrl] instead. */
    val avatarCrop: String? = null,
    /** Zoom of a custom image (absent = 1) and the point kept in the crop, 0–1 (absent = centre). */
    val avatarZoom: Double? = null,
    val avatarFocusX: Double? = null,
    val avatarFocusY: Double? = null,
    /** False when the bot's built-in browser is switched off. */
    val browser: Boolean? = null,
    /** Where the bot's computer runs (`auto`, `browser`, `vm`, `cloud`...) or `off`. */
    val computer: String? = null,
    /** Standing instructions (the persona body); absent or empty reads as none. */
    val soul: String? = null,
    /** Absent or true: the bot uses memory. Patching it while the bot works answers 409 `bot_busy`. */
    val memoryEnabled: Boolean? = null,
    /** When a direct chat starts fresh by itself; absent = never. Patch `null` to clear. */
    val freshSession: FreshSession? = null,
    /** Fraction of the context window at which a chat compacts, 0.3–0.9 (choices 0.5, 0.7, 0.9); absent = the place's default. */
    val compactAt: Double? = null,
    /** Absolute working folder on the place; absent = each conversation's own folder. Patch `null` or `""` to clear. */
    val cwd: String? = null,
    /** Backup AIs in order. Absent: automatic; empty: no backup. Patch `null` for automatic. */
    val fallback: List<Backup>? = null,
    /** One of [LimitMode.ALL]; absent reads as [LimitMode.WAIT]. */
    val limitMode: String? = null,
    /** The bot's own TTS voice id; absent = the place's default voice. Patch `""` to clear. */
    val voice: String? = null,
    /** Team Cloud only: `view`, `chat` or `edit` for the person this copy was sent to; absent = full access. */
    val yourAccess: String? = null,
)

/**
 * `freshSession` on the wire: exactly `{"every":"day"}` (the first message of a new day, from 4 am in the person's zone)
 * or `{"idleHours":N}` with 0 < N ≤ 720 (after N hours without a message). Build patch values with [day] and [idle].
 */
@Serializable
data class FreshSession(val every: String? = null, val idleHours: Double? = null) {
    val daily: Boolean get() = every == "day"

    companion object {
        const val MAX_IDLE_HOURS = 720.0
        /** The idle choices the old settings offered. */
        val IDLE_CHOICES = listOf(6.0, 24.0)
        val COMPACT_AT_CHOICES = listOf(0.5, 0.7, 0.9)

        fun day(): JsonObject = JsonObject(mapOf("every" to JsonPrimitive("day")))
        fun idle(hours: Double): JsonObject {
            require(hours > 0 && hours <= MAX_IDLE_HOURS) { "idle hours must be in (0, $MAX_IDLE_HOURS]" }
            return JsonObject(mapOf("idleHours" to JsonPrimitive(hours)))
        }
    }
}

/** One backup AI in a bot's `fallback` list. */
@Serializable
data class Backup(val instanceId: String, val model: String)

/** What a turn does when its AI hits a usage limit and no backup takes it (shared/wire.ts LIMIT_MODES). */
object LimitMode {
    /** Hold the turn and carry on by itself at the reset (the default). */
    const val WAIT = "wait"
    /** Offer the free model or the wait on a card. */
    const val ASK = "ask"
    /** Move to the free model. */
    const val FREE = "free"
    val ALL = listOf(WAIT, ASK, FREE)
}

@Serializable
data class WireGroup(
    val id: String,
    val threadId: String,
    val tasks: List<WireTask>? = null,
    val name: String,
    val memberIds: List<String> = emptyList(),
    val unread: Boolean = false,
    val section: String? = null,
    val working: Boolean? = null,
    val busyBotId: String? = null,
    val dm: Boolean? = null,
    val messages: List<WireMessage>? = null,
    val hasMore: Boolean? = null,
    val activeLeafId: String? = null,
)

@Serializable
data class MediaSize(val w: Int, val h: Int)

@Serializable
data class Attachment(
    val kind: String,
    val path: String,
    val mime: String,
    val name: String? = null,
    val bytes: Long? = null,
    val durationMs: Long? = null,
    val text: String? = null,
)

@Serializable
data class OptionCard(
    val title: String = "",
    val subtitle: String? = null,
    val options: List<String> = emptyList(),
    val requestType: String? = null,
    val requestId: String? = null,
    val answered: String? = null,
    val answeredText: String? = null,
    val dismissed: Boolean? = null,
    val tool: String? = null,
    val held: String? = null,
    val expired: Boolean? = null,
    val stopped: Boolean? = null,
    val questionRequest: JsonElement? = null,
    val routineRequest: JsonElement? = null,
    val waitRequest: JsonElement? = null,
    val webhookRequest: JsonElement? = null,
    val skillRequest: JsonElement? = null,
    val profileRequest: JsonElement? = null,
    val modelRequest: JsonElement? = null,
    val teamSetupRequest: JsonObject? = null,
    val teamMemoryRequest: JsonElement? = null,
    val mcpRequest: JsonElement? = null,
    val accessRequest: JsonElement? = null,
    val outboundRequest: JsonElement? = null,
    val purchase: JsonElement? = null,
    val email: JsonElement? = null,
    val messageReview: JsonElement? = null,
    val yourComputer: JsonElement? = null,
    val appAction: JsonElement? = null,
    val commandAllowlist: JsonElement? = null,
    val allowKey: String? = null,
    val allowTask: JsonElement? = null,
    val allowSession: JsonElement? = null,
    val fixedOptions: JsonElement? = null,
    val heldCode: String? = null,
    val undone: JsonElement? = null,
    val answeredBy: JsonElement? = null,
)

@Serializable
data class ToolInfo(
    val name: String,
    val ok: Boolean? = null,
    val summary: String? = null,
    val clipped: Boolean? = null,
    val ms: Long? = null,
    val step: JsonElement? = null,
    val label: String? = null,
    val terminal: Boolean? = null,
    val partial: Boolean? = null,
    val newSession: Boolean? = null,
    val limitResetsAt: Long? = null,
)

@Serializable
data class Reaction(val emoji: String, val by: String, val name: String? = null, val at: Long? = null)

@Serializable
data class MessageFrom(val botId: String? = null, val name: String? = null, val color: String? = null)

@Serializable
data class PeerAsk(val botId: String? = null, val name: String? = null, val unattended: Boolean? = null)

@Serializable
data class RoomRequest(val id: String, val phase: String)

@Serializable
data class Compaction(val by: String? = null, val awayHours: Double? = null, val fresh: JsonElement? = null)

@Serializable
data class RoutineStart(val name: String, val routineId: String? = null)

@Serializable
data class WireMessage(
    val id: String,
    val role: String,
    val kind: String = "text",
    val text: String? = null,
    val at: Long = 0,
    val parentId: String? = null,
    val replyToId: String? = null,
    val sendId: String? = null,
    val turnId: String? = null,
    val requestMessageId: String? = null,
    val turnTerminal: Boolean? = null,
    val turnCompletedAt: Long? = null,
    val attachments: List<Attachment>? = null,
    val media: Map<String, MediaSize>? = null,
    val card: OptionCard? = null,
    val tool: ToolInfo? = null,
    val reactions: List<Reaction>? = null,
    val queued: Boolean? = null,
    val steered: Boolean? = null,
    val queueId: String? = null,
    val from: MessageFrom? = null,
    val sender: JsonElement? = null,
    val hasImage: Boolean? = null,
    /** The reply as its bot wrote it, when that holds a chat card; [text] is then the same reply in plain lines. */
    val written: String? = null,
    val peerAsk: PeerAsk? = null,
    val roomRequest: RoomRequest? = null,
    val compaction: Compaction? = null,
    val routineStart: RoutineStart? = null,
    val reaction: String? = null,
    val quietRun: JsonElement? = null,
    val autoSummary: Boolean? = null,
    val helperFollowup: JsonElement? = null,
    val helperIntro: JsonElement? = null,
    val peerResume: Boolean? = null,
    val dataResult: JsonElement? = null,
    val comm: JsonElement? = null,
    val threadRef: JsonElement? = null,
    val relay: JsonElement? = null,
    val secret: JsonElement? = null,
    val signIn: JsonElement? = null,
    val connector: JsonElement? = null,
    val call: JsonElement? = null,
    val publishedPage: JsonElement? = null,
    val document: JsonElement? = null,
    val artifact: JsonElement? = null,
    val setupSuggestion: JsonElement? = null,
    val offer: JsonElement? = null,
    val goalRun: JsonElement? = null,
    val products: JsonElement? = null,
    val widget: JsonElement? = null,
    val app: JsonElement? = null,
    /** User lines only: `api` (sent through the HTTP API) or `call` (spoken on a Live call, then [callId] names it). */
    val via: String? = null,
    val callId: String? = null,
)

@Serializable
data class QueuedFollowUp(val queueId: String, val text: String = "", val reason: String? = null, val why: String? = null)

@Serializable
data class ComputerControl(val held: Boolean = false, val helpReason: String? = null)

/** `GET /api/bots` */
@Serializable
data class BotsSnapshot(
    val bots: List<WireBot> = emptyList(),
    val botQueuedMessages: Map<String, List<QueuedFollowUp>> = emptyMap(),
    val sections: List<String> = emptyList(),
    val groups: List<WireGroup> = emptyList(),
    val computerControl: Map<String, ComputerControl> = emptyMap(),
    val cursor: String? = null,
)

/** `GET /api/threads/:id/messages` */
@Serializable
data class HistoryPage(
    val messages: List<WireMessage> = emptyList(),
    val hasMore: Boolean? = null,
    val activeLeafId: String? = null,
)

@Serializable
data class SendBody(
    val text: String,
    val threadId: String,
    val sendId: String,
    val replyToId: String? = null,
    val mode: String? = null,
    val followUp: String? = null,
    val mentions: List<String>? = null,
)

/** 202 from a send: a landed message, a queued follow-up, or a slash command. */
@Serializable
data class SendAnswer(
    val ok: Boolean = false,
    val threadId: String? = null,
    val message: WireMessage? = null,
    val steered: Boolean? = null,
    val queued: Boolean? = null,
    val queueId: String? = null,
    val reason: String? = null,
    val command: String? = null,
)

@Serializable
data class InterruptBody(val threadId: String? = null, val turnId: String? = null, val said: String? = null)

@Serializable
data class OkAnswer(val ok: Boolean = false, val outcome: String? = null)

/** `POST /api/bots/:botId/messages/:messageId/truncate` ("Delete from here down"). */
@Serializable
data class TruncateBody(val threadId: String)

@Serializable
data class TruncateAnswer(val ok: Boolean = false, val activeLeafId: String? = null)

/** `POST /api/threads/:threadId/respond`: an approval or a question answered. */
@Serializable
data class RespondBody(
    val requestId: String,
    val behavior: String,
    val message: String? = null,
    /** The provider stops asking about this for the session or the task. */
    val always: Boolean? = null,
    /** Exactly this command stops asking for this bot in this folder. */
    val rememberCommand: Boolean? = null,
    val reviewedSha256: String? = null,
    /** What the person changed in a mail (`to`, `subject`, `body`) or message (`text`) before allowing it. */
    val edits: JsonObject? = null,
)

/** `POST /api/threads/:t/messages/:m/file`: the bytes of a file that message shares. */
@Serializable
data class MessageFileBody(val path: String)

@Serializable
data class AuthSession(
    val kind: String? = null,
    val id: String? = null,
    val label: String? = null,
    val scopes: List<String> = emptyList(),
    val expiresAt: Long? = null,
    val environmentId: String? = null,
    val email: String? = null,
)

@Serializable
data class ModelOption(
    val id: String,
    val label: String? = null,
    val variants: JsonElement? = null,
    val effortLevels: List<String>? = null,
)

@Serializable
data class InstanceModels(val default: String? = null, val options: List<ModelOption> = emptyList())

@Serializable
data class InstanceSnapshot(val state: String = "unavailable", val reason: String? = null, val authenticated: Boolean? = null)

@Serializable
data class InstanceCapabilities(
    val effortLevels: List<String>? = null,
    @Serializable(with = EffortByModelSerializer::class)
    val effortByModel: Map<String, List<String>>? = null,
    val queueing: JsonElement? = null,
    val images: JsonElement? = null,
)

/**
 * Today's places send `effortByModel` as a boolean (src/state/instance-info.ts: true = only a model listing its own
 * `effortLevels` takes a level); a map of model to levels is read as such. Anything but an object reads as null.
 */
object EffortByModelSerializer : KSerializer<Map<String, List<String>>?> {
    private val raw = JsonElement.serializer().nullable
    override val descriptor = raw.descriptor

    override fun deserialize(decoder: Decoder): Map<String, List<String>>? {
        val o = raw.deserialize(decoder) as? JsonObject ?: return null
        return o.mapNotNull { (model, levels) ->
            val list = (levels as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content } ?: return@mapNotNull null
            model to list
        }.toMap()
    }

    override fun serialize(encoder: Encoder, value: Map<String, List<String>>?) {
        val element = value?.let { map -> JsonObject(map.mapValues { (_, l) -> JsonArray(l.map { JsonPrimitive(it) }) }) } ?: JsonNull
        raw.serialize(encoder, element)
    }
}

@Serializable
data class Instance(
    val instanceId: String,
    val driverKind: String? = null,
    val displayName: String? = null,
    val snapshot: InstanceSnapshot = InstanceSnapshot(),
    val models: InstanceModels = InstanceModels(),
    val capabilities: InstanceCapabilities? = null,
) {
    val available: Boolean get() = snapshot.state == "available"
}

@Serializable
data class InstancesAnswer(val instances: List<Instance> = emptyList())

@Serializable
data class TaskPatchAnswer(val task: WireTask? = null, val bot: WireBot? = null)

@Serializable
data class BotAnswer(val bot: WireBot? = null)

/** `POST /api/bots/:botId/tasks`: 201 a new thread, or 200 with [kept] when an empty one was reused. */
@Serializable
data class NewThread(val bot: WireBot, val task: WireTask, val kept: Boolean = false)

/** One `GET /api/search` hit (server/message-search-query.ts SearchHit plus the owner fields server/routes/threads.ts adds). */
@Serializable
data class SearchHit(
    val botId: String? = null,
    val groupId: String? = null,
    val name: String = "",
    val threadId: String,
    /** The thread's title. */
    val task: String? = null,
    val messageId: String,
    val role: String? = null,
    val kind: String? = null,
    /** A room speaker's name. */
    val from: String? = null,
    val at: Long = 0,
    val snippet: String = "",
    val matchStart: Int = 0,
    val matchLength: Int = 0,
    /** False: the message sits on another branch of its thread. */
    val onActivePath: Boolean = true,
)

@Serializable
data class SearchAnswer(val hits: List<SearchHit> = emptyList())

@Serializable
data class ImageUpload(val path: String, val mime: String, val bytes: Long = 0, val media: MediaSize? = null)

@Serializable
data class FileUpload(val path: String, val name: String, val bytes: Long = 0, val mime: String? = null)

@Serializable
data class SyncedPref(val value: String? = null, val at: Long = 0)

@Serializable
data class SyncedPrefs(val prefs: Map<String, SyncedPref> = emptyMap())

@Serializable
data class SyncedPrefWrite(val name: String, val value: String, val at: Long)

@Serializable
data class MobileDevice(
    val id: String,
    val name: String? = null,
    val platform: String? = null,
    val createdAt: Long? = null,
    val lastSeenAt: Long? = null,
    val expiresAt: Long? = null,
)

@Serializable
data class DeviceStatus(val device: MobileDevice? = null, val delivering: Boolean? = null, val previewKey: Boolean? = null)

@Serializable
data class DeviceAdopt(val name: String, val platform: String, val app: String, val install: String)

@Serializable
data class PushRegistration(
    val service: String,
    val token: String,
    val environment: String? = null,
    val previewKey: String? = null,
    val draws: Boolean? = null,
)

@Serializable
data class PushAnswer(val ok: Boolean = false, val delivering: Boolean = false)

@Serializable
data class PresenceBody(val away: Boolean, val threadId: String?)

@Serializable
data class EnvironmentInfo(
    val environmentId: String? = null,
    val label: String? = null,
    val platform: String? = null,
    val version: String? = null,
    val capabilities: JsonObject? = null,
)

@Serializable
data class ErrorBody(val error: String? = null, val code: String? = null)

@Serializable
data class BotPatch(
    val section: String? = null,
    val pinned: Boolean? = null,
    val unread: Boolean? = null,
)

@Serializable
data class BotOrder(val botIds: List<String>)

@Serializable
data class ReadBody(val threadId: String? = null)

@Serializable
data class ModelPatch(
    val modelSelection: ModelSelection,
    val updateBotDefault: Boolean? = null,
    val nextTurn: Boolean? = null,
)
