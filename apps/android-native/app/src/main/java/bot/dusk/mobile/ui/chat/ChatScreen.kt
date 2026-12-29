package bot.dusk.mobile.ui.chat

import androidx.compose.runtime.saveable.rememberSaveable
import bot.dusk.mobile.ui.computer.ComputerViewer
import bot.dusk.mobile.ui.profile.BotProfileSheet
import bot.dusk.mobile.ui.profile.BotVoicePrefs
import bot.dusk.mobile.ui.profile.ConversationsSheet
import bot.dusk.mobile.ui.computer.hasComputer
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.layout.Layout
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
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.chat.AskDesk
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.net.StreamState
import bot.dusk.mobile.R
import bot.dusk.mobile.push.ChatNotifications
import bot.dusk.mobile.push.rememberNotificationAsk
import bot.dusk.mobile.ui.viewers.AttachmentViewer
import bot.dusk.mobile.ui.viewers.SharedFile
import bot.dusk.mobile.ui.theme.DarkDuskColors
import bot.dusk.mobile.ui.theme.LightDuskColors
import bot.dusk.mobile.ui.sheets.DuskSheet
import bot.dusk.mobile.ui.sheets.DuskSheetKey
import bot.dusk.mobile.ui.sheets.hideThen
import bot.dusk.mobile.ui.sheets.rememberDuskSheetState
import bot.dusk.mobile.ui.shell.Presence
import bot.dusk.mobile.ui.shell.markFirstDraw
import bot.dusk.mobile.ui.home.previewText
import bot.dusk.mobile.ui.onboarding.AiConsentSheet
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.rememberReduceEffects
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.shell.LocalTwoPane
import bot.dusk.mobile.system.ComposeHandoff
import bot.dusk.mobile.ui.composer.Composer
import bot.dusk.mobile.ui.composer.ReplyTarget
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.withFrameNanos
import kotlinx.coroutines.flow.collectLatest
import kotlin.math.ceil
import androidx.compose.material3.DropdownMenuPopup
import androidx.compose.material3.DropdownMenuGroup
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.glass.duskGlassSource
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.DpOffset
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.material3.MaterialTheme
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import kotlin.math.roundToInt
import androidx.compose.runtime.key
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.rememberTextMeasurer
import bot.dusk.mobile.ui.viewers.BlockViewer

/**
 * One chat: the transcript, the bot at work at its end, and the composer. [onOpenChat] opens another chat of the same
 * bot; without it "Continue in new chat" is not offered.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ChatScreen(
    dusk: Dusk,
    botId: String,
    threadId: String,
    onBack: () -> Unit,
    onVoice: () -> Unit,
    onOpenChat: ((botId: String, threadId: String) -> Unit)? = null,
) {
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
    val body = bot?.mascotBody
    val haptics = DuskTheme.haptics
    val reduceMotion = rememberReduceEffects()
    val draft = rememberTextFieldState(remember(threadId) { ComposeHandoff.takeDraft(threadId) }.orEmpty())
    val fieldFocus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val list = rememberLazyListState()
    val motion = remember(threadId) { SendMotion() }
    val oneLineMax = with(LocalDensity.current) { ChatDims.bodyLine.toPx() * 1.5f }
    val atEndSlack = with(LocalDensity.current) { 20.dp.roundToPx() }
    val focus = LocalFocusManager.current
    val scope = rememberCoroutineScope()
    var held by remember { mutableStateOf<HeldMessage?>(null) }
    var replyTo by androidx.compose.runtime.saveable.rememberSaveable(threadId, stateSaver = ReplyTargetSaver) { mutableStateOf<ReplyTarget?>(null) }
    var selecting by remember { mutableStateOf<String?>(null) }
    var copiedNote by remember { mutableStateOf<String?>(null) }
    // the note pill also says what went wrong; those play the error haptic instead of the success one
    var noteIsError by remember { mutableStateOf(false) }
    // a note that only informs: no haptic, and long enough to read
    var noteQuiet by remember { mutableStateOf(false) }
    fun failNote(note: String) { haptics.play(Haptic.Error); noteIsError = true; noteQuiet = false; copiedNote = note }
    fun infoNote(note: String) { noteIsError = false; noteQuiet = true; copiedNote = note }
    var viewing by remember { mutableStateOf<RowAttachment?>(null) }
    var deleting by remember { mutableStateOf<ChatRow?>(null) }
    var choosingModel by remember { mutableStateOf(false) }
    var computerOpen by rememberSaveable(botId) { mutableStateOf(false) }
    var profileOpen by rememberSaveable(botId) { mutableStateOf(false) }
    // what waits for "Before you chat": it runs once sharing with the AI is allowed, and is dropped on Not now
    var afterConsent by remember { mutableStateOf<(() -> Unit)?>(null) }
    val prefs = remember { PhonePrefs.get(context) }
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    val models by vm.models.collectAsStateWithLifecycle()
    // the More menu names the chat's model; without the list it could only show the raw id
    LaunchedEffect(Unit) { if (models.instances.isEmpty() && !models.loading) vm.loadModels() }
    val model by vm.model.collectAsStateWithLifecycle()
    val streaming by vm.streaming.collectAsStateWithLifecycle()
    val voice = rememberReadAloud()
    val voicePrefs = remember { BotVoicePrefs(context) }
    val tone by voicePrefs.of(botId).collectAsStateWithLifecycle()
    val reopenAt = remember(threadId) { ChatPositions.read(context, threadId) }
    val pinnedId by vm.pinnedId.collectAsStateWithLifecycle()
    val crumb by vm.conversationTitle.collectAsStateWithLifecycle()
    var switching by remember { mutableStateOf(false) }
    var finding by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<ChatRow?>(null) }
    var focusTarget by remember(threadId) { mutableStateOf(ChatFocus.take(threadId)) }
    var landOn by remember { mutableStateOf<String?>(null) }
    // a hold that began on a link offers the link's actions instead of the message's
    val linkPress = remember { LinkPress() }
    var heldLink by remember { mutableStateOf<String?>(null) }
    var openBlock by remember { mutableStateOf<ReplyBlock?>(null) }
    val hooks = remember { ReplyHooks(linkPress) { block -> focus.clearFocus(); openBlock = block } }
    val queued by vm.queued.collectAsStateWithLifecycle()
    var sendingNow by remember { mutableStateOf(false) }

    val reactor = vm.reactor()
    val allRows = remember(thread.rows, thread.sends, reactor, name) { ChatRowModel.rows(thread.rows, thread.sends, reactor, name) }
    // a reply landing while a send moves waits for it, so nothing relayouts under the words
    val rows = remember(allRows, motion.busy) { motion.admit(allRows) }
    // the picture or file open when the phone turned opens again once its row is back
    var viewingPath by androidx.compose.runtime.saveable.rememberSaveable(threadId) { mutableStateOf<String?>(null) }
    var restoringViewer by remember { mutableStateOf(viewingPath != null) }
    SideEffect { if (!restoringViewer) viewingPath = viewing?.path }
    LaunchedEffect(rows) {
        if (!restoringViewer || rows.isEmpty()) return@LaunchedEffect
        viewing = rows.firstNotNullOfOrNull { r -> r.attachments.firstOrNull { it.path == viewingPath } }
        restoringViewer = false
    }
    val working = (turn.turnId != null && !turn.ended) || awaiting
    val lastBotKey = rows.lastOrNull { !it.mine }?.key
    val now = System.currentTimeMillis()
    val turnSince = remember(threadId) { TurnClock() }.since(working || streaming, turn.turnId, vm.sentAt, bot?.tasks?.firstOrNull { it.threadId == threadId }?.turnStartedAt, now)
    val landing = remember(threadId) { ReplyLanding() }
    var lineBackTick by remember { mutableIntStateOf(0) }
    val sinceReply = lineBackTick.let { landing.sinceMs(lastBotKey, thread.loaded, now) }
    LaunchedEffect(landing.at) {
        val left = TurnTail.LINE_BACK_AFTER_REPLY_MS - (System.currentTimeMillis() - landing.at)
        if (landing.at > 0L && left > 0L) { delay(left); lineBackTick++ }
    }
    val quietPhase = WorkingWords.step(turn.status).let { it == null || it.second == MascotMood.Replying } && turn.label == null
    val lineLive = (working || streaming) && !TurnTail.replyHidesLine(sinceReply, quietPhase)
    // the working line shows or goes once a send's words have landed, not under them
    val lineHeld = remember(threadId) { booleanArrayOf(false) }
    if (!motion.busy) lineHeld[0] = lineLive
    val lineShown = lineHeld[0]
    // a reply landing while the line shows takes its place in that frame, with no exit under the new bubble
    val rowUnderLine = remember(threadId) { arrayOfNulls<String>(1) }
    if (lineShown) rowUnderLine[0] = rows.lastOrNull()?.key
    val replyTookLine = !lineShown && rows.lastOrNull()?.let { !it.mine && it.key != rowUnderLine[0] } == true

    // a send that failed plays the error haptic once and stops waiting for its turn
    val failedCount = thread.sends.values.count { it == SendStatus.Failed }
    LaunchedEffect(failedCount) { if (failedCount > 0) { haptics.play(Haptic.Error); vm.settleAwaiting() } }
    LaunchedEffect(lastBotKey) { if (lastBotKey != null) vm.settleAwaiting() }

    fun copy(text: String, note: String = "Copied") {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("dusk bot", text))
        noteIsError = false
        noteQuiet = false
        copiedNote = note
    }
    fun share(text: String) {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        context.startActivity(Intent.createChooser(send, null))
    }
    val uriHandler = LocalUriHandler.current
    // the same way a tap on the link opens it
    fun openLink(url: String) {
        try {
            uriHandler.openUri(url)
        } catch (_: IllegalArgumentException) {
            failNote("No app on this phone opens this link")
        } catch (_: android.content.ActivityNotFoundException) {
            failNote("No app on this phone opens this link")
        }
    }
    val askNotifications = rememberNotificationAsk()
    fun send() {
        // not connected: keep the draft and say so, rather than clearing a message that went nowhere
        if (!vm.connected()) {
            if (draft.text.isNotBlank() || attachments.isNotEmpty()) failNote("Not connected. Your message is still here")
            return
        }
        val text = draft.text.toString()
        // read away from the end: the send jumps there with no motion
        val atEnd = list.firstVisibleItemIndex == 0 && list.firstVisibleItemScrollOffset <= atEndSlack
        val moving = !reduceMotion && atEnd
        if (moving) {
            motion.arm(rows)
            // a send while the bot works goes out as a follow-up with no row of its own to land in
            if (!working && attachments.isEmpty()) motion.fly(text, fill)
        }
        if (vm.send(text, replyTo?.messageId)) {
            haptics.play(Haptic.Light)
            draft.clearText()
            replyTo = null
            list.requestScrollToItem(0)
            askNotifications()
        } else if (moving) motion.cancel()
    }
    // nothing goes out before this phone allows sharing with the AI
    fun withConsent(action: () -> Unit) { if (consent == AiConsent.Allowed) action() else { focus.clearFocus(); afterConsent = action } }
    val card = rememberCardTyping()
    val askHooks = remember(vm, consent) {
        AskHooks(
            vm.asks, vm.admin,
            onDecide = { card, decision ->
                // an edited mail carries the person's own words
                val edited = decision != AskDesk.Decision.Deny && vm.asks.drafts.value[card.requestId]?.edit != null
                val decide = { focus.clearFocus(); haptics.play(if (decision == AskDesk.Decision.Deny) Haptic.Light else Haptic.Success); vm.decide(card, decision); Unit }
                if (edited) withConsent(decide) else decide()
            },
            onAnswer = { card -> withConsent { focus.clearFocus(); haptics.play(Haptic.Success); vm.answer(card) } },
            onSettled = { vm.refresh() },
            typing = card,
            steps = StepHooks(vm, onOpenBrowser = { focus.clearFocus(); computerOpen = true }, onSettled = { vm.refresh() }, typing = card),
        )
    }
    val regenerate: () -> Unit = {
        withConsent { scope.launch { if (!vm.regenerate()) failNote("Couldn't regenerate. Try again when the bot is done") } }
    }
    fun transcript(): String = rows.filter { it.text.isNotEmpty() }.joinToString("\n\n") { r -> (if (r.mine) "**You:** " else "**$name:** ") + r.text }
    // the hold menu's Reply and a swipe to the right both start a reply the same way
    fun startReply(row: ChatRow) {
        val plain = previewText(row.text)
        replyTo = ReplyTarget(row.id, if (row.mine) "yourself" else name, plain.trimStart('#', ' ', '>', '-', '*'))
        scope.launch { delay(180); fieldFocus.requestFocus(); keyboard?.show() }
    }
    // a new chat of this bot, opened with the message quoted in its composer
    val continueIn: ((ChatRow) -> Unit)? = onOpenChat?.let { open ->
        { row ->
            withConsent { scope.launch {
                val fresh = vm.newThread()
                if (fresh == null) failNote("Couldn't start a new chat") else {
                    ChatDrafts.put(fresh, quoted(row.text))
                    open(botId, fresh)
                }
            } }
        }
    }
    LaunchedEffect(threadId) { ChatDrafts.take(threadId)?.let { draft.setTextAndPlaceCursorAtEnd(it) } }
    // a search hit, Find in chat or the pinned line: load through the message, then the transcript lands on it
    LaunchedEffect(focusTarget) {
        val target = focusTarget ?: return@LaunchedEffect
        if (vm.land(target.messageId, target.onActivePath)) landOn = target.messageId else failNote("That message isn't in this chat anymore")
        focusTarget = null
    }
    val newConversation: () -> Unit = {
        scope.launch {
            val fresh = vm.newThread()
            if (fresh == null) failNote("Couldn't start a new conversation") else if (fresh != threadId) onOpenChat?.invoke(botId, fresh)
        }
    }
    val lastBotTextId = thread.branch.lastOrNull { it.role == "bot" && it.kind == "text" }?.id
    val canRegenerate = thread.branch.any { it.role == "user" && it.kind == "text" && !it.id.startsWith("local:") }

    RecomposeProbe("screen")
    // the bar and the composer float over the transcript as glass; the transcript pads itself by their measured heights
    val chrome = remember { ChromeHeights() }
    Box(Modifier.fillMaxSize().background(c.app)) {
        CompositionLocalProvider(LocalReplyHooks provides hooks) {
        Transcript(
            vm = vm, liveRows = rows, list = list, fill = fill, body = body, working = working, turnLive = turn, chrome = chrome,
            liveLine = WorkingLineState(lineShown, replyTookLine, turnSince ?: now),
            loaded = thread.loaded, cached = thread.cached, hasMore = thread.hasMore, loadingOlder = thread.loadingOlder,
            heldKey = held?.row?.key, reduceMotion = reduceMotion, name = name, motion = motion,
            reopenAt = reopenAt, landOn = landOn, onLanded = { landOn = null }, card = card,
            onHold = { row, bounds -> haptics.play(Haptic.Medium); focus.clearFocus(); heldLink = linkPress.take(); held = HeldMessage(row, bounds) },
            onSwipeReply = { row -> startReply(row) },
            onReplyArmed = { haptics.play(Haptic.Selection) },
            onRetry = { id -> withConsent { vm.retry(id) } },
            askHooks = askHooks,
            onAskAgain = regenerate,
            olderFailed = thread.olderFailed,
            onCopyCode = { copy(it) },
            onOpenImage = { haptics.play(Haptic.Light); focus.clearFocus(); viewing = it },
            onTapEmpty = { focus.clearFocus() },
            // with the keyboard up the transcript ends at its top; the nav bar part is already in the bottom padding
            modifier = Modifier.fillMaxSize().windowInsetsPadding(card),
        )
        }
        EdgeFades(list)
        Column(Modifier.align(Alignment.TopCenter).fillMaxWidth().onSizeChanged { chrome.top = it.height }) {
        TopBar(
            name = name, fill = fill, body = body, working = working, reduceMotion = reduceMotion,
            status = when { streaming -> "Writing"; working -> "Working"; else -> null },
            canCopy = rows.isNotEmpty(),
            crumb = crumb,
            onConversations = { haptics.play(Haptic.Light); focus.clearFocus(); switching = true },
            onFind = { haptics.play(Haptic.Light); focus.clearFocus(); finding = true },
            onNewConversation = onOpenChat?.let { { haptics.play(Haptic.Light); newConversation() } },
            modelLabel = models.labelOf(model),
            onModel = { haptics.play(Haptic.Light); choosingModel = true },
            onProfile = { haptics.play(Haptic.Light); focus.clearFocus(); profileOpen = true },
            onBack = { haptics.play(Haptic.Light); onBack() },
            onCopyChat = { copy(transcript(), "Chat copied") },
            onShareChat = { share(transcript()) },
            onComputer = bot?.takeIf { it.hasComputer() }?.let { { haptics.play(Haptic.Light); focus.clearFocus(); computerOpen = true } },
            onStop = { haptics.play(Haptic.Light); scope.launch { if (!vm.stop()) failNote("Couldn't stop it. Try again") } },
        )
        pinnedId?.let { id ->
            val pinned = thread.branch.firstOrNull { it.id == id }
            PinnedLine(
                text = pinned?.let { m -> previewText(ChatRowModel.rows(listOf(m), emptyMap()).firstOrNull()?.text.orEmpty()) },
                onJump = { haptics.play(Haptic.Light); focusTarget = ChatFocusTarget(id, onActivePath = pinned != null) },
                onUnpin = { haptics.play(Haptic.Light); scope.launch { if (!vm.pin(null)) failNote("Couldn't unpin it. Try again") } },
                modifier = Modifier.padding(horizontal = 12.dp).padding(bottom = 4.dp),
            )
        }
        }
        ConnectionPill(stream, Modifier.align(Alignment.TopCenter).layout { m, k ->
            val p = m.measure(k)
            layout(p.width, p.height + chrome.top) { p.place(0, chrome.top) }
        }) { vm.refresh() }
        if (thread.error != null && rows.isEmpty() && !thread.loading) {
            LoadError(Modifier.align(Alignment.Center)) { vm.refresh() }
        }
        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars).only(WindowInsetsSides.Bottom)),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            JumpToLatest(list, hidden = motion.busy, Modifier.padding(bottom = 4.dp))
            QueuedSends(
                items = queued,
                canSendNow = working,
                sending = sendingNow,
                reduceMotion = reduceMotion,
                onSendNow = {
                    val head = queued.firstOrNull()
                    if (head != null && !sendingNow) scope.launch {
                        sendingNow = true
                        when (vm.sendNow(head.queueId)) {
                            ChatViewModel.SendNow.Failed -> failNote("Couldn't send it now. Try again")
                            ChatViewModel.SendNow.HeldForPictures -> infoNote("Pictures can't join a turn that's already running. Your message goes out when the bot is done.")
                            ChatViewModel.SendNow.Steered, ChatViewModel.SendNow.Interrupted -> Unit
                        }
                        sendingNow = false
                    }
                },
                editable = { !it.text.contains("<attached-") },
                onEdit = { item ->
                    if (vm.claimQueued(item.queueId)) scope.launch {
                        when (vm.deleteQueued(item.queueId)) {
                            // only a confirmed removal hands the words back, so nothing that already went out is sent twice
                            true -> {
                                val rest = draft.text.toString()
                                draft.setTextAndPlaceCursorAtEnd(if (rest.isBlank()) item.text.trim() else item.text.trim() + "\n" + rest)
                                fieldFocus.requestFocus()
                                keyboard?.show()
                            }
                            false -> infoNote("That message already went to the bot")
                            null -> failNote("Couldn't edit it. Try again")
                        }
                    }
                },
                onDelete = { item -> if (vm.claimQueued(item.queueId)) scope.launch { if (vm.deleteQueued(item.queueId) == null) failNote("Couldn't delete it. Try again") } },
                modifier = Modifier.fillMaxWidth().onSizeChanged { chrome.queue = it.height },
            )
            Composer(
                state = draft, focusRequester = fieldFocus, botName = name, fill = fill, attachments = attachments, replyTo = replyTo, haptics = haptics,
                onSend = {
                    withConsent(::send)
                },
                onAdd = { uris, temporary -> withConsent { vm.add(uris, temporary) } },
                onRemove = vm::remove,
                onRetry = { id -> withConsent { vm.retryUpload(id) } },
                onCancelReply = { replyTo = null },
                onVoice = { haptics.play(Haptic.Light); onVoice() },
                modifier = Modifier.fillMaxWidth().onSizeChanged { chrome.bottom = it.height }
                    .onGloballyPositioned { motion.composerTop = it.positionInRoot().y }
                    .padding(start = 12.dp, end = 12.dp, top = 4.dp, bottom = 8.dp).testTag("composer"),
                onFieldPlaced = { field ->
                    motion.field = field.boundsInRoot()
                    motion.fieldOneLine = field.size.height < oneLineMax
                },
                // the field's words leave as the flying ones and the field comes back on the send's clock
                fieldAlpha = { if (motion.ghost != null) motion.t else 1f },
            )
        }
        SendMotionLayer(motion, listTop = { chrome.top })

        held?.let { h ->
            val row = h.row
            val landed = row.landed
            val link = heldLink
            HoldOverlay(
                held = h,
                reactions = if (link != null) null else if (landed) HoldReactions(row.myReaction) { emoji ->
                    haptics.play(Haptic.Light)
                    scope.launch { if (!vm.react(row.id, emoji, on = row.myReaction != emoji)) failNote("Couldn't react. Try again") }
                } else null,
                actions = if (link != null) listOf(
                    HoldAction("Open link", R.drawable.onb_ic_open_in_new) { openLink(link) },
                    HoldAction("Copy link", R.drawable.onb_ic_link) { copy(link, "Link copied") },
                    HoldAction("Share link", R.drawable.chat_share) { share(link) },
                ) else buildList {
                    if (landed) add(HoldAction("Reply", R.drawable.chat_reply) { startReply(row) })
                    if (row.mine && landed && !working && row.text.isNotEmpty() && row.attachments.isEmpty()) {
                        add(HoldAction("Edit", R.drawable.onb_ic_edit) { withConsent { editing = row } })
                    }
                    if (!row.mine && row.id == lastBotTextId && !working && canRegenerate) {
                        add(HoldAction("Regenerate", R.drawable.chat_refresh, run = regenerate))
                    }
                    if (row.text.isNotEmpty()) {
                        add(HoldAction("Copy", R.drawable.chat_copy, group = 1) { copy(row.text) })
                        add(HoldAction("Select text", R.drawable.chat_select, group = 1) { selecting = row.text })
                        add(HoldAction("Share", R.drawable.chat_share, group = 1) { share(row.text) })
                        if (!row.mine) {
                            val reading = voice.speaking == row.key
                            add(HoldAction(if (reading) "Stop reading aloud" else "Read aloud", if (reading) R.drawable.onb_ic_volume_off else R.drawable.onb_ic_volume_up, group = 1) { voice.toggle(row.key, row.text, tone.first.toFloatOrNull() ?: 1f, tone.second.takeUnless { it == "auto" }) })
                        }
                        continueIn?.let { go -> add(HoldAction("Continue in new chat", R.drawable.chat_continue, group = 2) { go(row) }) }
                    }
                    if (landed) {
                        val isPinned = pinnedId == row.id
                        add(HoldAction(if (isPinned) "Unpin" else "Pin", if (isPinned) R.drawable.home_keep_off else R.drawable.home_keep, group = 2) {
                            scope.launch { if (!vm.pin(if (isPinned) null else row.id)) failNote(if (isPinned) "Couldn't unpin it. Try again" else "Couldn't pin it. Try again") }
                        })
                    }
                    if (!row.mine && landed && row.text.isNotEmpty()) {
                        add(HoldAction("Report this reply", R.drawable.settings_ic_feedback, group = 3) { if (!ReplyReport.send(context, row.id, row.text)) failNote(ReplyReport.COPIED) })
                    }
                    if (!working && canDeleteFrom(row, thread.branch)) add(HoldAction("Delete from here down", R.drawable.onb_ic_delete, group = 3) { deleting = row })
                },
                onDismiss = { held = null; heldLink = null },
            ) {
                Box {
                    MessageBubble(
                        row, fill, onOpenImage = {}, onCopyCode = {},
                        modifier = Modifier.widthIn(max = with(LocalDensity.current) { h.bounds.width.toDp() }).shadow(
                            18.dp, RoundedCornerShape(ChatDims.bubbleRadius), clip = false,
                            ambientColor = DuskTheme.colors.floatShadow.copy(alpha = 0.3f), spotColor = DuskTheme.colors.floatShadow.copy(alpha = 0.3f),
                        ),
                    )
                }
            }
        }

        copiedNote?.let { note ->
            LaunchedEffect(note) { if (!noteIsError && !noteQuiet) haptics.play(Haptic.Success); delay(if (noteIsError || noteQuiet) 2600 else 1400); copiedNote = null }
            Surface(
                color = c.ink, contentColor = c.app, shape = RoundedCornerShape(50),
                modifier = Modifier.align(Alignment.TopCenter).windowInsetsPadding(WindowInsets.statusBars).padding(top = 72.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite },
            ) { Text(note, style = ChatBase.copy(fontSize = 13.sp, fontWeight = FontWeight.Medium), modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) }
        }
    }

    selecting?.let { text ->
        val sheet = rememberDuskSheetState()
        DuskSheet(
            onDismiss = { selecting = null },
            state = sheet,
            title = "Select text",
            detail = "Touch and hold to select, then drag the handles",
            trailing = DuskSheetKey(R.drawable.chat_copy, "Copy all") { copy(text); sheet.hideThen(scope) { selecting = null } },
        ) {
            SelectionContainer(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(top = 8.dp)) {
                Text(text, style = ChatBase.copy(fontSize = ChatDims.body, lineHeight = ChatDims.bodyLine, color = c.ink))
            }
        }
    }

    openBlock?.let { block -> BlockViewer(block) { openBlock = null } }
    viewing?.let { a ->
        if (a.image) ImageViewer(a) { viewing = null }
        else AttachmentViewer(dusk, SharedFile(threadId, a.messageId, a.path, a.name)) { viewing = null }
    }
    if (computerOpen) bot?.let { b -> ComputerViewer(dusk, b) { computerOpen = false } }
    if (profileOpen) {
        BotProfileSheet(
            dusk, botId, threadId,
            onDismiss = { profileOpen = false },
            onOpenChat = onOpenChat,
            onCopyChat = { copy(transcript(), "Chat copied") }.takeIf { rows.isNotEmpty() },
            onShareChat = { share(transcript()) }.takeIf { rows.isNotEmpty() },
            onOpenComputer = bot?.takeIf { it.hasComputer() }?.let { { computerOpen = true } },
        )
    }
    deleting?.let { row ->
        DeleteFromHereDialog(
            onDismiss = { deleting = null },
            onDelete = {
                deleting = null
                scope.launch { if (!vm.deleteFrom(row.id)) failNote("Couldn't delete. Try again when the bot is done") }
            },
        )
    }
    if (switching) {
        ConversationsSheet(dusk, botId, threadId, onOpen = { t -> onOpenChat?.invoke(botId, t) }, onDismiss = { switching = false })
    }
    if (finding) {
        FindInChatSheet(find = vm::find, onPick = { hit -> focusTarget = ChatFocusTarget(hit.messageId, hit.onActivePath) }, onDismiss = { finding = false })
    }
    editing?.let { row ->
        EditMessageSheet(row.text, onSend = { text -> vm.edit(row.id, text) }, onDismiss = { editing = null })
    }
    if (choosingModel) {
        ModelSheet(models, model, onRetry = { vm.loadModels() }, onPick = { vm.selectModel(it, busy = working) }, onDismiss = { choosingModel = false })
    }
    afterConsent?.let { action ->
        AiConsentSheet(dusk.places.active?.label, providers = null) { allowed -> afterConsent = null; if (allowed) action() }
    }

    // opened, or a reply landed while it shows: the home row reads as read at once (collection pauses in the background)
    val unread by vm.unread.collectAsStateWithLifecycle()
    LaunchedEffect(unread) { if (unread) vm.markSeen() }

    DisposableEffect(threadId) {
        Presence.showing(threadId)
        ChatNotifications.showing(context, threadId)
        onDispose { Presence.left(threadId); ChatNotifications.left(threadId) }
    }

    // where the reader was, for the next time this chat opens: kept on leaving and when the app goes away
    val latestRows by rememberUpdatedState(rows)
    val keepPlace = { ChatPositions.write(context, threadId, readingAt(list, latestRows)) }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { keepPlace() }
    DisposableEffect(threadId) { onDispose { keepPlace() } }

    // opening the keyboard jumps to the newest row
    val imeVisible = WindowInsets.isImeVisible
    LaunchedEffect(imeVisible) { if (imeVisible && !card.typing) list.requestScrollToItem(0) }
}

/** A message carried into a new chat: quoted, with a line left for what to ask next. */
private fun quoted(text: String): String = text.trim().take(1200).lines().joinToString("\n") { "> $it" } + "\n\n"

/** Text handed to a chat that is about to open, taken once by that chat's composer. */
object ChatDrafts {
    private val pending = HashMap<String, String>()
    fun put(threadId: String, text: String) { pending[threadId] = text }
    fun take(threadId: String): String? = pending.remove(threadId)
}


@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun TopBar(
    name: String,
    fill: BotFill,
    body: String?,
    working: Boolean,
    reduceMotion: Boolean,
    status: String?,
    canCopy: Boolean,
    crumb: String?,
    onConversations: () -> Unit,
    onFind: () -> Unit,
    onNewConversation: (() -> Unit)?,
    modelLabel: String?,
    onModel: () -> Unit,
    onProfile: () -> Unit,
    onBack: () -> Unit,
    onCopyChat: () -> Unit,
    onShareChat: () -> Unit,
    onComputer: (() -> Unit)?,
    onStop: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = chatColors
    var more by remember { mutableStateOf(false) }
    CenteredBar(modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(horizontal = 12.dp, vertical = 6.dp)) {
        // beside home in two panes there is no back
        Box { if (!LocalTwoPane.current) GlassDisc(R.drawable.chat_back, "Back", iconSize = 22.dp, onClick = onBack) }
        Box {
            Row(
                Modifier.heightIn(min = ChatDims.touch).glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape)
                    .clip(CircleShape)
                    .then(if (crumb != null) Modifier.crumbTap(onConversations) else Modifier)
                    .clickable(role = Role.Button, onClickLabel = "Open $name's profile", onClick = onProfile)
                    .then(if (crumb != null) Modifier.semantics { customActions = listOf(CustomAccessibilityAction("Switch conversation") { onConversations(); true }) } else Modifier)
                    .padding(start = 10.dp, end = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Mascot(body, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(24.dp))
                Spacer(Modifier.size(8.dp))
                Column {
                    Text(name, style = ChatBase.copy(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Medium, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    // what the bot is doing right now, under its name; idle, the conversation it is in when it has several
                    AnimatedVisibility(
                        visible = status == null && crumb != null,
                        enter = expandVertically(tween(220, easing = ChatMotion.easeOut), expandFrom = Alignment.Top) + fadeIn(tween(220, 60, easing = ChatMotion.easeOut)),
                        exit = shrinkVertically(tween(220, easing = ChatMotion.easeOut), shrinkTowards = Alignment.Top) + fadeOut(tween(120)),
                    ) {
                        val last = remember { arrayOf(crumb.orEmpty()) }
                        if (crumb != null) last[0] = crumb
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(last[0], style = ChatBase.copy(fontSize = 12.sp, lineHeight = 14.sp, color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                            Icon(painterResource(R.drawable.home_expand_more), null, tint = c.inkSecondary, modifier = Modifier.size(14.dp))
                        }
                    }
                    AnimatedVisibility(
                        visible = status != null,
                        enter = expandVertically(tween(220, easing = ChatMotion.easeOut), expandFrom = Alignment.Top) + fadeIn(tween(220, 60, easing = ChatMotion.easeOut)),
                        exit = shrinkVertically(tween(220, easing = ChatMotion.easeOut), shrinkTowards = Alignment.Top) + fadeOut(tween(120)),
                    ) {
                        // the word stays while the line folds away
                        val last = remember { arrayOf(status.orEmpty()) }
                        if (status != null) last[0] = status
                        Text(last[0], style = ChatBase.copy(fontSize = 12.sp, lineHeight = 14.sp, color = c.inkSecondary), maxLines = 1)
                    }
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (onComputer != null) {
                GlassDisc(R.drawable.onb_ic_computer, "Computer", iconSize = 20.dp, onClick = onComputer)
                Spacer(Modifier.size(8.dp))
            }
            Box {
                GlassDisc(R.drawable.chat_more, "More", iconSize = 20.dp) { more = true }
                DropdownMenuPopup(expanded = more, onDismissRequest = { more = false }) {
                    val colors = menuItemColors()
                    // the composer never shows Stop (owner rule); a working bot is stopped from here, as a room's is
                    val groups = if (working) 4 else 3
                    if (working) {
                        DropdownMenuGroup(shapes = MenuDefaults.groupShape(0, groups), containerColor = c.menu) {
                            DropdownMenuItem(
                                text = { Text("Stop", style = MenuText) },
                                shape = MenuDefaults.standaloneItemShape,
                                leadingIcon = { Icon(painterResource(R.drawable.composer_close), null, modifier = Modifier.size(20.dp)) },
                                colors = colors,
                                onClick = { more = false; onStop() },
                            )
                        }
                        Spacer(Modifier.height(MenuDefaults.GroupSpacing))
                    }
                    DropdownMenuGroup(shapes = MenuDefaults.groupShape(groups - 3, groups), containerColor = c.menu) {
                        DropdownMenuItem(
                            text = { Text("Model", style = MenuText.copy(color = c.ink)) },
                            supportingText = modelLabel?.let { label -> { Text(label, style = ChatBase.copy(fontSize = 13.sp, lineHeight = 16.sp, color = c.inkSecondary), maxLines = 1, overflow = TextOverflow.Ellipsis) } },
                            shape = MenuDefaults.standaloneItemShape,
                            leadingIcon = { Icon(painterResource(R.drawable.settings_ic_memory), null, modifier = Modifier.size(20.dp)) },
                            colors = colors,
                            onClick = { more = false; onModel() },
                        )
                    }
                    Spacer(Modifier.height(MenuDefaults.GroupSpacing))
                    val middle = if (onNewConversation != null) 2 else 1
                    DropdownMenuGroup(shapes = MenuDefaults.groupShape(groups - 2, groups), containerColor = c.menu) {
                        DropdownMenuItem(
                            text = { Text("Find in chat", style = MenuText) },
                            shape = if (middle == 1) MenuDefaults.standaloneItemShape else MenuDefaults.leadingItemShape,
                            leadingIcon = { Icon(painterResource(R.drawable.home_search), null, modifier = Modifier.size(20.dp)) },
                            colors = colors,
                            onClick = { more = false; onFind() },
                        )
                        if (onNewConversation != null) DropdownMenuItem(
                            text = { Text("New conversation", style = MenuText) },
                            shape = MenuDefaults.trailingItemShape,
                            leadingIcon = { Icon(painterResource(R.drawable.home_edit_square), null, modifier = Modifier.size(20.dp)) },
                            colors = colors,
                            onClick = { more = false; onNewConversation() },
                        )
                    }
                    Spacer(Modifier.height(MenuDefaults.GroupSpacing))
                    DropdownMenuGroup(shapes = MenuDefaults.groupShape(groups - 1, groups), containerColor = c.menu) {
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
}

/**
 * Three slots, start, centre and end: the centre sits in the middle of the bar whatever the sides hold, given the width
 * left once the wider side is kept clear on both sides.
 */
@Composable
private fun CenteredBar(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(content, modifier) { measurables, k ->
        val loose = k.copy(minWidth = 0, minHeight = 0)
        val start = measurables[0].measure(loose)
        val end = measurables[2].measure(loose)
        val gap = 8.dp.roundToPx()
        val side = maxOf(start.width, end.width) + gap
        val centre = measurables[1].measure(loose.copy(maxWidth = (k.maxWidth - 2 * side).coerceAtLeast(0)))
        val h = maxOf(start.height, centre.height, end.height)
        layout(k.maxWidth, h) {
            start.place(0, (h - start.height) / 2)
            centre.place((k.maxWidth - centre.width) / 2, (h - centre.height) / 2)
            end.place(k.maxWidth - end.width, (h - end.height) / 2)
        }
    }
}

/** A 44 glass disc over the transcript; the press is the platform ripple, clipped to the disc. */
@Composable
private fun GlassDisc(icon: Int, label: String, iconSize: Dp, onClick: () -> Unit) {
    val c = chatColors
    Box(
        Modifier
            .size(ChatDims.touch)
            .glassLift(CircleShape, c.dark)
            .duskGlass(DuskGlassStyle.Pill, CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), contentDescription = null, tint = c.ink, modifier = Modifier.size(iconSize)) }
}

/**
 * The app colour behind the status bar, thinning out across the bar's row so words fade before they reach the glass,
 * and under the composer into the gesture bar. The top one only shows while there is transcript above, read while
 * drawing.
 */
@Composable
internal fun BoxScope.EdgeFades(list: LazyListState) {
    val c = chatColors
    val under by remember { derivedStateOf { list.canScrollForward } }
    val top = animateFloatAsState(if (under) 1f else 0f, tween(200, easing = ChatMotion.easeOut), label = "topFade")
    val statusBars = WindowInsets.statusBars
    Box(
        Modifier.align(Alignment.TopCenter).fillMaxWidth()
            .drawBehind {
                val a = top.value
                if (a > 0f) {
                    val solid = statusBars.getTop(this).toFloat()
                    val h = size.height
                    drawRect(
                        Brush.verticalGradient(
                            0f to c.app, solid / h to c.app, (solid + 30.dp.toPx()) / h to c.app.copy(alpha = 0.88f), 1f to c.app.copy(alpha = 0f),
                        ),
                        alpha = a,
                    )
                }
            }
            .windowInsetsPadding(WindowInsets.statusBars).height(TOP_FADE),
    )
    // clear above, solid from the composer's foot down through the gesture bar
    val navBars = WindowInsets.navigationBars
    Box(
        Modifier.align(Alignment.BottomCenter).fillMaxWidth()
            .drawBehind {
                val solid = (size.height - navBars.getBottom(this) - 8.dp.toPx()) / size.height
                drawRect(Brush.verticalGradient(0f to c.app.copy(alpha = 0f), solid.coerceIn(0f, 1f) to c.app, 1f to c.app))
            }
            .windowInsetsPadding(WindowInsets.navigationBars).height(32.dp),
    )
}

/** Under the status bar the fade runs through the bar's row and a little past it. */
private val TOP_FADE = 64.dp

// the reply being written survives rotation
private val ReplyTargetSaver = androidx.compose.runtime.saveable.listSaver<ReplyTarget?, String>(
    save = { t -> t?.let { listOf(it.messageId, it.name, it.preview) }.orEmpty() },
    restore = { v -> if (v.size == 3) ReplyTarget(v[0], v[1], v[2]) else null },
)

/** Lifts a glass disc or pill off the transcript: a soft contact shadow, never a ring. */
internal fun Modifier.glassLift(shape: androidx.compose.ui.graphics.Shape, dark: Boolean) =
    dropShadow(shape, Shadow(radius = 8.dp, spread = (-3).dp, offset = DpOffset(0.dp, 1.dp), color = (if (dark) DarkDuskColors else LightDuskColors).floatShadow, alpha = if (dark) 0.36f else 0.12f))

/** Shared by every menu in the chat: 16/22 ink, icons in the secondary ink. */
private val MenuText = ChatBase.copy(fontSize = 16.sp, lineHeight = 22.sp)

@Composable
internal fun menuItemColors() = chatColors.let { c ->
    MenuDefaults.itemColors(
        textColor = c.ink, leadingIconColor = c.inkSecondary, trailingIconColor = c.inkSecondary,
        disabledTextColor = c.inkTertiary, disabledLeadingIconColor = c.inkTertiary, disabledTrailingIconColor = c.inkTertiary,
    )
}

/** The floating chrome's measured heights in px; read during layout only, so the transcript never recomposes for them. */
@Stable
private class ChromeHeights {
    var top by mutableIntStateOf(0)
    var bottom by mutableIntStateOf(0)
    /** the queued sends over the composer */
    var queue by mutableIntStateOf(0)
}

/**
 * The transcript's content padding: under the bar at the top and over the composer at the bottom, both read while
 * measuring. [reach] is the list's extra height above its clip.
 */
@Stable
private class ChromePadding(private val chrome: ChromeHeights, private val density: Density, private val insets: WindowInsets, private val reach: Dp) : PaddingValues {
    override fun calculateLeftPadding(layoutDirection: LayoutDirection) = 0.dp
    override fun calculateRightPadding(layoutDirection: LayoutDirection) = 0.dp
    override fun calculateTopPadding() = with(density) { chrome.top.toDp() } + 12.dp + reach
    override fun calculateBottomPadding(): Dp {
        val nav = insets.getBottom(density)
        return with(density) { (chrome.bottom + chrome.queue + nav).toDp() } + 24.dp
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
            Modifier.padding(top = 8.dp).heightIn(min = 32.dp).glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape)
                .semantics { liveRegion = LiveRegionMode.Polite }
                .clickable(role = Role.Button, onClick = onRetry).padding(horizontal = 12.dp),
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

/** A 32 glass disc with an arrow, shown while the list is not following the end; 150ms in from 6dp below. */
@Composable
private fun JumpToLatest(list: LazyListState, hidden: Boolean, modifier: Modifier) {
    val c = chatColors
    val density = LocalDensity.current
    val away by remember { derivedStateOf { list.firstVisibleItemIndex > 0 || list.firstVisibleItemScrollOffset > with(density) { 4.dp.toPx() } } }
    var target by remember { mutableStateOf(0) }
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val scale = animateFloatAsState(if (pressed) 0.92f else 1f, if (pressed) tween(110, easing = ChatMotion.easeOut) else ChatMotion.release(), label = "jumpPress")
    LaunchedEffect(target) {
        if (target == 0) return@LaunchedEffect
        val screens = list.layoutInfo.visibleItemsInfo.size.coerceAtLeast(1) * 3
        if (list.firstVisibleItemIndex > screens) list.scrollToItem(screens)
        list.animateScrollToItem(0)
    }
    AnimatedVisibility(
        away && !hidden, modifier,
        enter = slideInVertically(tween(150, easing = ChatMotion.easeEmphasized)) { with(density) { 6.dp.roundToPx() } } + fadeIn(tween(150, easing = ChatMotion.easeEmphasized)),
        exit = slideOutVertically(tween(130, easing = ChatMotion.easeOut)) { with(density) { 6.dp.roundToPx() } } + fadeOut(tween(130)),
    ) {
        Box(
            Modifier.size(44.dp).clickable(role = Role.Button, onClickLabel = "Jump to latest messages", indication = null, interactionSource = press) { target++ }
                .semantics { contentDescription = "Jump to latest messages" },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier.size(32.dp).graphicsLayer { scaleX = scale.value; scaleY = scale.value }.glassLift(CircleShape, c.dark).duskGlass(DuskGlassStyle.Pill, CircleShape),
                contentAlignment = Alignment.Center,
            ) { Icon(painterResource(R.drawable.chat_arrow_down), contentDescription = null, tint = c.ink, modifier = Modifier.size(16.dp)) }
        }
    }
}

/**
 * The transcript, newest at the bottom (index 0 of a reversed list, under the working line). A send settles just above
 * the composer and the rows before it slide up by its height.
 */
@OptIn(ExperimentalLayoutApi::class, ExperimentalFoundationApi::class)
@Composable
private fun Transcript(
    vm: ChatViewModel,
    liveRows: List<ChatRow>,
    list: LazyListState,
    fill: BotFill,
    body: String?,
    working: Boolean,
    turnLive: bot.dusk.core.chat.TurnLive,
    liveLine: WorkingLineState,
    chrome: ChromeHeights,
    loaded: Boolean,
    cached: Boolean,
    hasMore: Boolean,
    loadingOlder: Boolean,
    heldKey: String?,
    reduceMotion: Boolean,
    name: String,
    motion: SendMotion,
    reopenAt: ChatPositions.At?,
    landOn: String?,
    onLanded: () -> Unit,
    card: CardTyping,
    onHold: (ChatRow, androidx.compose.ui.geometry.Rect) -> Unit,
    onSwipeReply: (ChatRow) -> Unit,
    onReplyArmed: () -> Unit,
    onRetry: (String) -> Unit,
    askHooks: AskHooks,
    onAskAgain: () -> Unit,
    olderFailed: Boolean,
    onCopyCode: (String) -> Unit,
    onOpenImage: (RowAttachment) -> Unit,
    onTapEmpty: () -> Unit,
    modifier: Modifier = Modifier,
) {
    RecomposeProbe("transcript")
    val c = chatColors
    val density = LocalDensity.current
    val follow = remember(list) { Follow(list, scope = null) }
    // a glide holds the transcript still: rows and the working line that change meanwhile apply once it lands
    val heldRows = remember { arrayOf(liveRows) }
    val heldLine = remember { arrayOf(liveLine) }
    if (!follow.gliding) { heldRows[0] = liveRows; heldLine[0] = liveLine }
    val rows = heldRows[0]
    val line = heldLine[0]
    // keys present when the chat first showed arrive without an entrance and never pin
    val seen = remember { HashSet<String>() }
    var primed by remember { mutableStateOf(false) }
    var primedAt by remember { mutableStateOf(0L) }
    var primedFromCache by remember { mutableStateOf(false) }
    if (!primed && loaded) { rows.forEach { seen += it.key }; primedAt = rows.maxOfOrNull { it.at } ?: 0L; primed = true; primedFromCache = cached }
    // the place's page replacing the cached rows is not news: what it adds never pins or plays an entrance
    if (primedFromCache && !cached) { rows.forEach { seen += it.key }; primedAt = maxOf(primedAt, rows.maxOfOrNull { it.at } ?: 0L); primedFromCache = false }

    // follow the end while the reader is there
    var stick by remember { mutableStateOf(true) }
    LaunchedEffect(list) {
        snapshotFlow { list.firstVisibleItemIndex == 0 && list.firstVisibleItemScrollOffset <= with(density) { 4.dp.toPx() } }
            .distinctUntilChanged()
            .collect { atEnd -> if (atEnd || list.isScrollInProgress) stick = atEnd }
    }
    LaunchedEffect(rows.lastOrNull()?.key, working, card.typing) { if (stick && !card.typing) list.requestScrollToItem(0) }
    // reopen where the reader left off: the newest row they had in view, at the same height
    LaunchedEffect(primed) {
        if (!primed) return@LaunchedEffect
        val at = reopenAt ?: return@LaunchedEffect
        val i = rows.indexOfFirst { it.key == at.key }
        if (i < 0 || (i == rows.lastIndex && at.offset <= 0)) return@LaunchedEffect
        stick = false
        list.requestScrollToItem(TAIL_ITEMS + rows.lastIndex - i, at.offset)
    }
    // a message to land on: brought a third of the way up the screen, then lit for a moment
    var lit by remember { mutableStateOf<String?>(null) }
    val flash = remember { Animatable(0f) }
    LaunchedEffect(landOn, rows) {
        val id = landOn ?: return@LaunchedEffect
        val i = rows.indexOfFirst { it.id == id }
        if (i < 0) return@LaunchedEffect
        stick = false
        list.scrollToItem(TAIL_ITEMS + rows.lastIndex - i)
        list.scrollBy(-list.layoutInfo.viewportSize.height * 0.3f)
        lit = rows[i].key
        onLanded()
    }
    LaunchedEffect(lit) {
        if (lit == null) return@LaunchedEffect
        flash.snapTo(1f)
        delay(600)
        flash.animateTo(0f, tween(900, easing = ChatMotion.easeOut))
        lit = null
    }
    // dragging the transcript puts the keyboard away
    val dragged by list.interactionSource.collectIsDraggedAsState()
    LaunchedEffect(dragged) { if (dragged) onTapEmpty() }
    // the oldest row in view asks for the page before it
    val nearTop by remember { derivedStateOf { list.layoutInfo.visibleItemsInfo.lastOrNull()?.index?.let { it >= list.layoutInfo.totalItemsCount - 3 } == true } }
    // asked again when a page lands and its start is still in view; one that failed waits for the person's tap
    LaunchedEffect(nearTop, hasMore, loadingOlder, olderFailed) { if (nearTop && hasMore && !loadingOlder && !olderFailed) vm.loadOlder() }

    follow.scope = rememberCoroutineScope()
    follow.reduceMotion = reduceMotion
    follow.following = { stick }
    // while the bot works the list draws a screen above its top, so a reply taller than the usual reach still glides
    // from where everything was; it stays wide a moment after, for the reply that lands as the turn ends
    var wide by remember { mutableStateOf(working) }
    LaunchedEffect(working) { if (working) wide = true else { delay(WIDE_AFTER_MS); wide = false } }
    val viewport = androidx.compose.ui.platform.LocalWindowInfo.current.containerSize.height
    val extra = if (wide) maxOf(with(density) { FOLLOW_REACH.roundToPx() }, viewport) else with(density) { FOLLOW_REACH.roundToPx() }
    follow.hold = motion.busy
    motion.maxSlide = extra.toFloat()
    val newestKey = rows.lastOrNull()?.key
    follow.reach = extra.toFloat()
    val navBars = WindowInsets.navigationBars
    val reachDp = with(density) { extra.toDp() }
    val padding = remember(chrome, density, navBars, reachDp) { ChromePadding(chrome, density, navBars, reachDp) }
    val onScreen = remember(padding, density) { OnScreen(padding, density) }
    val inRows = LocalBringIntoViewSpec.current
    card.top = { chrome.top + with(density) { 12.dp.toPx() } }

    // the newest row already on screen: how far it moves without a scroll is what the follow smooths
    val trackKey = rows.lastOrNull { it.key in seen }?.key
    // a drag to the left shows each row's time; to the right on a row, a reply
    val gestureScope = rememberCoroutineScope()
    val times = remember { TimesReveal(gestureScope) }
    val timeMeasurer = rememberTextMeasurer()
    val timeStyle = DuskType.timestamp.copy(color = c.inkTertiary)
    val context = LocalContext.current
    val clock = remember(context) { android.text.format.DateFormat.getTimeFormat(context) }
    val swipeReply by rememberUpdatedState(onSwipeReply)
    val armed by rememberUpdatedState(onReplyArmed)
    val userWidth = Modifier.bubbleWidth(ChatDims.userMaxInset)
    val botWidth = Modifier.bubbleWidth(ChatDims.bubbleMaxInset)

    val rowContent: @Composable (ChatRow) -> Unit = { row ->
        RecomposeProbe("row:${row.key.takeLast(6)}")
        // older pages loading above are not new
        val fresh = primed && row.key !in seen && row.at >= primedAt
        // this screen's send: it rides in on the list's slide, hidden while its words fly to it
        val sent = remember(row.key) { fresh && row.mine && motion.claim(row.key, row.text) }
        val entrance = remember(row.key) {
            when {
                !fresh || reduceMotion || sent -> Entrance.None
                row.mine -> Entrance.Send
                else -> Entrance.Reply
            }
        }
        LaunchedEffect(row.key) { seen += row.key }
        val pull = remember(row.key) { SwipeReplyState(gestureScope) }
        // a sent row keeps its key when it lands under the place's id: the reply goes to the row as it is now
        val current by rememberUpdatedState(row)
        val sentAt = remember(row.at, clock) { clock.format(java.util.Date(row.at)) }
        Column(
            Modifier
                .fillMaxWidth()
                .swipeToReply(pull, enabled = heldKey == null && row.landed && row.bubble, mine = row.mine, reduceMotion = reduceMotion, onArm = { armed() }, onReply = { swipeReply(current) })
                .rowTime(times, sentAt, timeMeasurer, timeStyle)
                .then(if (fresh && row.mine) Modifier.markFirstDraw("bubble") else Modifier)
                .then(if (row.key == trackKey) Modifier.followTrack(follow, row.key) else Modifier)
                .then(if (row.key == newestKey) Modifier.onPlaced { motion.newest = it } else Modifier)
                .then(if (row.key == lit) Modifier.drawBehind {
                    drawRoundRect(c.ink.copy(alpha = (if (c.dark) 0.12f else 0.07f) * flash.value), topLeft = androidx.compose.ui.geometry.Offset(6.dp.toPx(), 0f),
                        size = androidx.compose.ui.geometry.Size(size.width - 12.dp.toPx(), size.height), cornerRadius = androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()))
                } else Modifier)
                .padding(horizontal = ChatDims.side)
                .padding(top = if (row.groupStart) ChatDims.groupGap else ChatDims.inGroupGap),
            horizontalAlignment = if (row.mine) Alignment.End else Alignment.Start,
        ) {
            if (row.sessionStart) SessionTime(row.at, Modifier.align(Alignment.CenterHorizontally))
            if (!row.bubble) CardRow(row, name, askHooks, if (row.key == newestKey && !working) onAskAgain else null, Modifier.entrance(entrance))
            else MessageBubble(
                row, fill, onOpenImage = onOpenImage, onCopyCode = onCopyCode,
                modifier = (if (row.mine) userWidth else if (row.parts != null) Modifier.fillMaxWidth() else botWidth)
                    .replyPull(pull, row.mine)
                    .entrance(entrance)
                    .sendTarget(motion, row.key, sent)
                    .sendingDim(row.status)
                    .alpha(if (heldKey == row.key) 0f else 1f)
                    .holdToOpen(enabled = heldKey == null) { bounds -> onHold(row, bounds) },
            )
            if (row.mine) SendState(row.status) { row.sendId?.let(onRetry) }
        }
    }
    val streaming by vm.streaming.collectAsStateWithLifecycle()
    val workingLine: @Composable () -> Unit = workingLine@{
        if (line.cut) return@workingLine
        AnimatedVisibility(
            visible = line.shown,
            enter = fadeIn(tween(1)),
            exit = fadeOut(tween(280, easing = ChatMotion.easeOut)) + scaleOut(tween(280, easing = ChatMotion.easeOut), targetScale = 0.97f, transformOrigin = TransformOrigin(0f, 0.5f)),
        ) {
            RecomposeProbe("working")
            Box(Modifier.fillMaxWidth().padding(horizontal = ChatDims.side).padding(top = 8.dp).testTag("working")) {
                WorkingLine(turnLive, streaming = streaming, since = line.since, body = body, fill = fill, reduceMotion = reduceMotion)
            }
        }
    }

    // the transcript is what the bar and composer glass blur; its own ground keeps that blur opaque
    Box(modifier.clipToBounds().background(c.app).duskGlassSource().revealTimes(times, reduceMotion)) {
        CompositionLocalProvider(LocalBringIntoViewSpec provides onScreen) {
        LazyColumn(
            state = list,
            reverseLayout = true,
            contentPadding = padding,
            modifier = Modifier
                .fillMaxSize()
                // the list reaches FOLLOW_REACH above its clip, so a follow or a send's slide never shows an empty band at the top
                .layout { m, k ->
                    val p = m.measure(k.copy(minHeight = k.maxHeight + extra, maxHeight = k.maxHeight + extra))
                    layout(k.maxWidth, k.maxHeight) { p.place(0, -extra) }
                }
                .graphicsLayer { translationY = follow.offset + motion.listOffset() }
                .onPlaced { motion.list = it }
                .pointerInput(Unit) { detectTapGestures { onTapEmpty() } }
                .markFirstDraw("chat-content", ready = rows.isNotEmpty())
                .testTag("transcript"),
        ) {
            item(key = "working", contentType = "working") { workingLine() }
            items(rows.asReversed(), key = { it.key }, contentType = { if (it.mine) "user" else "bot" }) { row ->
                CompositionLocalProvider(LocalBringIntoViewSpec provides inRows) { rowContent(row) }
            }
            if (loaded && rows.isEmpty()) {
                item(key = "empty", contentType = "empty") { EmptyChat(name, fill, body, reduceMotion) }
            }
            if (hasMore) {
                item(key = "older", contentType = "older") {
                    OlderRows(loadingOlder, olderFailed) { vm.loadOlder() }
                }
            }
        }
        }
    }
}

/** A row that is a card or a notice, in a chat or a room. [onAskAgain] is offered on a reply that never came. */
@Composable
internal fun CardRow(row: ChatRow, name: String, hooks: AskHooks, onAskAgain: (() -> Unit)?, modifier: Modifier = Modifier) {
    row.ask?.let { AskCardView(it, name, hooks, modifier) }
    row.wait?.let { WaitCardView(it, name, hooks.steps, modifier) }
    row.waiting?.let { WaitingElsewhere(it, modifier) }
    row.failed?.let { FailedReply(name, it.resetsAt, onAskAgain, modifier) }
}

/** The top of the loaded history: dots while the page before it loads, or the way to ask for it again. */
@Composable
internal fun OlderRows(loading: Boolean, failed: Boolean, onRetry: () -> Unit) {
    val c = chatColors
    Box(Modifier.fillMaxWidth().heightIn(min = 48.dp), contentAlignment = Alignment.Center) {
        if (loading) bot.dusk.mobile.ui.composer.WorkingDots(c.inkTertiary)
        else if (failed) Text(
            "Earlier messages didn't load. Try again", style = ChatBase.copy(fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium, color = c.inkSecondary),
            modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button, onClick = onRetry).heightIn(min = ChatDims.touch).padding(horizontal = 12.dp, vertical = 13.dp),
        )
    }
}

/** Items under the rows: the working line. */
private const val TAIL_ITEMS = 1

/** The reading position to keep for [list]: the newest row in view and how far it is scrolled; null at the end. */
private fun readingAt(list: LazyListState, rows: List<ChatRow>): ChatPositions.At? {
    if (list.firstVisibleItemIndex == 0) return null
    val first = list.firstVisibleItemIndex
    val key = list.layoutInfo.visibleItemsInfo.firstOrNull { it.index == first }?.key as? String ?: return null
    return if (rows.any { it.key == key }) ChatPositions.At(key, list.firstVisibleItemScrollOffset) else null
}

/** A bubble is at most its column less [inset], measured in place so no width is carried around. */
private fun Modifier.bubbleWidth(inset: Dp): Modifier = layout { m, k ->
    val p = m.measure(k.copy(minWidth = 0, maxWidth = (k.maxWidth - inset.roundToPx()).coerceAtLeast(0)))
    layout(p.width, p.height) { p.place(0, 0) }
}

private enum class Entrance { None, Send, Reply }

/** Whether the working line shows; [cut] when a reply took its place, so it leaves with no exit. [since] is the turn's start. */
@Immutable
private data class WorkingLineState(val shown: Boolean, val cut: Boolean, val since: Long)

private val FOLLOW_REACH = 360.dp
private const val WIDE_AFTER_MS = 1_500L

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
    /** While set, movement is the layout's own animation: noted, never smoothed. */
    var hold = false
    /** A glide is running: the transcript holds still until it lands. */
    var gliding by mutableStateOf(false)
        private set
    private var job: kotlinx.coroutines.Job? = null
    private var run = 0

    private var lastKey: String? = null
    private var lastGap = 0f

    /** A row's gap to the list's bottom edge, reported from layout before the frame draws, so a jump never shows. */
    fun report(key: String, gap: Float) {
        val delta = if (key == lastKey) gap - lastGap else 0f
        lastKey = key
        lastGap = gap
        if (delta == 0f || hold || reduceMotion || !following() || list.isScrollInProgress) return
        offset = (offset + delta).coerceIn(-reach, reach)
        job?.cancel()
        val mine = ++run
        gliding = true
        job = scope?.launch {
            try {
                // the frame that took the new row is a slow one: the glide starts on the first frame that comes on time
                var last = withFrameNanos { it }
                repeat(SETTLE_FRAMES) {
                    val now = withFrameNanos { it }
                    val onTime = now - last < ON_TIME_NS
                    last = now
                    if (onTime) return@repeat
                }
                androidx.compose.animation.core.animate(offset, 0f, animationSpec = tween(GLIDE_MS, easing = ChatMotion.easeOut)) { v, _ -> offset = v }
            } finally {
                if (run == mine) gliding = false
            }
        }
    }

    private companion object {
        const val GLIDE_MS = 500
        const val SETTLE_FRAMES = 4
        const val ON_TIME_NS = 20_000_000L
    }
}

/** Reports this row's distance from the list's bottom edge to [follow]; [fromTop] measures from its top instead. */
private fun Modifier.followTrack(follow: Follow, key: String, fromTop: Boolean = false): Modifier = onGloballyPositioned { c ->
    val parent = c.parentLayoutCoordinates ?: return@onGloballyPositioned
    follow.report(key, parent.size.height - (c.positionInParent().y + if (fromTop) 0 else c.size.height))
}

/** Send: from scale .9 at the bottom end corner, rising 16dp, 280ms on the B curve. Reply: fades in while the list glides it up. */
@Composable
private fun Modifier.entrance(kind: Entrance): Modifier {
    if (kind == Entrance.None) return this
    val p = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        if (kind == Entrance.Send) p.animateTo(1f, tween(ChatMotion.SEND_MS, easing = ChatMotion.easeOutB))
        else p.animateTo(1f, tween(REPLY_FADE_MS, delayMillis = REPLY_FADE_DELAY_MS, easing = replyFade))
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
            alpha = v
        }
    }
}

private const val REPLY_FADE_MS = 400
private const val REPLY_FADE_DELAY_MS = 60
private val replyFade = androidx.compose.animation.core.CubicBezierEasing(0f, 0f, 0.58f, 1f)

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

/** The message pinned over the chat: one line under the bar; tapping it lands on the message, the cross unpins it. */
@Composable
private fun PinnedLine(text: String?, onJump: () -> Unit, onUnpin: () -> Unit, modifier: Modifier = Modifier) {
    val c = chatColors
    Row(
        modifier.fillMaxWidth().heightIn(min = ChatDims.touch).glassLift(RoundedCornerShape(50), c.dark).duskGlass(DuskGlassStyle.Pill, RoundedCornerShape(50))
            .clip(RoundedCornerShape(50)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            Modifier.weight(1f).heightIn(min = ChatDims.touch).clickable(role = Role.Button, onClickLabel = "Go to the pinned message", onClick = onJump).padding(start = 14.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(painterResource(R.drawable.home_keep), null, tint = c.inkSecondary, modifier = Modifier.size(16.dp))
            Text(
                text?.takeIf { it.isNotBlank() } ?: "Pinned message",
                style = ChatBase.copy(fontSize = 14.sp, lineHeight = 18.sp, color = c.ink), maxLines = 1, overflow = TextOverflow.Ellipsis,
                modifier = Modifier.semantics { contentDescription = "Pinned: ${text.orEmpty()}" },
            )
        }
        Box(
            Modifier.size(ChatDims.touch).clickable(role = Role.Button, onClick = onUnpin).semantics { contentDescription = "Unpin" },
            contentAlignment = Alignment.Center,
        ) { Icon(painterResource(R.drawable.home_close), null, tint = c.inkSecondary, modifier = Modifier.size(16.dp)) }
    }
}

/** On the name pill, a tap on its lower half (the conversation's title) opens the conversations instead of the profile. */
private fun Modifier.crumbTap(onConversations: () -> Unit): Modifier = pointerInput(onConversations) {
    awaitPointerEventScope {
        while (true) {
            val down = awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial).changes.firstOrNull { it.pressed && it.previousPressed.not() } ?: continue
            if (down.position.y < size.height * 0.55f) continue
            val up = waitForUpOrCancellationInitial() ?: continue
            if ((up.position - down.position).getDistance() < viewConfiguration.touchSlop) {
                up.consume()
                onConversations()
            }
        }
    }
}

private suspend fun androidx.compose.ui.input.pointer.AwaitPointerEventScope.waitForUpOrCancellationInitial(): androidx.compose.ui.input.pointer.PointerInputChange? {
    while (true) {
        val event = awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial)
        val change = event.changes.firstOrNull() ?: return null
        if (!change.pressed) return change
        if (change.isConsumed) return null
    }
}

/** The place holds this row under its own id, so a reply, reaction or pin can point at it. */
private val ChatRow.landed: Boolean get() = status == null && !id.startsWith("local:")
