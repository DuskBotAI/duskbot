package bot.dusk.core.chat

import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.RespondBody
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable

/**
 * The person's answers to a bot's cards: what is picked or typed, what is on its way, and why one didn't land. Only
 * [decide] and [answer], called by a card's own button, ever answer a card; nothing sent from the composer does.
 */
class AskDesk(private val api: () -> ApiClient?) {
    sealed interface State {
        data object Sending : State
        /** Taken by the place; the card settles when its row says so. */
        data object Sent : State
        /** Not taken; the card can be answered again. */
        data class Failed(val words: String) : State
        /** Nobody waits on it any more. */
        data class Closed(val words: String) : State
    }

    /** What the person has put in a question card so far, by question; [shown] is the one on screen. */
    data class Draft(val picked: Map<Int, List<String>> = emptyMap(), val words: Map<Int, String> = emptyMap(), val shown: Int = 0) {
        fun answers(index: Int): List<String> =
            picked[index].orEmpty() + listOfNotNull(words[index]?.trim()?.take(AskQuestion.LONGEST_ANSWER)?.ifEmpty { null })

        fun complete(questions: List<AskQuestion>): Boolean = questions.indices.all { answers(it).isNotEmpty() }
    }

    enum class Decision { Allow, Deny, Always }

    private val _states = MutableStateFlow<Map<String, State>>(emptyMap())
    val states: StateFlow<Map<String, State>> = _states.asStateFlow()
    private val _drafts = MutableStateFlow<Map<String, Draft>>(emptyMap())
    val drafts: StateFlow<Map<String, Draft>> = _drafts.asStateFlow()

    fun draft(requestId: String, change: (Draft) -> Draft) = _drafts.update { it + (requestId to change(it[requestId] ?: Draft())) }

    /** Takes the card for one answer, so a double tap is one; false while another is out or nobody waits on it. */
    private fun claim(requestId: String): Boolean {
        while (true) {
            val now = _states.value
            if (busy(now[requestId])) return false
            if (_states.compareAndSet(now, now + (requestId to State.Sending))) return true
        }
    }

    private fun settle(requestId: String, state: State) = _states.update { it + (requestId to state) }

    /**
     * Answers a permission. [botId] is the bot that asks and [grants] what it already no longer asks about; a kept
     * "Always allow" is saved before the bot goes on, since it may ask again within moments.
     */
    suspend fun decide(card: AskCard, decision: Decision, threadId: String, botId: String?, inRoom: Boolean = false, grants: List<String> = emptyList()) {
        val permission = card.ask as? AskCard.Permission ?: return
        if (!card.waiting || (decision != Decision.Deny && !permission.canAllow)) return
        if (decision == Decision.Always && permission.always == null) return
        if (!claim(card.requestId)) return
        val client = api() ?: return settle(card.requestId, State.Failed(ANSWER_FAILED))
        var note: String? = null
        val always = permission.always.takeIf { decision == Decision.Always }
        if (always is AskCard.Always.Key) {
            val owner = botId ?: return settle(card.requestId, State.Failed(ANSWER_FAILED))
            try {
                // the grant route knows a bot's own conversations only
                if (inRoom) client.send("PATCH", "/api/bots/$owner", body = client.jsonBody(Grants.serializer(), Grants((grants + always.key).distinct())))
                else client.send("POST", "/api/bots/$owner/always-allow", body = client.jsonBody(Grant.serializer(), Grant(threadId, always.key)))
            } catch (_: DuskException) {
                note = ALWAYS_NOT_KEPT
            }
        }
        val deny = decision == Decision.Deny
        try {
            val answer = client.json<RespondBody, OkAnswer>(
                "POST", "/api/threads/$threadId/respond",
                RespondBody(
                    card.requestId, if (deny) "deny" else "allow", message = if (deny) "Denied by the user." else null,
                    always = if (always == AskCard.Always.Session || always == AskCard.Always.Task) true else null,
                    rememberCommand = if (always == AskCard.Always.Command) true else null,
                    reviewedSha256 = permission.reviewedSha256.takeUnless { deny },
                ),
            )
            settle(card.requestId, if (answer.outcome == UNAVAILABLE) State.Closed(PERMISSION_CLOSED) else note?.let { State.Closed(it) } ?: State.Sent)
        } catch (_: DuskException) {
            settle(card.requestId, State.Failed(ANSWER_FAILED))
        }
    }

    /** Answers a question card with what its draft holds. */
    suspend fun answer(card: AskCard, threadId: String) {
        val questions = (card.ask as? AskCard.Questions)?.list ?: return
        val draft = _drafts.value[card.requestId] ?: return
        if (!card.waiting || !draft.complete(questions) || !claim(card.requestId)) return
        val client = api() ?: return settle(card.requestId, State.Failed(ANSWER_FAILED))
        val answers = questions.indices.map(draft::answers)
        val words = if (card.structured) AskQuestion.message(questions, answers) else answers[0].joinToString(", ")
        try {
            client.requireAiAllowed()
            val answer = client.json<RespondBody, OkAnswer>("POST", "/api/threads/$threadId/respond", RespondBody(card.requestId, "answer", words))
            if (answer.outcome == UNAVAILABLE) return settle(card.requestId, State.Closed(QUESTION_CLOSED))
            settle(card.requestId, State.Sent)
            _drafts.update { it - card.requestId }
        } catch (_: DuskException) {
            settle(card.requestId, State.Failed(ANSWER_FAILED))
        }
    }

    @Serializable
    private data class Grant(val threadId: String, val allowKey: String)

    @Serializable
    private data class Grants(val alwaysAllow: List<String>)

    companion object {
        const val ANSWER_FAILED = "Couldn't send your answer. Try again."
        const val QUESTION_CLOSED = "This question isn't open any more, so your answer wasn't sent. Reply in the chat instead."
        const val PERMISSION_CLOSED = "This isn't waiting for an answer any more, so nothing was sent."
        const val ALWAYS_NOT_KEPT = "Allowed this once. Always allow couldn't be saved, so it will ask again."
        private const val UNAVAILABLE = "unavailable"

        /** A card's buttons rest while its answer is out, and once nobody waits on it. */
        fun busy(state: State?): Boolean = state != null && state !is State.Failed
    }
}
