package bot.dusk.core.chat

import bot.dusk.core.model.RuntimeEvent
import kotlinx.serialization.json.JsonObject

/** A live status step: a tool report (turn.progress), or reasoning / reply text streaming. */
data class LiveStatus(
    val activity: String,
    val tool: String? = null,
    val file: String? = null,
    val bytes: Long? = null,
    val itemId: String? = null,
    val target: String? = null,
    val detail: String? = null,
    val quiet: JsonObject? = null,
    val tail: List<String>? = null,
)

/** What a thread's running turn is doing (src/state/turn-status.ts TurnLive). */
data class TurnLive(
    val turnId: String? = null,
    /** The newest turn this thread showed has completed, failed or stopped. */
    val ended: Boolean = false,
    val status: LiveStatus? = null,
    /** The bot's own words for this phase (set_status), kept until replaced or the turn ends. */
    val label: String? = null,
) {
    companion object {
        val UNKNOWN = TurnLive()
        const val STATUS_TOOL = "set_status"

        /** Port of `noteTurnEvent`: the next state for one runtime frame. */
        fun reduce(current: TurnLive?, event: RuntimeEvent): TurnLive {
            val sameTurn = current != null && (event.turnId == null || event.turnId == current.turnId)
            val turnId = event.turnId ?: current?.turnId
            val live = if (sameTurn) current!! else TurnLive(turnId = turnId)
            return when (event.type) {
                "turn.started" -> TurnLive(turnId = turnId)
                "turn.completed", "cap.exhausted", "session.exited" -> TurnLive(turnId = turnId, ended = true)
                "turn.progress" -> {
                    val label = event.label?.ifEmpty { null } ?: live.label
                    if (event.tool == STATUS_TOOL) TurnLive(turnId, false, live.status, label)
                    else TurnLive(
                        turnId, false,
                        LiveStatus(
                            activity = event.activity ?: "tool", tool = event.tool?.ifEmpty { null }, file = event.file?.ifEmpty { null },
                            bytes = event.bytes, itemId = event.itemId?.ifEmpty { null }, target = event.target?.ifEmpty { null },
                            detail = event.detail?.ifEmpty { null }, quiet = event.quiet, tail = event.tail?.takeIf { it.isNotEmpty() },
                        ),
                        label,
                    )
                }
                "content.delta" -> TurnLive(turnId, false, LiveStatus(if (event.streamKind == "reasoning_text") "thinking" else "reply"), live.label)
                "item.started" -> live.copy(ended = false, status = live.status?.takeIf { it.itemId != null && it.itemId == event.itemId })
                "item.completed", "request.opened" -> live.copy(status = null)
                else -> live
            }
        }
    }
}
