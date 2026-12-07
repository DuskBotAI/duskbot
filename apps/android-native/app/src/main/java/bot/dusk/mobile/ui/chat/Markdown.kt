package bot.dusk.mobile.ui.chat

import bot.dusk.mobile.ui.theme.*
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import kotlinx.coroutines.delay

/** One markdown block of a reply. Blocks compare by value, so a streaming reply recomposes only the block that grew. */
@Immutable
sealed interface MdBlock {
    data class Heading(val level: Int, val text: String) : MdBlock
    data class Paragraph(val text: String) : MdBlock
    data class ListItem(val ordered: Boolean, val marker: String, val depth: Int, val text: String) : MdBlock
    data class Code(val lang: String?, val code: String, val open: Boolean) : MdBlock
    data class Quote(val text: String) : MdBlock
    data object Rule : MdBlock
}

object Md {
    private val heading = Regex("^(#{1,6})\\s+(.*)$")
    private val bullet = Regex("^(\\s*)([-*+])\\s+(.*)$")
    private val ordered = Regex("^(\\s*)(\\d{1,3})[.)]\\s+(.*)$")
    private val fence = Regex("^\\s*(```|~~~)\\s*([\\w+#.-]*)\\s*$")
    private val rule = Regex("^\\s*([-*_])(\\s*\\1){2,}\\s*$")

    /** Parses a reply; a fence still open at the end (streaming) stays an open code block. */
    fun parse(text: String): List<MdBlock> {
        val out = ArrayList<MdBlock>()
        val lines = text.replace("\r\n", "\n").split('\n')
        val para = StringBuilder()
        fun flush() {
            if (para.isNotBlank()) out += MdBlock.Paragraph(para.toString().trim())
            para.setLength(0)
        }
        var i = 0
        while (i < lines.size) {
            val line = lines[i]
            val f = fence.matchEntire(line)
            if (f != null) {
                flush()
                val marker = f.groupValues[1]
                val body = StringBuilder()
                i++
                var closed = false
                while (i < lines.size) {
                    if (lines[i].trim().startsWith(marker)) { closed = true; break }
                    if (body.isNotEmpty()) body.append('\n')
                    body.append(lines[i])
                    i++
                }
                out += MdBlock.Code(f.groupValues[2].ifBlank { null }, body.toString(), open = !closed)
                i++
                continue
            }
            if (line.isBlank()) { flush(); i++; continue }
            val h = heading.matchEntire(line)
            val b = bullet.matchEntire(line)
            val o = ordered.matchEntire(line)
            when {
                h != null -> { flush(); out += MdBlock.Heading(h.groupValues[1].length, h.groupValues[2].trim().trimEnd('#').trim()) }
                rule.matches(line) -> { flush(); out += MdBlock.Rule }
                b != null -> { flush(); out += MdBlock.ListItem(false, "•", depth(b.groupValues[1]), b.groupValues[3]) }
                o != null -> { flush(); out += MdBlock.ListItem(true, o.groupValues[2] + ".", depth(o.groupValues[1]), o.groupValues[3]) }
                line.trimStart().startsWith(">") -> {
                    flush()
                    val q = StringBuilder(line.trimStart().removePrefix(">").trimStart())
                    while (i + 1 < lines.size && lines[i + 1].trimStart().startsWith(">")) {
                        i++
                        q.append('\n').append(lines[i].trimStart().removePrefix(">").trimStart())
                    }
                    out += MdBlock.Quote(q.toString())
                }
                out.lastOrNull() is MdBlock.ListItem && para.isEmpty() && line.startsWith("  ") -> {
                    val last = out.removeAt(out.size - 1) as MdBlock.ListItem
                    out += last.copy(text = last.text + " " + line.trim())
                }
                else -> { if (para.isNotEmpty()) para.append('\n'); para.append(line) }
            }
            i++
        }
        flush()
        return out
    }

    private fun depth(indent: String) = indent.replace("\t", "  ").length / 2

    private val inline = Regex(
        "(`[^`\\n]+`)|(\\*\\*[^*\\n]+?\\*\\*|__[^_\\n]+?__)|(~~[^~\\n]+?~~)|(\\*[^*\\s][^*\\n]*?\\*|(?<![\\w])_[^_\\s][^_\\n]*?_(?![\\w]))|(\\[[^\\]\\n]+]\\([^)\\s]+\\))|(https?://[^\\s<>()]+[^\\s<>().,;:!?'\"])",
    )

    /** Bold, italic, strike, inline code and links into styled text. */
    fun inline(text: String, colors: InlineColors): AnnotatedString = buildAnnotatedString {
        var at = 0
        for (m in inline.findAll(text)) {
            append(text.substring(at, m.range.first))
            val v = m.value
            when {
                m.groups[1] != null -> withStyle(SpanStyle(fontFamily = GeistMono, fontSize = 0.93.em, background = colors.codeWash)) { append(v.substring(1, v.length - 1)) }
                m.groups[2] != null -> withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(inline(v.substring(2, v.length - 2), colors)) }
                m.groups[3] != null -> withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { append(v.substring(2, v.length - 2)) }
                m.groups[4] != null -> withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(v.substring(1, v.length - 1)) }
                m.groups[5] != null -> {
                    val label = v.substring(1, v.indexOf("]("))
                    val url = v.substring(v.indexOf("](") + 2, v.length - 1)
                    withLink(LinkAnnotation.Url(url, TextLinkStyles(SpanStyle(color = colors.link, textDecoration = TextDecoration.Underline)))) { append(label) }
                }
                else -> withLink(LinkAnnotation.Url(v, TextLinkStyles(SpanStyle(color = colors.link, textDecoration = TextDecoration.Underline)))) { append(v) }
            }
            at = m.range.last + 1
        }
        append(text.substring(at))
    }
}

@Immutable
data class InlineColors(val link: Color, val codeWash: Color)

/** A reply's markdown at the chat's type (design-spec 2.8: 17/24, blocks 10 apart, headings 600). */
@Composable
fun MarkdownText(blocks: List<MdBlock>, color: Color, modifier: Modifier = Modifier, onCopy: (String) -> Unit = {}) {
    val c = chatColors
    val inlineColors = remember(c) { InlineColors(c.accentText, c.ink.copy(alpha = 0.06f)) }
    val body = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, letterSpacing = 0.01.em, color = color)
    Column(modifier) {
        blocks.forEachIndexed { index, block ->
            if (index > 0) {
                val gap = when {
                    block is MdBlock.Heading -> 18.dp
                    block is MdBlock.ListItem && blocks[index - 1] is MdBlock.ListItem -> 4.dp
                    else -> 10.dp
                }
                Spacer(Modifier.height(gap))
            }
            when (block) {
                is MdBlock.Heading -> {
                    val (size, line, track) = when (block.level) {
                        1 -> Triple(22.sp, 28.sp, (-0.012).em)
                        2 -> Triple(17.sp, 24.sp, (-0.008).em)
                        else -> Triple(15.sp, 22.sp, 0.em)
                    }
                    Text(Md.inline(block.text, inlineColors), style = body.copy(fontSize = size, lineHeight = line, letterSpacing = track, fontWeight = FontWeight.SemiBold))
                }
                is MdBlock.Paragraph -> Text(Md.inline(block.text, inlineColors), style = body)
                is MdBlock.ListItem -> Row(Modifier.padding(start = (16 * block.depth).dp)) {
                    Text(
                        if (block.ordered) block.marker else if (block.depth > 0) "◦" else "•",
                        style = body.copy(color = c.ink.copy(alpha = 0.56f)),
                        modifier = Modifier.widthIn(min = if (block.ordered) 22.dp else 16.dp),
                    )
                    Text(Md.inline(block.text, inlineColors), style = body)
                }
                is MdBlock.Quote -> Row(Modifier.height(IntrinsicSize.Min)) {
                    Box(Modifier.width(2.dp).fillMaxHeight().background(c.ink.copy(alpha = 0.24f)))
                    Text(Md.inline(block.text, inlineColors), style = body.copy(color = c.inkSecondary), modifier = Modifier.padding(start = 12.dp))
                }
                MdBlock.Rule -> Box(Modifier.fillMaxWidth().height(1.dp).background(c.ink.copy(alpha = 0.12f)))
                is MdBlock.Code -> CodeBlock(block, onCopy)
            }
        }
    }
}

@Composable
private fun CodeBlock(block: MdBlock.Code, onCopy: (String) -> Unit) {
    val c = chatColors
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) { if (copied) { delay(1400); copied = false } }
    val radius = if (block.lang != null) 14.dp else 8.dp
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(radius)).background(c.codeGround)) {
        Row(Modifier.fillMaxWidth().height(36.dp).padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(block.lang ?: "Code", style = ChatBase.copy(fontFamily = GeistMono, fontSize = 12.sp, lineHeight = 18.sp, color = c.inkTertiary), modifier = Modifier.weight(1f))
            IconButton(onClick = { onCopy(block.code); copied = true }, modifier = Modifier.size(ChatDims.touch)) {
                Icon(
                    painterResource(if (copied) R.drawable.chat_check else R.drawable.chat_copy),
                    contentDescription = if (copied) "Copied" else "Copy code",
                    tint = c.inkSecondary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
        Text(
            block.code,
            style = ChatBase.copy(fontFamily = GeistMono, fontSize = 12.sp, lineHeight = 18.sp, color = c.ink),
            softWrap = false,
            modifier = Modifier.horizontalScroll(rememberScrollState()).padding(start = 14.dp, end = 14.dp, bottom = 12.dp),
        )
    }
}
