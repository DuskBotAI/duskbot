package bot.dusk.core.cards

import java.text.Normalizer
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sqrt

/**
 * The arithmetic a chat card's results use: a port of shared/card-formula.ts (numbers, names, + - * / ^ %, brackets and
 * a fixed list of functions). Security: a closed grammar walked by hand; a bot's text is never run as code.
 */
sealed interface CardSum {
    data class Num(val value: Double) : CardSum
    data class Name(val key: String) : CardSum
    data class Op(val operator: String, val parts: List<CardSum>) : CardSum {
        constructor(operator: String, vararg parts: CardSum) : this(operator, parts.toList())
    }
}

/** A name a formula may use; [percent]: 18 stands for 18%. */
data class FormulaName(val label: String, val percent: Boolean = false, val degrees: Boolean = false, val money: Boolean = false)

data class CardFormula(
    val sum: CardSum,
    val uses: Set<String>,
    /** The words after the arithmetic, e.g. "m" in `20 / 4 m`. */
    val unit: String,
    /** A currency sign written in the arithmetic itself. */
    val currency: String,
    /** The parts say the result is an amount of money. */
    val money: Boolean,
) {
    companion object {
        fun compile(source: String, names: Map<String, FormulaName>): CardFormula? {
            whole(source, names)?.let { return it }
            val remark = REMARK.find(source) ?: return null
            val inner = whole(remark.groupValues[1], names) ?: return null
            return if (inner.unit.isEmpty()) inner.copy(unit = remark.groupValues[2]) else null
        }

        private fun whole(source: String, names: Map<String, FormulaName>): CardFormula? {
            if (source.isBlank() || source.length > MAX_SOURCE) return null
            val currency = CURRENCY.find(source)?.value.orEmpty()
            val written = plainMaths(source.replace(CURRENCY, " ")).trim()
            // "part / whole * 100 %" already is the percentage: that sign is its unit
            val asPercent = AS_PERCENT.containsMatchIn(written)
            val text = if (asPercent) written.dropLast(1) else written
            return try {
                val reader = Reader(text, names, !SHARES.containsMatchIn(text))
                val node = reader.sum()
                val unit = if (asPercent) "%" else reader.rest()
                // "monthly savings growth formula" is a phrase that happens to start with a name
                val sum = if (unit.isNotEmpty()) text.dropLast(unit.length) else text
                if (unit.isNotEmpty() && (!UNIT.containsMatchIn(unit) || unit.split(SPACES).size > 3 || !ARITHMETIC.containsMatchIn(sum))) return null
                CardFormula(node.sum, reader.uses, unit.replace(BRACKETED, "$1").trim(), currency, currency.isNotEmpty() || node.money == 1)
            } catch (_: Unreadable) { null }
        }

        /** What a sum comes to for these values; NaN when a name has none. */
        fun reckon(sum: CardSum, values: Map<String, Double>): Double = when (sum) {
            is CardSum.Num -> sum.value
            is CardSum.Name -> values[sum.key] ?: Double.NaN
            is CardSum.Op -> {
                val all = sum.parts.map { reckon(it, values) }
                val a = all.getOrElse(0) { Double.NaN }
                val b = all.getOrElse(1) { Double.NaN }
                when (sum.operator) {
                    "+" -> a + b
                    "-" -> if (all.size == 1) -a else a - b
                    "*" -> a * b
                    "/" -> a / b
                    "%" -> a.rem(b)
                    "^" -> a.pow(b)
                    else -> (FUNCTIONS[sum.operator]?.invoke(all) ?: Double.NaN).let { if (abs(it) < 1e-12) 0.0 else it }
                }
            }
        }

        /** Two spellings of one name share a key: "Loan amount ($)", "loan_amount" and "LoanAmount". "Tip %" and "Tip" are two. */
        fun nameKey(name: String): String {
            val words = wordsOf(name)
            return words.joinToString("").ifEmpty { name.trim().lowercase() } + if (isShare(name) && words.isNotEmpty()) "%" else ""
        }

        private const val MAX_SOURCE = 320
        private const val MAX_DEPTH = 24
        private const val RAD = Math.PI / 180
        private val SPACES = cardRegex("\\s+")
        private val CURRENCY = cardRegex("[$€£¥₹₩₺₽₴₫฿₱₦]")
        private val REMARK = cardRegex("^(.*\\S)\\s*\\((\\p{L}[\\p{L}\\s.%]{0,27})\\)$")
        private val AS_PERCENT = cardRegex("(?<![\\d.])100\\s*\\)*\\s*%$")
        private val ARITHMETIC = cardRegex("[\\d+*/^()\\-]")
        private val BRACKETED = cardRegex("^\\((.*)\\)$")
        /** What may follow the arithmetic: a unit or a short remark, never another operator. */
        private val UNIT = cardRegex("^\\(?(?=[^\\d\\s])[\\p{L}\\p{M}°%/²³.\\s'’]{1,28}(?:\\^?[23])?\\)?$")
        /** A formula that turns a percentage into a share itself. */
        private val SHARES = cardRegex("(?<![\\d.])(?:100|1200|5200|36500)(?![\\d.])|(?<!\\d)0?\\.01(?!\\d)")
        private val WORD = cardRegex("[\\p{L}\\p{M}\\p{N}]+")
        private val IN_BRACKETS = cardRegex("\\([^)]*\\)")
        private val SHARE = cardRegex("%\\s*$")

        private val FUNCTIONS: Map<String, (List<Double>) -> Double> = mapOf(
            "sqrt" to { a -> sqrt(a[0]) }, "cbrt" to { a -> Math.cbrt(a[0]) }, "abs" to { a -> abs(a[0]) }, "floor" to { a -> floor(a[0]) },
            "ceil" to { a -> kotlin.math.ceil(a[0]) }, "ceiling" to { a -> kotlin.math.ceil(a[0]) }, "exp" to { a -> kotlin.math.exp(a[0]) },
            "ln" to { a -> kotlin.math.ln(a[0]) }, "log" to { a -> kotlin.math.log10(a[0]) }, "log10" to { a -> kotlin.math.log10(a[0]) },
            "log2" to { a -> kotlin.math.log2(a[0]) }, "pow" to { a -> a[0].pow(a.getOrElse(1) { Double.NaN }) },
            "sin" to { a -> kotlin.math.sin(a[0]) }, "cos" to { a -> kotlin.math.cos(a[0]) }, "tan" to { a -> kotlin.math.tan(a[0]) },
            "asin" to { a -> kotlin.math.asin(a[0]) }, "acos" to { a -> kotlin.math.acos(a[0]) }, "atan" to { a -> kotlin.math.atan(a[0]) },
            "round" to { a -> val by = 10.0.pow(a.getOrElse(1) { 0.0 }.let { if (it.isNaN()) 0.0 else kotlin.math.truncate(it) }.coerceIn(0.0, 8.0)); floor(a[0] * by + 0.5) / by },
            "min" to { a -> a.min() }, "max" to { a -> a.max() }, "sum" to { a -> a.sum() }, "avg" to { a -> a.average() },
        )
        private val TURNS = setOf("sin", "cos", "tan")
        private val UNTURNS = mapOf("asin" to "asin", "acos" to "acos", "atan" to "atan", "arcsin" to "asin", "arccos" to "acos", "arctan" to "atan")
        private val ANGLES = setOf("rad", "radians", "deg", "degrees")

        private fun wordsOf(name: String): List<String> =
            WORD.findAll(Normalizer.normalize(name.replace(IN_BRACKETS, " "), Normalizer.Form.NFKC).lowercase()).map { it.value }.toList()
        private fun isShare(name: String) = SHARE.containsMatchIn(name)

        private val ESCAPED = cardRegex("\\\\([*_^%$])")
        private val POWER = cardRegex("\\*\\*(?=\\s*[\\d(\\-])")
        private fun plainMaths(source: String): String = source
            .replace(ESCAPED, "$1").replace("`", "").replace(POWER, "^")
            .replace(cardRegex("[×·∙⋅]"), "*").replace('÷', '/').replace(cardRegex("[−–—]"), "-")
            .replace("²", "^2").replace("³", "^3").replace("√", " sqrt ").replace("π", " pi ")
            .replace('[', '(').replace('{', '(').replace(']', ')').replace('}', ')')

        private class Unreadable : Exception()

        /** [money] is the power of money in the value: price * count is 1, price / price is 0. */
        private data class Node(
            val sum: CardSum, val money: Int = 0, val percent: Boolean = false, val names: List<String> = emptyList(), val pi: Boolean = false, val largest: Double = 0.0,
        ) {
            fun with(b: Node, sum: CardSum, money: Int = 0, percent: Boolean = false) =
                Node(sum, money, percent, (names + b.names).take(64), pi || b.pi, max(largest, b.largest))
        }

        private val DEGREE = cardRegex("^°\\s?[CFK]\\b")
        private val AFTER_PERCENT = cardRegex("^[-+*/^),]|^of\\s", ignoreCase = true)
        private val OF = cardRegex("^of\\s", ignoreCase = true)
        private val NUMBER = cardRegex("^(?:\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)(?:\\.\\d+)?(?:e[-+]?\\d{1,3})?|^\\.\\d+", ignoreCase = true)
        private val CONSTANT = cardRegex("^(?:pi|e)(?![\\p{L}\\p{N}])", ignoreCase = true)
        private val UNIT_WORD = cardRegex("^\\p{L}[\\p{L}\\p{M}]{2,}$")
        private val FUNCTION_WORD = cardRegex("^[a-z]+(?:10|2)?", ignoreCase = true)
        private val STARTS_NAME = cardRegex("^[\\p{L}\\p{N}]")
        private val STILL_NAME = cardRegex("^[\\p{L}\\p{N}_]")
        private val MEANS_SHARE = cardRegex("^[^+*/^()\\-]*%")
        private val GAP = cardRegex("^[\\s_.\\-]*")
        private val SHARE_MARK = cardRegex("^\\s*%")
        private val UNIT_MARK = cardRegex("^\\s*\\(\\s*[\\p{L}%°$€£/ ]{1,12}\\s*\\)(?!\\s*[\\p{L}\\d(])")
        private val NAME_WORD = cardRegex("^[\\p{L}\\p{M}][\\p{L}\\p{M}\\p{N}]*")
        private val UNIT_DRESS = cardRegex("[\\s()]")

        private class Reader(private val text: String, private val names: Map<String, FormulaName>, private val scalePercent: Boolean) {
            private class Known(val key: String, val words: List<String>, val share: Boolean)
            private class Found(val key: String, val length: Int)

            private var at = 0
            private var depth = 0
            private var calls = 0
            val uses = LinkedHashSet<String>()
            private val known = names.map { (key, name) -> Known(key, wordsOf(name.label), isShare(name.label)) }.filter { it.words.isNotEmpty() }
                .sortedByDescending { it.words.joinToString("").length }

            fun rest(): String = text.substring(at).trim()
            private fun peek(): Char { while (at < text.length && text[at].isWhitespace()) at++; return text.getOrElse(at) { END } }
            private fun ahead() = text.substring(at)

            fun sum(): Node {
                if (++depth > MAX_DEPTH) throw Unreadable()
                var left = product()
                while (true) {
                    val op = peek()
                    if (op != '+' && op != '-') break
                    at++
                    val a = left
                    val b = product()
                    val sign = op.toString()
                    // "Bill + 18%" adds 18% of the bill, as a calculator does
                    val sum = if (b.percent && !a.percent) CardSum.Op("*", a.sum, CardSum.Op(sign, CardSum.Num(1.0), b.sum)) else CardSum.Op(sign, a.sum, b.sum)
                    left = a.with(b, sum, max(a.money, b.money), a.percent && b.percent)
                }
                depth--
                return left
            }

            private fun product(): Node {
                var left = signed()
                while (true) {
                    val start = at
                    val op = peek()
                    val a = left
                    if (op == '*' || op == '/' || op == '%') {
                        at++
                        val b = signed()
                        left = a.with(b, CardSum.Op(op.toString(), a.sum, b.sum), when (op) { '*' -> a.money + b.money; '/' -> a.money - b.money; else -> a.money })
                        continue
                    }
                    if (OF.containsMatchIn(ahead())) at += 2
                    else if (op == END || op in "-+^,)=;:" || !(op == '(' || nameHere() != null || functionHere().isNotEmpty()) || UNIT_WORD.containsMatchIn(rest())) { at = start; break }
                    val b = powered()
                    left = a.with(b, CardSum.Op("*", a.sum, b.sum), a.money + b.money)
                }
                return left
            }

            private fun signed(): Node {
                if (++depth > MAX_DEPTH) throw Unreadable()
                val op = peek()
                val node = if (op == '-' || op == '+') {
                    at++
                    signed().let { if (op == '-') it.copy(sum = CardSum.Op("-", it.sum)) else it }
                } else powered()
                depth--
                return node
            }

            private fun powered(): Node {
                val base = percented()
                if (peek() != '^') return base
                at++
                val power = signed()
                return base.with(power, CardSum.Op("^", base.sum, power.sum), base.money)
            }

            private fun percented(): Node {
                val a = atom()
                if (peek() == '°' && !DEGREE.containsMatchIn(ahead())) { at++; return a.copy(largest = max(a.largest, 7.0)) }
                if (peek() != '%') return a
                val after = text.substring(at + 1).trimStart()
                if (after.isNotEmpty() && !AFTER_PERCENT.containsMatchIn(after)) return a
                at++
                // a name that already counts as a percentage is not divided twice
                return if (a.percent) a else a.copy(percent = true, sum = CardSum.Op("/", a.sum, CardSum.Num(100.0)))
            }

            private fun atom(): Node {
                if (peek() == '(') {
                    at++
                    val inner = sum()
                    if (peek() != ')') throw Unreadable()
                    at++
                    return inner.copy(percent = false)
                }
                nameHere()?.let { name ->
                    at += name.length
                    uses += name.key
                    val about = names.getValue(name.key)
                    val scaled = about.percent && scalePercent
                    val sum = CardSum.Name(name.key).let { if (scaled) CardSum.Op("/", it, CardSum.Num(100.0)) else it }
                    return Node(sum, if (about.money) 1 else 0, scaled, listOf(name.key))
                }
                NUMBER.find(if (calls > 0) ahead().replace(',', ';') else ahead())?.let { number ->
                    at += number.value.length
                    val value = number.value.replace(",", "").toDoubleOrNull() ?: throw Unreadable()
                    return Node(CardSum.Num(value), largest = value)
                }
                val fn = functionHere()
                if (fn.isNotEmpty()) { at += fn.length; return call(fn) }
                CONSTANT.find(ahead())?.value?.lowercase()?.let { constant ->
                    at += constant.length
                    return Node(CardSum.Num(if (constant == "pi") Math.PI else Math.E), pi = constant == "pi")
                }
                throw Unreadable()
            }

            private fun call(fn: String): Node {
                val args = ArrayList<Node>()
                if (peek() == '(') {
                    at++
                    calls++
                    while (peek() != ')') {
                        args += sum()
                        if (peek() == ',' || peek() == ';') at++ else if (peek() != ')') throw Unreadable()
                        if (args.size > 12) throw Unreadable()
                    }
                    at++
                    calls--
                } else args += atom()
                if (args.isEmpty()) throw Unreadable()
                val a = args[0]
                val all = args.reduce { x, y -> x.with(y, x.sum) }
                fun turned(sum: CardSum, op: String) = CardSum.Op(op, sum, CardSum.Num(RAD))
                if (fn in TURNS) {
                    val degrees = !all.pi && ((all.largest > 6.3 && all.names.isEmpty()) || all.names.any { names[it]?.degrees == true })
                    return all.copy(money = 0, sum = CardSum.Op(fn, if (degrees) turned(a.sum, "*") else a.sum))
                }
                UNTURNS[fn]?.let { return all.copy(money = 0, sum = turned(CardSum.Op(it, a.sum), "/")) }
                if (fn == "rad" || fn == "radians") return all.copy(pi = true, sum = turned(a.sum, "*"))
                if (fn == "deg" || fn == "degrees") return a
                return all.copy(percent = false, money = if (fn == "pow" || fn == "sqrt") 0 else args.maxOf { it.money }, sum = CardSum.Op(fn, args.map { it.sum }))
            }

            private fun functionHere(): String {
                val word = FUNCTION_WORD.find(ahead())?.value?.lowercase().orEmpty()
                return if (word in FUNCTIONS || word in UNTURNS || word in ANGLES) word else ""
            }

            /** The longest known name that starts here; failing that, the one name this whole word belongs to ("people" for "Number of people"). */
            private fun nameHere(): Found? {
                peek()
                val rest = ahead()
                if (!STARTS_NAME.containsMatchIn(rest)) return null
                val lower = rest.lowercase()
                if (lower.length != rest.length) return null
                // "Tip %" is meant before "Tip" where both are names, and either way where only one is
                for (name in (if (MEANS_SHARE.containsMatchIn(lower)) known.filter { it.share } else emptyList()) + known) {
                    var length = 0
                    val fits = name.words.withIndex().all { (index, word) ->
                        if (index > 0) length += GAP.find(lower.substring(length))?.value?.length ?: 0
                        lower.startsWith(word, length).also { if (it) length += word.length }
                    }
                    if (!fits || STILL_NAME.containsMatchIn(lower.substring(length))) continue
                    // the name written out with its unit: "Loan term (years) * 12", "Tip %"
                    val after = (if (name.share) SHARE_MARK else UNIT_MARK).find(lower.substring(length))?.value.orEmpty()
                    val inside = after.replace(UNIT_DRESS, "")
                    return Found(name.key, length + if (known.any { it.key == inside }) 0 else after.length)
                }
                val word = NAME_WORD.find(rest)?.value ?: return null
                if (word.length < 3 || functionHere() == word.lowercase()) return null
                return known.filter { word.lowercase() in it.words }.singleOrNull()?.let { Found(it.key, word.length) }
            }

            private companion object { const val END = '\u0000' }
        }
    }
}

/**
 * A pattern from the web reader. `\d` is spelled out, since Android's engine reads it as any script's digits and this
 * JVM's as ASCII; the web's is ASCII.
 */
internal fun cardRegex(pattern: String, ignoreCase: Boolean = false): Regex {
    val out = StringBuilder()
    var inSet = false
    var i = 0
    while (i < pattern.length) {
        val ch = pattern[i]
        if (ch == '\\' && i + 1 < pattern.length) {
            val next = pattern[i + 1]
            if (next == 'd') out.append(if (inSet) "0-9" else "[0-9]") else out.append(ch).append(next)
            i += 2
            continue
        }
        if (ch == '[') inSet = true else if (ch == ']') inSet = false
        out.append(ch)
        i++
    }
    return if (ignoreCase) Regex(out.toString(), RegexOption.IGNORE_CASE) else Regex(out.toString())
}
