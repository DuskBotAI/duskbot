package bot.dusk.mobile.ui.chat

import bot.dusk.mobile.ui.theme.*
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.core.cards.ReplyPart
import bot.dusk.core.chat.SendStatus
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.shell.PlaceFile
import coil3.compose.AsyncImage
import kotlinx.coroutines.delay

private val bubbleShape = RoundedCornerShape(ChatDims.bubbleRadius)

/** The bubble of one row: the user's in the bot's fill, the bot's on tone with markdown. */
@Composable
fun MessageBubble(
    row: ChatRow,
    fill: BotFill,
    onOpenImage: (RowAttachment) -> Unit,
    onCopyCode: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = chatColors
    if (row.mine) {
        Column(modifier, horizontalAlignment = Alignment.End) {
            if (row.attachments.isNotEmpty()) {
                AttachmentStrip(row.attachments, onOpenImage, mine = true)
            }
            if (row.text.isNotEmpty()) {
                if (ChatRowModel.emojiOnly(row.text)) {
                    Text(row.text, style = ChatBase.copy(fontSize = 40.sp, lineHeight = 48.sp))
                } else {
                    UserText(row.text, fill)
                }
            }
            if (row.reactions.isNotEmpty()) ReactionChips(row.reactions)
        }
    } else {
        Column(modifier) {
            if (row.attachments.isNotEmpty()) AttachmentStrip(row.attachments, onOpenImage, mine = false)
            if (row.parts != null) {
                Column(verticalArrangement = Arrangement.spacedBy(ChatDims.inGroupGap)) {
                    row.parts.forEach { part ->
                        when (part) {
                            is ReplyPart.Words -> BotBubble { ReplyMarkdown(part.markdown, onCopy = onCopyCode) }
                            is ReplyPart.Drawn -> ChatCardView(part.card, fill, onCopyCode)
                        }
                    }
                }
            } else if (row.text.isNotEmpty()) BotBubble { ReplyMarkdown(row.text, onCopy = onCopyCode) }
            if (row.reactions.isNotEmpty()) ReactionChips(row.reactions)
        }
    }
}

/** The ground a bot's words stand on. */
@Composable
internal fun BotBubble(modifier: Modifier = Modifier, padding: PaddingValues = PaddingValues(horizontal = ChatDims.bubbleX, vertical = ChatDims.bubbleY), content: @Composable () -> Unit) {
    val c = chatColors
    Box(
        modifier
            .clip(bubbleShape)
            .background(c.botBubble)
            .gloss(if (c.dark) 0.03f else 0.16f)
            .innerRing(c.ink.copy(alpha = if (c.dark) 0.05f else 0.06f))
            .padding(padding),
    ) { content() }
}

/** The reactions on a message, under its bubble: each emoji once with how many, the person's own on a deeper ground. */
@Composable
private fun ReactionChips(chips: List<ReactionChip>) {
    val c = chatColors
    val said = chips.joinToString(", ") { chip -> (if (chip.mine) "you reacted " else "") + chip.emoji + if (chip.count > 1) " ${chip.count}" else "" }
    Row(
        Modifier.padding(top = 4.dp).reactionsLabel("Reactions: $said"),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        chips.forEach { chip ->
            Row(
                Modifier.heightIn(min = 26.dp).clip(RoundedCornerShape(50))
                    .background(if (chip.mine) c.ink.copy(alpha = if (c.dark) 0.16f else 0.1f) else c.botBubble)
                    .innerRing(c.ink.copy(alpha = if (chip.mine) 0.14f else 0.06f))
                    .padding(horizontal = 8.dp, vertical = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                Text(chip.emoji, style = ChatBase.copy(fontSize = 14.sp, lineHeight = 18.sp))
                if (chip.count > 1) Text("${chip.count}", style = ChatBase.copy(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium, color = c.inkSecondary))
            }
        }
    }
}

private fun Modifier.reactionsLabel(label: String) = this.then(
    Modifier.clearAndSetSemantics { contentDescription = label },
)

@Composable
private fun UserText(text: String, fill: BotFill) {
    val c = chatColors
    val long = remember(text) { text.length > 600 || text.count { it == '\n' } >= 8 }
    var open by remember { mutableStateOf(false) }
    Column(horizontalAlignment = Alignment.End) {
        Box(
            Modifier
                .clip(bubbleShape)
                .background(fill.bubble)
                .gloss(if (c.dark) 0.01f else 0.06f)
                .innerRing(c.ink.copy(alpha = if (c.dark) 0.05f else 0.06f))
                .then(if (long && !open) Modifier.heightIn(max = 160.dp).fadeBottom() else Modifier)
                .animateContentSize(tween(280, easing = ChatMotion.easeOutB))
                .padding(horizontal = ChatDims.bubbleX, vertical = ChatDims.bubbleY),
        ) {
            Text(text, style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = fill.onFill))
        }
        if (long) {
            Text(
                if (open) "Show less" else "Show full message",
                style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, color = c.inkSecondary),
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(role = Role.Button) { open = !open }
                    .padding(horizontal = 8.dp, vertical = 10.dp),
            )
        }
    }
}

/** A top gloss over a bubble's ground (design-spec 1.1). */
internal fun Modifier.gloss(alpha: Float) = drawWithContent {
    drawContent()
    drawRect(Brush.verticalGradient(listOf(Color.White.copy(alpha = alpha), Color.Transparent)), blendMode = BlendMode.SrcOver)
}

/** A 0.5dp ring just inside a bubble's edge, so a tonal bubble keeps its shape on any ground. */
internal fun Modifier.innerRing(color: Color) = drawWithContent {
    drawContent()
    val w = 0.5.dp.toPx()
    val r = ChatDims.bubbleRadius.toPx()
    drawRoundRect(color, topLeft = androidx.compose.ui.geometry.Offset(w / 2, w / 2), size = androidx.compose.ui.geometry.Size(size.width - w, size.height - w),
        cornerRadius = androidx.compose.ui.geometry.CornerRadius(r - w / 2), style = androidx.compose.ui.graphics.drawscope.Stroke(w))
}

/** Long messages fade out from 60% of the clip. */
private fun Modifier.fadeBottom() = graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
    drawContent()
    drawRect(Brush.verticalGradient(0.6f to Color.Black, 1f to Color.Transparent), blendMode = BlendMode.DstIn)
}

/** The centred time over the first row of a session: "Today 8:00 AM", "Yesterday …", the weekday, else the date. */
@Composable
fun SessionTime(at: Long, modifier: Modifier = Modifier) {
    val c = chatColors
    val label = remember(at) { sessionLabel(at) }
    Text(label, style = DuskType.timestamp.copy(color = c.inkSecondary), modifier = modifier.padding(bottom = 8.dp))
}

private fun sessionLabel(at: Long, now: Long = System.currentTimeMillis(), locale: java.util.Locale = java.util.Locale.getDefault()): String {
    val zone = java.time.ZoneId.systemDefault()
    val time = java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT, locale).format(java.util.Date(at))
    val day = java.time.Instant.ofEpochMilli(at).atZone(zone).toLocalDate()
    val today = java.time.Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
    val days = java.time.temporal.ChronoUnit.DAYS.between(day, today)
    val date = when {
        days <= 0 -> "Today"
        days == 1L -> "Yesterday"
        days < 7 -> day.dayOfWeek.getDisplayName(java.time.format.TextStyle.FULL, locale)
        day.year == today.year -> java.time.format.DateTimeFormatter.ofPattern("MMM d,", locale).format(day)
        else -> java.time.format.DateTimeFormatter.ofPattern("MMM d, yyyy,", locale).format(day)
    }
    return "$date $time"
}

/** "Sending…" after 1.2s, or the retry line of a send that failed, under a user bubble's end corner. */
@Composable
fun SendState(status: SendStatus?, onRetry: () -> Unit) {
    val c = chatColors
    when (status) {
        SendStatus.Sending -> {
            var late by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { delay(1200); late = true }
            if (late) Text("Sending…", style = ChatBase.copy(fontSize = 12.sp, lineHeight = 16.sp, color = c.inkSecondary), modifier = Modifier.padding(top = 2.dp, end = 4.dp))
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
            Text("Not sent.", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, color = c.danger))
            Text("Try again", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, color = c.ink, fontWeight = FontWeight.Medium))
        }
        null -> Unit
    }
}

/** Sent pictures as tiles and files as named chips; a tap on either opens its viewer. */
@Composable
private fun AttachmentStrip(items: List<RowAttachment>, onOpenImage: (RowAttachment) -> Unit, mine: Boolean) {
    val c = chatColors
    Column(
        Modifier.padding(bottom = 4.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
    ) {
        items.filter { it.image }.forEach { a ->
            val model = remember(a.path) { attachmentModel(a.path) }
            var ratio by remember(a.path) { mutableStateOf<Float?>(null) }
            var failed by remember(a.path) { mutableStateOf(model == null) }
            var attempt by remember(a.path) { mutableIntStateOf(0) }
            val r = ratio
            val tile = Modifier
                .size(width = 220.dp, height = if (r != null) (220 / r).dp else 160.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(c.ink.copy(alpha = 0.06f))
            if (failed) {
                // the tile is its own retry: a fresh request, and the grey tile again while it loads
                Column(
                    tile.clickable(role = Role.Button, onClickLabel = "Try again") { failed = model == null; attempt++ },
                    verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("Picture didn't load", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = c.inkSecondary))
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(painterResource(R.drawable.chat_refresh), contentDescription = null, tint = c.ink, modifier = Modifier.size(14.dp))
                        Text("Try again", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = c.ink, fontWeight = FontWeight.Medium))
                    }
                }
            } else key(attempt) {
                AsyncImage(
                    model = model,
                    contentDescription = a.name,
                    contentScale = ContentScale.Crop,
                    onSuccess = { s -> val size = s.painter.intrinsicSize; if (size.height > 0f) ratio = (size.width / size.height).coerceIn(0.5f, 2f) },
                    onError = { failed = true },
                    modifier = tile.clickable(role = Role.Image, onClickLabel = "Open picture") { onOpenImage(a) },
                )
            }
        }
        items.filterNot { it.image }.forEach { a ->
            Row(
                Modifier.clip(RoundedCornerShape(14.dp)).background(c.ink.copy(alpha = 0.06f))
                    .clickable(role = Role.Button, onClickLabel = "Open file") { onOpenImage(a) }
                    .padding(horizontal = 12.dp, vertical = 10.dp).widthIn(max = 240.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(painterResource(R.drawable.composer_doc), contentDescription = null, tint = c.inkSecondary, modifier = Modifier.size(18.dp))
                Text(a.name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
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


/** A sent picture's model: a picture still on this phone loads from here, a stored one from the place. */
fun attachmentModel(path: String): Any? {
    if (path.startsWith("content:") || path.startsWith("file:")) return path
    val name = path.substringAfterLast('/')
    return if (STORED_PICTURE.matches(name)) PlaceFile("/api/attachments/$name") else null
}

private val STORED_PICTURE = Regex("[A-Za-z0-9-]+\\.(png|jpg|jpeg|gif|webp)")
