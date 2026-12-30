@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.settings

import android.util.Log
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.InboxEntry
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.home.listTime
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.util.Calendar

/** Unread notifications on the place, for the Settings row; null until the inbox has loaded once. */
@Composable
internal fun rememberInboxUnread(session: PlaceSession?): Int? {
    val entries by (session?.inbox?.entries ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    LaunchedEffect(session) { try { session?.inbox?.load() } catch (e: DuskException) { Log.w(TAG, "inbox: ${e.javaClass.simpleName} ${e.detail}") } }
    return entries?.count { !it.read }
}

/**
 * What the place decided was worth interrupting someone for: today, yesterday, then earlier, newest first. Tapping
 * one marks it read and opens its conversation; Read all clears them. A read that fails comes back with one line.
 */
@Composable
internal fun InboxPane(session: PlaceSession?, onOpenChat: (ownerId: String, threadId: String) -> Unit, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val inbox = session?.inbox
    val entries by (inbox?.entries ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    val bots by (session?.home?.state ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    var failed by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var line by remember { mutableStateOf<String?>(null) }
    var reading by remember { mutableStateOf(false) }
    LaunchedEffect(inbox, attempt) {
        if (inbox == null) { failed = true; return@LaunchedEffect }
        loading = true
        failed = try { inbox.load(); false } catch (e: DuskException) { Log.w(TAG, "inbox: ${e.javaClass.simpleName} ${e.detail}"); entries == null }
        loading = false
    }
    val list = entries
    val unread = list?.any { !it.read } == true

    SettingsPage(
        "Notifications", onBack,
        action = if (unread && inbox != null) ({
            Box(
                Modifier.heightIn(min = DuskSize.touch).clip(DuskShapes.capsule)
                    .clickable(enabled = !reading, role = Role.Button) {
                        haptics.play(Haptic.Selection)
                        reading = true
                        line = null
                        scope.launch {
                            try { inbox.readAll() } catch (e: DuskException) { haptics.play(Haptic.Error); line = "Couldn't mark them read. Try again." }
                            reading = false
                        }
                    },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "Read all", style = DuskType.quietButton, color = c.ink,
                    modifier = Modifier.clip(DuskShapes.capsule).background(c.menu).padding(horizontal = 16.dp, vertical = 10.dp),
                )
            }
        }) else null,
    ) {
        line?.let { text ->
            item(key = "line") {
                Text(
                    text, style = DuskType.detail, color = c.danger,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 32.dp).padding(bottom = 12.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                )
            }
        }
        when {
            list == null && failed -> item(key = "error") {
                SettingsSection {
                    NoticeRow(
                        title = "Notifications didn't load",
                        body = "Your computer didn't answer this time. Check the connection, then try again.",
                        action = "Try again",
                        onAction = { haptics.play(Haptic.Selection); attempt++ },
                        busy = loading,
                    )
                }
            }
            list == null -> item(key = "loading") {
                SettingsSection { repeat(4) { SkeletonRow(listOf(0.7f, 0.5f, 0.62f, 0.44f)[it]) } }
            }
            list.isEmpty() -> item(key = "empty") { InboxEmpty() }
            else -> {
                val now = System.currentTimeMillis()
                list.groupBy { dayOf(it.at, now) }.toSortedMap().forEach { (day, entriesOfDay) ->
                    item(key = "day:$day") {
                        SettingsSection(Modifier.padding(top = if (day == 0) 0.dp else 24.dp), title = DAYS[day]) {
                            entriesOfDay.forEach { entry ->
                                InboxRow(entry, bots?.bots?.firstOrNull { it.id == entry.botId }, now) {
                                    haptics.play(Haptic.Light)
                                    line = null
                                    val owner = entry.groupId ?: entry.botId
                                    val known = bots?.let { h -> h.bots.any { it.id == owner } || h.groups.any { it.id == owner } } == true
                                    scope.launch {
                                        try { inbox?.read(entry.id) } catch (e: DuskException) { Log.w(TAG, "read: ${e.javaClass.simpleName} ${e.detail}") }
                                    }
                                    if (known && entry.threadId.isNotEmpty()) onOpenChat(owner, entry.threadId)
                                    else { haptics.play(Haptic.Error); line = "That chat isn't here anymore." }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun InboxRow(entry: InboxEntry, bot: WireBot?, now: Long, onClick: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val time = listTime(entry.at, now)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 76.dp).segment(source, c.menu)
            .clickable(source, ripple(color = c.ink), role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) {
                contentDescription = listOfNotNull(if (entry.read) null else "Unread", entry.title, entry.body.ifBlank { null }, time.ifEmpty { null }).joinToString(", ")
            }
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.padding(top = 2.dp).size(40.dp), contentAlignment = Alignment.Center) {
            Mascot(bot?.mascotBody, ink = botFill(bot?.color, c.dark).mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(36.dp))
        }
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    entry.title.ifBlank { entry.botName }, style = RowLabel.copy(fontWeight = if (entry.read) FontWeight(500) else FontWeight(600)),
                    color = c.ink, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f),
                )
                if (time.isNotEmpty()) Text(time, style = DuskType.rowTime, color = c.inkTertiary)
                if (!entry.read) Box(Modifier.size(8.dp).clip(CircleShape).background(c.ink))
            }
            if (entry.body.isNotBlank()) {
                Text(entry.body, style = DuskType.detail, color = c.inkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
            }
        }
    }
}

@Composable
private fun InboxEmpty() {
    val c = DuskTheme.colors
    Column(Modifier.fillMaxWidth().padding(horizontal = 40.dp).padding(top = 72.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Image(painterResource(R.drawable.onb_mailbox), null, Modifier.size(120.dp))
        Text("No notifications", style = DuskType.emptyTitle, color = c.ink, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 16.dp))
        Text(
            "When a bot needs you or finishes something, it shows up here.", style = DuskType.emptyBody, color = c.inkSecondary,
            textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp),
        )
    }
}

private val DAYS = listOf("Today", "Yesterday", "Earlier")

/** 0 today, 1 yesterday, 2 earlier, by this phone's calendar. */
private fun dayOf(at: Long, now: Long): Int {
    val start = Calendar.getInstance().apply { timeInMillis = now; set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis
    return when {
        at >= start -> 0
        at >= start - 86_400_000L -> 1
        else -> 2
    }
}

private const val TAG = "Dusk"
