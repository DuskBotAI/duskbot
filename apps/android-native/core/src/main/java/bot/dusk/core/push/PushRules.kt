package bot.dusk.core.push

/** The phone's notification channels, with the Capacitor app's ids. */
enum class PushChannel(val id: String, val label: String, val about: String) {
    Messages("messages", "Messages", "Direct messages, mentions, and briefs from your bots"),
    NeedsYou("approvals", "Needs your input", "Approvals, questions, sign-ins, and secret requests waiting on you"),
    Alerts("alerts", "Routines and alerts", "Failed routines, turn errors, spend warnings, and notices");

    companion object {
        fun of(kind: String): PushChannel = when (kind) {
            "approval", "question", "sign-in", "secret" -> NeedsYou
            "routine-failed", "routine-deferred", "turn-failed", "incident", "spend", "notice" -> Alerts
            else -> Messages
        }
    }
}

/** What a notification offers besides opening its chat (shared/phone-activity.ts pushCategory). */
enum class PushOffer {
    /** Approve and Deny, both behind the phone's lock. */
    Decide,
    /** Answer: opens the question in its chat. */
    Answer,
    /** Reply, typed into the notification. */
    Reply;

    companion object {
        private val REPLIES = setOf("done", "mention", "brief", "wait", "delegation-settled")

        /** A room's message offers no Reply: it would go to everyone in the room. */
        fun of(push: PushPayload): PushOffer? = when {
            push.kind == "approval" -> if (push.requestId != null) Decide else null
            push.kind == "question" -> Answer
            push.kind in REPLIES && push.groupId == null && push.botId.isNotEmpty() -> Reply
            else -> null
        }
    }
}

object PushRules {
    private const val KEPT_IDS = 20

    /** A read clears the notification only when it names the newest line it shows: one that came since stays. */
    fun readClears(readId: String, shown: List<String>): Boolean = readId.isNotEmpty() && shown.lastOrNull() == readId

    /** [shown] with [id] as its newest, or null when that push was drawn already (FCM may deliver one twice). */
    fun withLine(shown: List<String>, id: String): List<String>? = when {
        id.isEmpty() -> shown
        id in shown -> null
        else -> (shown + id).takeLast(KEPT_IDS)
    }
}
