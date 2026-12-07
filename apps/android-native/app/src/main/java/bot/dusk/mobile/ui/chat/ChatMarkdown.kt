package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.layout
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.GeistMono
import bot.dusk.mobile.ui.theme.chatColors
import bot.dusk.core.links.LocalPaths
import bot.dusk.mobile.ui.shell.PlaceFile
import coil3.compose.rememberAsyncImagePainter
import com.mikepenz.markdown.model.ImageData
import com.mikepenz.markdown.model.ImageTransformer
import com.mikepenz.markdown.compose.components.MarkdownComponents
import com.mikepenz.markdown.compose.components.markdownComponents
import com.mikepenz.markdown.compose.elements.MarkdownCodeBlock
import com.mikepenz.markdown.compose.elements.MarkdownCodeFence
import com.mikepenz.markdown.compose.elements.MarkdownHighlightedCode
import dev.snipme.highlights.Highlights
import dev.snipme.highlights.model.SyntaxThemes
import com.mikepenz.markdown.m3.Markdown
import com.mikepenz.markdown.m3.markdownColor
import com.mikepenz.markdown.m3.markdownTypography
import com.mikepenz.markdown.model.markdownDimens
import com.mikepenz.markdown.model.markdownPadding
import com.mikepenz.markdown.model.rememberMarkdownState
import com.mikepenz.markdown.model.rememberStreamingMarkdownState
import kotlinx.coroutines.delay

/** A finished reply's markdown at the chat's type (design-spec 2.8). Parsed in place so a landing reply never blinks. */
@Composable
fun ReplyMarkdown(text: String, modifier: Modifier = Modifier, onCopy: (String) -> Unit = {}) {
    val look = rememberReplyLook(onCopy)
    // parsed ahead off the main thread when the chat was on its way (ReplyMarkdownCache); else parsed here
    val ready = remember(text) { ReplyMarkdownCache.get(text) }
    if (ready != null) {
        Markdown(
            ready,
            colors = look.colors, typography = look.typography, padding = look.padding, dimens = look.dimens,
            components = look.components, imageTransformer = ReplyImages, modifier = modifier.dropLeadingSpacer(look.padding.block),
        )
    } else {
        Markdown(
            rememberMarkdownState(text, immediate = true),
            colors = look.colors, typography = look.typography, padding = look.padding, dimens = look.dimens,
            components = look.components, imageTransformer = ReplyImages, modifier = modifier.dropLeadingSpacer(look.padding.block),
        )
    }
}

// the renderer (0.46.0) puts a block spacer above the first block too: taken back so the first line sits on the bubble's padding
private fun Modifier.dropLeadingSpacer(block: Dp) = layout { measurable, constraints ->
    val placeable = measurable.measure(constraints)
    val cut = block.roundToPx().coerceAtMost(placeable.height)
    layout(placeable.width, placeable.height - cut) { placeable.place(0, -cut) }
}

/**
 * The reply while it streams. Only the unstable tail is parsed again per delta; text that stops extending what was
 * shown (an edit, a new reply) starts a fresh parse.
 */
@Composable
fun StreamingReplyMarkdown(text: String, modifier: Modifier = Modifier, onCopy: (String) -> Unit = {}) {
    val look = rememberReplyLook(onCopy)
    var generation by remember { mutableIntStateOf(0) }
    key(generation) {
        val state = rememberStreamingMarkdownState()
        LaunchedEffect(text) {
            val shown = state.content
            when {
                text.length >= shown.length && text.startsWith(shown) -> if (text.length > shown.length) state.append(text.substring(shown.length))
                else -> generation++
            }
        }
        Markdown(
            streamingMarkdownState = state,
            colors = look.colors, typography = look.typography, padding = look.padding, dimens = look.dimens,
            components = look.components, imageTransformer = ReplyImages, modifier = modifier.dropLeadingSpacer(look.padding.block),
        )
    }
}

/**
 * Pictures in a reply: from the person's own place (a path starting with /) they load through the place client; a
 * picture anywhere else on the web waits for a tap, so a reply can't learn it was read by loading one; anything else
 * (file:, content:, data:) never loads.
 */
private object ReplyImages : ImageTransformer {
    @Composable
    override fun transform(link: String): ImageData? = when (val source = LocalPaths.imageSource(link)) {
        is LocalPaths.ImageSource.Place -> ImageData(rememberAsyncImagePainter(PlaceFile(source.path)))
        is LocalPaths.ImageSource.Remote -> {
            var load by remember(source.url) { mutableStateOf(false) }
            if (load) ImageData(rememberAsyncImagePainter(source.url))
            else {
                val c = chatColors
                val host = remember(source.url) { android.net.Uri.parse(source.url).host.orEmpty() }
                ImageData(
                    painter = painterResource(R.drawable.composer_photo),
                    modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(c.ink.copy(alpha = 0.06f))
                        .clickable(onClickLabel = "Load picture") { load = true }.padding(14.dp),
                    contentDescription = "Picture from $host, not loaded",
                    colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(c.inkSecondary),
                )
            }
        }
        LocalPaths.ImageSource.Blocked -> null
    }
}

private class ReplyLook(
    val colors: com.mikepenz.markdown.model.MarkdownColors,
    val typography: com.mikepenz.markdown.model.MarkdownTypography,
    val padding: com.mikepenz.markdown.model.MarkdownPadding,
    val dimens: com.mikepenz.markdown.model.MarkdownDimens,
    val components: MarkdownComponents,
)

/** Body 15/20, headings 18/24 then 15/21 at 600, paragraphs 10 apart, lists and quotes in the body face, code in mono 12/18 on its own ground. */
@Composable
private fun rememberReplyLook(onCopy: (String) -> Unit): ReplyLook {
    val c = chatColors
    val body = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink)
    val code = ChatBase.copy(fontFamily = GeistMono, fontSize = 12.sp, lineHeight = 18.sp, color = c.ink)
    val link = TextLinkStyles(SpanStyle(color = c.accentText, textDecoration = TextDecoration.Underline))
    val colors = markdownColor(
        text = c.ink, codeBackground = Color.Transparent, inlineCodeBackground = c.ink.copy(alpha = 0.06f), dividerColor = c.ink.copy(alpha = 0.12f),
        tableBackground = c.ink.copy(alpha = 0.03f),
    )
    val typography = markdownTypography(
        h1 = body.copy(fontSize = 18.sp, lineHeight = 24.sp, letterSpacing = (-0.01).em, fontWeight = FontWeight.SemiBold),
        h2 = body.copy(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        h3 = body.copy(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        h4 = body.copy(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        h5 = body.copy(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        h6 = body.copy(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        text = body, paragraph = body, ordered = body, bullet = body, list = body, table = body,
        code = code,
        inlineCode = body.copy(fontFamily = GeistMono, fontSize = 0.93.em),
        quote = body.copy(color = c.inkSecondary, fontStyle = FontStyle.Normal),
        textLink = link,
    )
    // the renderer (0.46.0) puts three block spacers between paragraphs (two line ends and the paragraph), so 3.7 sets them 10 apart
    val padding = markdownPadding(block = 3.7.dp, list = 0.dp, listItemTop = 3.dp, listItemBottom = 3.dp, listIndent = 6.dp, codeBlock = PaddingValues(start = 14.dp, end = 14.dp, bottom = 4.dp))
    val dimens = markdownDimens(codeBackgroundCornerSize = 14.dp, blockQuoteThickness = 2.dp)
    val copy by androidx.compose.runtime.rememberUpdatedState(onCopy)
    val highlights = remember(c.dark) { Highlights.Builder().theme(SyntaxThemes.default(darkMode = c.dark)) }
    val components = remember(highlights) {
        markdownComponents(
            codeFence = { MarkdownCodeFence(it.content, it.node, it.typography.code) { text, lang, style -> CodeCard(text, lang, style, highlights) { copy(it) } } },
            codeBlock = { MarkdownCodeBlock(it.content, it.node, it.typography.code) { text, lang, style -> CodeCard(text, lang, style, highlights) { copy(it) } } },
        )
    }
    return ReplyLook(colors, typography, padding, dimens, components)
}

/** Code on its own ground, radius 14: the language (or "Code") and a copy key over the lines, which scroll sideways. */
@Composable
private fun CodeCard(code: String, lang: String?, style: TextStyle, highlights: Highlights.Builder, onCopy: (String) -> Unit) {
    val c = chatColors
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) { if (copied) { delay(1400); copied = false } }
    Column(Modifier.fillMaxWidth().padding(vertical = 5.dp).clip(RoundedCornerShape(14.dp)).background(c.codeGround)) {
        Row(Modifier.fillMaxWidth().height(36.dp).padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(lang?.takeIf { it.isNotBlank() } ?: "Code", style = style.copy(color = c.inkTertiary), modifier = Modifier.weight(1f))
            IconButton(onClick = { onCopy(code); copied = true }, modifier = Modifier.size(ChatDims.touch)) {
                Icon(
                    painterResource(if (copied) R.drawable.chat_check else R.drawable.chat_copy),
                    contentDescription = if (copied) "Copied" else "Copy code",
                    tint = c.inkSecondary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
        // draws the lines only: its ground is transparent in this look, the card above is the ground
        MarkdownHighlightedCode(code.trimEnd('\n'), lang, style, highlights)
    }
}
