package bot.dusk.mobile.ui.rooms

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.chat.roomMembers
import bot.dusk.core.model.WireBot
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.home.HomeRowContent
import bot.dusk.mobile.ui.home.lastAt
import bot.dusk.mobile.ui.home.listTime
import bot.dusk.mobile.ui.home.plainLine
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

/** The place's bots, for the rows that draw a room's members; provided once over Home by [ProvideRoomBots]. */
val LocalRoomBots = compositionLocalOf<List<WireBot>> { emptyList() }

/** Hands Home's room rows the bots they draw, following the active place. */
@Composable
fun ProvideRoomBots(dusk: Dusk, content: @Composable () -> Unit) {
    val bots by remember(dusk) { dusk.home.map { it.bots }.distinctUntilChanged() }.collectAsStateWithLifecycle(emptyList())
    CompositionLocalProvider(LocalRoomBots provides bots, content = content)
}

/** One home row: a room's row for a room, the bot's own row otherwise. */
@Composable
fun HomeEntryContent(entry: HomeEntry, swatch: Modifier = Modifier) {
    if (entry is HomeEntry.Room) RoomRowContent(entry, LocalRoomBots.current, swatch) else HomeRowContent(entry, swatch)
}

/**
 * A room on home, laid out like a bot's row: its members' faces in one cluster, name, time, unread dot, then who said
 * the last thing or who is working.
 */
@Composable
fun RoomRowContent(entry: HomeEntry.Room, bots: List<WireBot>, swatch: Modifier = Modifier) {
    val c = DuskTheme.colors
    val members = remember(entry.group.memberIds, bots) { roomMembers(entry.group, bots) }
    val time = listTime(entry.lastAt())
    val preview = roomPreview(entry, bots)
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.rowMinHeight).padding(12.dp)
            .clearAndSetSemantics {
                contentDescription = listOfNotNull(if (entry.unread) "${entry.name}, group chat, unread" else "${entry.name}, group chat", time.ifEmpty { null }, preview).joinToString(", ")
            },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        RoomFace(members, DuskSize.rowAvatar, ring = c.app, modifier = swatch)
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

/**
 * A room's second line (src/components/sidebar-preview.ts groupPreview): who is working, else the last line with its
 * speaker in front, "You: …" for the person's own.
 */
fun roomPreview(entry: HomeEntry.Room, bots: List<WireBot>): String {
    val g = entry.group
    if (g.working == true) {
        val name = g.busyBotId?.let { id -> bots.firstOrNull { it.id == id }?.name }
        return if (name != null) "$name is working…" else "The team is working…"
    }
    val last = entry.last ?: return "No messages yet"
    val line = (if (last.role == "user") last.text.orEmpty() else ChatRows.botTextForDisplay(last.text))
        .lineSequence().firstOrNull { it.isNotBlank() }?.let(::plainLine).orEmpty()
        .ifEmpty { if (last.attachments.isNullOrEmpty()) "" else "Attachment" }
    if (line.isEmpty()) return "No messages yet"
    return when {
        last.role == "user" -> "You: $line"
        last.from?.name != null -> "${last.from!!.name}: $line"
        else -> line
    }
}

/**
 * A room's face: up to four members as discs in one [size] square. One fills it, two sit corner to corner at 2/3, three
 * and four share a 2x2 of 5/9 cells (three with the top one centred). Each later disc is cut from the one under it by a
 * thin [ring] of the ground. Still: who is working shows on the row's second line.
 */
@Composable
fun RoomFace(members: List<WireBot>, size: Dp, ring: Color, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val faces = members.take(MAX_FACES)
    if (faces.isEmpty()) {
        Box(modifier.size(size).background(c.tonal, CircleShape), contentAlignment = Alignment.Center) {
            Icon(painterResource(R.drawable.home_person), null, Modifier.size(size * 0.5f), tint = c.inkSecondary)
        }
        return
    }
    val cells = roomCells(faces.size, size.value)
    val gap = size * (2f / 36f)
    Box(modifier.size(size)) {
        faces.forEachIndexed { i, bot ->
            val cell = cells[i]
            val fill = botFill(bot.color, c.dark)
            Box(
                Modifier.offset(cell.x.dp, cell.y.dp).size(cell.size.dp)
                    .background(ring, CircleShape).padding(if (faces.size > 1) gap else 0.dp).background(c.tonal, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Mascot(bot.mascotBody, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size((cell.size * 0.62f).dp))
            }
        }
    }
}

/** One disc of a room's face, in dp from the square's top left. */
internal data class FaceCell(val x: Float, val y: Float, val size: Float)

/** Port of src/components/GroupAvatar.tsx groupCells. */
internal fun roomCells(count: Int, frame: Float): List<FaceCell> {
    if (count <= 1) return listOf(FaceCell(0f, 0f, frame))
    if (count == 2) {
        val s = frame * 2f / 3f
        return listOf(FaceCell(0f, 0f, s), FaceCell(frame - s, frame - s, s))
    }
    val s = frame * 5f / 9f
    val step = frame - s
    if (count == 3) return listOf(FaceCell(step / 2f, 0f, s), FaceCell(0f, step, s), FaceCell(step, step, s))
    return listOf(FaceCell(0f, 0f, s), FaceCell(step, 0f, s), FaceCell(0f, step, s), FaceCell(step, step, s))
}

private const val MAX_FACES = 4
