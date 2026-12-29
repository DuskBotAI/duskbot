package bot.dusk.core.chat

import bot.dusk.core.model.OptionCard
import bot.dusk.core.model.WireMessage
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull

/**
 * Which transcript rows the chat draws: a port of `hiddenChatRow` (src/components/ChatView.tsx) and the helpers it calls.
 * The phone shows no tool calls, so [showToolCalls] defaults to false.
 */
object ChatRows {
    private const val WARM_SUMMARY = "Summarized this conversation while it was idle; the latest messages carry on word for word"
    private const val STOPPED_PREFIX = "stopped:"
    private const val FAILED_PREFIX = "error:"
    private val SILENT_LINE = Regex("^[\\s*_`\"'.!-]*(?:nothing new|\\(pass\\))[\\s*_`\"'.!-]*$", RegexOption.IGNORE_CASE)
    private val ROUTINE_PROMPT_HEAD = Regex("^\\[(?:Scheduled routine|Routine) (\"(?:[^\"\\\\]|\\\\.)*\"), do this now:]")
    private val HARNESS_PREFIX = Regex("^provider returned a(?: streaming)? completion error:\\s*", RegexOption.IGNORE_CASE)
    private val CLIENT_CANCEL = listOf(
        Regex("^context\\s+canceled\\.?$", RegexOption.IGNORE_CASE),
        Regex("^(?:context\\s+canceled)?\\s*the\\s+request\\s+was\\s+cancell?ed\\s+by\\s+the\\s+client\\.?$", RegexOption.IGNORE_CASE),
        Regex("^(?:(?:the|this)\\s+)?operation\\s+was\\s+aborted\\.?$", RegexOption.IGNORE_CASE),
        Regex("^(?:the\\s+)?request\\s+was\\s+aborted\\.?$", RegexOption.IGNORE_CASE),
        Regex("^the\\s+user\\s+aborted\\s+a\\s+request\\.?$", RegexOption.IGNORE_CASE),
    )
    private val PROVENANCE_NOTE = Regex(
        "^\\[(?:From @([^·\\]]+?) \\(bot\\) · (message|assignment) · |(Message from|Delegated by|Thread opened by) @([^,\\]]+), another bot in this dusk bot workspace)[^\\]]*]\\s*",
        RegexOption.IGNORE_CASE,
    )
    private val SYSTEM_MARKER = Regex("<SYSTEM_(?:MESSAGE|NOTIFICATION)>", RegexOption.IGNORE_CASE)
    private val SYSTEM_PREAMBLE_MARKER = Regex("(?:The following is a|Notice: This is a)\\s*<SYSTEM_", RegexOption.IGNORE_CASE)
    private val PREAMBLE = Regex("^(?:The following is a|Notice: This is a)\\s*<SYSTEM_(?:MESSAGE|NOTIFICATION)>[^\\n]*\\n?", setOf(RegexOption.IGNORE_CASE, RegexOption.MULTILINE))
    private val SYSTEM_BLOCK = Regex("(?:(?:The following is a|Notice: This is a)\\s*<SYSTEM_(?:MESSAGE|NOTIFICATION)>[^\\n]*\\n*)?<SYSTEM_(?:MESSAGE|NOTIFICATION)>[\\s\\S]*?</SYSTEM_(?:MESSAGE|NOTIFICATION)>", RegexOption.IGNORE_CASE)
    private val UNCLOSED_SYSTEM = Regex("(?:(?:The following is a|Notice: This is a)\\s*<SYSTEM_(?:MESSAGE|NOTIFICATION)>[^\\n]*\\n*)?<SYSTEM_(?:MESSAGE|NOTIFICATION)>[\\s\\S]*$", RegexOption.IGNORE_CASE)
    private val ORPHAN_TAG = Regex("</?SYSTEM_(?:MESSAGE|NOTIFICATION)>", RegexOption.IGNORE_CASE)
    private val TURN_RECAP = Regex("[ \\t]*\\[What [^\\]\\n]{1,80} did in an earlier turn:(?:[^\\n]*](?=\\s|$)|[^\\n]*$)[ \\t]*\\n?", RegexOption.MULTILINE)

    fun visible(messages: List<WireMessage>, botId: String): List<WireMessage> = messages.filterNot { hidden(it, botId) }

    fun hidden(m: WireMessage, botId: String, showToolCalls: Boolean = false, compactions: Boolean = false): Boolean {
        if (m.reaction != null || m.quietRun != null || isAutoSummaryRow(m) || isCancelledTranscriptRow(m) || m.tool?.newSession == true) return true
        if (m.role == "bot" && m.kind == "text" && m.attachments.isNullOrEmpty() && SILENT_LINE.matches(m.text.orEmpty())) return true
        return when (richRowKind(m)) {
            "activity" -> m.peerResume == true || (m.dataResult == null && !isStatusActivity(m) && quietRow(m, showToolCalls))
            "compaction" -> !compactions && !compactionShown(m)
            "digest" -> true
            "screen" -> !showToolCalls
            "secret" -> m.secret == null
            "signin" -> m.signIn == null
            "connector" -> m.connector == null
            "call" -> m.call == null
            "options" -> m.helperFollowup != null || (settledCardGoes(m) && !showsSettledChange(m.card))
            "widget", "app", "routine.run" -> false
            else -> when {
                m.publishedPage != null || m.document != null || m.artifact != null -> false
                m.role == "user" && !isPeerLine(m) && !isPeerRequest(m, botId) -> routineStartName(m) != null
                else -> m.attachments.isNullOrEmpty() && isPureLeakedBotText(m.text)
            }
        }
    }

    /**
     * The failed turn nothing came after: its reply never came, and no other row says so. The desktop says it in a card
     * over the composer; the phone keeps the row. Null once anyone wrote after it.
     */
    fun unanswered(branch: List<WireMessage>): WireMessage? {
        val last = branch.lastOrNull { m -> m.role == "user" || (m.kind != "digest" && m.kind != "activity") || m.tool?.name?.let(::failedTurnCause) != null } ?: return null
        return last.takeIf { it.kind == "activity" && !isCancelledTranscriptRow(it) }
    }

    /** What a row this app can't answer asks for, while it waits: a secret, a sign-in, an app to connect. Null otherwise. */
    fun waitingElsewhere(m: WireMessage): String? {
        fun JsonElement?.word(key: String) = ((this as? JsonObject)?.get(key) as? JsonPrimitive)?.contentOrNull?.trim()?.ifEmpty { null }
        fun JsonElement?.any(vararg keys: String) = keys.any { k -> (this as? JsonObject)?.get(k).let { it != null && it !is JsonNull && (it as? JsonPrimitive)?.booleanOrNull != false } }
        return when (m.kind) {
            "secret" -> m.secret.takeUnless { it.any("provided", "dismissed", "superseded", "stopped") }?.let { it.word("label") ?: "Your bot needs you" }
            "signin" -> m.signIn.takeUnless { it.any("done", "cancelled", "superseded", "stopped", "answeredInChat") }?.let { s -> s.word("site")?.let { "Sign in to $it" } ?: "Your bot needs you" }
            "connector" -> m.connector.takeUnless { it.any("dismissed", "superseded", "stopped") || it.word("status") == "connected" }
                ?.let { s -> (s.word("label") ?: s.word("slug"))?.let { "Connect $it" } ?: "Your bot needs you" }
            else -> null
        }
    }

    /** Whether the phone's chat has anything to draw for [m]; most rows of a working bot are steps it never shows. */
    fun draws(m: WireMessage, botId: String?): Boolean {
        if (botId != null && hidden(m, botId)) return false
        return !m.attachments.isNullOrEmpty() || m.card != null || waitingElsewhere(m) != null ||
            (if (m.role == "user") m.text else botTextForDisplay(m.text)).orEmpty().isNotBlank()
    }

    fun richRowKind(m: WireMessage): String = when {
        m.helperFollowup != null -> "options"
        m.setupSuggestion != null || m.offer != null || (m.kind == "goal.run" && m.goalRun != null) -> "widget"
        m.kind == "widget" && m.products != null -> "widget"
        m.kind == "widget" && m.widget == null -> "text"
        m.kind == "app" && m.app == null -> "text"
        else -> m.kind
    }

    fun isAutoSummaryRow(m: WireMessage): Boolean =
        m.autoSummary == true || (m.kind == "activity" && m.tool?.name == WARM_SUMMARY)

    fun isStoppedTurnName(name: String) = name.startsWith(STOPPED_PREFIX)
    fun failedTurnCause(name: String): String? = if (name.startsWith(FAILED_PREFIX)) name.substring(FAILED_PREFIX.length).trim() else null

    fun isClientCancellation(text: String): Boolean {
        val body = text.trim().replace(HARNESS_PREFIX, "").trim()
        return body.isNotEmpty() && CLIENT_CANCEL.any { it.matches(body) }
    }

    fun isCancelledTranscriptRow(m: WireMessage): Boolean {
        if (m.role == "user") return false
        if (m.kind == "text") return m.attachments.isNullOrEmpty() && isClientCancellation(m.text.orEmpty())
        val tool = m.tool
        if (m.kind == "activity" && tool != null) return isStoppedTurnName(tool.name) || isClientCancellation(failedTurnCause(tool.name).orEmpty())
        return false
    }

    /** A recovery, notice or stopped line: status rows the chat keeps. */
    fun isStatusActivity(m: WireMessage): Boolean {
        val name = if (m.kind == "activity") m.tool?.name else null
        return name != null && (name.startsWith("recovery:") || name.startsWith("notice:") || isStoppedTurnName(name))
    }

    fun quietRow(m: WireMessage, showToolCalls: Boolean): Boolean {
        if (m.reaction != null || m.helperFollowup != null) return true
        if (m.kind == "digest") return true
        if (m.kind != "activity") return false
        val tool = m.tool
        if (tool != null && failedTurnCause(tool.name) != null) return tool.partial != true
        if (showToolCalls) return false
        if (m.dataResult != null || m.comm != null || m.threadRef != null || m.relay != null || isStatusActivity(m)) return false
        return true
    }

    fun compactionShown(m: WireMessage): Boolean {
        val c = m.compaction ?: return false
        return c.by == "person" || (c.by == "harness" && (c.awayHours != null || c.fresh != null))
    }

    private fun isQuestionCard(card: OptionCard): Boolean =
        card.requestId != null && card.tool == null && (card.requestType == "question" || card.questionRequest != null)

    private fun settledCardStays(card: OptionCard): Boolean {
        if (card.stopped == true || showsSettledChange(card)) return false
        if (isQuestionCard(card)) return card.expired != true && (card.answered == "answer" || card.dismissed == true || !card.answeredText.isNullOrEmpty())
        return card.requestId != null && card.tool != null && card.dismissed != true
    }

    fun settledCardGoes(m: WireMessage): Boolean {
        val card = m.card ?: return false
        return m.helperIntro == null && (!card.answered.isNullOrEmpty() || card.dismissed == true) && !settledCardStays(card)
    }

    /**
     * Whether a settled card left a change the chat shows as one event line. The desktop also requires that its words
     * render (appliedChange); every request kind listed here renders, so presence of the kind stands in for that.
     */
    fun showsSettledChange(card: OptionCard?): Boolean {
        if (card == null || card.answered != "allow" || card.held != null || card.expired == true || card.requestId == null) return false
        val setup = card.teamSetupRequest
        return card.routineRequest != null || card.waitRequest != null || card.webhookRequest != null || card.skillRequest != null ||
            card.profileRequest != null || card.modelRequest != null || card.teamMemoryRequest != null ||
            (setup != null && (setup["deletion"] != null || setup["result"] != null))
    }

    fun isPeerLine(m: WireMessage): Boolean {
        if (m.role != "user") return false
        val note = PROVENANCE_NOTE.find(m.text.orEmpty())
        val name = m.peerAsk?.name ?: (note?.groupValues?.get(1)?.ifEmpty { null } ?: note?.groupValues?.get(4)?.ifEmpty { null })?.trim()
        return !name.isNullOrEmpty()
    }

    fun isPeerRequest(m: WireMessage, threadBotId: String): Boolean {
        if (m.role != "bot" || m.roomRequest?.phase != "request") return false
        val from = m.from ?: return false
        return !from.name.isNullOrEmpty() && from.botId != threadBotId
    }

    fun routineStartName(m: WireMessage): String? {
        if (m.role != "user") return null
        m.routineStart?.let { return it.name }
        val head = ROUTINE_PROMPT_HEAD.find(m.text ?: return null) ?: return null
        return runCatching { bot.dusk.core.net.DuskJson.decodeFromString<String>(head.groupValues[1]) }.getOrNull()
    }

    private fun stripSystemBlocks(text: String): String =
        text.replace(SYSTEM_BLOCK, "").replace(PREAMBLE, "").replace(UNCLOSED_SYSTEM, "").replace(ORPHAN_TAG, "")

    private fun isPureLeakedSystemHarnessMessage(text: String?): Boolean {
        if (text.isNullOrEmpty()) return false
        if (!SYSTEM_MARKER.containsMatchIn(text) && !SYSTEM_PREAMBLE_MARKER.containsMatchIn(text)) return false
        return stripSystemBlocks(text).trim().isEmpty()
    }

    /** A bot's reply as a person sees it: no leaked harness messages and no copied earlier-turn recaps. */
    fun botTextForDisplay(text: String?): String = stripSystemBlocks(text.orEmpty()).trim().replace(TURN_RECAP, "").trim()

    fun isPureLeakedBotText(text: String?): Boolean {
        if (text.isNullOrEmpty()) return false
        return (isPureLeakedSystemHarnessMessage(text) || text.contains(" did in an earlier turn:")) && botTextForDisplay(text).isEmpty()
    }
}
