package bot.dusk.mobile.ui.home

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.ui.draw.clip
import bot.dusk.mobile.ui.theme.DuskShapes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialShapes
import androidx.compose.material3.toPath
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Matrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.graphicsLayer
import androidx.graphics.shapes.Morph
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.HomeEntry
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.theme.botFill
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.identity
import java.text.DateFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.time.temporal.ChronoUnit
import java.util.Date
import java.util.Locale

/**
 * A bot's face on home: its own mascot in its colour, standing on the ground with no disc behind it, still at rest and
 * alive (blinking, glancing) while the bot works. A group chat keeps its colour disc with the initial and a turning arc.
 */
@Composable
fun BotSwatch(entry: HomeEntry, size: Dp, working: Boolean = entry.busy, modifier: Modifier = Modifier) {
    if (entry is HomeEntry.Bot) {
        val ink = botFill(entry.bot.color, DuskTheme.colors.dark).mascot
        Mascot(
            entry.bot.mascotBody, ink = ink, eye = androidx.compose.ui.graphics.Color.White,
            mood = if (working) MascotMood.Thinking else MascotMood.Waiting, still = !working, modifier = modifier.size(size),
        )
        return
    }
    val fill = DuskTheme.colors.identity(entry.color)
    Box(modifier.size(size).background(fill.bubble, CircleShape), contentAlignment = Alignment.Center) {
        Text(entry.initial, style = DuskType.rowName.copy(fontSize = (size.value * 0.4f).sp, lineHeight = (size.value * 0.5f).sp), color = fill.ink)
        if (working) WorkingArc(fill.ink, Modifier.fillMaxSize().padding(size / 16), strokeWidth = maxOf(2.dp, size / 24))
    }
}

@Composable
private fun WorkingArc(color: androidx.compose.ui.graphics.Color, modifier: Modifier, strokeWidth: Dp) {
    val turn by rememberInfiniteTransition(label = "working").animateFloat(
        0f, 360f, infiniteRepeatable(tween(1200, easing = LinearEasing), RepeatMode.Restart), label = "turn",
    )
    Canvas(modifier.rotate(turn)) {
        val w = strokeWidth.toPx()
        drawArc(color.copy(alpha = 0.85f), -90f, 94f, false, topLeft = androidx.compose.ui.geometry.Offset(w / 2, w / 2),
            size = androidx.compose.ui.geometry.Size(this.size.width - w, this.size.height - w), style = Stroke(w, cap = StrokeCap.Round))
    }
}

/** The row's second line: what the bot is doing while it works, else the last thing said. */
fun HomeEntry.previewLine(): String {
    if (this is HomeEntry.Bot && bot.activity == "waiting-on-you") return "Needs you"
    if (busy) return "Working…"
    val text = last?.text?.let(ChatRows::botTextForDisplay)?.lineSequence()?.firstOrNull { it.isNotBlank() }?.let(::plainLine).orEmpty()
    return text.ifEmpty { if (last?.attachments.isNullOrEmpty()) "No messages yet" else "Attachment" }
}

private val MarkdownMarks = Regex("""^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)|\*\*|__|`+|~~|(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)""")
private val MarkdownLink = Regex("""!?\[([^\]]*)]\([^)]*\)""")

/** One line of markdown as plain words, for a one-line preview. */
internal fun plainLine(line: String): String = line.replace(MarkdownLink, "$1").replace(MarkdownMarks, "").trim()

fun HomeEntry.lastAt(): Long = last?.at?.takeIf { it > 0 }
    ?: (this as? HomeEntry.Bot)?.bot?.tasks?.maxOfOrNull { it.updatedAt ?: it.createdAt } ?: 0L

/** The clock today, "Yesterday", the weekday this week, else the date. */
fun listTime(at: Long, now: Long = System.currentTimeMillis(), locale: Locale = Locale.getDefault()): String {
    if (at <= 0) return ""
    val zone = ZoneId.systemDefault()
    val day = Instant.ofEpochMilli(at).atZone(zone).toLocalDate()
    val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
    val days = ChronoUnit.DAYS.between(day, today)
    return when {
        days <= 0 -> DateFormat.getTimeInstance(DateFormat.SHORT, locale).format(Date(at))
        days == 1L -> "Yesterday"
        days < 7 -> day.dayOfWeek.getDisplayName(TextStyle.FULL, locale)
        day.year == today.year -> DateTimeFormatter.ofPattern("MMM d", locale).format(day)
        else -> DateTimeFormatter.ofPattern("MMM d, yyyy", locale).format(day)
    }
}

/** One chat: swatch, name, time, unread dot, then the last line or what the bot is doing. */
@Composable
fun HomeRowContent(entry: HomeEntry, swatch: Modifier = Modifier) {
    val c = DuskTheme.colors
    val time = listTime(entry.lastAt())
    val preview = entry.previewLine()
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.rowMinHeight).padding(12.dp)
            .clearAndSetSemantics { contentDescription = listOfNotNull(if (entry.unread) "${entry.name}, unread" else entry.name, time.ifEmpty { null }, preview).joinToString(", ") },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        BotSwatch(entry, DuskSize.rowAvatar, modifier = swatch)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(entry.name, Modifier.weight(1f), style = if (entry.unread) DuskType.rowNameUnread else DuskType.rowName, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (time.isNotEmpty()) Text(time, style = if (entry.unread) DuskType.rowTimeUnread else DuskType.rowTime, color = if (entry.unread) c.ink else c.inkTertiary)
                if (entry.unread) Box(Modifier.size(8.dp).background(c.ink, CircleShape))
            }
            Text(preview, style = DuskType.listPreview, color = if (entry.unread || entry.busy) c.inkSecondary else c.inkTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** A pinned bot: a big swatch with its name under it; the unread dot sits on the rim. */
@Composable
fun PinnedTileContent(entry: HomeEntry, swatch: Modifier = Modifier) {
    val c = DuskTheme.colors
    Column(
        Modifier.width(DuskSize.tileWidth).semantics(mergeDescendants = true) { if (entry.unread) stateDescription = "unread" },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box {
            BotSwatch(entry, DuskSize.tileAvatar, modifier = swatch)
            if (entry.unread) Box(
                Modifier.align(Alignment.TopEnd).offset(1.dp, (-1).dp).size(18.dp).background(c.app, CircleShape).padding(3.dp).background(c.ink, CircleShape),
            )
        }
        Text(
            entry.name, style = if (entry.unread) DuskType.tileNameUnread else DuskType.tileName, color = if (entry.unread) c.ink else c.inkSecondary,
            maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
        )
    }
}

/** "Pinned", "Chats": a quiet heading over a block. */
@Composable
fun HomeHeading(title: String, modifier: Modifier = Modifier) {
    Text(
        title, modifier.fillMaxWidth().padding(start = DuskSize.sectionInset, end = DuskSize.sectionInset, top = 16.dp, bottom = 6.dp).semantics { heading() },
        style = DuskType.section, color = DuskTheme.colors.inkSecondary,
    )
}

/** A folder's header: its name, a mark that folds with it, and its unread count while folded. */
@Composable
fun FolderHeaderContent(name: String, unread: Int, collapsed: Boolean, trailing: (@Composable () -> Unit)? = null) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().height(DuskSize.touch).padding(start = 12.dp, end = 12.dp)
            .semantics { heading(); stateDescription = if (collapsed) "collapsed" else "expanded" },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(name, Modifier.weight(1f, fill = false), style = DuskType.folder, color = c.inkTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (trailing == null) FolderMark(collapsed)
        Spacer(Modifier.weight(1f))
        AnimatedVisibility(collapsed && unread > 0 && trailing == null, enter = fadeIn(tween(DuskMotion.fast)), exit = fadeOut(tween(DuskMotion.fast))) {
            Text(
                "$unread unread", Modifier.background(c.ink, CircleShape).padding(horizontal = 8.dp),
                style = DuskType.badge, color = c.app,
            )
        }
        trailing?.invoke()
    }
}

/**
 * The folder's open or folded mark: one value springs between them and drives the chevron's turn and the tonal shape
 * under it, a circle while open and a four-lobed cookie while folded.
 */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun FolderMark(collapsed: Boolean) {
    val c = DuskTheme.colors
    val morph = remember { Morph(MaterialShapes.Circle, MaterialShapes.Cookie4Sided) }
    val fold = remember { Animatable(if (collapsed) 1f else 0f) }
    LaunchedEffect(collapsed) { fold.animateTo(if (collapsed) 1f else 0f, DuskMotion.pacedSpring(420f, 30f, 0.5f)) }
    val path = remember { Path() }
    val matrix = remember { Matrix() }
    Box(
        // an offscreen layer keeps the morph path out of every frame Home draws: the path is drawn into a small cached
        // texture only while it changes, and the turn rotates that texture
        Modifier.size(24.dp).graphicsLayer { rotationZ = -90f * fold.value; compositingStrategy = CompositingStrategy.Offscreen }.drawBehind {
            morph.toPath(fold.value, path)
            matrix.reset()
            matrix.scale(size.width, size.height)
            path.transform(matrix)
            drawPath(path, c.tonalStrong)
        },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(R.drawable.home_expand_more), null, Modifier.size(18.dp), tint = c.inkSecondary) }
}

/** What the detail pane shows before a chat is picked. */
@Composable
fun ChatPlaceholder() {
    Box(
        Modifier.fillMaxSize().background(DuskTheme.colors.app).windowInsetsPadding(WindowInsets.systemBars).padding(top = 8.dp, end = 12.dp, bottom = 12.dp)
            .clip(DuskShapes.sheet.copy(bottomStart = DuskShapes.tile.topStart, bottomEnd = DuskShapes.tile.topEnd)).background(DuskTheme.colors.panel),
        contentAlignment = Alignment.Center,
    ) {
        Text("Pick a chat to open it here", style = DuskType.rowPreview, color = DuskTheme.colors.inkTertiary)
    }
}
