@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import bot.dusk.core.model.SearchHit
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.home.listTime
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.DuskSheetSize
import bot.dusk.mobile.ui.sheets.closeKey
import bot.dusk.mobile.ui.sheets.hideThen
import bot.dusk.mobile.ui.sheets.rememberDuskSheetState
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

/** A message to land on when a chat opens: from a search hit, or Find in chat. */
data class ChatFocusTarget(val messageId: String, val onActivePath: Boolean = true)

/** Where a chat that is about to open should land, taken once by that chat. */
object ChatFocus {
    private val pending = HashMap<String, ChatFocusTarget>()
    fun put(threadId: String, target: ChatFocusTarget) { pending[threadId] = target }
    fun take(threadId: String): ChatFocusTarget? = pending.remove(threadId)
}

private sealed interface Found {
    data object Idle : Found
    data object Looking : Found
    data class Hits(val query: String, val hits: List<SearchHit>) : Found
    data object Failed : Found
}

/** Find in chat: words typed here search this conversation; a hit closes the sheet and the chat lands on it. */
@OptIn(kotlinx.coroutines.FlowPreview::class)
@Composable
fun FindInChatSheet(find: suspend (String) -> List<SearchHit>, onPick: (SearchHit) -> Unit, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val sheet = rememberDuskSheetState()
    val query = rememberTextFieldState()
    val focus = remember { FocusRequester() }
    var found by remember { mutableStateOf<Found>(Found.Idle) }
    var attempt by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) { delay(120); runCatching { focus.requestFocus() } }
    LaunchedEffect(attempt) {
        snapshotFlow { query.text.toString().trim() }.distinctUntilChanged().debounce(250).collectLatest { q ->
            if (q.length < 2) { found = Found.Idle; return@collectLatest }
            found = Found.Looking
            found = try { Found.Hits(q, find(q)) } catch (e: DuskException) { Found.Failed }
        }
    }
    DuskSheet(onDismiss = onDismiss, state = sheet, size = DuskSheetSize.Full, title = "Find in chat", trailing = closeKey { sheet.hideThen(scope, onDismiss) }) {
        Row(
            Modifier.padding(horizontal = 16.dp).fillMaxWidth().heightIn(min = DuskSize.touch).clip(DuskShapes.capsule).background(c.ink.copy(alpha = 0.06f)).padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkSecondary)
            Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                if (query.text.isEmpty()) Text("Search this chat", style = DuskType.field, color = c.inkTertiary)
                BasicTextField(
                    query,
                    Modifier.fillMaxWidth().focusRequester(focus).semantics { contentDescription = "Search this chat" },
                    textStyle = DuskType.field.copy(color = c.ink),
                    lineLimits = TextFieldLineLimits.SingleLine,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    cursorBrush = SolidColor(c.ink),
                )
            }
        }
        Box(Modifier.weight(1f).fillMaxWidth().padding(top = 12.dp)) {
            when (val f = found) {
                Found.Idle -> Quiet("Type a word or two to find it in this chat.")
                Found.Looking -> Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    repeat(3) { i -> Box(Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(RoundedCornerShape(if (i == 0) 20.dp else 4.dp)).background(c.menu)) }
                }
                Found.Failed -> Column(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Search didn't work", style = DuskType.emptyTitle, color = c.ink, textAlign = TextAlign.Center)
                    Text("Your computer didn't answer this time. Try again.", style = DuskType.emptyBody, color = c.inkSecondary, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                    Box(
                        Modifier.padding(top = 14.dp).heightIn(min = DuskSize.touch).clip(DuskShapes.capsule).background(c.ink).clickable(role = Role.Button) { haptics.play(Haptic.Selection); attempt++ }.padding(horizontal = 24.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text("Try again", style = DuskType.quietButton, color = c.app) }
                }
                is Found.Hits -> if (f.hits.isEmpty()) Quiet("Nothing in this chat matches “${f.query}”.") else {
                    LazyColumn(Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(DuskShapes.groupedCard)) {
                        items(f.hits, key = { it.messageId }) { hit ->
                            HitRow(hit) { haptics.play(Haptic.Light); sheet.hideThen(scope) { onDismiss(); onPick(hit) } }
                            Box(Modifier.fillMaxWidth().heightIn(min = 2.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Quiet(text: String) {
    val c = DuskTheme.colors
    Text(text, style = DuskType.detail, color = c.inkSecondary, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 24.dp).semantics { liveRegion = LiveRegionMode.Polite })
}

@Composable
private fun HitRow(hit: SearchHit, onClick: () -> Unit) {
    val c = DuskTheme.colors
    val time = listTime(hit.at)
    val who = if (hit.role == "user") "You" else hit.from?.takeIf { it.isNotBlank() } ?: hit.name.ifBlank { "Bot" }
    Column(
        Modifier.fillMaxWidth().heightIn(min = 64.dp).background(c.menu).clickable(role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) { contentDescription = listOfNotNull(who, time.ifEmpty { null }, hit.snippet).joinToString(", ") }
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(who, style = DuskType.detail.copy(fontWeight = FontWeight.Medium), color = c.inkSecondary, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (time.isNotEmpty()) Text(time, style = DuskType.rowTime, color = c.inkTertiary)
        }
        val text = hit.snippet
        val start = hit.matchStart.coerceIn(0, text.length)
        val end = (start + hit.matchLength).coerceIn(start, text.length)
        Text(
            buildAnnotatedString {
                append(text.substring(0, start))
                withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = c.ink)) { append(text.substring(start, end)) }
                append(text.substring(end))
            },
            style = DuskType.rowPreview, color = c.inkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp),
        )
    }
}

/** Edit a sent message: the words come back in a field, and Send forks the chat there so the bot answers again. */
@Composable
fun EditMessageSheet(text: String, onSend: suspend (String) -> Boolean, onDismiss: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val sheet = rememberDuskSheetState()
    val field = rememberTextFieldState()
    val focus = remember { FocusRequester() }
    var sending by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { field.setTextAndPlaceCursorAtEnd(text); delay(120); runCatching { focus.requestFocus() } }
    val ready = field.text.isNotBlank() && !sending
    DuskSheet(onDismiss = onDismiss, state = sheet, title = "Edit message", detail = "The bot answers again from here", trailing = closeKey { sheet.hideThen(scope, onDismiss) }) {
        Column(Modifier.padding(horizontal = 16.dp).padding(top = 4.dp)) {
            Box(Modifier.fillMaxWidth().heightIn(min = 96.dp).clip(RoundedCornerShape(20.dp)).background(c.ink.copy(alpha = 0.06f)).padding(horizontal = 16.dp, vertical = 12.dp)) {
                BasicTextField(
                    field,
                    Modifier.fillMaxWidth().focusRequester(focus).semantics { contentDescription = "Message" },
                    textStyle = DuskType.field.copy(color = c.ink),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 8),
                    cursorBrush = SolidColor(c.ink),
                )
            }
            PrimaryButton(
                "Send", {
                    sending = true
                    failed = false
                    scope.launch {
                        if (onSend(field.text.toString())) {
                            haptics.play(Haptic.Light)
                            sheet.hideThen(scope, onDismiss)
                        } else {
                            haptics.play(Haptic.Error)
                            failed = true
                            sending = false
                        }
                    }
                },
                Modifier.fillMaxWidth().padding(top = 16.dp), enabled = ready, busy = sending,
            )
            if (failed) {
                Text(
                    "Couldn't send it. Try again when the bot is done.", style = DuskType.detail, color = c.danger, textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(top = 10.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                )
            }
        }
    }
}
