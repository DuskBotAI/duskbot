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
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.TextLayoutResult
import com.mikepenz.markdown.annotator.annotatorSettings
import com.mikepenz.markdown.annotator.buildMarkdownAnnotatedString
import com.mikepenz.markdown.compose.components.MarkdownComponentModel
import com.mikepenz.markdown.compose.elements.MarkdownParagraph
import com.mikepenz.markdown.compose.elements.MarkdownTable
import com.mikepenz.markdown.compose.elements.MarkdownTableHeader
import com.mikepenz.markdown.compose.elements.MarkdownTableRow
import com.mikepenz.markdown.compose.elements.MarkdownText
import androidx.compose.runtime.getValue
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
import kotlinx.coroutines.delay

/** A code block or table of a reply, opened on its own: [text] is the code, or the table's markdown. */
@Immutable
data class ReplyBlock(val table: Boolean, val text: String, val lang: String? = null)

/** The link under the finger in a reply, noted when it goes down so a hold on it can offer the link's own actions. */
@Stable
class LinkPress {
    @Volatile var url: String? = null

    /** The link held, once: the next hold starts clean. */
    fun take(): String? = url.also { url = null }
}

/**
 * What the chat adds to a reply's markdown: [linkPress] learns the link under a finger, [onOpenBlock] opens a tapped
 * code block or table full screen. Other readers of markdown (a file viewer) leave it out and get neither.
 */
@Immutable
class ReplyHooks(val linkPress: LinkPress, val onOpenBlock: (ReplyBlock) -> Unit)

val LocalReplyHooks = staticCompositionLocalOf<ReplyHooks?> { null }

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
    val code = ChatBase.copy(fontFamily = GeistMono, fontSize = 12.sp, lineHeight = 18.sp, color = c.ink, textDirection = androidx.compose.ui.text.style.TextDirection.Ltr)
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
    // the renderer (0.46.0) gives every column one width and scrolls sideways past the bubble: at its 160 a three-column table
    // already hides a column, so a column asks for 96 and spreads to fill whatever room there is
    val dimens = markdownDimens(codeBackgroundCornerSize = 14.dp, blockQuoteThickness = 2.dp, tableCellWidth = 96.dp, tableCellPadding = 12.dp)
    val copy by androidx.compose.runtime.rememberUpdatedState(onCopy)
    val highlights = remember(c.dark) { Highlights.Builder().theme(SyntaxThemes.default(darkMode = c.dark)) }
    val components = remember(highlights) {
        markdownComponents(
            codeFence = { MarkdownCodeFence(it.content, it.node, it.typography.code) { text, lang, style -> CodeCard(text, lang, style, highlights) { copy(it) } } },
            codeBlock = { MarkdownCodeBlock(it.content, it.node, it.typography.code) { text, lang, style -> CodeCard(text, lang, style, highlights) { copy(it) } } },
            paragraph = { LinkParagraph(it) },
            table = { TappableTable(it) },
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
        val open = LocalReplyHooks.current?.onOpenBlock
        Box(if (open == null) Modifier else Modifier.opensOnTap("Open code full screen") { open(ReplyBlock(table = false, text = code.trimEnd('\n'), lang = lang?.takeIf { it.isNotBlank() })) }) {
            MarkdownHighlightedCode(code.trimEnd('\n'), lang, style, highlights)
        }
    }
}

/** A table that opens full screen on a tap; its source markdown goes along so the viewer draws and copies the same table. */
@Composable
private fun TappableTable(model: MarkdownComponentModel) {
    val open = LocalReplyHooks.current?.onOpenBlock
    val source = remember(model.content, model.node) { model.content.substring(model.node.startOffset, model.node.endOffset) }
    Box(if (open == null) Modifier else Modifier.opensOnTap("Open table full screen") { open(ReplyBlock(table = true, text = source)) }) {
        // cells wrap rather than end in an ellipsis, so a narrow column still shows its whole value
        MarkdownTable(
            content = model.content, node = model.node, style = model.typography.table,
            headerBlock = { content, header, tableWidth, style ->
                MarkdownTableHeader(content, header, tableWidth, style, verticalAlignment = Alignment.Top, maxLines = Int.MAX_VALUE)
            },
            rowBlock = { content, row, tableWidth, style ->
                MarkdownTableRow(content, row, tableWidth, style, verticalAlignment = Alignment.Top, maxLines = Int.MAX_VALUE)
            },
        )
    }
}

/**
 * A tap opens; a hold is left to the message's own menu and a sideways drag to the block's scroll. Read as a button by
 * TalkBack.
 */
private fun Modifier.opensOnTap(label: String, onOpen: () -> Unit): Modifier =
    semantics { role = Role.Button; onClick(label) { onOpen(); true } }
        .pointerInput(onOpen) { detectTapGestures(onLongPress = {}, onTap = { onOpen() }) }

/**
 * A paragraph as the renderer draws it, plus the link under a finger noted in the chat's [LinkPress]. Only paragraphs
 * that hold a link take this path; every other paragraph is the renderer's own.
 */
@Composable
private fun LinkParagraph(model: MarkdownComponentModel) {
    val press = LocalReplyHooks.current?.linkPress
    val source = remember(model.content, model.node) { model.content.substring(model.node.startOffset, model.node.endOffset) }
    if (press == null || !mayHoldLink(source)) {
        MarkdownParagraph(model.content, model.node, style = model.typography.paragraph)
        return
    }
    val style = model.typography.paragraph
    val settings = annotatorSettings()
    val text = remember(model.content, model.node, style) { model.content.buildMarkdownAnnotatedString(model.node, style, settings) }
    val laid = remember { arrayOfNulls<TextLayoutResult>(1) }
    MarkdownText(
        content = text,
        node = model.node,
        modifier = Modifier.pointerInput(text) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false)
                val noted = laid[0]?.let { linkAt(it, text, down.position) }
                press.url = noted
                try {
                    do {
                        val event = awaitPointerEvent()
                    } while (event.changes.any { it.pressed })
                } finally {
                    // a hold reads it while the finger is down; after a tap it must not linger for the next hold elsewhere
                    if (press.url == noted) press.url = null
                }
            }
        },
        style = style,
        onTextLayout = { result, _ -> laid[0] = result },
        sourceContent = model.content,
    )
}

private fun mayHoldLink(source: String): Boolean = "://" in source || "](" in source || "www." in source

/** The web address of the link drawn at [at], or null when the finger is beside the line or on plain words. */
private fun linkAt(layout: TextLayoutResult, text: androidx.compose.ui.text.AnnotatedString, at: androidx.compose.ui.geometry.Offset): String? {
    if (at.y < 0f || at.y > layout.size.height) return null
    val line = layout.getLineForVerticalPosition(at.y)
    if (at.x < layout.getLineLeft(line) || at.x > layout.getLineRight(line)) return null
    val offset = layout.getOffsetForPosition(at)
    return text.getLinkAnnotations(offset, offset + 1).firstNotNullOfOrNull { (it.item as? LinkAnnotation.Url)?.url }
}
