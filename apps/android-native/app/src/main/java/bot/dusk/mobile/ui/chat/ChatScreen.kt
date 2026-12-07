package bot.dusk.mobile.ui.chat

import bot.dusk.mobile.ui.theme.*
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.layout.layout
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.net.StreamState
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.shell.Presence
import bot.dusk.mobile.ui.home.plainLine
import bot.dusk.mobile.ui.onboarding.AiConsentSheet
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.shell.LocalTwoPane
import bot.dusk.mobile.ui.composer.Composer
import bot.dusk.mobile.ui.composer.ReplyTarget
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

/** One chat: the transcript, the bot at work at its end, and the composer. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ChatScreen(dusk: Dusk, botId: String, threadId: String, onBack: () -> Unit, onVoice: () -> Unit) {
    val context = LocalContext.current
    val vm = viewModel(key = "chat:$threadId") { ChatViewModel(dusk, botId, threadId, context) }
    val thread by vm.thread.collectAsStateWithLifecycle()
    val turn by vm.turn.collectAsStateWithLifecycle()
    val bot by vm.bot.collectAsStateWithLifecycle()
    val stream by vm.stream.collectAsStateWithLifecycle()
    val attachments by vm.attachments.collectAsStateWithLifecycle()
    val awaiting by vm.awaiting.collectAsStateWithLifecycle()
    val c = chatColors
    val fill = botFill(bot?.color, c.dark)
    val name = bot?.name ?: "Your bot"
    val body: String? = null
    val haptics = DuskTheme.haptics
    val reduceMotion = remember { reducedMotion(context) }
    val draft = rememberTextFieldState()
    val fieldFocus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val list = rememberLazyListState()
    val focus = LocalFocusManager.current
    val scope = rememberCoroutineScope()
    var held by remember { mutableStateOf<HeldMessage?>(null) }
    var replyTo by remember { mutableStateOf<ReplyTarget?>(null) }
    var selecting by remember { mutableStateOf<String?>(null) }
    var copiedNote by remember { mutableStateOf<String?>(null) }
    var viewing by remember { mutableStateOf<RowAttachment?>(null) }
    var choosingModel by remember { mutableStateOf(false) }
    var askingConsent by remember { mutableStateOf(false) }
    val prefs = remember { PhonePrefs.get(context) }
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    val models by vm.models.collectAsStateWithLifecycle()
    val model by vm.model.collectAsStateWithLifecycle()

    val rows = remember(thread.rows, thread.sends) { ChatRowModel.rows(thread.rows, thread.sends) }
    val working = (turn.turnId != null && !turn.ended) || awaiting
    val lastBotKey = rows.lastOrNull { !it.mine }?.key

    // a send that failed plays the error haptic once and stops waiting for its turn
    val failedCount = thread.sends.values.count { it == SendStatus.Failed }
    LaunchedEffect(failedCount) { if (failedCount > 0) { haptics.play(Haptic.Error); vm.settleAwaiting() } }
    LaunchedEffect(lastBotKey) { if (lastBotKey != null) vm.settleAwaiting() }

    fun copy(text: String, note: String = "Copied") {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("dusk bot", text))
        copiedNote = note
    }
    fun share(text: String) {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        context.startActivity(Intent.createChooser(send, null))
    }
    fun send() {
        if (vm.send(draft.text.toString(), replyTo?.messageId)) {
            haptics.play(Haptic.Light)
            draft.clearText()
            replyTo = null
            scope.launch { delay(16); list.animateScrollToItem(0) }
        }
    }
    fun transcript(): String = rows.joinToString("\n\n") { r -> (if (r.mine) "**You:** " else "**$name:** ") + r.text }

    Box(Modifier.fillMaxSize().background(c.app)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars).only(WindowInsetsSides.Bottom))) {
            TopBar(
                name = name, fill = fill, body = body, working = working, reduceMotion = reduceMotion,
                canCopy = rows.isNotEmpty(),
                modelLabel = models.labelOf(model),
                onModel = { haptics.play(Haptic.Light); choosingModel = true },
                onBack = { haptics.play(Haptic.Light); onBack() },
                onCopyChat = { copy(transcript(), "Chat copied") },
                onShareChat = { share(transcript()) },
            )
            Box(Modifier.weight(1f).fillMaxWidth()) {
                Transcript(
                    vm = vm, rows = rows, list = list, fill = fill, body = body, working = working, turnLive = turn,
                    loaded = thread.loaded, hasMore = thread.hasMore, loadingOlder = thread.loadingOlder,
                    lastBotKey = lastBotKey, heldKey = held?.row?.key, reduceMotion = reduceMotion, haptics = haptics, name = name,
                    onHold = { row, bounds -> haptics.play(Haptic.Medium); focus.clearFocus(); held = HeldMessage(row, bounds) },
                    onRetry = { vm.retry(it) },
                    onCopyCode = { copy(it) },
                    onOpenImage = { haptics.play(Haptic.Light); focus.clearFocus(); viewing = it },
                    onTapEmpty = { focus.clearFocus() },
                )
                // the 12dp fade under the bar
                Box(Modifier.fillMaxWidth().height(12.dp).background(Brush.verticalGradient(listOf(c.app, c.app.copy(alpha = 0f)))))
                ConnectionPill(stream, Modifier.align(Alignment.TopCenter).padding(top = 8.dp)) { vm.refresh() }
                if (thread.error != null && rows.isEmpty() && !thread.loading) {
                    LoadError(Modifier.align(Alignment.Center)) { vm.refresh() }
                }
                JumpToLatest(list, Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp))
                Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(20.dp).background(Brush.verticalGradient(listOf(c.app.copy(alpha = 0f), c.app))))
            }
            Composer(
                state = draft, focusRequester = fieldFocus, botName = name, fill = fill, attachments = attachments, replyTo = replyTo, haptics = haptics,
                onSend = {
                    // nothing goes out before this phone allows sharing with the AI; Allow sends what was held
                    if (consent != AiConsent.Allowed) askingConsent = true else send()
                },
                onAdd = { uris, temporary -> vm.add(uris, temporary) },
                onRemove = vm::remove,
                onRetry = vm::retryUpload,
                onCancelReply = { replyTo = null },
                onVoice = { haptics.play(Haptic.Light); onVoice() },
                modifier = Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = 4.dp, bottom = 8.dp).testTag("composer"),
            )
        }

        held?.let { h ->
            val row = h.row
            HoldOverlay(
                held = h,
                actions = buildList {
                    add(HoldAction("Reply", R.drawable.chat_reply) {
                        val plain = plainLine(row.text.lineSequence().firstOrNull { it.isNotBlank() }.orEmpty())
                        replyTo = ReplyTarget(row.id, if (row.mine) "yourself" else name, plain.trimStart('#', ' ', '>', '-', '*'))
                        scope.launch { delay(180); fieldFocus.requestFocus(); keyboard?.show() }
                    })
                    if (row.text.isNotEmpty()) {
                        add(HoldAction("Copy", R.drawable.chat_copy) { copy(row.text) })
                        add(HoldAction("Select text", R.drawable.chat_select) { selecting = row.text })
                        add(HoldAction("Share", R.drawable.chat_share) { share(row.text) })
                    }
                },
                onDismiss = { held = null },
            ) {
                BoxWithConstraints {
                    MessageBubble(
                        row, fill, onOpenImage = {}, onCopyCode = {},
                        modifier = Modifier.widthIn(max = with(LocalDensity.current) { h.bounds.width.toDp() }).shadow(
                            18.dp, RoundedCornerShape(ChatDims.bubbleRadius), clip = false,
                            ambientColor = Color(0x4D0A0A0C), spotColor = Color(0x4D0A0A0C),
                        ),
                    )
                }
            }
        }

        copiedNote?.let { note ->
            LaunchedEffect(note) { haptics.play(Haptic.Success); delay(1400); copiedNote = null }
            Surface(
                color = c.ink, contentColor = c.app, shape = RoundedCornerShape(50),
                modifier = Modifier.align(Alignment.TopCenter).windowInsetsPadding(WindowInsets.statusBars).padding(top = 72.dp),
            ) { Text(note, style = ChatBase.copy(fontSize = 13.sp, fontWeight = FontWeight.Medium), modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) }
        }
    }

    selecting?.let { text ->
        ModalBottomSheet(onDismissRequest = { selecting = null }, containerColor = c.menu) {
            Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 24.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Select text", style = ChatBase.copy(fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = c.ink), modifier = Modifier.weight(1f))
                    TextButton(onClick = { copy(text); selecting = null }) { Text("Copy all", color = c.ink) }
                }
                Text("Touch and hold to select, then drag the handles", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, color = c.inkSecondary))
                Spacer(Modifier.height(12.dp))
                SelectionContainer(Modifier.verticalScroll(rememberScrollState())) {
                    Text(text, style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink))
                }
            }
        }
    }

    viewing?.let { a -> ImageViewer(a) { viewing = null } }
    if (choosingModel) {
        ModelSheet(models, model, onRetry = { vm.loadModels() }, onPick = { vm.selectModel(it, busy = working) }, onDismiss = { choosingModel = false })
    }
    if (askingConsent) {
        AiConsentSheet(dusk.places.active?.label, providers = null) { allowed -> askingConsent = false; if (allowed) send() }
    }

    // opened, or a reply landed while it shows: the home row reads as read at once (collection pauses in the background)
    val unread by vm.unread.collectAsStateWithLifecycle()
    LaunchedEffect(unread) { if (unread) vm.markSeen() }

    DisposableEffect(threadId) {
        Presence.showing(threadId)
        onDispose { Presence.left(threadId) }
    }

    // opening the keyboard jumps to the newest row
    val imeVisible = WindowInsets.isImeVisible
    LaunchedEffect(imeVisible) { if (imeVisible) list.requestScrollToItem(0) }
}

private fun reducedMotion(context: Context): Boolean =
    runCatching { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }.getOrDefault(false)

@Composable
private fun TopBar(
    name: String,
    fill: BotFill,
    body: String?,
    working: Boolean,
    reduceMotion: Boolean,
    canCopy: Boolean,
    modelLabel: String?,
    onModel: () -> Unit,
    onBack: () -> Unit,
    onCopyChat: () -> Unit,
    onShareChat: () -> Unit,
) {
    val c = chatColors
    var more by remember { mutableStateOf(false) }
    Row(
        Modifier.fillMaxWidth().background(c.app).windowInsetsPadding(WindowInsets.statusBars).height(64.dp).padding(horizontal = 4.dp).padding(bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // beside home in two panes there is nothing to go back to; the slot stays so the name keeps its centre
        if (LocalTwoPane.current) Spacer(Modifier.size(48.dp)) else IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
            Icon(painterResource(R.drawable.chat_back), contentDescription = "Back", tint = c.ink, modifier = Modifier.size(24.dp))
        }
        Row(
            Modifier.weight(1f).padding(horizontal = 4.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Mascot(body, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(24.dp))
            Spacer(Modifier.size(8.dp))
            Text(name, style = ChatBase.copy(fontSize = 17.sp, lineHeight = 22.sp, fontWeight = FontWeight.Medium, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Box {
            IconButton(onClick = { more = true }, modifier = Modifier.size(48.dp)) {
                Icon(painterResource(R.drawable.chat_more), contentDescription = "More", tint = c.ink, modifier = Modifier.size(22.dp))
            }
            DropdownMenu(expanded = more, onDismissRequest = { more = false }, shape = RoundedCornerShape(16.dp), containerColor = c.menu) {
                DropdownMenuItem(
                    text = {
                        Column {
                            Text("Model", style = ChatBase.copy(fontSize = 17.sp, color = c.ink))
                            if (modelLabel != null) Text(modelLabel, style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    },
                    leadingIcon = { Icon(painterResource(R.drawable.settings_ic_memory), null, tint = c.inkSecondary, modifier = Modifier.size(20.dp)) },
                    onClick = { more = false; onModel() },
                )
                HorizontalDivider(Modifier.padding(vertical = 4.dp), thickness = 0.5.dp, color = c.edge)
                DropdownMenuItem(
                    text = { Text("Copy chat", style = ChatBase.copy(fontSize = 17.sp, color = if (canCopy) c.ink else c.inkTertiary)) },
                    leadingIcon = { Icon(painterResource(R.drawable.chat_copy), null, tint = c.inkSecondary, modifier = Modifier.size(20.dp)) },
                    enabled = canCopy,
                    onClick = { more = false; onCopyChat() },
                )
                DropdownMenuItem(
                    text = { Text("Share chat", style = ChatBase.copy(fontSize = 17.sp, color = if (canCopy) c.ink else c.inkTertiary)) },
                    leadingIcon = { Icon(painterResource(R.drawable.chat_share), null, tint = c.inkSecondary, modifier = Modifier.size(20.dp)) },
                    enabled = canCopy,
                    onClick = { more = false; onShareChat() },
                )
            }
        }
    }
}

/** "Not connected" with a retry, or "Connecting…", 8 under the bar. Reconnecting quietly shows nothing in chat. */
@Composable
private fun ConnectionPill(stream: StreamState, modifier: Modifier, onRetry: () -> Unit) {
    val c = chatColors
    var late by remember { mutableStateOf(false) }
    val trouble = stream is StreamState.Retrying || stream is StreamState.Refused
    LaunchedEffect(trouble) { late = false; if (trouble) { delay(2500); late = true } }
    AnimatedVisibility(late && trouble, modifier, enter = fadeIn(tween(200, easing = ChatMotion.easeOut)), exit = fadeOut(tween(160))) {
        Row(
            Modifier.height(32.dp).clip(RoundedCornerShape(50)).background(c.menu).clickable(role = Role.Button, onClick = onRetry).padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text("Not connected", style = ChatBase.copy(fontSize = 13.sp, fontWeight = FontWeight.Medium, color = c.ink))
            Icon(painterResource(R.drawable.chat_refresh), contentDescription = "Try again", tint = c.inkSecondary, modifier = Modifier.size(14.dp))
        }
    }
}

@Composable
private fun LoadError(modifier: Modifier, onRetry: () -> Unit) {
    val c = chatColors
    Column(modifier.padding(32.dp).widthIn(max = 300.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text("This chat didn't load", style = ChatBase.copy(fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold, color = c.ink), textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text("Check your connection, then try again.", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 22.sp, color = c.inkSecondary), textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        Box(
            Modifier.height(44.dp).clip(RoundedCornerShape(50)).background(c.ink).clickable(role = Role.Button, onClick = onRetry).padding(horizontal = 24.dp),
            contentAlignment = Alignment.Center,
        ) { Text("Try again", style = ChatBase.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = c.app)) }
    }
}

/** A 32 disc with an arrow, shown while the list is not following the end; 150ms in from 6dp below. */
@Composable
private fun JumpToLatest(list: LazyListState, modifier: Modifier) {
    val c = chatColors
    val density = LocalDensity.current
    val away by remember { derivedStateOf { list.firstVisibleItemIndex > 0 || list.firstVisibleItemScrollOffset > with(density) { 4.dp.toPx() } } }
    var target by remember { mutableStateOf(0) }
    LaunchedEffect(target) {
        if (target == 0) return@LaunchedEffect
        val screens = list.layoutInfo.visibleItemsInfo.size.coerceAtLeast(1) * 3
        if (list.firstVisibleItemIndex > screens) list.scrollToItem(screens)
        list.animateScrollToItem(0)
    }
    AnimatedVisibility(
        away, modifier,
        enter = slideInVertically(tween(150, easing = ChatMotion.easeEmphasized)) { with(density) { 6.dp.roundToPx() } } + fadeIn(tween(150, easing = ChatMotion.easeEmphasized)),
        exit = slideOutVertically(tween(130, easing = ChatMotion.easeOut)) { with(density) { 6.dp.roundToPx() } } + fadeOut(tween(130)),
    ) {
        Box(
            Modifier.size(44.dp).clickable(role = Role.Button, onClickLabel = "Jump to latest messages", indication = null, interactionSource = null) { target++ }
                .semantics { contentDescription = "Jump to latest messages" },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier.size(32.dp).shadow(4.dp, CircleShape, ambientColor = Color(0x291C1C1C), spotColor = Color(0x291C1C1C)).clip(CircleShape).background(c.menu)
                    .border(0.5.dp, c.ink.copy(alpha = if (c.dark) 0.16f else 0.08f), CircleShape),
                contentAlignment = Alignment.Center,
            ) { Icon(painterResource(R.drawable.chat_arrow_down), contentDescription = null, tint = c.ink, modifier = Modifier.size(16.dp)) }
        }
    }
}

/**
 * The transcript, newest at the bottom (index 0 of a reversed list): the working line, the streaming reply, then the
 * rows. Only [LiveBubble] reads the streaming text.
 */
@OptIn(ExperimentalLayoutApi::class, ExperimentalFoundationApi::class)
@Composable
private fun Transcript(
    vm: ChatViewModel,
    rows: List<ChatRow>,
    list: LazyListState,
    fill: BotFill,
    body: String?,
    working: Boolean,
    turnLive: bot.dusk.core.chat.TurnLive,
    loaded: Boolean,
    hasMore: Boolean,
    loadingOlder: Boolean,
    lastBotKey: String?,
    heldKey: String?,
    reduceMotion: Boolean,
    haptics: DuskHaptics,
    name: String,
    onHold: (ChatRow, androidx.compose.ui.geometry.Rect) -> Unit,
    onRetry: (String) -> Unit,
    onCopyCode: (String) -> Unit,
    onOpenImage: (RowAttachment) -> Unit,
    onTapEmpty: () -> Unit,
) {
    val c = chatColors
    val density = LocalDensity.current
    // keys present when the chat first showed arrive without an entrance
    val seen = remember { HashSet<String>() }
    var primed by remember { mutableStateOf(false) }
    var primedAt by remember { mutableStateOf(0L) }
    if (!primed && loaded) { rows.forEach { seen += it.key }; primedAt = rows.maxOfOrNull { it.at } ?: 0L; primed = true }

    // follow the end while the reader is there
    var stick by remember { mutableStateOf(true) }
    LaunchedEffect(list) {
        snapshotFlow { list.firstVisibleItemIndex == 0 && list.firstVisibleItemScrollOffset <= with(density) { 4.dp.toPx() } }
            .distinctUntilChanged()
            .collect { atEnd -> if (atEnd || list.isScrollInProgress) stick = atEnd }
    }
    LaunchedEffect(rows.lastOrNull()?.key, working) { if (stick) list.requestScrollToItem(0) }
    // dragging the transcript puts the keyboard away
    val dragged by list.interactionSource.collectIsDraggedAsState()
    LaunchedEffect(dragged) { if (dragged) onTapEmpty() }
    // the oldest row in view asks for the page before it
    val nearTop by remember { derivedStateOf { list.layoutInfo.visibleItemsInfo.lastOrNull()?.index?.let { it >= list.layoutInfo.totalItemsCount - 3 } == true } }
    LaunchedEffect(nearTop, hasMore) { if (nearTop && hasMore && !loadingOlder) vm.loadOlder() }

    val follow = remember(list) { Follow(list, scope = null) }
    follow.scope = rememberCoroutineScope()
    follow.reduceMotion = reduceMotion
    follow.following = { stick }
    // the newest row already on screen: how far it moves without a scroll is what the follow smooths
    val trackKey = rows.lastOrNull { it.key in seen }?.key
    val extra = with(density) { FOLLOW_REACH.roundToPx() }
    follow.reach = extra.toFloat()
    BoxWithConstraints(Modifier.fillMaxSize().clipToBounds()) {
        val maxBubble = maxWidth - ChatDims.side * 2 - ChatDims.bubbleMaxInset
        LazyColumn(
            state = list,
            reverseLayout = true,
            contentPadding = PaddingValues(top = 16.dp + FOLLOW_REACH, bottom = 12.dp),
            modifier = Modifier
                .fillMaxSize()
                // the list reaches FOLLOW_REACH above its clip, so a follow never shows an empty band at the top
                .layout { m, c ->
                    val p = m.measure(c.copy(minHeight = c.maxHeight + extra, maxHeight = c.maxHeight + extra))
                    layout(c.maxWidth, c.maxHeight) { p.place(0, -extra) }
                }
                .graphicsLayer { translationY = follow.offset }
                .pointerInput(Unit) { detectTapGestures { onTapEmpty() } }
                .testTag("transcript"),
        ) {
            item(key = "working", contentType = "working") {
                AnimatedVisibility(
                    visible = working,
                    enter = fadeIn(tween(1)),
                    exit = fadeOut(tween(280, easing = ChatMotion.easeOut)) + scaleOut(tween(280, easing = ChatMotion.easeOut), targetScale = 0.97f, transformOrigin = TransformOrigin(0f, 0.5f)),
                ) {
                    Box(Modifier.fillMaxWidth().padding(horizontal = ChatDims.side).padding(top = 8.dp)) {
                        val live by vm.reply.collectAsStateWithLifecycle()
                        WorkingLine(turnLive, streaming = !live?.text.isNullOrEmpty(), body = body, fill = fill, reduceMotion = reduceMotion)
                    }
                }
            }
            item(key = "live", contentType = "live") {
                LiveBubble(vm, lastBotKey, maxBubble, haptics, reduceMotion, onCopyCode)
            }
            val reversed = rows.asReversed()
            items(reversed, key = { it.key }, contentType = { if (it.mine) "user" else "bot" }) { row ->
                // older pages loading above are not new
                val fresh = primed && row.key !in seen && row.at >= primedAt
                val entrance = remember(row.key) {
                    when {
                        !fresh || reduceMotion -> Entrance.None
                        row.mine -> Entrance.Send
                        vm.replacedLiveReply(row.id) -> Entrance.None
                        else -> Entrance.Reply
                    }
                }
                LaunchedEffect(row.key) { seen += row.key }
                Column(
                    Modifier
                        .fillMaxWidth()
                        .then(if (row.key == trackKey) Modifier.followTrack(follow, row.key) else Modifier)
                        .padding(horizontal = ChatDims.side)
                        .padding(top = if (row.groupStart) ChatDims.groupGap else ChatDims.inGroupGap),
                    horizontalAlignment = if (row.mine) Alignment.End else Alignment.Start,
                ) {
                    MessageBubble(
                        row, fill, onOpenImage = onOpenImage, onCopyCode = onCopyCode,
                        modifier = Modifier
                            .widthIn(max = maxBubble)
                            .entrance(entrance)
                            .sendingDim(row.status)
                            .alpha(if (heldKey == row.key) 0f else 1f)
                            .holdToOpen(enabled = heldKey == null) { bounds -> onHold(row, bounds) },
                    )
                    if (row.mine) SendState(row.status) { row.sendId?.let(onRetry) }
                }
            }
            if (loaded && rows.isEmpty()) {
                item(key = "empty", contentType = "empty") { EmptyChat(name, fill, body, reduceMotion) }
            }
            if (hasMore) {
                item(key = "older", contentType = "older") {
                    Box(Modifier.fillMaxWidth().height(48.dp), contentAlignment = Alignment.Center) {
                        if (loadingOlder) bot.dusk.mobile.ui.composer.WorkingDots(c.inkTertiary)
                    }
                }
            }
        }
    }
}

private enum class Entrance { None, Send, Reply }

private val FOLLOW_REACH = 360.dp

/**
 * The column following a new row: while the reader is at the end, whatever appears at the bottom pushes the transcript
 * up over 280ms on the B curve instead of in one jump. One offset for the whole list, so rows never cross.
 */
@Stable
private class Follow(private val list: LazyListState, var scope: kotlinx.coroutines.CoroutineScope?) {
    var offset by mutableFloatStateOf(0f)
        private set
    var reduceMotion = false
    var reach = 0f
    var following: () -> Boolean = { true }
    private var job: kotlinx.coroutines.Job? = null

    private var lastKey: String? = null
    private var lastGap = 0f

    /** A row's gap to the list's bottom edge, reported from layout before the frame draws, so a jump never shows. */
    fun report(key: String, gap: Float) {
        val delta = if (key == lastKey) gap - lastGap else 0f
        lastKey = key
        lastGap = gap
        if (delta == 0f || reduceMotion || !following() || list.isScrollInProgress) return
        offset = (offset + delta).coerceIn(-reach, reach)
        job?.cancel()
        job = scope?.launch {
            androidx.compose.animation.core.animate(offset, 0f, animationSpec = tween(ChatMotion.SEND_MS, easing = ChatMotion.easeOutB)) { v, _ -> offset = v }
        }
    }
}

private data class HeldReply(val text: String, val key: String?)

/** Reports this row's distance from the list's bottom edge to [follow]. */
private fun Modifier.followTrack(follow: Follow, key: String): Modifier = onGloballyPositioned { c ->
    val parent = c.parentLayoutCoordinates ?: return@onGloballyPositioned
    follow.report(key, parent.size.height - (c.positionInParent().y + c.size.height))
}

/**
 * Send: from scale .9 at the bottom end corner, rising 16dp, 280ms on the B curve. Reply: from .94 at the top start
 * corner on the reply spring.
 */
@Composable
private fun Modifier.entrance(kind: Entrance): Modifier {
    if (kind == Entrance.None) return this
    val p = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        if (kind == Entrance.Send) p.animateTo(1f, tween(ChatMotion.SEND_MS, easing = ChatMotion.easeOutB))
        else p.animateTo(1f, ChatMotion.reply())
    }
    return graphicsLayer {
        val v = p.value
        if (kind == Entrance.Send) {
            transformOrigin = TransformOrigin(1f, 1f)
            val s = 0.9f + 0.1f * v
            scaleX = s; scaleY = s
            translationY = (1f - v) * 16.dp.toPx()
            alpha = (v * 1.6f).coerceAtMost(1f)
        } else {
            transformOrigin = TransformOrigin(0f, 0f)
            val s = 0.94f + 0.06f * v
            scaleX = s; scaleY = s
            alpha = (v * 1.4f).coerceAtMost(1f)
        }
    }
}

/**
 * The streaming reply. Reads [ChatViewModel.reply] itself so a delta recomposes only this item. When the words land
 * as a message the bubble holds until that row is drawn, so the swap is seamless.
 */
@Composable
private fun LiveBubble(vm: ChatViewModel, lastBotKey: String?, maxWidth: androidx.compose.ui.unit.Dp, haptics: DuskHaptics, reduceMotion: Boolean, onCopyCode: (String) -> Unit) {
    val c = chatColors
    val reply by vm.reply.collectAsStateWithLifecycle()
    val text = reply?.text?.takeIf { it.isNotEmpty() }
    var hold by remember { mutableStateOf<HeldReply?>(null) }
    SideEffect { if (text != null) hold = HeldReply(text, hold.let { if (it != null) it.key else lastBotKey }) }
    LaunchedEffect(text == null) { if (text == null) { delay(1500); hold = null } }
    val words = text ?: hold?.takeIf { it.key == lastBotKey }?.text ?: return
    LaunchedEffect(Unit) { haptics.play(Haptic.Soft) }
    val grow = remember { Animatable(if (reduceMotion) 1f else 0f) }
    LaunchedEffect(Unit) { grow.animateTo(1f, ChatMotion.reply()) }
    Box(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = ChatDims.side)
            .padding(top = ChatDims.groupGap)
            .testTag("streaming"),
    ) {
        Box(
            Modifier
                .widthIn(max = maxWidth)
                .graphicsLayer {
                    transformOrigin = TransformOrigin(0f, 0f)
                    val s = 0.94f + 0.06f * grow.value
                    scaleX = s; scaleY = s
                    alpha = (grow.value * 1.4f).coerceAtMost(1f)
                }
                .clip(RoundedCornerShape(ChatDims.bubbleRadius))
                .background(c.botBubble)
                .padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            StreamingReplyMarkdown(words, onCopy = onCopyCode)
        }
    }
}

@Composable
private fun EmptyChat(name: String, fill: BotFill, body: String?, reduceMotion: Boolean) {
    val c = chatColors
    Column(Modifier.fillMaxWidth().padding(top = 120.dp, bottom = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Mascot(body, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = reduceMotion, modifier = Modifier.size(64.dp))
        Spacer(Modifier.height(14.dp))
        Text(name, style = ChatBase.copy(fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold, color = c.ink))
        Spacer(Modifier.height(4.dp))
        Text("Ask for anything, or add a photo or file.", style = ChatBase.copy(fontSize = 15.sp, lineHeight = 22.sp, color = c.inkSecondary), textAlign = TextAlign.Center)
    }
}
