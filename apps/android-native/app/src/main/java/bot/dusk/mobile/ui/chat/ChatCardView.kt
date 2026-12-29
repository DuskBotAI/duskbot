package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.core.cards.ChatCard
import bot.dusk.core.cards.ChatCard.Item
import bot.dusk.core.cards.ChatCard.Template
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.BotFill
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.chatColors
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private val Words = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine)
private val Lead = ChatBase.copy(fontSize = 38.sp, lineHeight = 44.sp, letterSpacing = (-0.035).em, fontWeight = FontWeight.Medium, fontFeatureSettings = "tnum")
private val Grid = ChatBase.copy(fontSize = 22.sp, lineHeight = 27.sp, letterSpacing = (-0.02).em, fontWeight = FontWeight.Medium, fontFeatureSettings = "tnum")
private val Num = Words.copy(fontFeatureSettings = "tnum")

/** The bot's colour as a card wears it: [mark] on the card, [on] over it, [words] as text that reads on the card's ground. */
@Immutable
private class CardHue(val mark: Color, val on: Color, val words: Color, val faint: Color)

@Composable
private fun cardHue(fill: BotFill): CardHue {
    val c = chatColors
    return remember(fill, c) {
        // a grey bot's fill would vanish among the unlit marks at night
        val grey = fill.fill.run { red == green && green == blue }
        val mark = if (grey && c.dark) Color(0xFFF5F5F5) else fill.fill
        val ground = mark.copy(alpha = 0.24f).compositeOver(c.botBubble)
        var words = mark
        repeat(12) { if (contrast(words, ground) < 4.5f) words = lerp(words, c.ink, 0.12f) }
        CardHue(mark, if (grey && c.dark) Color(0xFF1C1C1C) else fill.onFill, words, c.ink.copy(alpha = 0.14f))
    }
}

private fun contrast(a: Color, b: Color): Float {
    val x = a.luminance()
    val y = b.luminance()
    return (max(x, y) + 0.05f) / (min(x, y) + 0.05f)
}

/**
 * A chat card (docs/chat-cards.md), read only: rows of parts in the reply's own bubble, led by the thing its kind is
 * about. A slider shows where it stands with the results for it, steps show what is done, and what the person could say
 * back stands as quiet words, since nothing on it can be pressed yet.
 */
@Composable
fun ChatCardView(card: ChatCard, fill: BotFill, onCopyCode: (String) -> Unit, modifier: Modifier = Modifier) {
    val hue = cardHue(fill)
    val title = (card.items.firstOrNull() as? Item.Title)?.text
    // a card reads right to left when its first letter does
    val rtl = remember(card) { readsRight(card.lines().joinToString(" ")) }
    CompositionLocalProvider(LocalLayoutDirection provides if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr) {
        BotBubble(modifier.fillMaxWidth().semantics { isTraversalGroup = true; if (title != null) contentDescription = title }, PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 14.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) { CardParts(card, title, hue, onCopyCode) }
        }
    }
}

private fun readsRight(text: String): Boolean = text.firstOrNull { it.isLetter() }?.let {
    when (Character.getDirectionality(it)) { Character.DIRECTIONALITY_RIGHT_TO_LEFT, Character.DIRECTIONALITY_RIGHT_TO_LEFT_ARABIC -> true; else -> false }
} == true

/** Items that draw as one part when they follow each other. */
private fun together(item: Item): Int = when (item) {
    is Item.Step -> 1
    is Item.Event -> 2
    is Item.Day -> 3
    is Item.Fact, is Item.Result, is Item.Slider -> 4
    is Item.Button -> 5
    else -> 0
}

@Composable
private fun CardParts(card: ChatCard, title: String?, hue: CardHue, onCopyCode: (String) -> Unit) {
    val values = remember(card) { card.values() }
    val answer = card.items.lastOrNull { it is Item.Result && !it.working } as? Item.Result
    val table = card.items.firstNotNullOfOrNull { it as? Item.Table }
    // "A vs B" over columns headed A and B says it twice
    val said = title != null && table != null && table.head && table.rows[0].size == 3 && ChatCard.versus(title) == table.rows[0].drop(1)
    if (title != null && !said) CardTitle(title)
    if (answer != null) Figure(answer.label, card.shown(answer, values), Lead)
    val steps = card.items.filterIsInstance<Item.Step>()
    if (card.template == Template.Checklist && steps.size > 1) StepsDone(steps, hue)

    val alone = card.template == Template.Progress && card.items.count { it is Item.Progress } == 1
    val runs = remember(card) {
        val shown = card.items.drop(if (title != null) 1 else 0).filter { it !== answer && !(it is Item.Result && it.working) }
            .let { all -> if (alone) all.sortedBy { it !is Item.Progress } else all }
        val out = ArrayList<MutableList<Item>>()
        shown.forEach { item ->
            val last = out.lastOrNull()
            if (last != null && together(item) != 0 && together(last[0]) == together(item)) last += item else out += mutableListOf(item)
        }
        out
    }
    runs.forEach { run ->
        when (val item = run[0]) {
            is Item.Title -> CardTitle(item.text)
            is Item.Section -> CardTitle(item.text)
            is Item.Text -> CardWords(item.text, onCopyCode)
            is Item.Step -> Steps(run.filterIsInstance<Item.Step>(), hue, onCopyCode)
            is Item.Event -> Plan(run.filterIsInstance<Item.Event>(), hue, onCopyCode)
            is Item.Day -> Days(run.filterIsInstance<Item.Day>(), hue)
            is Item.Score -> Score(item)
            is Item.Chart -> Bars(item, hue)
            is Item.Table -> Compare(item, onCopyCode)
            is Item.Progress -> Column {
                if (alone) Figure(item.label, item.value, Lead) else FactRow(item.label, item.value)
                Gauge(item.ratio, hue, tall = alone, modifier = Modifier.padding(top = if (alone) 14.dp else 8.dp))
            }
            is Item.Fact, is Item.Result, is Item.Slider -> Facts(card, run, values, onCopyCode)
            is Item.Button -> Keys(run.filterIsInstance<Item.Button>())
        }
    }
}

@Composable
private fun CardTitle(text: String) = Text(text, style = Words.copy(color = chatColors.ink, fontWeight = FontWeight.SemiBold), modifier = Modifier.semantics { heading() })

private val MARKED = Regex("[\\[\\]*_`~<\\\\]|https?:")

/** Words with Markdown in them go through the chat's own renderer; plain ones stay plain. */
@Composable
private fun CardWords(text: String, onCopyCode: (String) -> Unit, style: TextStyle = Words, modifier: Modifier = Modifier) {
    if (MARKED.containsMatchIn(text)) Box(modifier) { ReplyMarkdown(text, onCopy = onCopyCode) }
    else Text(text, style = style.copy(color = chatColors.ink), modifier = modifier)
}

/** A label beside its value while both fit on one line of a phone, else over it. */
@Composable
private fun FactRow(label: String, value: String, onCopyCode: ((String) -> Unit)? = null, bold: Boolean = false) {
    val c = chatColors
    val ink = if (bold) c.ink else c.inkSecondary
    val weight = if (bold) FontWeight.SemiBold else null
    if (label.length + ChatCard.plainWords(value).length <= 30 && LocalDensity.current.fontScale <= 1.3f) Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(label, style = Words.copy(color = ink, fontWeight = weight), modifier = Modifier.alignByBaseline())
        val end = Modifier.weight(1f).alignByBaseline()
        if (onCopyCode != null && MARKED.containsMatchIn(value)) Box(end, contentAlignment = Alignment.TopEnd) { ReplyMarkdown(value, onCopy = onCopyCode) }
        else Text(value, style = Num.copy(color = c.ink, fontWeight = weight, textAlign = TextAlign.End), modifier = end)
    } else Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Text(label, style = Caption.copy(color = ink, fontWeight = weight))
        CardWords(value, onCopyCode ?: {}, Num)
    }
}

private val WITH_UNIT = Regex("^(.*[0-9][.,:/0-9]*)(\\s+[^\\s0-9][^0-9]*)$")

/** A number set large, its unit smaller beside it, its name under it. */
@Composable
private fun Figure(label: String, value: String, style: TextStyle, modifier: Modifier = Modifier) {
    val c = chatColors
    val plain = ChatCard.plainWords(value).ifEmpty { value }
    val parts = WITH_UNIT.find(plain)
    Column(modifier.semantics(mergeDescendants = true) {}) {
        Text(
            buildAnnotatedString {
                append(parts?.groupValues?.get(1) ?: plain)
                if (parts != null) withStyle(SpanStyle(fontSize = 0.6.em, letterSpacing = (-0.01).em)) { append(" " + parts.groupValues[2].trim()) }
            },
            style = style.copy(color = c.ink),
        )
        if (label.isNotEmpty()) Text(label, style = Caption.copy(color = c.inkSecondary))
    }
}

@Composable
private fun Facts(card: ChatCard, run: List<Item>, values: Map<String, Double>, onCopyCode: (String) -> Unit) {
    val pairs = run.mapNotNull { item ->
        when (item) {
            is Item.Fact -> item.label to item.value
            is Item.Result -> item.label to card.shown(item, values)
            is Item.Slider -> item.label to item.shown()
            else -> null
        }
    }
    val large = card.template in setOf(Template.Stat, Template.Chart, Template.Summary) && pairs.size <= 4 && pairs.all { ChatCard.isFigure(it.second) }
    when {
        large && card.template == Template.Stat && pairs.size == 1 -> Figure(pairs[0].first, pairs[0].second, Lead)
        large -> Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            pairs.chunked(if (LocalDensity.current.fontScale > 1.5f) 1 else 2).forEach { two ->
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) { two.forEach { (label, value) -> Figure(label, value, Grid, Modifier.weight(1f)) } }
            }
        }
        else -> Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { pairs.forEach { (label, value) -> FactRow(label, value, onCopyCode) } }
    }
}

private const val MARKS = 41

/** How far: a row of marks, lit in the bot's colour up to the value. Whole marks only, since a cut one reads as a flaw. */
@Composable
private fun Gauge(ratio: Double, hue: CardHue, tall: Boolean, modifier: Modifier = Modifier) {
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    Canvas(modifier.fillMaxWidth().height(if (tall) 28.dp else 14.dp)) {
        val mark = 3.dp.toPx()
        val lit = (ratio.coerceIn(0.0, 1.0) * (MARKS - 1)).roundToInt()
        repeat(MARKS) { i ->
            val x = i * (size.width - mark) / (MARKS - 1)
            // nothing done lights nothing
            drawRoundRect(if (i <= lit && ratio > 0) hue.mark else hue.faint, Offset(if (rtl) size.width - mark - x else x, 0f), Size(mark, size.height), CornerRadius(mark / 2))
        }
    }
}

@Composable
private fun StepsDone(steps: List<Item.Step>, hue: CardHue) {
    val done = steps.count { it.done }
    Row(Modifier.semantics(mergeDescendants = true) { contentDescription = "$done of ${steps.size} done" }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Gauge(done.toDouble() / steps.size, hue, tall = false, Modifier.weight(1f))
        Text("$done/${steps.size}", style = Caption.copy(color = chatColors.inkSecondary, fontFeatureSettings = "tnum"), modifier = Modifier.clearAndSetSemantics {})
    }
}

@Composable
private fun Steps(steps: List<Item.Step>, hue: CardHue, onCopyCode: (String) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    steps.forEach { step ->
        Row(Modifier.semantics(mergeDescendants = true) { stateDescription = if (step.done) "Done" else "Not done" }, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(22.dp).background(if (step.done) hue.mark else hue.faint, CircleShape), contentAlignment = Alignment.Center) {
                if (step.done) Icon(painterResource(R.drawable.chat_check), null, tint = hue.on, modifier = Modifier.size(14.dp))
            }
            CardWords(step.text, onCopyCode, modifier = Modifier.weight(1f).padding(top = 1.dp).alpha(if (step.done) 0.62f else 1f))
        }
    }
}

/** A plan: its stops down one line, or numbered when they are steps. */
@Composable
private fun Plan(events: List<Item.Event>, hue: CardHue, onCopyCode: (String) -> Unit) {
    val counted = events.all { e -> e.at.all { it in '0'..'9' } }
    val disc = with(LocalDensity.current) { max(26f, 20.sp.toDp().value).dp }
    val beside = with(LocalDensity.current) { max(0f, (disc.value - Words.lineHeight.toDp().value) / 2).dp }
    Column {
        events.forEachIndexed { i, event ->
            val last = i == events.lastIndex
            Row(Modifier.height(IntrinsicSize.Min).semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                if (counted) Box(Modifier.size(disc).background(hue.mark.copy(alpha = 0.24f), CircleShape), contentAlignment = Alignment.Center) {
                    Text(event.at, style = Caption.copy(fontWeight = FontWeight.SemiBold, color = hue.words, fontFeatureSettings = "tnum"), maxLines = 1)
                } else Canvas(Modifier.width(10.dp).fillMaxHeight()) {
                    val dot = 5.dp.toPx()
                    val top = 4.dp.toPx() + dot
                    if (!last) drawRoundRect(hue.faint, Offset(size.width / 2 - 1.dp.toPx(), top + dot + 4.dp.toPx()), Size(2.dp.toPx(), max(0f, size.height - top - dot - 2.dp.toPx())), CornerRadius(1.dp.toPx()))
                    drawCircle(hue.mark, dot, Offset(size.width / 2, top))
                }
                Column(Modifier.weight(1f).padding(top = if (counted) beside else 0.dp, bottom = if (last) 0.dp else 14.dp)) {
                    if (!counted) Text(event.at, style = Caption.copy(fontWeight = FontWeight.Medium, color = hue.words))
                    CardWords(event.text, onCopyCode)
                }
            }
        }
    }
}

/** A forecast: every day's range stands on one scale, so a warm day is further along. */
@Composable
private fun Days(days: List<Item.Day>, hue: CardHue) {
    val c = chatColors
    val low = days.minOf { it.low ?: it.high }
    val high = days.maxOf { it.high }
    fun place(value: Double) = if (high > low) ((value - low) / (high - low)).toFloat() else 0.5f
    fun degrees(value: Double) = ChatCard.quantityText(value, "", "", ChatCard.decimalsOf(value))
    val ranged = days.any { it.low != null }
    val scale = LocalDensity.current.fontScale
    // each column as wide as its widest entry, so the days line up
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    fun widest(all: List<String>) = with(density) { all.maxOf { measurer.measure(it, Num, maxLines = 1).size.width }.toDp() + 1.dp }
    val names = min(widest(days.map { it.label }).value, 96f * scale).dp
    val lows = widest(days.map { day -> day.low?.let { degrees(it) + "°" }.orEmpty() })
    val highs = widest(days.map { degrees(it.high) + it.unit })
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        days.forEach { day ->
            Row(
                Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = "${day.label}: ${ChatCard.plainWords(day.value)}" },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(day.label, style = Words.copy(color = c.ink), modifier = Modifier.width(names))
                Text(day.text, style = Caption.copy(color = c.inkSecondary), modifier = Modifier.weight(1f))
                if (ranged) Text(day.low?.let { degrees(it) + "°" }.orEmpty(), style = Num.copy(color = c.inkSecondary, textAlign = TextAlign.End), maxLines = 1, modifier = Modifier.width(lows))
                // at a large text size the numbers say it alone
                if (scale <= 1.3f) Canvas(Modifier.width(64.dp).height(6.dp)) {
                    val round = CornerRadius(3.dp.toPx())
                    drawRoundRect(hue.faint, cornerRadius = round)
                    val dot = 6.dp.toPx()
                    val from = place(day.low ?: day.high) * (size.width - dot)
                    val to = place(day.high) * (size.width - dot) + dot
                    drawRoundRect(hue.mark, Offset(if (layoutDirection == LayoutDirection.Rtl) size.width - to else from, 0f), Size(to - from, size.height), round)
                }
                Text(degrees(day.high) + day.unit, style = Num.copy(color = c.ink, textAlign = TextAlign.End), maxLines = 1, modifier = Modifier.width(highs))
            }
        }
    }
}

@Composable
private fun Score(score: Item.Score) {
    val c = chatColors
    val best = max(score.home.score, score.away.score)
    Column {
        if (score.label.isNotEmpty()) Text(score.label, style = Caption.copy(color = c.inkSecondary))
        listOf(score.home, score.away).forEach { side ->
            Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                val ink = if (side.score < best) c.inkSecondary else c.ink
                Text(side.name, style = Grid.copy(color = ink), modifier = Modifier.weight(1f))
                Text("${side.score}", style = Lead.copy(color = ink))
            }
        }
    }
}

/** Bars from nothing up, the highest marked. A chart reads left to right in any language. */
@Composable
private fun Bars(chart: Item.Chart, hue: CardHue) {
    val c = chatColors
    val points = chart.points
    val measurer = rememberTextMeasurer(points.size * 2)
    val small = Caption.copy(fontFeatureSettings = "tnum")
    val said = points.joinToString(", ") { "${it.label} ${it.text}".trim() }
    val low = min(0.0, points.minOf { it.value })
    val high = max(0.0, points.maxOf { it.value })
    val top = points.maxOf { it.value }
    val every = ceil(points.size / 7.0).toInt()
    val density = LocalDensity.current
    val tall = with(density) { 104.dp + 36.sp.toDp() }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (chart.label.isNotEmpty()) Text(chart.label, style = Words.copy(color = c.inkSecondary))
        Canvas(Modifier.fillMaxWidth().height(tall).semantics { contentDescription = if (chart.label.isEmpty()) said else "${chart.label}: $said" }) {
            val gap = (if (points.size > 12) 2.dp else 6.dp).toPx()
            val wide = (size.width - gap * (points.size - 1)) / points.size
            val line = small.lineHeight.toPx()
            val labels = points.any { it.label.isNotEmpty() }
            val figureGap = line + 4.dp.toPx()
            val floorY = size.height - if (labels) line + 6.dp.toPx() else 0f
            val room = floorY - figureGap
            fun y(value: Double) = if (high > low) floorY - ((value - low) / (high - low)).toFloat() * room else floorY
            val round = CornerRadius((if (points.size > 12) 3.dp else 6.dp).toPx())
            val figures = points.map { measurer.measure(it.text, small.copy(fontWeight = if (it.value == top) FontWeight.SemiBold else null), maxLines = 1) }
            val allFit = points.size <= 7 && figures.all { it.size.width <= wide + gap }
            points.forEachIndexed { i, point ->
                val x = i * (wide + gap)
                val from = y(max(point.value, 0.0))
                val height = max(3.dp.toPx(), abs(y(point.value) - y(0.0)))
                val best = point.value == top
                drawRoundRect(if (best) hue.mark else hue.mark.copy(alpha = 0.4f), Offset(x, from), Size(wide, height), round)
                if (allFit || best) {
                    val words = figures[i]
                    drawText(words, if (best) c.ink else c.inkSecondary, Offset((x + (wide - words.size.width) / 2).coerceIn(0f, max(0f, size.width - words.size.width)), from - figureGap))
                }
                if (point.label.isNotEmpty() && i % every == 0) {
                    val words = measurer.measure(point.label, small, maxLines = 1)
                    if (words.size.width <= (wide + gap) * every) drawText(words, c.inkSecondary, Offset((x + (wide - words.size.width) / 2).coerceIn(0f, max(0f, size.width - words.size.width)), size.height - line))
                }
            }
        }
    }
}

/** Two things side by side get half the card each, with what is compared above them; more columns are a plain grid. */
@Composable
private fun Compare(table: Item.Table, onCopyCode: (String) -> Unit) {
    val c = chatColors
    val width = table.rows[0].size
    val head = table.rows[0].takeIf { table.head }?.map(ChatCard::plainWords)
    val rows = if (table.head) table.rows.drop(1) else table.rows
    val bold = Words.copy(color = c.ink, fontWeight = FontWeight.SemiBold)
    when (width) {
        2 -> Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            head?.let { FactRow(it[0], it[1], bold = true) }
            rows.forEach { FactRow(ChatCard.plainWords(it[0]), it[1], onCopyCode) }
        }
        3 -> Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            head?.let { Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) { it.drop(1).forEach { cell -> Text(cell, style = bold, modifier = Modifier.weight(1f)) } } }
            rows.forEach { row ->
                Column(Modifier.semantics(mergeDescendants = true) {}) {
                    Text(ChatCard.plainWords(row[0]), style = Caption.copy(color = c.inkSecondary))
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) { row.drop(1).forEach { CardWords(it, onCopyCode, Num, Modifier.weight(1f)) } }
                }
            }
        }
        else -> Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            (listOfNotNull(head) + rows).forEachIndexed { i, row ->
                Row(Modifier.semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    row.forEachIndexed { at, cell ->
                        val style = Caption.copy(color = if (at == 0 && !(i == 0 && head != null)) c.inkSecondary else c.ink, fontWeight = if (i == 0 && head != null) FontWeight.SemiBold else null, fontFeatureSettings = "tnum")
                        Text(ChatCard.plainWords(cell), style = style, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

/** What the person could say back, as words to read. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Keys(keys: List<Item.Button>) {
    val c = chatColors
    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        keys.forEach { key ->
            Box(Modifier.clearAndSetSemantics { contentDescription = "Suggested reply: ${key.text}" }.background(c.ink.copy(alpha = 0.06f), RoundedCornerShape(16.dp)).padding(horizontal = 12.dp, vertical = 6.dp)) {
                Text(key.text, style = Caption.copy(color = c.inkSecondary, fontWeight = FontWeight.Medium))
            }
        }
    }
}
