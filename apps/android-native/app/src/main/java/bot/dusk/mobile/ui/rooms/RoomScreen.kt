@file:OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.rooms

import androidx.compose.foundation.text.input.placeCursorAtEnd
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.gestures.LocalBringIntoViewSpec
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.DropdownMenuGroup
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.DropdownMenuPopup
import androidx.compose.material3.Icon
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.chat.Mentions
import bot.dusk.core.chat.RoomSend
import bot.dusk.core.chat.SteerResult
import bot.dusk.core.chat.roomMembers
import bot.dusk.core.chat.speakerStarts
import bot.dusk.core.data.UploadsRepository
import bot.dusk.core.model.MessageFrom
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import bot.dusk.mobile.push.ChatNotifications
import bot.dusk.mobile.push.rememberNotificationAsk
import bot.dusk.core.chat.AskDesk
import bot.dusk.mobile.ui.chat.AskHooks
import bot.dusk.mobile.ui.chat.CardRow
import bot.dusk.mobile.ui.chat.StepHooks
import bot.dusk.mobile.ui.computer.ComputerViewer
import bot.dusk.mobile.ui.chat.ChatRow
import bot.dusk.mobile.ui.chat.OlderRows
import bot.dusk.mobile.ui.chat.OnScreen
import bot.dusk.mobile.ui.chat.ReplyReport
import bot.dusk.mobile.ui.chat.ChatRowModel
import bot.dusk.mobile.ui.chat.ChatViewModel
import bot.dusk.mobile.ui.chat.EdgeFades
import bot.dusk.mobile.ui.chat.HeldMessage
import bot.dusk.mobile.ui.chat.HoldAction
import bot.dusk.mobile.ui.chat.HoldOverlay
import bot.dusk.mobile.ui.chat.HoldReactions
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.chat.MessageBubble
import bot.dusk.mobile.ui.chat.QueuedSends
import bot.dusk.mobile.ui.chat.SendState
import bot.dusk.mobile.ui.chat.SessionTime
import bot.dusk.mobile.ui.chat.WorkingLine
import bot.dusk.mobile.ui.chat.glassLift
import bot.dusk.mobile.ui.chat.holdToOpen
import bot.dusk.mobile.ui.chat.rememberCardTyping
import bot.dusk.mobile.ui.chat.menuItemColors
import bot.dusk.mobile.ui.chat.sendingDim
import bot.dusk.mobile.ui.composer.Composer
import bot.dusk.mobile.ui.composer.ComposerAttachment
import bot.dusk.mobile.ui.composer.ReplyTarget
import bot.dusk.mobile.ui.composer.WorkingDots
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.glass.duskGlassSource
import bot.dusk.mobile.ui.home.previewText
import bot.dusk.mobile.ui.onboarding.AiConsentSheet
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.settings.rememberReduceEffects
import bot.dusk.mobile.ui.shell.LocalTwoPane
import bot.dusk.mobile.ui.shell.Presence
import bot.dusk.mobile.ui.theme.BotFill
import bot.dusk.mobile.ui.theme.ChatBase
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** True when [id] names a room of the active place, so the chat route opens [RoomScreen] for it. */
fun Dusk.isRoom(id: String): Boolean = homeNow().groups.any { it.id == id }

/** What came of a member change. */
enum class MembersChange { Saved, Queued, NotAllowed, Failed }

/** How a queued line's Send now went, for the screen to say. */
enum class RoomSendNow { Steered, HeldForPictures, StillQueued, Failed }

/**
 * A room's own state and actions; its transcript, live turn and attachments come from a [ChatViewModel] of its thread.
 * Sends run on [appScope], so leaving the room never cuts one off halfway.
 */
class RoomViewModel(private val dusk: Dusk, val groupId: String, val threadId: String, private val appScope: CoroutineScope) : ViewModel() {
    val group: StateFlow<WireGroup?> = dusk.home.map { h -> h.groups.firstOrNull { it.id == groupId } }.distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), dusk.homeNow().groups.firstOrNull { it.id == groupId })
    val bots: StateFlow<List<WireBot>> = dusk.home.map { it.bots }.distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), dusk.homeNow().bots)
    val pending: StateFlow<List<RoomSend>> = dusk.fromSession<List<RoomSend>>(emptyList()) { it.rooms.pending(threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** Sends [text] to the room; false when no place session is open, so the draft stays. */
    fun send(text: String, replyToId: String?, mentions: List<String>): Boolean {
        val rooms = dusk.session?.rooms ?: return false
        if (text.isBlank()) return false
        appScope.launch {
            // a refusal stays on the line as "Not sent. Try again"
            try { rooms.send(groupId, threadId, text, replyToId, mentions) } catch (_: DuskException) {} catch (_: IllegalArgumentException) {}
        }
        return true
    }

    fun retry(sendId: String) = appScope.launch { try { dusk.session?.rooms?.retry(threadId, sendId) } catch (_: DuskException) {} }

    /** Send now for the first queued line: it joins the room's running turn, which is never stopped for it. */
    suspend fun sendNow(queueId: String): RoomSendNow = try {
        when (val r = dusk.session?.rooms?.sendNow(groupId, threadId, queueId)) {
            null -> RoomSendNow.Failed
            SteerResult.Steered -> RoomSendNow.Steered
            is SteerResult.StillQueued -> if (r.blockedBy == "images") RoomSendNow.HeldForPictures else RoomSendNow.StillQueued
        }
    } catch (_: DuskException) {
        RoomSendNow.Failed
    }

    /** Deletes a queued line: true when removed, false when it had already gone into a turn, null when the place refused. */
    suspend fun deleteQueued(queueId: String): Boolean? = try {
        dusk.session?.rooms?.deleteQueued(groupId, threadId, queueId)
    } catch (_: DuskException) { null }

    /** False on a phone without the admin scope: the place refuses its member changes. */
    val canEditMembers: Boolean get() = dusk.places.active?.capabilities?.settingsWrite == true

    /** Stops the room's running turns; false when the place refused. */
    suspend fun stop(): Boolean = try { dusk.session?.rooms?.interrupt(groupId, threadId)?.ok == true } catch (_: DuskException) { false }

    suspend fun rename(name: String): Boolean = try {
        dusk.session?.rooms?.rename(groupId, name) != null
    } catch (_: DuskException) { false } catch (_: IllegalArgumentException) { false }

    suspend fun setMembers(ids: List<String>): MembersChange = try {
        val answer = dusk.session?.rooms?.setMembers(groupId, ids)
        when {
            answer == null -> MembersChange.Failed
            answer.queued == true -> MembersChange.Queued
            else -> MembersChange.Saved
        }
    } catch (_: DuskException.Forbidden) {
        MembersChange.NotAllowed
    } catch (_: DuskException) {
        MembersChange.Failed
    } catch (_: IllegalArgumentException) {
        MembersChange.Failed
    }
}

/** Who said a row: a member bot when the room still has it, else the name the row carries. */
@Immutable
private data class Speaker(val name: String, val bot: WireBot?, val color: String?)

/**
 * A group chat: the room's name over its members' faces, the transcript with each bot's name and face over its run of
 * lines, the composer with an @ list of members, and the members page behind the name.
 */
@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class, androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun RoomScreen(dusk: Dusk, groupId: String, threadId: String, onBack: () -> Unit) {
    val context = LocalContext.current
    val chat = viewModel(key = "chat:$threadId") { ChatViewModel(dusk, groupId, threadId, context) }
    val room = viewModel(key = "room:$threadId") { RoomViewModel(dusk, groupId, threadId, (context.applicationContext as DuskApplication).appScope) }
    val thread by chat.thread.collectAsStateWithLifecycle()
    val turn by chat.turn.collectAsStateWithLifecycle()
    val streaming by chat.streaming.collectAsStateWithLifecycle()
    val attachments by chat.attachments.collectAsStateWithLifecycle()
    val group by room.group.collectAsStateWithLifecycle()
    val bots by room.bots.collectAsStateWithLifecycle()
    val pending by room.pending.collectAsStateWithLifecycle()
    val queued by chat.queued.collectAsStateWithLifecycle()
    var sendingNow by remember { mutableStateOf(false) }
    val c = chatColors
    val haptics = DuskTheme.haptics
    val reduceMotion = rememberReduceEffects()
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val keyboard = LocalSoftwareKeyboardController.current
    val draft = rememberTextFieldState()
    val fieldFocus = remember { FocusRequester() }
    val list = rememberLazyListState()
    val prefs = remember { PhonePrefs.get(context) }
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    // the person's own lines sit in the neutral fill: no one bot owns the room
    val fill = botFill(null, c.dark)
    val name = group?.name ?: "Group chat"
    val members = remember(group?.memberIds, bots) { group?.let { roomMembers(it, bots) }.orEmpty() }
    val busy = remember(group?.busyBotId, bots) { group?.busyBotId?.let { id -> bots.firstOrNull { it.id == id } } }
    val working = group?.working == true || (turn.turnId != null && !turn.ended)
    val workingSince = remember(working) { System.currentTimeMillis() }

    var replyTo by remember { mutableStateOf<ReplyTarget?>(null) }
    var held by remember { mutableStateOf<HeldMessage?>(null) }
    var membersOpen by remember { mutableStateOf(false) }
    // what waits for "Before you chat": it runs once sharing with the AI is allowed, and is dropped on Not now
    var afterConsent by remember { mutableStateOf<(() -> Unit)?>(null) }
    var note by remember { mutableStateOf<String?>(null) }
    var noteIsError by remember { mutableStateOf(false) }
    fun failNote(text: String) { haptics.play(Haptic.Error); noteIsError = true; note = text }
    fun infoNote(text: String) { noteIsError = false; note = text }
    // bots picked from the @ list for this draft, by id, so a send reaches the one chosen among same-named bots
    val picked = remember { mutableStateMapOf<String, String>() }

    val reactor = chat.reactor()
    val messages = remember(thread.rows, thread.branch, pending) {
        val landed = thread.branch.mapNotNullTo(HashSet()) { it.sendId }
        thread.rows + pending.filter { it.sendId !in landed }.map { it.row() }
    }
    val sends = remember(pending) { pending.associate { it.sendId to it.status } }
    val rows = remember(messages, sends, reactor, name) { ChatRowModel.rows(messages, sends, reactor, name) }
    val fromById = remember(messages) { messages.associate { it.id to it.from } }
    val speakers = remember(rows, fromById, bots) { rows.map { r -> if (r.mine) null else speakerOf(fromById[r.id], bots) } }
    val starts = remember(rows, speakers) { speakerStarts(rows.mapIndexed { i, r -> if (r.mine) "you" else speakers[i]?.let { it.bot?.id ?: it.name } ?: "bot" }) }

    fun copy(text: String, said: String = "Copied") {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("dusk bot", text))
        noteIsError = false
        note = said
    }
    fun share(text: String) {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        context.startActivity(Intent.createChooser(send, null))
    }
    fun withConsent(action: () -> Unit) { if (consent == AiConsent.Allowed) action() else { focus.clearFocus(); afterConsent = action } }
    val card = rememberCardTyping()
    var browserOf by rememberSaveable { mutableStateOf<String?>(null) }
    val askHooks = remember(chat, consent) {
        AskHooks(
            chat.asks, chat.admin,
            onDecide = { card, decision ->
                val edited = decision != AskDesk.Decision.Deny && chat.asks.drafts.value[card.requestId]?.edit != null
                val decide = { focus.clearFocus(); haptics.play(if (decision == AskDesk.Decision.Deny) Haptic.Light else Haptic.Success); chat.decide(card, decision, inRoom = true); Unit }
                if (edited) withConsent(decide) else decide()
            },
            onAnswer = { card -> withConsent { focus.clearFocus(); haptics.play(Haptic.Success); chat.answer(card) } },
            onSettled = { chat.refresh() },
            typing = card,
            steps = StepHooks(chat, onOpenBrowser = { focus.clearFocus(); browserOf = it.askerId }, onSettled = { chat.refresh() }, typing = card),
        )
    }
    fun transcript(): String = rows.mapIndexedNotNull { i, r -> if (r.text.isEmpty()) null else (if (r.mine) "**You:** " else "**${speakers[i]?.name ?: name}:** ") + r.text }.joinToString("\n\n")
    val askNotifications = rememberNotificationAsk()
    fun send() {
        if (!chat.connected()) {
            if (draft.text.isNotBlank() || attachments.isNotEmpty()) failNote("Not connected. Your message is still here")
            return
        }
        if (attachments.any { it.state != ComposerAttachment.State.Done }) return
        val refs = attachments.mapNotNull { it.ref }
        val text = draft.text.toString()
        if (text.isBlank() && refs.isEmpty()) return
        val mentions = Mentions.picks(text, picked.toMap())
        if (room.send(UploadsRepository.compose(text, refs), replyTo?.messageId, mentions)) {
            haptics.play(Haptic.Light)
            attachments.forEach { chat.remove(it.id) }
            draft.clearText()
            picked.clear()
            replyTo = null
            list.requestScrollToItem(0)
            askNotifications()
        }
    }

    // the chrome floats over the transcript; the list pads itself by the measured heights
    var topPx by remember { mutableIntStateOf(0) }
    var bottomPx by remember { mutableIntStateOf(0) }
    val density = LocalDensity.current
    // the composer is measured above the navigation bar: three buttons take twice the room of the gesture line
    val navBar = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val padding = with(density) { PaddingValues(top = topPx.toDp() + 12.dp, bottom = bottomPx.toDp() + navBar + 24.dp) }
    val onScreen = remember(padding, density) { OnScreen(padding, density) }
    val inRows = LocalBringIntoViewSpec.current
    card.top = { topPx + with(density) { 12.dp.toPx() } }

    // the oldest row in view asks for the page before it
    val nearTop by remember { derivedStateOf { list.layoutInfo.visibleItemsInfo.lastOrNull()?.index?.let { it >= list.layoutInfo.totalItemsCount - 3 } == true } }
    LaunchedEffect(nearTop, thread.hasMore, thread.loadingOlder, thread.olderFailed) { if (nearTop && thread.hasMore && !thread.loadingOlder && !thread.olderFailed) chat.loadOlder() }
    // a new line at the end follows it while the reader is there
    LaunchedEffect(rows.lastOrNull()?.key, working, card.typing) {
        if (list.firstVisibleItemIndex <= 1 && !card.typing) list.requestScrollToItem(0)
    }

    Box(Modifier.fillMaxSize().background(c.app)) {
        Box(
            Modifier.fillMaxSize()
                .windowInsetsPadding(card)
                .background(c.app).duskGlassSource(),
        ) {
            CompositionLocalProvider(LocalBringIntoViewSpec provides onScreen) {
            LazyColumn(Modifier.fillMaxSize(), state = list, reverseLayout = true, contentPadding = padding) {
                item(key = "working", contentType = "working") {
                    AnimatedVisibility(working, enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeFast())) {
                        Box(Modifier.fillMaxWidth().padding(horizontal = ChatDims.side).padding(top = 8.dp)) {
                            WorkingLine(turn, streaming = streaming, since = workingSince, body = busy?.mascotBody, fill = botFill(busy?.color, c.dark), reduceMotion = reduceMotion)
                        }
                    }
                }
                items(rows.indices.reversed().toList(), key = { rows[it].key }, contentType = { if (rows[it].mine) "user" else "bot" }) { i ->
                    val row = rows[i]
                    CompositionLocalProvider(LocalBringIntoViewSpec provides inRows) {
                        RoomLine(
                            row = row, speaker = speakers[i], start = starts[i], fill = fill, hidden = held?.row?.key == row.key, holdable = held == null,
                            onHold = { bounds -> haptics.play(Haptic.Medium); focus.clearFocus(); held = HeldMessage(row, bounds) },
                            onRetry = { row.sendId?.let { id -> withConsent { room.retry(id) } } },
                            askHooks = askHooks,
                            onCopyCode = { copy(it) },
                        )
                    }
                }
                if (thread.loaded && rows.isEmpty()) {
                    item(key = "empty", contentType = "empty") {
                        Text(
                            "No messages yet", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 22.sp, color = c.inkSecondary), textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth().padding(32.dp),
                        )
                    }
                }
                if (thread.hasMore) {
                    item(key = "older", contentType = "older") {
                        OlderRows(thread.loadingOlder, thread.olderFailed) { chat.loadOlder() }
                    }
                }
            }
            }
        }

        EdgeFades(list)
        RoomBar(
            name = name, members = members, status = when { busy != null && working -> "${busy.name} is working"; working -> "Working"; else -> memberLine(members) },
            working = working, canCopy = rows.isNotEmpty(),
            onBack = { haptics.play(Haptic.Light); onBack() },
            onMembers = { haptics.play(Haptic.Light); focus.clearFocus(); membersOpen = true },
            onStop = { haptics.play(Haptic.Light); scope.launch { if (!room.stop()) failNote("Couldn't stop the room. Try again") } },
            onCopyChat = { copy(transcript(), "Chat copied") },
            onShareChat = { share(transcript()) },
            modifier = Modifier.align(Alignment.TopCenter).onSizeChanged { topPx = it.height },
        )

        if (thread.error != null && rows.isEmpty() && !thread.loading) {
            RoomLoadError(Modifier.align(Alignment.Center)) { chat.refresh() }
        }

        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                .windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars).only(WindowInsetsSides.Bottom))
                .onSizeChanged { bottomPx = it.height },
        ) {
            QueuedSends(
                items = queued,
                canSendNow = working,
                sending = sendingNow,
                reduceMotion = reduceMotion,
                onSendNow = {
                    val head = queued.firstOrNull()
                    if (head != null && !sendingNow) scope.launch {
                        sendingNow = true
                        when (room.sendNow(head.queueId)) {
                            RoomSendNow.Failed -> failNote("Couldn't send it now. Try again")
                            RoomSendNow.HeldForPictures -> infoNote("Pictures can't join a turn that's already running. Your message goes out when the room is done.")
                            RoomSendNow.StillQueued -> infoNote("Your message goes out when the room is done.")
                            RoomSendNow.Steered -> Unit
                        }
                        sendingNow = false
                    }
                },
                onEdit = {},
                editable = { false },
                onDelete = { item -> scope.launch { if (room.deleteQueued(item.queueId) == null) failNote("Couldn't delete it. Try again") } },
                modifier = Modifier.fillMaxWidth(),
            )
            MentionRow(draft, members) { bot, query ->
                haptics.play(Haptic.Selection)
                val (next, caret) = Mentions.insert(draft.text.toString(), query, draft.selection.end, bot.name)
                draft.edit {
                    replace(0, length, next)
                    if (caret >= length) placeCursorAtEnd() else placeCursorBeforeCharAt(caret)
                }
                picked[bot.id] = bot.name
            }
            Composer(
                state = draft, focusRequester = fieldFocus, botName = name, fill = fill, attachments = attachments, replyTo = replyTo, haptics = haptics,
                onSend = { withConsent(::send) },
                onAdd = { uris, temporary -> withConsent { chat.add(uris, temporary) } },
                onRemove = chat::remove,
                onRetry = { id -> withConsent { chat.retryUpload(id) } },
                onCancelReply = { replyTo = null },
                onVoice = null,
                modifier = Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = 4.dp, bottom = 8.dp),
            )
        }

        held?.let { h ->
            val row = h.row
            val landed = row.status == null && !row.id.startsWith("local:")
            val i = rows.indexOfFirst { it.key == row.key }
            val who = if (row.mine) "yourself" else speakers.getOrNull(i)?.name ?: name
            HoldOverlay(
                held = h,
                reactions = if (landed) HoldReactions(row.myReaction) { emoji ->
                    haptics.play(Haptic.Light)
                    scope.launch { if (!chat.react(row.id, emoji, on = row.myReaction != emoji)) failNote("Couldn't react. Try again") }
                } else null,
                actions = buildList {
                    if (landed) add(HoldAction("Reply", R.drawable.chat_reply) {
                        val plain = previewText(row.text)
                        replyTo = ReplyTarget(row.id, who, plain.trimStart('#', ' ', '>', '-', '*'))
                        scope.launch { delay(180); fieldFocus.requestFocus(); keyboard?.show() }
                    })
                    if (row.text.isNotEmpty()) {
                        add(HoldAction("Copy", R.drawable.chat_copy, group = 1) { copy(row.text) })
                        add(HoldAction("Share", R.drawable.chat_share, group = 1) { share(row.text) })
                        if (!row.mine && landed) add(HoldAction("Report this reply", R.drawable.settings_ic_feedback, group = 2) { if (!ReplyReport.send(context, row.id, row.text)) failNote(ReplyReport.COPIED) })
                    }
                },
                onDismiss = { held = null },
            ) {
                MessageBubble(row, fill, onOpenImage = {}, onCopyCode = {}, modifier = Modifier.widthIn(max = with(density) { h.bounds.width.toDp() }))
            }
        }

        note?.let { said ->
            LaunchedEffect(said) { if (!noteIsError) haptics.play(Haptic.Success); delay(if (noteIsError) 2600 else 1400); note = null }
            Surface(
                color = c.ink, contentColor = c.app, shape = RoundedCornerShape(50),
                modifier = Modifier.align(Alignment.TopCenter).windowInsetsPadding(WindowInsets.statusBars).padding(top = 72.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite },
            ) { Text(said, style = ChatBase.copy(fontSize = 13.sp, fontWeight = FontWeight.Medium), modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) }
        }

        AnimatedVisibility(
            membersOpen,
            enter = slideInHorizontally(DuskMotion.nav(IntOffset(1, 1))) { it },
            exit = slideOutHorizontally(DuskMotion.nav(IntOffset(1, 1))) { it },
        ) {
            group?.let { g -> RoomMembersPage(g, bots, room, canEdit = room.canEditMembers, onBack = { membersOpen = false }) }
        }
    }
    BackHandler(membersOpen) { membersOpen = false }

    browserOf?.let { id -> dusk.homeNow().bots.firstOrNull { it.id == id } }?.let { b -> ComputerViewer(dusk, b) { browserOf = null } }
    afterConsent?.let { action ->
        AiConsentSheet(dusk.places.active?.label, providers = null) { allowed -> afterConsent = null; if (allowed) action() }
    }

    // on screen: the room's unread mark clears, and its notifications stand down
    val unread by chat.unread.collectAsStateWithLifecycle()
    LaunchedEffect(unread) { if (unread) chat.markSeen() }
    DisposableEffect(threadId) {
        Presence.showing(threadId)
        ChatNotifications.showing(context, threadId)
        onDispose { Presence.left(threadId); ChatNotifications.left(threadId) }
    }
    val imeVisible = WindowInsets.isImeVisible
    LaunchedEffect(imeVisible) { if (imeVisible && !card.typing) list.requestScrollToItem(0) }
}

private fun speakerOf(from: MessageFrom?, bots: List<WireBot>): Speaker? {
    from ?: return null
    val bot = from.botId?.let { id -> bots.firstOrNull { it.id == id } }
    val name = bot?.name ?: from.name ?: return null
    return Speaker(name, bot, bot?.color ?: from.color)
}

/** "Nova, Quill and Echo", or the first three and how many more. */
private fun memberLine(members: List<WireBot>): String? = when (members.size) {
    0 -> null
    1 -> members[0].name
    2, 3 -> members.dropLast(1).joinToString(", ") { it.name } + " and " + members.last().name
    else -> members.take(3).joinToString(", ") { it.name } + " and ${members.size - 3} more"
}

/** One line of the room: the speaker's face and name over the first of their run, then the bubble. */
@Composable
private fun RoomLine(
    row: ChatRow,
    speaker: Speaker?,
    start: Boolean,
    fill: BotFill,
    hidden: Boolean,
    holdable: Boolean,
    onHold: (Rect) -> Unit,
    onRetry: () -> Unit,
    askHooks: AskHooks,
    onCopyCode: (String) -> Unit,
) {
    val c = chatColors
    Column(
        Modifier.fillMaxWidth().padding(horizontal = ChatDims.side).padding(top = if (start) ChatDims.groupGap else ChatDims.inGroupGap),
        horizontalAlignment = if (row.mine) Alignment.End else Alignment.Start,
    ) {
        if (row.sessionStart) SessionTime(row.at, Modifier.align(Alignment.CenterHorizontally))
        if (!row.mine && start && speaker != null) {
            Row(
                Modifier.padding(start = 4.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Mascot(speaker.bot?.mascotBody, ink = botFill(speaker.color, c.dark).mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(16.dp))
                Text(speaker.name, style = ChatBase.copy(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium, color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        if (!row.bubble) CardRow(row, speaker?.name ?: "Your bot", askHooks, onAskAgain = null)
        else MessageBubble(
            row, fill, onOpenImage = {}, onCopyCode = onCopyCode,
            modifier = (if (row.parts != null) Modifier.fillMaxWidth() else Modifier.bubbleWidth(if (row.mine) ChatDims.userMaxInset else ChatDims.bubbleMaxInset))
                .sendingDim(row.status)
                .alpha(if (hidden) 0f else 1f)
                .holdToOpen(enabled = holdable, onHold = onHold),
        )
        if (row.mine) SendState(row.status, onRetry)
    }
}

private fun Modifier.bubbleWidth(inset: Dp): Modifier = layout { m, k ->
    val p = m.measure(k.copy(minWidth = 0, maxWidth = (k.maxWidth - inset.roundToPx()).coerceAtLeast(0)))
    layout(p.width, p.height) { p.place(0, 0) }
}

/**
 * Members picked from the @ list as the person types `@`: a row of their faces and names over the composer. Gone when the
 * caret is not in an @word or no member matches.
 */
@Composable
private fun MentionRow(draft: TextFieldState, members: List<WireBot>, onPick: (WireBot, Mentions.Query) -> Unit) {
    val c = chatColors
    val query by remember { derivedStateOf { Mentions.queryAt(draft.text.toString(), draft.selection.end) } }
    val choices = remember(query, members) { query?.let { q -> Mentions.choices(members, q.query) { it.name } }.orEmpty() }
    AnimatedVisibility(
        choices.isNotEmpty(),
        enter = expandVertically(tween(220, easing = ChatMotion.easeOut)) + fadeIn(DuskMotion.fadeBase()),
        exit = shrinkVertically(tween(160, easing = ChatMotion.easeOut)) + fadeOut(DuskMotion.fadeFast()),
    ) {
        val shown = remember { arrayOf(choices) }
        if (choices.isNotEmpty()) shown[0] = choices
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 4.dp)
                .semantics { contentDescription = "Members to mention" },
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            shown[0].forEach { bot ->
                Row(
                    Modifier.height(ChatDims.touch).glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape).clip(CircleShape)
                        .clickable(role = Role.Button, onClickLabel = "Mention ${bot.name}") { query?.let { onPick(bot, it) } }
                        .padding(start = 10.dp, end = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Mascot(bot.mascotBody, ink = botFill(bot.color, c.dark).mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(20.dp))
                    Text(bot.name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = c.ink), maxLines = 1)
                }
            }
        }
    }
}

/** The room's bar: back, the room pill (faces, name, who is working) that opens the members page, and More. */
@Composable
private fun RoomBar(
    name: String,
    members: List<WireBot>,
    status: String?,
    working: Boolean,
    canCopy: Boolean,
    onBack: () -> Unit,
    onMembers: () -> Unit,
    onStop: () -> Unit,
    onCopyChat: () -> Unit,
    onShareChat: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = chatColors
    var more by remember { mutableStateOf(false) }
    CenteredBar(modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(horizontal = 12.dp, vertical = 6.dp)) {
        Box { if (!LocalTwoPane.current) GlassDisc(R.drawable.chat_back, "Back", iconSize = 22.dp, onClick = onBack) }
        Row(
            Modifier.heightIn(min = ChatDims.touch).glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape).clip(CircleShape)
                .clickable(role = Role.Button, onClickLabel = "Open $name's members", onClick = onMembers)
                .padding(start = 8.dp, end = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // the pill's own glass is the ground the faces are cut from
            RoomFace(members, 28.dp, ring = c.menu)
            Spacer(Modifier.size(8.dp))
            Column {
                Text(name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (status != null) Text(status, style = ChatBase.copy(fontSize = 12.sp, lineHeight = 14.sp, color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Box {
            GlassDisc(R.drawable.chat_more, "More", iconSize = 20.dp) { more = true }
            DropdownMenuPopup(expanded = more, onDismissRequest = { more = false }) {
                val colors = menuItemColors()
                val groups = if (working) 3 else 2
                var at = 0
                DropdownMenuGroup(shapes = MenuDefaults.groupShape(at++, groups), containerColor = c.menu) {
                    DropdownMenuItem(
                        text = { Text("Members", style = MenuText) },
                        shape = MenuDefaults.standaloneItemShape,
                        leadingIcon = { Icon(painterResource(R.drawable.settings_ic_person_add), null, modifier = Modifier.size(20.dp)) },
                        colors = colors,
                        onClick = { more = false; onMembers() },
                    )
                }
                if (working) {
                    Spacer(Modifier.height(MenuDefaults.GroupSpacing))
                    DropdownMenuGroup(shapes = MenuDefaults.groupShape(at++, groups), containerColor = c.menu) {
                        DropdownMenuItem(
                            text = { Text("Stop", style = MenuText) },
                            shape = MenuDefaults.standaloneItemShape,
                            leadingIcon = { Icon(painterResource(R.drawable.composer_close), null, modifier = Modifier.size(20.dp)) },
                            colors = colors,
                            onClick = { more = false; onStop() },
                        )
                    }
                }
                Spacer(Modifier.height(MenuDefaults.GroupSpacing))
                DropdownMenuGroup(shapes = MenuDefaults.groupShape(at, groups), containerColor = c.menu) {
                    DropdownMenuItem(
                        text = { Text("Copy chat", style = MenuText) },
                        shape = MenuDefaults.leadingItemShape,
                        leadingIcon = { Icon(painterResource(R.drawable.chat_copy), null, modifier = Modifier.size(20.dp)) },
                        enabled = canCopy,
                        colors = colors,
                        onClick = { more = false; onCopyChat() },
                    )
                    DropdownMenuItem(
                        text = { Text("Share chat", style = MenuText) },
                        shape = MenuDefaults.trailingItemShape,
                        leadingIcon = { Icon(painterResource(R.drawable.chat_share), null, modifier = Modifier.size(20.dp)) },
                        enabled = canCopy,
                        colors = colors,
                        onClick = { more = false; onShareChat() },
                    )
                }
            }
        }
    }
}

private val MenuText = ChatBase.copy(fontSize = 16.sp, lineHeight = 22.sp)

/** Start, centre and end: the centre sits in the middle of the bar whatever the sides hold. */
@Composable
private fun CenteredBar(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(content, modifier) { measurables, k ->
        val loose = k.copy(minWidth = 0, minHeight = 0)
        val start = measurables[0].measure(loose)
        val end = measurables[2].measure(loose)
        val side = maxOf(start.width, end.width) + 8.dp.roundToPx()
        val centre = measurables[1].measure(loose.copy(maxWidth = (k.maxWidth - 2 * side).coerceAtLeast(0)))
        val h = maxOf(start.height, centre.height, end.height)
        layout(k.maxWidth, h) {
            start.place(0, (h - start.height) / 2)
            centre.place((k.maxWidth - centre.width) / 2, (h - centre.height) / 2)
            end.place(k.maxWidth - end.width, (h - end.height) / 2)
        }
    }
}

/** A 44 glass disc over the transcript. */
@Composable
private fun GlassDisc(icon: Int, label: String, iconSize: Dp, onClick: () -> Unit) {
    val c = chatColors
    Box(
        Modifier.size(ChatDims.touch).glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), contentDescription = null, tint = c.ink, modifier = Modifier.size(iconSize)) }
}

@Composable
private fun RoomLoadError(modifier: Modifier, onRetry: () -> Unit) {
    val c = chatColors
    Column(modifier.padding(32.dp).widthIn(max = 300.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text("This chat didn't load", style = ChatBase.copy(fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold, color = c.ink), textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text("Check your connection, then try again.", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 22.sp, color = c.inkSecondary), textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        Box(
            Modifier.heightIn(min = 44.dp).clip(RoundedCornerShape(50)).background(c.ink).clickable(role = Role.Button, onClick = onRetry).padding(horizontal = 24.dp),
            contentAlignment = Alignment.Center,
        ) { Text("Try again", style = ChatBase.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = c.app)) }
    }
}
