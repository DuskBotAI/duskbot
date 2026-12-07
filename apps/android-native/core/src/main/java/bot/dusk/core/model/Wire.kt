package bot.dusk.core.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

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
)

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
    val effortByModel: Map<String, List<String>>? = null,
    val queueing: JsonElement? = null,
    val images: JsonElement? = null,
)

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
