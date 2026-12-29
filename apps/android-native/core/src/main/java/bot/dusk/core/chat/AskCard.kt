package bot.dusk.core.chat

import bot.dusk.core.model.OptionCard
import bot.dusk.core.model.WireMessage
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

/**
 * What a bot waits on the person for: a permission (allow or not) or a question (a choice, their own words, or both).
 * The same card, words included, as the iPhone app's (DuskKit AskCard.swift), itself a port of the web chat's
 * PendingApproval.tsx, QuestionCard.tsx and ReviewCards.tsx.
 */
data class AskCard(
    val requestId: String,
    /** The room member that asks; null in a bot's own chat. */
    val askerId: String?,
    val ask: Ask,
    /** A provider's own question set, whose answer names each question; a plain card takes the bare words. */
    val structured: Boolean,
    /** Null while the card waits. */
    val ending: Ending?,
) {
    val waiting: Boolean get() = ending == null

    sealed interface Ask
    data class Questions(val list: List<AskQuestion>) : Ask

    /** How a card that waits on nobody any more ended. */
    sealed interface Ending {
        /** One quiet line: what was asked and what came of it. */
        data class Line(val text: String) : Ending
        /** A question stays with only its answer. */
        data class Answered(val question: String, val answer: String) : Ending
    }

    /** Which of the card's own buttons a permission carries. */
    enum class Kind { Tool, Skill, Change, Titled }

    /** "Always allow" in the form the card offers it. */
    sealed interface Always {
        val label: String get() = if (this == Task) "Allow for this task" else "Always allow"

        /** Remembered for the bot under this key, saved before the answer. */
        data class Key(val key: String) : Always
        /** The exact command, for whoever runs the place. */
        data object Command : Always
        /** The provider remembers it: the session, or the rest of the task. */
        data object Session : Always
        data object Task : Always
    }

    /** What goes out as it stands, shown whole. */
    sealed interface Review {
        data class Email(val to: List<String>, val cc: List<String>, val subject: String, val body: String, val reply: Boolean) : Review
        data class Message(val app: String, val to: String, val text: String, val post: Boolean, val reply: Boolean, val attachments: Int) : Review
        data class Purchase(
            val merchant: String, val items: List<Item>, val shipping: String?, val total: String,
            val payment: String?, val address: String?, val delivery: String?,
        ) : Review
        data class Item(val name: String, val quantity: Int, val price: String?)
    }

    /** A permission: what the bot wants to do, and the answers it takes. */
    data class Permission(
        val kind: Kind,
        /** What it wants, in plain words. */
        val line: String,
        val summary: String?,
        /** Shown whole under the line: the command that will run. */
        val inline: String?,
        val inlineIsCode: Boolean,
        /** Everything the card holds, behind Details; null when [inline] already says it. */
        val detail: String?,
        /** Why it asks although it usually wouldn't. */
        val held: String?,
        val review: Review?,
        val buys: Boolean,
        val allowLabel: String,
        val denyLabel: String,
        val always: Always?,
        /** The learned skill's text this card showed, sent with Allow. A skill card without one cannot be allowed. */
        val reviewedSha256: String?,
        /** The action alone, for the line left once it is settled. */
        val short: String,
    ) : Ask {
        val canAllow: Boolean get() = kind != Kind.Skill || reviewedSha256 != null
    }

    companion object {
        /** The card a stored row holds; null for any other row, and for cards of older kinds nothing can answer. */
        fun of(message: WireMessage, botName: String): AskCard? {
            if (message.kind != "options") return null
            val card = message.card ?: return null
            val requestId = card.requestId.words() ?: return null
            val tool = card.tool.words()
            if (tool == null) {
                val questions = questions(card)
                if (questions.isEmpty()) return null
                return AskCard(requestId, message.from?.botId, Questions(questions), card.questionRequest.truthy, questionEnding(card, questions))
            }
            val permission = permission(card, tool, message.from?.name ?: botName)
            return AskCard(requestId, message.from?.botId, permission, card.questionRequest.truthy, permissionEnding(card, permission))
        }

        private fun questions(card: OptionCard): List<AskQuestion> {
            val asked = card.questionRequest["questions"].list().mapNotNull(AskQuestion::of)
            if (asked.isNotEmpty()) return asked
            val options = card.options.mapNotNull { o -> o.words()?.let { AskQuestion.Option(it) } }
            val who = card.accessRequest["name"].words()
            val bot = card.accessRequest["botName"].words()
            if (who != null && bot != null) {
                return listOf(AskQuestion("$who asks to chat with $bot. Allow lets them chat with it and start their own conversations.", options = options, custom = false))
            }
            val line = card.subtitle.words() ?: card.title.words() ?: return emptyList()
            return listOf(AskQuestion(line, options = options, custom = !card.fixedOptions.truthy))
        }

        private fun questionEnding(card: OptionCard, questions: List<AskQuestion>): Ending? {
            if (card.stopped == true) return Ending.Line("Stopped before you answered")
            if (card.expired == true) return Ending.Line("Expired before anyone answered")
            if (card.answered.isNullOrEmpty() && card.dismissed != true) return null
            card.answeredText.words()?.let { answer ->
                val shown = AskQuestion.shown(answer)
                val by = card.answeredBy["name"].words()
                if (card.answeredBy["kind"].words() == "bot" && by != null) return Ending.Line("Picked by $by: $shown")
                return Ending.Answered(questions.singleOrNull()?.question ?: "Answered", shown)
            }
            return Ending.Line(if (card.answered == "answer") "Answered" else "Closed without an answer")
        }

        private fun permissionEnding(card: OptionCard, p: Permission): Ending? {
            val answered = card.answered.orEmpty()
            val applies = p.kind != Kind.Tool
            fun line(outcome: String) = Ending.Line("${p.short} · $outcome")
            if (card.stopped == true) return line("Stopped")
            // a routine change applies on its own; only one that sets a script check ever waits for a Confirm
            val stale = card.routineRequest.truthy && answered.isEmpty() && !setsScript(card.routineRequest["operation"])
            if (card.expired == true || stale || answered == "unavailable") return when {
                p.buys -> Ending.Line("Not answered in time, nothing was bought")
                p.review != null -> Ending.Line("Not answered in time, not sent")
                applies -> line("Expired. Ask for a fresh proposal.")
                else -> line("No answer in time. It did not run")
            }
            if (answered.isEmpty()) return if (card.dismissed == true) line("Cancelled") else null
            val allowed = answered == "allow"
            if (p.buys) return Ending.Line(if (allowed) "You confirmed this purchase" else "Cancelled, nothing was bought")
            when (val r = p.review) {
                is Review.Email -> return Ending.Line(if (allowed) "Email sent" else "Email not sent")
                is Review.Message -> return Ending.Line(if (r.post) (if (allowed) "Posted" else "Not posted") else if (allowed) "Message sent" else "Message not sent")
                else -> Unit
            }
            if (card.undone.truthy) return line("Undone")
            return line(if (allowed) "Allowed" else if (applies) "Cancelled" else "Denied")
        }

        private fun setsScript(operation: JsonElement?): Boolean {
            val holder = when (operation["action"].words()) {
                "create" -> operation["routine"]
                "update" -> operation["changes"]
                else -> null
            }
            return holder["probe"]["kind"].words() == "script"
        }

        private fun permission(card: OptionCard, tool: String, name: String): Permission {
            val kind = when {
                card.teamSetupRequest != null || card.mcpRequest.truthy -> Kind.Titled
                card.skillRequest.truthy -> Kind.Skill
                card.routineRequest.truthy || card.profileRequest.truthy || card.modelRequest.truthy -> Kind.Change
                else -> Kind.Tool
            }
            val updates = card.skillRequest["action"].words() == "update"
            val title = card.title.words()
            val full = card.commandAllowlist["command"].words() ?: card.subtitle.words().orEmpty()
            val outbound = if (card.outboundRequest.truthy) Outbound.of(card, full) else null
            val buys = card.purchase.truthy || card.outboundRequest["purchase"].truthy
            val review = review(card)
            val action = AskWords.action(tool)
            val isCommand = tool == "Bash" || tool == "shell"

            val line: String
            var summary: String? = null
            var inline: String? = null
            var detail: String? = full
            when {
                review is Review.Purchase -> { line = "Confirm purchase"; detail = null }
                buys -> { line = "Confirm purchase"; summary = outbound?.summary; inline = full; detail = null }
                review is Review.Email -> { line = "Send this email?"; detail = null }
                review is Review.Message -> { line = if (review.post) "Post this?" else "Send this message?"; detail = null }
                outbound != null -> { line = outbound.headline; summary = outbound.summary }
                card.yourComputer.truthy -> {
                    line = AskWords.yourComputer(card.yourComputer["app"].words(), card.yourComputer["site"].words())
                    summary = "$name would see your screen and click and type on it, for this request only."
                    detail = null
                }
                card.appAction["action"].words() != null && card.appAction["app"].words() != null ->
                    line = "${AskWords.upperFirst(card.appAction["action"].words()!!)} in ${card.appAction["app"].words()}" + (card.appAction["target"].words()?.let { ": $it" } ?: "")
                kind != Kind.Tool -> {
                    line = when {
                        kind == Kind.Skill -> if (updates) "Update this learned skill" else "Enable this learned skill"
                        kind == Kind.Change && card.profileRequest.truthy -> "Confirm this profile change"
                        else -> title ?: "Approval requested"
                    }
                    inline = full
                }
                else -> {
                    line = if (name.isEmpty()) "Wants to ${AskWords.lowerFirst(action)}" else "$name wants to ${AskWords.lowerFirst(action)}"
                    val lines = full.split('\n')
                    // a cloud bot's card for the person's Mac ends with why it asks
                    if (tool.startsWith("mac_") && lines.size > 1) { summary = lines.last(); inline = lines.dropLast(1).joinToString("\n") } else inline = full
                }
            }
            summary = summary?.ifEmpty { null }
            inline = inline?.ifEmpty { null }
            detail = detail?.takeUnless { it.isEmpty() || it == inline }

            val (allow, deny) = when {
                review is Review.Email -> "Send email" to "Don't send"
                review is Review.Message -> (if (review.post) "Post" else "Send") to "Don't send"
                buys -> "Confirm purchase" to "Cancel"
                kind == Kind.Titled -> (card.options.firstNotNullOfOrNull { it.words() } ?: "Confirm") to "Cancel"
                kind == Kind.Skill -> (if (updates) "Update" else "Enable") to "Deny"
                kind == Kind.Change -> "Confirm" to "Cancel"
                else -> "Allow once" to "Deny"
            }
            val plain = review == null && !buys
            val key = card.allowKey.words()
            val always = when {
                !plain || card.yourComputer.truthy -> null
                kind == Kind.Tool -> key?.let { Always.Key(it) } ?: when {
                    card.commandAllowlist.truthy -> Always.Command
                    card.allowTask.truthy -> Always.Task
                    card.allowSession.truthy -> Always.Session
                    else -> null
                }
                kind == Kind.Titled && key == null && card.allowTask.truthy -> Always.Task
                else -> null
            }
            return Permission(
                kind = kind, line = line, summary = summary,
                inline = inline?.let(AskWords::revealed), inlineIsCode = isCommand || inline?.firstOrNull()?.let { it in "[{" } == true,
                detail = detail?.let(AskWords::revealed),
                held = if (!plain) null else if (outbound?.opaque == true && card.heldCode == "approval.held.outbound")
                    "This runs code that could send or change things in your apps, so it always asks first." else card.held.words(),
                review = review, buys = buys, allowLabel = allow, denyLabel = deny, always = always,
                reviewedSha256 = card.skillRequest["sha256"].words()?.takeIf { card.skillRequest["preview"].truthy && SHA256.matches(it) },
                short = if (kind == Kind.Tool && outbound == null && plain && !card.appAction.truthy && !card.yourComputer.truthy) action else line,
            )
        }

        private fun review(card: OptionCard): Review? {
            card.purchase["merchant"].words()?.let { merchant ->
                val buy = card.purchase
                return Review.Purchase(
                    merchant,
                    buy["items"].list().mapNotNull { i -> i["name"].words()?.let { Review.Item(it, (i["quantity"] as? JsonPrimitive)?.intOrNull ?: 1, i["price"].words()) } },
                    buy["shipping"].words(), buy["total"].words().orEmpty(), buy["paymentMethod"].words(), buy["address"].words(), buy["delivery"].words(),
                )
            }
            card.email["body"].string()?.let { body ->
                fun list(key: String) = card.email[key].list().mapNotNull { it.words() }
                return Review.Email(list("to"), list("cc"), card.email["subject"].string().orEmpty(), body, card.email["reply"].truthy)
            }
            card.messageReview["text"].string()?.let { text ->
                val said = card.messageReview
                return Review.Message(
                    said["app"].string().orEmpty(), said["to"].string().orEmpty(), text, said["post"].truthy, said["reply"].truthy,
                    (said["attachments"] as? JsonPrimitive)?.intOrNull ?: 0,
                )
            }
            return null
        }

        private val SHA256 = Regex("(?i)[a-f0-9]{64}")
    }

    /** `outboundSummary` (approval-summary.ts): which app something is sent to, and what. */
    private class Outbound(val headline: String, val summary: String?, val opaque: Boolean = false) {
        companion object {
            fun of(card: OptionCard, subtitle: String): Outbound {
                val request = card.outboundRequest
                val calls = request["calls"].list().mapNotNull { c -> c["label"].words()?.let { c["app"].words() to it } }.ifEmpty {
                    subtitle.split("\n\n").mapNotNull { block ->
                        val head = block.substringBefore('\n').trim()
                        if (head.isEmpty()) null else if (" · " in head) head.substringBefore(" · ") to head.substringAfter(" · ") else null to head
                    }
                }
                val app = calls.map { it.first }.distinct().singleOrNull()
                if (request["tool"].words() == "COMPOSIO_PROXY_EXECUTE") {
                    return Outbound("Run code on ${app ?: request["app"].words() ?: "Composio"}?", null, opaque = true)
                }
                val counts = calls.groupingBy { (from, label) -> if (app == null && from != null) "$from · $label" else label }.eachCount()
                val parts = counts.entries.take(3).map { (label, n) -> if (n > 1) "$label ×$n" else label }
                return Outbound(app?.let { "Send to $it?" } ?: "Send on your behalf?", parts.joinToString(", ") + if (counts.size > 3) ", +${counts.size - 3} more" else "")
            }
        }
    }
}

/** One question of a bot's question card (`AskQuestion`, shared/ask-question.ts). */
data class AskQuestion(
    val question: String,
    val header: String? = null,
    val multiSelect: Boolean = false,
    val options: List<Option> = emptyList(),
    private val custom: Boolean = true,
) {
    data class Option(val label: String, val detail: String? = null)

    /** The person may answer in their own words. */
    val takesWords: Boolean get() = custom || options.isEmpty()

    companion object {
        /** The longest answer in the person's own words (`MAX_CUSTOM_ANSWER`). */
        const val LONGEST_ANSWER = 2000
        private const val PREAMBLE = "The user answered your questions."
        private const val JSON_HEAD = "Answers (JSON):\n"
        private val PAIRS = ListSerializer(ListSerializer(String.serializer()))

        internal fun of(value: JsonElement): AskQuestion? {
            val question = value["question"].words() ?: return null
            val options = value["options"].list().mapNotNull { raw -> (raw.words() ?: raw["label"].words())?.let { Option(it, raw["description"].words()) } }.distinctBy { it.label }
            return AskQuestion(question, value["header"].words(), (value["multiSelect"] as? JsonPrimitive)?.booleanOrNull == true, options, (value["custom"] as? JsonPrimitive)?.booleanOrNull != false)
        }

        /** `formatQuestionAnswers`: each question's text beside what was picked, as the bot reads it. */
        fun message(questions: List<AskQuestion>, answers: List<List<String>>): String {
            val pairs = questions.zip(answers).mapNotNull { (q, picked) ->
                val said = picked.map(String::trim).filter(String::isNotEmpty)
                if (said.isEmpty()) null else listOf(q.question, said.joinToString(", "))
            }
            if (pairs.isEmpty()) return ""
            // a line break could hold a "Q:" of its own; JSON keeps it as answer text
            if (pairs.any { p -> p.any { '\n' in it || '\r' in it } }) return "$PREAMBLE\n\n$JSON_HEAD${bot.dusk.core.net.DuskJson.encodeToString(PAIRS, pairs)}"
            return "$PREAMBLE\n\n" + pairs.joinToString("\n\n") { "Q: ${it[0]}\nA: ${it[1]}" }
        }

        /** What was answered, without the wrapper the bot read it in. */
        internal fun shown(answer: String): String {
            if (!answer.startsWith(PREAMBLE)) return answer.trim()
            val body = answer.removePrefix(PREAMBLE).trim()
            if (body.startsWith(JSON_HEAD)) {
                runCatching { bot.dusk.core.net.DuskJson.decodeFromString(PAIRS, body.removePrefix(JSON_HEAD)) }.getOrNull()?.let { pairs -> return pairs.mapNotNull { it.lastOrNull() }.joinToString("\n") }
            }
            val answers = body.split("\n\nQ: ").mapNotNull { block -> if ("\nA: " in block) block.substringAfter("\nA: ") else null }
            return if (answers.isEmpty()) body else answers.joinToString("\n")
        }
    }
}

/** The web's words for tools and the person's own computer (en `approval.tool.*`, `approval.yourComputer.*`). */
internal object AskWords {
    private val ACTIONS = mapOf(
        "Bash" to "Run a command", "shell" to "Run a command", "Read" to "Read a file", "read" to "Read a file", "Write" to "Write a file",
        "Edit" to "Edit a file", "edit" to "Edit a file", "WebFetch" to "Fetch a web page", "fetch" to "Fetch a web page", "WebSearch" to "Search the web",
        "schedule_routine" to "Schedule a routine", "manage_routine" to "Change a routine", "stage_skill" to "Enable a learned skill",
        "update_skill" to "Update a learned skill", "update_profile" to "Update its profile", "mac_exec" to "Run a command on your Mac",
        "mac_read_file" to "Look at private files on your Mac", "mac_send_file" to "Look at private files on your Mac", "mac_write_file" to "Save a file on your Mac",
        "mac_open" to "Open something on your Mac", "mac_download" to "Download a file to your Mac", "delete" to "Delete a file", "think" to "Think",
        "other" to "Take an action", "tool" to "Use a tool",
    )
    private val MCP = Regex("^mcp__[^_]+__")
    private val CONNECTOR = Regex("[A-Z][A-Z0-9]+_([A-Z0-9_]+)")
    private val BROWSERS = setOf("Chrome", "Chromium", "Safari", "Firefox", "Edge", "Brave", "Arc", "Opera", "Vivaldi")

    fun action(tool: String): String = ACTIONS[tool] ?: tool.replace(MCP, "").let { bare ->
        CONNECTOR.matchEntire(bare)?.groupValues?.get(1)?.replace(Regex("_+"), " ")?.lowercase() ?: bare.replace('_', ' ')
    }

    fun yourComputer(app: String?, site: String?): String = when {
        app in BROWSERS -> "I need to use your $app where you're signed in${site?.let { " to $it" }.orEmpty()}. Allow once?"
        site != null -> "I need to use your browser where you're signed in to $site. Allow once?"
        app != null -> "I need to use $app on your computer. Allow once?"
        else -> "I need to use your computer's screen for this. Allow once?"
    }

    /**
     * Characters that draw nothing, turn the text around or pass for a plain space are spelled out, so a command never
     * reads differently from what runs (shared/hidden-characters.ts). An emoji keeps the joiners that build it.
     */
    fun revealed(text: String): String = buildString {
        var i = 0
        var afterEmoji = false
        while (i < text.length) {
            val cp = text.codePointAt(i)
            i += Character.charCount(cp)
            val joins = afterEmoji && (cp == 0x200D || cp == 0xFE0F)
            if (!joins && hides(cp)) append("[U+%04X]".format(cp)) else appendCodePoint(cp)
            afterEmoji = joins || Character.getType(cp) == Character.OTHER_SYMBOL.toInt() || cp in 0x1F000..0x1FAFF
        }
    }

    private fun hides(cp: Int): Boolean {
        if (cp in HIDDEN) return true
        return when (Character.getType(cp).toByte()) {
            Character.CONTROL -> cp != 0x0A && cp != 0x09 && cp != 0x0D
            Character.FORMAT, Character.LINE_SEPARATOR, Character.PARAGRAPH_SEPARATOR, Character.PRIVATE_USE -> true
            Character.SPACE_SEPARATOR -> cp != 0x20
            else -> false
        }
    }

    private val HIDDEN = setOf(0x115F, 0x1160, 0x034F, 0x2800, 0x3164, 0xFFA0)

    /** "Take an action" inside a sentence; "MCP tool" stays. */
    fun lowerFirst(text: String): String = if (Regex("^[A-Z][a-z]").containsMatchIn(text)) text.replaceFirstChar(Char::lowercase) else text
    fun upperFirst(text: String): String = if (Regex("^[a-z][a-z\\s]").containsMatchIn(text)) text.replaceFirstChar(Char::uppercase) else text
}

// JSON as the web app reads it: a missing member is null all the way down, and "truthy" is JavaScript's

private operator fun JsonElement?.get(key: String): JsonElement? = (this as? JsonObject)?.get(key)
private fun JsonElement?.list(): List<JsonElement> = (this as? JsonArray).orEmpty()
private fun JsonElement?.string(): String? = (this as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
private fun JsonElement?.words(): String? = string().words()

/** Trimmed of plain spaces only, since a command's reader must see zero-width ones; null when nothing is left. */
private fun String?.words(): String? = this?.trim(' ', '\n', '\r', '\t')?.ifEmpty { null }

private val JsonElement?.truthy: Boolean
    get() = when (this) {
        null, JsonNull -> false
        is JsonPrimitive -> if (isString) content.isNotEmpty() else booleanOrNull ?: ((doubleOrNull ?: 0.0) != 0.0)
        else -> true
    }
