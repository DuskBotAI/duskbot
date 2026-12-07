package bot.dusk.mobile.ui.chat

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.core.chat.SendStatus
import bot.dusk.mobile.R
import kotlinx.coroutines.delay

private val bubbleShape = RoundedCornerShape(ChatDims.bubbleRadius)

/** The bubble of one row: the user's in the bot's fill, the bot's on tone with markdown. */
@Composable
fun MessageBubble(
    row: ChatRow,
    fill: BotFill,
    image: suspend (String) -> ImageBitmap?,
    cachedImage: (String) -> ImageBitmap?,
    onCopyCode: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = chatColors
    if (row.mine) {
        Column(modifier, horizontalAlignment = Alignment.End) {
            if (row.attachments.isNotEmpty()) {
                AttachmentStrip(row.attachments, image, cachedImage, mine = true)
            }
            if (row.text.isNotEmpty()) {
                if (ChatRowModel.emojiOnly(row.text)) {
                    Text(row.text, style = TextStyle(fontSize = 40.sp, lineHeight = 48.sp))
                } else {
                    UserText(row.text, fill)
                }
            }
        }
    } else {
        Column(modifier) {
            if (row.attachments.isNotEmpty()) AttachmentStrip(row.attachments, image, cachedImage, mine = false)
            if (row.text.isNotEmpty()) {
                Box(
                    Modifier
                        .clip(bubbleShape)
                        .background(c.botBubble)
                        .gloss(if (c.dark) 0.03f else 0.16f)
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                ) {
                    MarkdownText(row.blocks, c.ink, onCopy = onCopyCode)
                }
            }
        }
    }
}

@Composable
private fun UserText(text: String, fill: BotFill) {
    val c = chatColors
    val long = remember(text) { text.length > 600 || text.count { it == '\n' } >= 8 }
    var open by remember { mutableStateOf(false) }
    Column(horizontalAlignment = Alignment.End) {
        Box(
            Modifier
                .clip(bubbleShape)
                .background(fill.fill)
                .gloss(if (c.dark) 0.01f else 0.06f)
                .then(if (long && !open) Modifier.heightIn(max = 160.dp).fadeBottom() else Modifier)
                .animateContentSize(tween(280, easing = ChatMotion.easeOutB))
                .padding(horizontal = 14.dp, vertical = 8.dp),
        ) {
            Text(text, style = TextStyle(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, letterSpacing = 0.01.em, color = fill.onFill))
        }
        if (long) {
            Text(
                if (open) "Show less" else "Show full message",
                style = TextStyle(fontSize = 13.sp, lineHeight = 16.sp, color = c.inkSecondary),
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(role = Role.Button) { open = !open }
                    .padding(horizontal = 8.dp, vertical = 10.dp),
            )
        }
    }
}

/** A top gloss over a bubble's ground (design-spec 1.1). */
private fun Modifier.gloss(alpha: Float) = drawWithContent {
    drawContent()
    drawRect(Brush.verticalGradient(listOf(Color.White.copy(alpha = alpha), Color.Transparent)), blendMode = BlendMode.SrcOver)
}

/** Long messages fade out from 60% of the clip. */
private fun Modifier.fadeBottom() = graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
    drawContent()
    drawRect(Brush.verticalGradient(0.6f to Color.Black, 1f to Color.Transparent), blendMode = BlendMode.DstIn)
}

/** "Sending…" after 1.2s, or the retry line of a send that failed, under a user bubble's end corner. */
@Composable
fun SendState(status: SendStatus?, onRetry: () -> Unit) {
    val c = chatColors
    when (status) {
        SendStatus.Sending -> {
            var late by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { delay(1200); late = true }
            if (late) Text("Sending…", style = TextStyle(fontSize = 12.sp, lineHeight = 16.sp, color = c.inkSecondary), modifier = Modifier.padding(top = 2.dp, end = 4.dp))
        }
        SendStatus.Failed -> Row(
            Modifier
                .padding(top = 2.dp)
                .clip(RoundedCornerShape(10.dp))
                .clickable(role = Role.Button, onClickLabel = "Try again", onClick = onRetry)
                .heightIn(min = ChatDims.touch)
                .padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(painterResource(R.drawable.chat_alert), contentDescription = null, tint = c.danger, modifier = Modifier.size(15.dp))
            Text("Not sent.", style = TextStyle(fontSize = 13.sp, lineHeight = 16.sp, color = c.danger))
            Text("Try again", style = TextStyle(fontSize = 13.sp, lineHeight = 16.sp, color = c.ink, fontWeight = FontWeight.Medium))
        }
        null -> Unit
    }
}

/** Sent pictures as tiles and files as named chips. */
@Composable
private fun AttachmentStrip(items: List<RowAttachment>, image: suspend (String) -> ImageBitmap?, cachedImage: (String) -> ImageBitmap?, mine: Boolean) {
    val c = chatColors
    Column(
        Modifier.padding(bottom = 4.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
    ) {
        items.filter { it.image }.forEach { a ->
            val bitmap by produceState(cachedImage(a.path), a.path) { if (value == null) value = image(a.path) }
            BoxWithConstraints(Modifier.widthIn(max = 240.dp)) {
                val b = bitmap
                if (b != null) {
                    val ratio = (b.width.toFloat() / b.height).coerceIn(0.5f, 2f)
                    Image(
                        b, contentDescription = a.name, contentScale = ContentScale.Crop,
                        modifier = Modifier.size(width = 220.dp, height = (220 / ratio).dp).clip(RoundedCornerShape(16.dp)),
                    )
                } else {
                    Box(Modifier.size(220.dp, 160.dp).clip(RoundedCornerShape(16.dp)).background(c.ink.copy(alpha = 0.06f)))
                }
            }
        }
        items.filterNot { it.image }.forEach { a ->
            Row(
                Modifier.clip(RoundedCornerShape(14.dp)).background(c.ink.copy(alpha = 0.06f)).padding(horizontal = 12.dp, vertical = 10.dp).widthIn(max = 240.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(painterResource(R.drawable.composer_doc), contentDescription = null, tint = c.inkSecondary, modifier = Modifier.size(18.dp))
                Text(a.name, style = TextStyle(fontSize = 15.sp, lineHeight = 20.sp, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

/** The bubble's own alpha while a send is late (design-spec 2.8: dims to .6 after 1.2s). */
@Composable
fun Modifier.sendingDim(status: SendStatus?): Modifier {
    var late by remember(status) { mutableStateOf(false) }
    LaunchedEffect(status) { if (status == SendStatus.Sending) { delay(1200); late = true } }
    return if (status == SendStatus.Sending && late) alpha(0.6f) else this
}

