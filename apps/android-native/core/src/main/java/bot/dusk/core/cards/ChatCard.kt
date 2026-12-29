package bot.dusk.core.cards

import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/**
 * A chat card: the ```card block a bot writes inside a reply, one plain line per thing it shows. A port of
 * shared/chat-card.ts, held to the same fixtures (chat-card-format.json). The reader is total: any text gives a card, or
 * null for a block better shown as its words. A line it does not know stays as text, so no word is lost.
 */
data class ChatCard(val items: List<Item>, val constants: Map<String, Double>, val template: Template) {
    /** What a card mostly is. The reader decides from the lines; a name after the fence only settles a close call. */
    enum class Template { Calculator, Summary, Compare, Plan, Checklist, Chart, Progress, Stat, Facts, Choices }

    data class Point(val label: String, val value: Double, val text: String)
    data class Side(val name: String, val score: Int)

    sealed interface Item {
        data class Title(val text: String) : Item
        data class Section(val text: String) : Item
        data class Text(val text: String) : Item
        data class Button(val text: String) : Item
        data class Fact(val label: String, val value: String) : Item
        data class Progress(val label: String, val value: String, val ratio: Double) : Item
        data class Chart(val label: String, val points: List<Point>) : Item
        data class Step(val text: String, val done: Boolean) : Item
        data class Table(val rows: List<List<String>>, val head: Boolean) : Item
        /** One stop of a plan: "Day 1", "9:00" or a step's number, and what happens then. */
        data class Event(val at: String, val text: String) : Item
        /** One day of a forecast; [value] is the line as written, [low] is absent when one temperature was given. */
        data class Day(val label: String, val value: String, val text: String, val low: Double?, val high: Double, val unit: String) : Item
        data class Score(val label: String, val home: Side, val away: Side) : Item
        data class Slider(
            val key: String, val label: String, val min: Double, val max: Double, val step: Double, val start: Double, val prefix: String, val suffix: String,
        ) : Item {
            /** A slider's own number is what the person set, so it is shown whole, never rounded further than its step. */
            fun shown(value: Double = start): String {
                val own = decimals(BigDecimal(value).setScale(6, RoundingMode.HALF_UP).toDouble())
                return quantityText(value, prefix, suffix, if (own > 0 && prefix.isNotEmpty()) 2 else own)
            }
        }
        /** [working]: a step another result uses, reckoned but not shown. */
        data class Result(val key: String, val label: String, val formula: CardFormula, val prefix: String, val working: Boolean = false) : Item
    }

    /** Every live result for these slider places. */
    fun values(at: Map<String, Double> = emptyMap()): Map<String, Double> {
        val values = HashMap(constants)
        items.forEach { if (it is Item.Slider) values[it.key] = at[it.key] ?: it.start }
        val waiting = items.filterIsInstance<Item.Result>().toMutableList()
        repeat(RESULTS) { waiting.removeAll { one -> (one.formula.uses.all { it in values }).also { if (it) values[one.key] = CardFormula.reckon(one.formula.sum, values) } } }
        return values
    }

    fun shown(result: Item.Result, values: Map<String, Double> = values()): String =
        quantityText(values[result.key] ?: Double.NaN, result.prefix, result.formula.unit)

    /** The card as plain lines, for everywhere it is read rather than drawn. */
    fun lines(buttons: Boolean = true): List<String> {
        val values = values()
        fun named(label: String, rest: String) = if (label.isEmpty()) rest else "$label: $rest"
        return items.flatMap { item ->
            when (item) {
                is Item.Title -> listOf("**${item.text}**")
                is Item.Section -> listOf("${item.text}:")
                is Item.Text -> listOf(item.text)
                is Item.Fact -> listOf("${item.label}: ${item.value}")
                is Item.Progress -> listOf("${item.label}: ${item.value}")
                is Item.Chart -> listOf(named(item.label, item.points.joinToString(", ") { "${it.label} ${it.text}".trim() }))
                is Item.Event -> listOf("${item.at}${if (item.at.all { it in '0'..'9' }) "." else ":"} ${item.text}")
                is Item.Day -> listOf("${item.label}: ${item.value}")
                is Item.Score -> listOf(named(item.label, "${item.home.name} ${item.home.score} – ${item.away.score} ${item.away.name}"))
                is Item.Step -> listOf("${if (item.done) "☑" else "☐"} ${item.text}")
                is Item.Slider -> listOf("${item.label}: ${item.shown()}")
                is Item.Result -> if (item.working) emptyList() else listOf("${item.label}: ${shown(item, values)}")
                is Item.Table -> item.rows.mapIndexed { i, row -> row.filter { it.isNotEmpty() }.joinToString(if (i > 0 || !item.head) ", " else " / ") }
                is Item.Button -> if (buttons) listOf("→ ${item.text}") else emptyList()
            }
        }
    }

    companion object {
        private const val RESULTS = 6

        fun read(source: String, open: Boolean = false, asked: Template? = null): ChatCard? = CardReader.read(source, open, asked)

        /** A value short enough to be set large: "8,442", "$59.00", "12 km/h". */
        fun isFigure(value: String): Boolean = CardReader.plainWords(value).let { it.length <= 14 && FIGURE.containsMatchIn(it) }
        private val FIGURE = cardRegex("^[^\\p{L}\\d]{0,3}\\d[\\d.,:/]*\\s*[^\\s\\d]{0,8}(?:/[\\p{L}]{1,6})?$")
        private val ENDS_IN_LETTER = cardRegex("\\p{L}$")

        fun plainWords(text: String): String = CardReader.plainWords(text)
        fun versus(title: String): List<String> = CardReader.versus(title)
        /** The decimals a number is written with. */
        fun decimalsOf(value: Double): Int = decimals(value)

        internal fun decimals(value: Double): Int = if (!value.isFinite()) 0 else BigDecimal(value.toString()).stripTrailingZeros().scale().coerceAtLeast(0)

        /**
         * A number as a card shows it. [places] fixes the decimals; without it a reckoned number keeps three figures
         * ("40.8 m", "386 km") and money its cents, since more would claim a precision nobody gave.
         */
        fun quantityText(value: Double, prefix: String, unit: String, places: Int? = null): String {
            if (!value.isFinite()) return "–"
            val size = abs(value)
            val tail = if (unit.isEmpty()) "" else if (unit[0] == '%' || unit[0] == '°') unit else " $unit"
            if (size >= 1e15) return prefix + String.format(Locale.US, "%.2e", value) + if (unit.isEmpty()) "" else " $unit"
            val whole = abs(value - floor(value + 0.5)) < 1e-9
            val digits = places ?: when {
                whole -> 0
                prefix.isNotEmpty() -> if (size >= 10_000) 0 else 2
                size >= 100 -> 0
                size >= 10 -> 1
                size >= 1 -> 2
                else -> 3
            }
            // 53.475 is a hair under itself in binary; money still rounds up
            val rounded = BigDecimal(size * (1 + 1e-12)).setScale(digits, RoundingMode.HALF_UP)
            val format = DecimalFormat("#,##0", DecimalFormatSymbols(Locale.US)).apply {
                minimumFractionDigits = places ?: if (prefix.isNotEmpty() && digits > 0) 2 else 0
                maximumFractionDigits = digits
            }
            return (if (value < 0 && rounded.signum() != 0) "-" else "") + prefix + (if (ENDS_IN_LETTER.containsMatchIn(prefix)) " " else "") + format.format(rounded) + tail
        }
    }
}

/** A reply cut at its cards: [Words] is Markdown, [Card] a block's own lines. */
sealed interface CardPiece {
    data class Words(val text: String) : CardPiece
    data class Card(val body: String, val template: ChatCard.Template? = null, val open: Boolean = false) : CardPiece

    companion object {
        /** The word after the fence that marks a card still being written. */
        private const val OPEN = "open"
        private val OPENING = cardRegex("^ {0,3}(`{3,}|~{3,})[ \\t]{0,8}([^\\s`]*)(.*)$")
        private val HAS_TITLE = cardRegex("^\\s*(?:#|title\\s*:)", ignoreCase = true)
        private val LAST_KEYS = Regex("^([\\s\\S]*\\n)?[ \\t]*(\\[[^\\n]+\\])\\s*$")
        private val FENCES = setOf("card", "cards", "ui", "chatcard", "infocard", "uicard", "cardui", "minicard", "duskcard")
        private val FENCE = cardRegex("^[^\\p{L}\\p{N}]*\\p{L}[\\p{L}_:/\\s\\-]*[^\\p{L}\\p{N}]*$")
        private val CARD_AND = cardRegex("^card[^\\p{L}\\p{N}]", ignoreCase = true)
        private val SPACES = cardRegex("\\s+")

        private fun letters(text: String) = text.lowercase().filter { it in 'a'..'z' }

        fun isFence(lang: String): Boolean {
            if (lang.length > 24 || !FENCE.containsMatchIn(lang)) return false
            val name = letters(lang)
            return name in FENCES || (CARD_AND.containsMatchIn(lang) && name.drop(4) in CardReader.TEMPLATES)
        }

        /** Cuts a reply at its card blocks. */
        fun of(markdown: String): List<CardPiece> {
            if ("```" !in markdown && "~~~" !in markdown) return listOf(Words(markdown))
            val lines = markdown.split("\n")
            val pieces = ArrayList<CardPiece>()
            val prose = ArrayList<String>()
            fun flush() { if (prose.any { it.isNotBlank() }) pieces += Words(prose.joinToString("\n")); prose.clear() }
            var index = 0
            while (index < lines.size) {
                val opened = OPENING.find(lines[index].removeSuffix("\r"))
                if (opened == null) { prose += lines[index++]; continue }
                val (mark, lang, info) = opened.destructured
                fun closes(line: String) = line.trim().let { it.length >= mark.length && it.all { c -> c == mark[0] } }
                var end = index + 1
                while (end < lines.size && !closes(lines[end])) end++
                if (isFence(lang)) {
                    flush()
                    var after = end + 1
                    while (after < lines.size && lines[after].isBlank()) after++
                    val keys = if (end < lines.size && after < lines.size && CardReader.buttons(lines[after].trim()) != null) lines[after].trim() else ""
                    val words = info.trim().split(SPACES).filter { it.isNotEmpty() }.toMutableList()
                    val open = words.lastOrNull() == OPEN
                    if (open) words.removeAt(words.lastIndex)
                    fun named(word: String?) = word?.takeIf { !it.startsWith("#") }?.let { CardReader.TEMPLATES[letters(it)] }
                    val template = named(letters(lang).drop(4)) ?: named(if (words.size == 1 || words.getOrNull(1)?.startsWith("#") == true) words[0] else null)
                    if (template != null && named(words.firstOrNull()) != null) words.removeAt(0)
                    val title = words.joinToString(" ")
                    val own = lines.subList(index + 1, min(end, lines.size))
                    // a word on the fence's line that is no template is the title, unless the card has one of its own
                    val head = if (title.isNotEmpty() && own.none(HAS_TITLE::containsMatchIn)) listOf(if (title.startsWith("#")) title else "# $title") else emptyList()
                    pieces += Card((head + own + listOfNotNull(keys.ifEmpty { null })).joinToString("\n"), template, open)
                    if (keys.isNotEmpty()) end = after
                } else prose += lines.subList(index, min(end + 1, lines.size))
                index = end + 1
            }
            flush()
            // keys a model leaves as the reply's own last line stay there, as keys
            val last = pieces.lastOrNull()
            if (last is Words && pieces.size > 1) LAST_KEYS.find(last.text)?.takeIf { CardReader.buttons(it.groupValues[2]) != null }?.let { found ->
                pieces.removeAt(pieces.lastIndex)
                if (found.groupValues[1].isNotBlank()) pieces += Words(found.groupValues[1])
                pieces += Card(found.groupValues[2])
            }
            return pieces
        }
    }
}

/** A reply that holds a card, in the parts the chat draws. */
sealed interface ReplyPart {
    data class Words(val markdown: String) : ReplyPart
    data class Drawn(val card: ChatCard) : ReplyPart

    companion object {
        /**
         * The parts of a message's `written`; null when it holds no card this app can draw, and the message's own plain
         * lines show as they always have. Total: whatever a bot wrote, it never throws.
         */
        fun of(written: String?): List<ReplyPart>? {
            if (written.isNullOrBlank()) return null
            val parts = try {
                CardPiece.of(written).map { piece ->
                    when (piece) {
                        is CardPiece.Words -> Words(piece.text.trim('\n'))
                        is CardPiece.Card -> ChatCard.read(piece.body, asked = piece.template)?.let(::Drawn)
                            ?: Words(if (CardReader.isCode(piece.body)) "```\n${piece.body}\n```" else piece.body.trim())
                    }
                }
            } catch (_: RuntimeException) {
                return null
            } catch (_: StackOverflowError) {
                return null
            }
            return parts.filterNot { it is Words && it.markdown.isBlank() }.takeIf { all -> all.any { it is Drawn } }
        }
    }
}

/** Reads a card's lines (parseCard and its helpers in shared/chat-card.ts). */
internal object CardReader {
    private const val SOURCE = 6_000
    private const val LINES = 80
    private const val BUTTONS = 3
    private const val BUTTON_TEXT = 60
    private const val SLIDERS = 4
    private const val RESULTS = 6
    private const val CHARTS = 3
    private const val POINTS = 31
    private const val ROWS = 14
    private const val STEPS = 14
    private const val TABLE_ROWS = 12
    private const val TABLE_COLUMNS = 5
    private const val LABEL = 48
    private const val TITLE = 90

    val TEMPLATES: Map<String, ChatCard.Template> = buildMap {
        fun say(template: ChatCard.Template, vararg names: String) = names.forEach { put(it, template) }
        say(ChatCard.Template.Calculator, "calculator", "calc", "slider")
        say(ChatCard.Template.Summary, "summary", "weather", "forecast", "score")
        say(ChatCard.Template.Compare, "compare", "comparison", "versus", "table")
        say(ChatCard.Template.Plan, "plan", "timeline", "schedule", "itinerary", "steps")
        say(ChatCard.Template.Checklist, "checklist", "todo", "tasks", "list")
        say(ChatCard.Template.Chart, "chart", "graph")
        say(ChatCard.Template.Progress, "progress")
        say(ChatCard.Template.Stat, "stat", "stats", "metric", "metrics")
        say(ChatCard.Template.Facts, "facts", "info", "details")
        say(ChatCard.Template.Choices, "choices", "options", "buttons")
    }

    private const val NUM = "(?:(?<=^|[\\s(,])[-−+])?(?:\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)(?:\\.\\d+)?"
    private const val SIGNS = "$€£¥₹₩₺₽₴₫฿₱₦"
    private const val MONEY = "[$SIGNS]|(?:US|CA|AU|NZ|HK|S|R|C|A)\\$|(?:Rs\\.?|CHF|USD|EUR|GBP|INR|AED|SAR)(?=\\s?\\d)"
    private const val PART_WORDS = "(?:done|completed?|full|used|spent|saved|finished|read|left|packed|paid|there|steps?|tasks?|days?|stars?|points?|pages?)"
    private fun loose(pattern: String) = cardRegex(pattern, ignoreCase = true)

    private val CODE = cardRegex("^\\s*(?:\\{\\s*[\"}\\n]|\\[\\s*[{\"\\]]|<(?:!|/?[a-z][\\w\\-]*[\\s/>])|(?:import|export|const|let|var|function|class|def|return|SELECT|#include|#!)\\b(?!\\s*:))")
    fun isCode(source: String) = CODE.containsMatchIn(source)
    private val DATED = loose("\\b(?:date|due|when|day|deadline|born|birthday|dob|starts?|ends?|expires?|expiry|depart\\w*|arriv\\w*|check[\\s\\-]?(?:in|out)|returns?|dates|holidays?|time|kick-?off)\\b")
    /** A percentage that says a rate or a change, not how much of something is done. */
    private val RATE = loose("\\b(?:change|growth|discount|interest|apr|apy|rate|inflation|tax|vat|off|tip|yield|return|margin|up|down)\\b")
    private val MONEY_ONLY = cardRegex("^(?:$MONEY)$")

    private fun number(text: String): Double = text.replace(",", "").replace('−', '-').toDoubleOrNull() ?: Double.NaN

    private val LINK = cardRegex("\\[([^\\]\\n]+)\\]\\(([^)\\s]+)\\)")
    private val ADDRESS = loose("^https?:|^mailto:")
    private val STRONG = cardRegex("(\\*\\*|__|~~)(?=\\S)(.+?)(?<=\\S)\\1")
    private val EMPHASIS = cardRegex("(?<![\\p{L}\\p{N}*])\\*(?=[^\\s*])([^*]+?)(?<=\\S)\\*(?![\\p{L}\\p{N}*])")
    private val TICKED = cardRegex("(`+)([^`]+)\\1")
    private val LEFTOVER = cardRegex("\\*\\*|\\\\(?=[*_\\[\\]#$`])")

    /** A line's words without Markdown marks; a link keeps its words and its address. */
    fun plainWords(text: String): String = text
        .replace(LINK) { m -> val (label, url) = m.destructured; if (ADDRESS.containsMatchIn(url) && url != label) "$label ($url)" else label }
        .replace(STRONG, "$2").replace(EMPHASIS, "$1").replace(TICKED, "$2").replace(LEFTOVER, "").trim()

    private class Quantity(val value: Double, val prefix: String, val suffix: String)
    private val QUANTITY = cardRegex("^($MONEY)?\\s*($NUM)\\s*([kK](?!\\p{L})|)\\s*((?!\\s*[/\\-])[\\p{L}°%/²³$€£₹.'’\\s\\-]{0,18}?)$")
    private fun quantity(text: String): Quantity? {
        val found = QUANTITY.find(text.trim()) ?: return null
        val value = number(found.groupValues[2])
        if (value.isNaN()) return null
        return Quantity(value * if (found.groupValues[3].isEmpty()) 1 else 1000, found.groupValues[1].trim(), found.groupValues[4].trim())
    }

    private val COLON = cardRegex("[:：](?!//)(?!(?<=\\d[:：])\\d)")
    private val BOLD_START = cardRegex("^(\\*\\*|__)")
    private val BOLD_END = cardRegex("(\\*\\*|__)$")

    /** Splits "Label: value" at the first colon that is not inside a time or an address. */
    private fun pair(line: String): Pair<String, String>? {
        val at = COLON.find(line)?.range?.first ?: return null
        if (at < 1) return null
        val label = plainWords(line.substring(0, at).replaceFirst(BOLD_START, "").replaceFirst(BOLD_END, ""))
        val bold = BOLD_START.find(line)?.value
        var value = line.substring(at + 1).trim()
        if (bold != null && !(at > bold.length && bold in line.substring(bold.length, at))) value = value.replaceFirst(bold, "").trim()
        return if (label.isEmpty() || size(label) > LABEL) null else label to value
    }

    private fun size(text: String) = text.codePointCount(0, text.length)

    private fun sliderStep(low: Double, high: Double, start: Double, percent: Boolean): Double {
        val range = high - low
        val places = min(4, maxOf(ChatCard.decimals(low), ChatCard.decimals(high), ChatCard.decimals(start)))
        if (places > 0) return 1 / 10.0.pow(places)
        if ((percent && range <= 12) || range <= 2) return 0.1
        val rough = range / 200
        if (rough <= 1) return 1.0
        val ten = 10.0.pow(floor(log10(rough)))
        return ten * if (rough / ten >= 5) 5 else if (rough / ten >= 2) 2 else 1
    }

    private const val TO = "(?:(?<=^[01])\\s+of\\s+(?=[^,]*,)|\\s*(?:\\.{2,}|…|–|—|→)\\s*|\\s+(?:to|through|until|-|a|à|bis|до|से)\\s+|(?<=[\\d%°])-(?=[$€£¥₹]?\\d))"
    private val SLIDER = loose("^(?:slider:?\\s*)?(?:from\\s+|between\\s+)?((?:$MONEY)?\\s*$NUM\\s*(?:[kK](?!\\p{L}))?[^\\d,;(]{0,14}?)$TO((?:$MONEY)?\\s*$NUM\\s*(?:[kK](?!\\p{L}))?[^\\d,;(]{0,18}?)\\s*(?:[,;(]\\s*(.*?)\\)?)?$")
    private val STEP_BY = loose("(?:steps?(?:\\s+of)?|by|increments?\\s+of)\\s*:?\\s*(?:$MONEY)?\\s*($NUM)[^\\d,;]*")
    private val START_WORD = loose("\\b(?:default|start(?:s|ing)?|at|initial(?:ly)?|now|current(?:ly)?|value)\\b[:=]?")
    private val EDGES = cardRegex("^[\\s,;=:]+|[\\s,;)]+$")
    private val UNIT_IN_NAME = cardRegex("\\(([^)]{1,8})\\)\\s*$|(%)\\s*$")
    private val NAMED_UNIT = cardRegex("\\s*\\([^)]{1,8}\\)\\s*$")

    /** "0 to 90, 45". The second is false without the third number: then only a formula that uses it makes it a slider. */
    private fun slider(label: String, value: String): Pair<ChatCard.Item.Slider, Boolean>? {
        if (value.length > 80) return null
        val found = SLIDER.find(plainWords(value)) ?: return null
        val low = quantity(found.groupValues[1]) ?: return null
        val high = quantity(found.groupValues[2]) ?: return null
        if (!(high.value > low.value) || high.value > 1e12) return null
        var step: Double? = null
        val rest = found.groupValues[3].replace(STEP_BY) { step = number(it.groupValues[1]); " " }.replace(START_WORD, " ").replace(EDGES, "")
        val first = if (rest.isEmpty()) null else quantity(rest) ?: return null
        if (first != null && (first.value < low.value || first.value > high.value)) return null
        val named = UNIT_IN_NAME.find(label)?.let { m -> m.groupValues[1].ifEmpty { m.groupValues[2] } }.orEmpty().trim()
        fun money(text: String) = MONEY_ONLY.containsMatchIn(text)
        val prefix = low.prefix.ifEmpty { high.prefix }.ifEmpty { first?.prefix.orEmpty() }.ifEmpty { if (money(named)) named else "" }.ifEmpty { if (money(high.suffix)) high.suffix else "" }
        val suffix = if (money(high.suffix)) "" else high.suffix.ifEmpty { low.suffix }.ifEmpty { first?.suffix.orEmpty() }.ifEmpty { if (money(named)) "" else named }
        val usable = step?.takeIf { it > 0 && it <= high.value - low.value } ?: sliderStep(low.value, high.value, first?.value ?: low.value, suffix.startsWith("%"))
        val middle = low.value + floor((high.value - low.value) / 2 / usable + 0.5) * usable
        return ChatCard.Item.Slider(
            CardFormula.nameKey(label), label.replace(NAMED_UNIT, "").ifEmpty { label }, low.value, high.value, usable, first?.value ?: middle, prefix, suffix,
        ) to (first != null)
    }

    /** A slider no result uses would move nothing, so it shows where it stands: "14/20", or "$200 ($50 – $1,000)". */
    private fun standing(slider: ChatCard.Item.Slider, asFact: Boolean = false): ChatCard.Item {
        val now = slider.shown()
        val ends = if (slider.suffix.firstOrNull()?.isLetter() == true) slider.copy(suffix = "") else slider
        val low = ends.shown(slider.min)
        val high = ends.shown(slider.max)
        val part = !asFact && slider.min in 0.0..1.0 && slider.prefix.isEmpty() && !slider.suffix.startsWith("°") && (slider.suffix != "%" || slider.max == 100.0)
        return if (part) ChatCard.Item.Progress(slider.label, if (slider.suffix == "%") now else "${ChatCard.quantityText(slider.start, "", "")}/$high", slider.start / slider.max)
        else ChatCard.Item.Fact(slider.label, "$now ($low – $high)")
    }

    private const val AMOUNT = "[\\p{L}°%/$€£₹]{0,8}"
    private val BEFORE = cardRegex("^(.{0,24}?[^\\d\\s.,+$€£¥₹\\-])?\\s*[:=]?\\s*((?:$MONEY)?\\s*$NUM\\s*[kK]?\\s*$AMOUNT)$")
    private val AFTER_LABEL = cardRegex("^(.{1,24}?)\\s*[\\s:=]\\s*((?:$MONEY)?\\s*$NUM\\s*$AMOUNT)$")
    private val HARD_CUT = cardRegex("[;|]")
    private val SOFT_CUT = cardRegex(",\\s+")

    private fun chart(label: String, value: String): List<ChatCard.Point>? {
        val words = plainWords(value)
        val whole = (if (HARD_CUT.containsMatchIn(words)) words.split(HARD_CUT) else if (SOFT_CUT.containsMatchIn(words)) words.split(SOFT_CUT) else words.split(","))
            .map { it.trim() }.dropLastWhile { it.isEmpty() }
        if (whole.size < 3 || whole.size > POINTS) return null
        val units = HashSet<String>()
        val points = whole.map { part ->
            val found = BEFORE.find(part) ?: AFTER_LABEL.find(part) ?: return null
            val read = quantity(found.groupValues[2]) ?: return null
            units += read.suffix
            ChatCard.Point(found.groupValues[1].trim(), read.value, found.groupValues[2].trim())
        }
        val labelled = points.count { it.label.isNotEmpty() }
        // "2 eggs, 100 g flour, 1 lemon" and "Jan 5, Feb 9, Mar 12" are lists, not measurements
        if ((labelled > 0 && labelled != points.size) || units.size > 1 || DATED.containsMatchIn(label)) return null
        return points
    }

    private val WHOLE_PERCENT = loose("^(\\d+(?:\\.\\d+)?)\\s*%\\s*(?:\\(.*\\)|(?:$PART_WORDS|of)\\b.*)?$")
    private val PART_OF = loose("^($MONEY)?\\s*($NUM)\\s*([\\p{L}%]{0,6})\\s*(/|\\bof\\b|\\bout of\\b)\\s*($MONEY)?\\s*($NUM)\\s*(.*)$")
    private val SHARE_AFTER = cardRegex("^[^()]*\\d[^()]*\\((\\d+(?:\\.\\d+)?)\\s*%\\)$|^[^\\d%]+[,(]\\s*(\\d+(?:\\.\\d+)?)\\s*%\\)?$")
    private val PERCENT_IN_LABEL = cardRegex("\\((\\d+(?:\\.\\d+)?)\\s*%\\)$")
    private val HAS_DIGIT = cardRegex("\\d")

    private fun ratio(label: String, value: String): Double? {
        val text = plainWords(value)
        PERCENT_IN_LABEL.find(label)?.let { m -> val share = number(m.groupValues[1]); if (HAS_DIGIT.containsMatchIn(text) && share <= 100) return share / 100 }
        (WHOLE_PERCENT.find(text) ?: SHARE_AFTER.find(text))?.let { m ->
            val share = number(m.groupValues.drop(1).first { it.isNotEmpty() })
            return if (share <= 100 && !RATE.containsMatchIn(label)) share / 100 else null
        }
        val part = PART_OF.find(text)?.groupValues ?: return null
        val done = number(part[2])
        val all = number(part[6])
        val tail = part[7].trim()
        if (!(all > 0) || done < 0 || done > all) return null
        if (part[4] == "/") {
            if (DATED.containsMatchIn(label)) return null
            val same = if (part[3].isEmpty()) "%" else Regex.escape(part[3])
            if (tail.isNotEmpty() && !Regex("^(?:\\(.*\\)|,.*|$PART_WORDS(?:\\s*[,(].*)?|$same)$", RegexOption.IGNORE_CASE).containsMatchIn(tail)) return null
        }
        return done / all
    }

    private val CELL_CUT = cardRegex("(?<!\\\\)\\|")
    private val CELL_END = cardRegex("(?<!\\\\)\\|$")
    private val RULE_ROW = cardRegex("^\\s*\\|?\\s*:?-{2,}:?\\s*(?:\\|\\s*:?-{2,}:?\\s*)*\\|?\\s*$")
    private fun cells(line: String) = line.trim().removePrefix("|").replace(CELL_END, "").split(CELL_CUT).map { it.replace("\\|", "|").trim() }

    private class TableRead(val rows: List<List<String>>, val head: Boolean, val next: Int)

    /** Reads rows from [at]; null when the lines there are not a table. */
    private fun table(lines: List<String>, at: Int): TableRead? {
        val block = lines.drop(at).takeWhile { '|' in it }
        val head = block.getOrNull(1)?.let(RULE_ROW::containsMatchIn) == true
        val rows = block.filterNot(RULE_ROW::containsMatchIn).map(::cells)
        val width = rows.maxOfOrNull { it.size } ?: 0
        if (rows.size < 2 || width !in 2..TABLE_COLUMNS || rows.size > TABLE_ROWS + 1) return null
        if (!head && rows.any { it.size != width }) return null
        return TableRead(rows.map { it + List(width - it.size) { "" } }, head, at + block.size)
    }

    private val BULLET = cardRegex("^(?:[-*+•▪◦‣·]|\\d{1,3}[.)])\\s+")
    private val BOX = cardRegex("^(?:(?:[-*+•]|\\d{1,3}[.)])\\s*)?\\[\\s?([ xX✓✔vV]?)\\s?\\]\\s+(\\S.*)$")
    private val TICK = cardRegex("^(?:[-*+•]\\s*)?(✅|☑️?|✔️?|✓|🗹|☐|⬜️?|◻️?|🔲)\\s*(\\S.*)$")
    private val TICKED_MARKS = listOf("✅", "☑", "✔", "✓", "🗹")
    private val BUTTON_LINE = cardRegex("^(?:\\[[^\\]\\[\\n]+\\](?:\\([^()\\n]*\\))?[\\s,|/·•]*)+$")
    private val BUTTON_LEAD = loose("^(?:buttons?|actions?|options?)\\s*:\\s*(?=\\[)")
    private val BUTTON = cardRegex("\\[([^\\]\\[\\n]+)\\](?:\\(([^()\\n]*)\\))?")
    private val GOES_AWAY = loose("^\\s*(?:[a-z][a-z\\d+.\\-]*:|/|www\\.)")
    private val BUTTON_NAME = loose("^\\s*button\\s*:\\s*")
    private val SPOKEN = cardRegex("[\\p{L}\\p{N}]")

    fun buttons(line: String): List<String>? {
        val bare = line.replaceFirst(BULLET, "").replaceFirst(BUTTON_LEAD, "")
        if (bare.length > 600 || !BUTTON_LINE.containsMatchIn(bare)) return null
        return BUTTON.findAll(bare).toList().map { m ->
            if (m.groups[2] != null && GOES_AWAY.containsMatchIn(m.groupValues[2])) return null
            val words = plainWords(m.groupValues[1].replaceFirst(BUTTON_NAME, ""))
            if (!SPOKEN.containsMatchIn(words) || words.equals("x", ignoreCase = true) || size(words) > BUTTON_TEXT) return null
            words
        }.ifEmpty { null }
    }

    private class Equation(val line: String, val label: String, val source: String, val loose: Boolean)
    private val EQUATION = cardRegex("^(?:\\*\\*)?([^=≈≅:<>!]{1,60}?)(?:\\*\\*)?\\s*:?\\s*(?<![<>!=])[=≈≅](?![=>])\\s*(\\S.*)$")
    private val HAS_OPERATOR = cardRegex("[-+*/^×÷(]")
    private val EQUALS = cardRegex("\\s*[=≈≅]\\s*")

    /** "Name = arithmetic", or "Name: arithmetic" when the card has names to reckon with. */
    private fun equation(line: String): Equation? {
        val bare = line.replaceFirst(BULLET, "")
        EQUATION.find(bare)?.let { return Equation(line, plainWords(it.groupValues[1]), it.groupValues[2].removeSuffix("**"), loose = false) }
        val split = pair(bare) ?: return null
        return if (HAS_OPERATOR.containsMatchIn(split.second)) Equation(line, split.first, split.second, loose = true) else null
    }

    /** "a * b = 40.8 m" keeps the arithmetic; the worked-out number after it only lends its unit. */
    private fun compile(source: String, names: Map<String, FormulaName>): CardFormula? {
        CardFormula.compile(source, names)?.let { return it }
        val parts = source.split(EQUALS)
        val worked = if (parts.size == 2) quantity(plainWords(parts[1])) else null
        val formula = worked?.let { CardFormula.compile(parts[0], names) } ?: return null
        return formula.copy(unit = formula.unit.ifEmpty { worked.suffix }, currency = formula.currency.ifEmpty { worked.prefix })
    }

    private const val WEEKDAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day"
    private const val CLOCK = "\\d{1,2}(?:[:.]\\d\\d)?\\s?(?:[ap]\\.?m\\.?)?"
    private val TICK_LABEL = loose("^(?:.{1,4}|(?:19|20)\\d\\d|$WEEKDAY|(?:day|week|month|year|round|q)\\s?\\d{1,3})$")
    private val WHEN = loose(
        "^(?:(?:day|week|month|step|phase|stage|part|hour|minute|year)\\s?\\d{1,3}(?:\\s?[-–]\\s?\\d{1,3})?|$CLOCK(?:\\s?[-–]\\s?$CLOCK)?" +
            "|(?:early |late |mid-?)?(?:morning|afternoon|evening|night|noon|midday|lunch|dinner|breakfast)|today|tomorrow|tonight|now|next|then|later|$WEEKDAY" +
            "|mon|tue|wed|thu|fri|sat|sun|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.? \\d{1,2})(?:\\s?\\(.{1,20}\\))?$",
    )
    private val WARMTH = cardRegex("([-−]?\\d{1,3}(?:\\.\\d)?)\\s*°\\s?([CF]?)")
    private val SCORE = cardRegex("^(\\p{L}[^\\d:]{0,28}?)\\s+(\\d{1,3})\\s*[-–:]\\s*(\\d{1,3})\\s+(\\p{L}[^\\d:]{0,28})$")
    private val COUNTED = loose("^(?:days?|weeks?|months?|years?|hours?|hrs?|min(?:ute)?s?|people|persons?|times|am|pm|km|miles?|percent|steps?|nights?|guests?|items?)\\b")
    private val DAY_WORDS = loose("\\b(?:to|high|low|and|of)\\b")
    private val DAY_EDGES = cardRegex("^[\\s,;/|–\\-]+|[\\s,;/|–\\-]+$")
    private val NO_WORDS = cardRegex("^[\\s,;/|–:\\-]*$")
    private val SPACES = cardRegex("\\s+")
    private val TWO_LETTERS = cardRegex("\\p{L}{2}")

    private fun score(text: String, label: String = ""): ChatCard.Item.Score? {
        val m = SCORE.find(plainWords(text))?.groupValues ?: return null
        if (COUNTED.containsMatchIn(m[4])) return null
        return ChatCard.Item.Score(label, ChatCard.Side(m[1].trim(), m[2].toIntOrNull() ?: return null), ChatCard.Side(m[4].trim(), m[3].toIntOrNull() ?: return null))
    }

    private fun day(item: ChatCard.Item): ChatCard.Item.Day? {
        if (item !is ChatCard.Item.Fact || !(TICK_LABEL.containsMatchIn(item.label) || WHEN.containsMatchIn(item.label))) return null
        val value = plainWords(item.value)
        val marks = WARMTH.findAll(value).toList()
        if (marks.size !in 1..2) return null
        val degrees = marks.map { number(it.groupValues[1]) }
        val text = value.replace(WARMTH, " ").replace(DAY_WORDS, " ").replace(DAY_EDGES, "").replace(SPACES, " ")
        return ChatCard.Item.Day(
            item.label, item.value, if (NO_WORDS.containsMatchIn(text)) "" else text, degrees.min().takeIf { degrees.size > 1 }, degrees.max(),
            "°" + marks.firstOrNull { it.groupValues[2].isNotEmpty() }?.groupValues?.get(2).orEmpty(),
        )
    }

    private fun event(item: ChatCard.Item): ChatCard.Item.Event? =
        (item as? ChatCard.Item.Fact)?.takeIf { WHEN.containsMatchIn(it.label) && TWO_LETTERS.containsMatchIn(it.value) }?.let { ChatCard.Item.Event(it.label, it.value) }

    private val BARE_PERCENT = cardRegex("^[\\d.]+\\s*%$")
    private val NUMBERED = cardRegex("^(\\d{1,3})[.)]\\s+(\\S.*)$")
    private val VERSUS = loose("\\s+(?:vs\\.?|versus)\\s+")
    private val SIDES = loose("\\s+(?:vs\\.?|versus)\\s+|\\s+\\|\\s+")

    /** "A vs B" as its two names. */
    fun versus(title: String): List<String> = title.split(VERSUS)

    /**
     * Lines that only mean something together: a week of numbers is a chart, a week of weather a forecast, times and what
     * happens then a plan, "48MP vs 50MP" down a column a comparison.
     */
    private fun gather(read: List<ChatCard.Item>, asked: ChatCard.Template?): List<ChatCard.Item> {
        val title = read.firstNotNullOfOrNull { (it as? ChatCard.Item.Title)?.text }
        val parts = read.filterIsInstance<ChatCard.Item.Progress>()
        val numbers = read.count { it is ChatCard.Item.Fact && ChatCard.isFigure(it.value) }
        // "Returns: 3.1%" among other plain numbers is one more of them, not how far something is
        val items = if (parts.size == 1 && numbers >= 2 && BARE_PERCENT.containsMatchIn(parts[0].value))
            read.map { if (it is ChatCard.Item.Progress) ChatCard.Item.Fact(it.label, it.value) else it } else read
        val out = ArrayList<ChatCard.Item>()
        var index = 0
        /** The run from here that [take] accepts, if it is long enough. */
        fun <T : Any> run(least: Int, take: (ChatCard.Item) -> T?): List<T>? {
            val found = ArrayList<T>()
            for (at in index until items.size) found += take(items[at]) ?: break
            return found.takeIf { it.size >= least }
        }
        while (index < items.size) {
            val item = items[index]
            val score = when (item) {
                is ChatCard.Item.Title -> score(item.text)
                is ChatCard.Item.Text -> score(item.text)
                is ChatCard.Item.Fact -> score(item.value, item.label)
                else -> null
            }
            if (score != null) { out += score; index++; continue }
            if (item is ChatCard.Item.Text) {
                val steps = item.text.split("\n").map(NUMBERED::find)
                if (steps.size >= 2 && steps.all { it != null }) { steps.forEach { out += ChatCard.Item.Event(it!!.groupValues[1], it.groupValues[2]) }; index++; continue }
            }
            var unit: String? = null
            val points = run(4) { one ->
                val fact = one as? ChatCard.Item.Fact
                val amount = fact?.takeIf { TICK_LABEL.containsMatchIn(it.label) }?.let { quantity(plainWords(it.value)) }
                if (fact == null || amount == null) return@run null
                val own = amount.prefix + amount.suffix
                if (unit == null) unit = own
                if (unit != own) null else ChatCard.Point(fact.label, amount.value, plainWords(fact.value))
            }
            if (points != null && points.size <= POINTS) { out += ChatCard.Item.Chart("", points); index += points.size; continue }
            val group = run(3, ::day) ?: run(2) { one -> event(one) ?: (one as? ChatCard.Item.Fact)?.takeIf { asked == ChatCard.Template.Plan }?.let { ChatCard.Item.Event(it.label, it.value) } }
            if (group != null) { out += group; index += group.size; continue }
            val sides = run(2) { one -> (one as? ChatCard.Item.Fact)?.let { fact -> fact.value.split(SIDES).takeIf { it.size == 2 }?.let { listOf(fact.label) + it } } }
            if (sides != null) {
                val heads = title?.let(::versus)?.takeIf { it.size == 2 }
                out += ChatCard.Item.Table(listOfNotNull(heads?.let { listOf("") + it }) + sides, heads != null)
                index += sides.size
                continue
            }
            out += item
            index++
        }
        return out
    }

    private fun template(items: List<ChatCard.Item>, asked: ChatCard.Template?): ChatCard.Template {
        if (items.any { it is ChatCard.Item.Slider || it is ChatCard.Item.Result }) return ChatCard.Template.Calculator
        if (items.any { it is ChatCard.Item.Day || it is ChatCard.Item.Score }) return ChatCard.Template.Summary
        val facts = items.filterIsInstance<ChatCard.Item.Fact>()
        var most = ChatCard.Template.Choices
        var size = 0
        // one step or one time beside other things is an aside
        fun weigh(template: ChatCard.Template, count: Int, least: Int = 2) { if (count >= least && count > size) { most = template; size = count } }
        weigh(ChatCard.Template.Compare, items.sumOf { (it as? ChatCard.Item.Table)?.rows?.size ?: 0 })
        weigh(ChatCard.Template.Plan, items.count { it is ChatCard.Item.Event })
        weigh(ChatCard.Template.Checklist, items.count { it is ChatCard.Item.Step })
        weigh(ChatCard.Template.Chart, if (items.any { it is ChatCard.Item.Chart }) 6 else 0, 1)
        weigh(ChatCard.Template.Progress, items.count { it is ChatCard.Item.Progress }, 1)
        if (size >= max(1, facts.size)) return most
        if (facts.isNotEmpty()) return when {
            asked == ChatCard.Template.Stat -> ChatCard.Template.Stat
            asked == ChatCard.Template.Facts || facts.size > 4 || !facts.all { ChatCard.isFigure(it.value) } -> ChatCard.Template.Facts
            else -> ChatCard.Template.Stat
        }
        return if (size > 0) most else if (items.any { it is ChatCard.Item.Step }) ChatCard.Template.Checklist else ChatCard.Template.Choices
    }

    /** A line as it was read; an equation waits until every name of the card is known. */
    private class Draft(var item: ChatCard.Item?, val equation: Equation? = null) {
        /** What a slider shows as when no result uses it. */
        var still: ChatCard.Item? = null
    }

    private val DEGREES = loose("\\b(?:angle|deg(?:rees?)?|theta|tilt|slope|pitch|bearing|latitude)\\b|[θ°]|winkel|ángulo|angolo|угол")
    private val QUOTE = cardRegex("^\\s*>\\s?")
    private val RULE = cardRegex("^(?:[-*_=]\\s*){3,}$")
    private val FENCE_LINE = cardRegex("^(`{3,}|~{3,})$")
    private val SAID = loose("^(?:template|layout|type|card)\\s*:\\s*([a-z]+)$")
    private val PLAIN_BULLET = cardRegex("^[-*+•]\\s+(?!\\[)")
    private val HEADINGS = listOf(
        cardRegex("^#{1,6}\\s*(?=[^\\s#\\d])(.+?)\\s*#*$"), cardRegex("^#{1,6}\\s+(.+?)\\s*#*$"),
        cardRegex("^(?:\\*\\*|__)([^*_]+?):?(?:\\*\\*|__):?$"), loose("^title\\s*[:=]\\s*(.+)$"),
    )
    private val STARTS_NUMBERED = cardRegex("^\\d{1,3}[.)]\\s")
    private val SHARE_IN_LABEL = cardRegex("^(.*\\S)\\s*(\\(\\d+(?:\\.\\d+)?\\s*%\\))$")
    private val ENDS_SENTENCE = cardRegex("[.!?,;]$")
    private val RECKONED = cardRegex("\\d\\s*[-+*/^×÷]|\\(")
    private val RESULT_UNIT = cardRegex("\\(([^)]{2,8}|[%°$€£₹mgshLWVANJ])\\)\\s*$")
    private val ANY_BRACKET = cardRegex("\\s*\\([^)]*\\)\\s*$")
    private val NO_ARITHMETIC = cardRegex("^[^\\-+*/^()=]+$")
    private val ASKS_AGAIN = loose("^(?:re-?)?(?:(?:calculate|compute)\\b.{0,30}|(?:update|submit|reset)(?:\\s+(?:it|now|again|my \\w+))?)$")

    fun read(source: String, open: Boolean, wanted: ChatCard.Template?): ChatCard? {
        if (source.length > SOURCE || CODE.containsMatchIn(source)) return null
        var asked = wanted
        val lines = source.replace("\r\n", "\n").replace('\r', '\n').split("\n").map { it.replaceFirst(QUOTE, "").trim() }.toMutableList()
        if (lines.count { it.isNotEmpty() } > LINES) return null
        val drafts = ArrayList<Draft>()
        fun put(item: ChatCard.Item) = Draft(item).also { drafts += it }
        fun asText(text: String, gap: Boolean = false) {
            val last = drafts.lastOrNull()
            val words = last?.item as? ChatCard.Item.Text
            if (words != null) last.item = ChatCard.Item.Text(words.text + (if (gap) "\n\n" else "\n") + text) else put(ChatCard.Item.Text(text))
        }
        fun count(test: (ChatCard.Item?) -> Boolean) = drafts.count { test(it.item) }
        val first = lines.indexOfFirst { it.isNotEmpty() }
        if (first >= 0) SAID.find(lines[first])?.let { TEMPLATES[it.groupValues[1].lowercase()] }?.let { if (asked == null) asked = it; lines[first] = "" }

        var blank = false
        var index = -1
        while (++index < lines.size) {
            val line = lines[index]
            val gap = blank
            blank = line.isEmpty()
            if (line.isEmpty() || RULE.containsMatchIn(line) || FENCE_LINE.containsMatchIn(line)) continue

            val table = if ('|' in line) table(lines, index) else null
            if (table != null) {
                if (table.rows[0].size == 2 && !table.head && table.rows.all { it[0].isNotEmpty() && it[1].isNotEmpty() }) table.rows.forEach { put(ChatCard.Item.Fact(plainWords(it[0]), it[1])) }
                else put(ChatCard.Item.Table(table.rows, table.head))
                index = table.next - 1
                continue
            }

            val steps = count { it is ChatCard.Item.Step }
            if (asked == ChatCard.Template.Checklist && PLAIN_BULLET.containsMatchIn(line) && steps < STEPS) { put(ChatCard.Item.Step(line.replaceFirst(BULLET, ""), false)); continue }

            val heading = HEADINGS.firstNotNullOfOrNull { it.find(line) }?.let { plainWords(it.groupValues[1]) }
            if (!heading.isNullOrEmpty() && size(heading) <= TITLE) { put(if (drafts.isEmpty()) ChatCard.Item.Title(heading) else ChatCard.Item.Section(heading)); continue }

            val box = BOX.find(line)
            val tick = if (box == null) TICK.find(line) else null
            val step = box ?: tick
            if (step != null) {
                val done = if (box != null) box.groupValues[1].isNotBlank() else TICKED_MARKS.any { step.groupValues[1].startsWith(it) }
                if (steps < STEPS) put(ChatCard.Item.Step(step.groupValues[2], done)) else asText(line, gap)
                continue
            }

            val keys = buttons(line)
            if (keys != null) {
                keys.forEach { if (count { i -> i is ChatCard.Item.Button } < BUTTONS) put(ChatCard.Item.Button(it)) else asText(it, gap) }
                continue
            }

            val numbered = STARTS_NUMBERED.containsMatchIn(line)
            val bare = if (numbered) line else line.replaceFirst(BULLET, "")
            val sum = if (numbered) null else equation(line)
            if (sum != null && !sum.loose) { drafts += Draft(null, sum); continue }
            val split = if (numbered) null else pair(bare)
            if (split != null) {
                val (label, value) = split
                if (value.isEmpty()) { put(ChatCard.Item.Section(label)); continue }
                val sliders = count { it is ChatCard.Item.Slider }
                val slider = if (sliders < SLIDERS) slider(label, value) else null
                if (slider != null) {
                    val (made, sure) = slider
                    put(made).still = if (!open || !sure) (if (sure) standing(made) else ChatCard.Item.Fact(label, value)) else null
                    continue
                }
                if (sum != null && sliders > 0 && quantity(plainWords(value)) == null) { drafts += Draft(null, sum); continue }
                val points = if (count { it is ChatCard.Item.Chart } < CHARTS) chart(label, value) else null
                if (points != null) { put(ChatCard.Item.Chart(label, points)); continue }
                if (count { it is ChatCard.Item.Fact || it is ChatCard.Item.Progress } >= ROWS) { asText(line, gap); continue }
                val ratio = ratio(label, value)
                val share = if (ratio != null) SHARE_IN_LABEL.find(label)?.groupValues else null
                put(
                    if (ratio == null) ChatCard.Item.Fact(label, value)
                    else ChatCard.Item.Progress(share?.get(1) ?: label, plainWords(value) + (share?.let { " ${it[2]}" } ?: ""), ratio),
                )
                continue
            }
            if (drafts.isEmpty() && !numbered && bare == line && size(line) <= 60 && !ENDS_SENTENCE.containsMatchIn(line) && lines.drop(index + 1).any { it.isNotEmpty() })
                put(ChatCard.Item.Title(plainWords(line).ifEmpty { line }))
            else asText(line, gap)
        }
        return reckoned(drafts, open, asked)
    }

    /** The drafts with their sums worked out, gathered into a card. */
    private fun reckoned(drafts: List<Draft>, open: Boolean, asked: ChatCard.Template?): ChatCard? {
        val names = LinkedHashMap<String, FormulaName>()
        val constants = LinkedHashMap<String, Double>()
        var sign = ""
        for (draft in drafts) {
            val item = draft.item
            if (item is ChatCard.Item.Slider) {
                names[item.key] = FormulaName(item.label, item.suffix.startsWith("%"), DEGREES.containsMatchIn("${item.label} ${item.suffix}"), item.prefix.isNotEmpty())
                sign = sign.ifEmpty { item.prefix }
                continue
            }
            val (label, value) = when {
                draft.equation != null -> draft.equation.label to draft.equation.source
                item is ChatCard.Item.Fact -> item.label to item.value
                item is ChatCard.Item.Progress -> item.label to item.value
                else -> continue
            }
            val amount = quantity(plainWords(value))
            val key = CardFormula.nameKey(label)
            if (draft.equation != null && drafts.any { it !== draft && it.equation != null && CardFormula.nameKey(it.equation.label) == key }) continue
            if (amount == null || key in names || names.size > 40 || key.none { it.isLetter() }) continue
            names[key] = FormulaName(label, amount.suffix.startsWith("%"), DEGREES.containsMatchIn("$label ${amount.suffix}"), amount.prefix.isNotEmpty())
            constants[key] = amount.value
            sign = sign.ifEmpty { amount.prefix }
        }

        // a result may use one written below it, so go round until nothing new compiles
        val results = LinkedHashMap<Draft, ChatCard.Item.Result>()
        for (pass in 0 until RESULTS) {
            val before = results.size
            for (draft in drafts) {
                val sum = draft.equation ?: continue
                if (draft in results || results.size >= RESULTS) continue
                val formula = compile(sum.source, names) ?: continue
                if (formula.uses.isEmpty() && (sum.loose || !RECKONED.containsMatchIn(sum.source))) continue
                val key = CardFormula.nameKey(sum.label)
                if (key in names || sum.label.isEmpty()) continue
                val inName = RESULT_UNIT.find(sum.label)?.groupValues?.get(1).orEmpty()
                val money = MONEY_ONLY.containsMatchIn(inName)
                val made = formula.copy(unit = formula.unit.ifEmpty { if (money) "" else inName })
                val prefix = formula.currency.ifEmpty { if (money) inName else if (formula.money && made.unit.isEmpty()) sign.ifEmpty { "$" } else "" }
                results[draft] = ChatCard.Item.Result(key, if (inName.isNotEmpty()) sum.label.replace(ANY_BRACKET, "") else sum.label, made, prefix)
                names[key] = FormulaName(sum.label, percent = made.unit == "%", money = formula.money)
            }
            if (results.size == before) break
        }

        val moving = drafts.mapNotNullTo(HashSet()) { (it.item as? ChatCard.Item.Slider)?.key } + results.values.map { it.key }
        val used = results.values.flatMapTo(HashSet()) { it.formula.uses }
        // with a sum nobody could reckon, a slider was one of its numbers, not how far something is
        val lost = drafts.any { it.equation != null && it !in results }
        val items = ArrayList<ChatCard.Item>()
        for (draft in drafts) {
            val item = draft.item
            // a live answer needs no key that asks for it
            if (item is ChatCard.Item.Button && results.isNotEmpty() && ASKS_AGAIN.containsMatchIn(item.text)) continue
            val sum = draft.equation
            if (sum != null) {
                val result = results[draft]
                if (result != null) {
                    val working = result.key in used && (size(result.label) <= 2 || "_" in result.label ||
                        (!result.formula.money && result.formula.unit.isEmpty() && results.values.any { it.formula.money }))
                    items += if (working) result.copy(working = true) else result
                    continue
                }
                val written = pair(sum.line.replaceFirst(BULLET, "")) ?: if (NO_ARITHMETIC.containsMatchIn(sum.source)) sum.label to sum.source else null
                if (CardFormula.nameKey(sum.label) in moving && quantity(plainWords(sum.source)) != null) continue // a still copy of a number that moves
                if (written != null && written.first.isNotEmpty() && written.second.isNotEmpty()) items += ChatCard.Item.Fact(written.first, written.second)
                else {
                    val last = items.lastOrNull()
                    if (last is ChatCard.Item.Text) items[items.lastIndex] = ChatCard.Item.Text("${last.text}\n${sum.line}") else items += ChatCard.Item.Text(sum.line)
                }
            } else if (item is ChatCard.Item.Slider && draft.still != null && item.key !in used) items += if (lost && draft.still is ChatCard.Item.Progress) standing(item, asFact = true) else draft.still!!
            else if (item != null) items += item
        }
        val shown = gather(items, asked)
        // a card still being written may have only its title yet
        val says = shown.any { it !is ChatCard.Item.Text && (open || (it !is ChatCard.Item.Title && it !is ChatCard.Item.Section)) }
        return if (says) ChatCard(shown, constants, template(shown, asked)) else null
    }
}
