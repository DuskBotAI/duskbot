package bot.dusk.mobile.ui.home

import bot.dusk.mobile.ui.rooms.HomeEntryContent
import androidx.activity.compose.ReportDrawnWhen
import android.content.Context
import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshState
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.net.StreamState
import bot.dusk.core.model.SearchHit
import bot.dusk.mobile.ui.chat.ChatFocus
import bot.dusk.mobile.ui.chat.ChatFocusTarget
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.glass.duskGlassSource
import bot.dusk.mobile.ui.onboarding.AiConsentSheet
import bot.dusk.mobile.ui.onboarding.connection.ConnectionProblemCard
import bot.dusk.mobile.ui.onboarding.connection.ConnectionState
import bot.dusk.mobile.ui.onboarding.connection.Quiet
import bot.dusk.mobile.ui.onboarding.connection.quietAfter
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.shell.RecomposeProbe
import bot.dusk.mobile.ui.shell.PerfMark
import bot.dusk.mobile.ui.shell.markFirstDraw
import bot.dusk.mobile.ui.shell.chatZoomSource
import bot.dusk.mobile.ui.shell.pressScale
import bot.dusk.mobile.ui.theme.DuskElevation.liftShadow
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import android.content.Intent
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.profile.BotProfileSheet

/**
 * Home: pinned bots as big swatches, then each folder in the desktop's order, then the chats in no folder. Search and
 * New chat float at the bottom and never hide. On a wide window it is the list pane beside the open chat.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun HomeScreen(dusk: Dusk, selectedBotId: String?, onOpenChat: (botId: String, threadId: String) -> Unit, onOpenSettings: () -> Unit, onRelink: () -> Unit) {
    val context = LocalContext.current
    val vm = viewModel { HomeViewModel(dusk, context.applicationContext.getSharedPreferences("dusk.mobile", Context.MODE_PRIVATE)) }
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val place by vm.place.collectAsStateWithLifecycle()
    val home by vm.home.collectAsStateWithLifecycle()
    val stream by vm.stream.collectAsStateWithLifecycle()
    val collapsed by vm.collapsed.collectAsStateWithLifecycle()
    val refreshing by vm.refreshing.collectAsStateWithLifecycle()
    val problem by vm.problem.collectAsStateWithLifecycle()
    val starting by vm.starting.collectAsStateWithLifecycle()
    val layout = remember(home) { vm.layout(home) }
    val search by vm.search.collectAsStateWithLifecycle()
    val prefs = remember { PhonePrefs.get(context) }
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    var consentClosed by rememberSaveable { mutableStateOf(false) }
    var switcherOpen by remember { mutableStateOf(false) }

    var searching by rememberSaveable { mutableStateOf(false) }
    val query = rememberTextFieldState()
    var reordering by rememberSaveable { mutableStateOf(false) }
    var reorderingChats by rememberSaveable { mutableStateOf(false) }
    // either reorder mode puts the list, search and the bars aside
    val arranging = reordering || reorderingChats
    var profileOf by remember { mutableStateOf<HomeEntry.Bot?>(null) }
    val reduceMotion = rememberReduceMotion()
    var moveTarget by remember { mutableStateOf<HomeEntry?>(null) }
    var newChat by rememberSaveable { mutableStateOf(false) }
    var newBot by rememberSaveable { mutableStateOf(false) }
    val list = rememberLazyListState()
    val density = LocalDensity.current
    val glassPx = with(density) { 12.dp.toPx() }

    val focus = LocalFocusManager.current
    val closeSearch = { searching = false; query.edit { replace(0, length, "") }; focus.clearFocus(force = true) }
    LaunchedEffect(query) { snapshotFlow { query.text.toString() }.collect(vm::setQuery) }
    BackHandler(searching) { closeSearch() }
    BackHandler(reordering) { reordering = false }
    BackHandler(reorderingChats) { reorderingChats = false }

    val open: (HomeEntry) -> Unit = { PerfMark.mark("open"); haptics.play(Haptic.Light); onOpenChat(it.id, it.threadId) }
    val record = when (val p = place) {
        is PlaceState.Ready -> p.record
        is PlaceState.Asleep -> p.record
        is PlaceState.Connecting -> p.record
        is PlaceState.Unreachable -> p.record
        is PlaceState.Refused -> p.record
        is PlaceState.Gone -> p.record
        PlaceState.NoPlace -> null
    }
    val ready = place is PlaceState.Ready || place is PlaceState.Asleep
    // the list the disk cache kept shows while the place connects; what needs the place waits for it
    val shown = home.loaded && (ready || place is PlaceState.Connecting)
    // TTFD for startup benchmarks: Home is fully drawn once its chat list has loaded
    ReportDrawnWhen { shown }
    var trying by remember { mutableStateOf(false) }
    val waking by PlaceWake.waking.collectAsStateWithLifecycle()
    val asleep = place as? PlaceState.Asleep
    val quiet = rememberQuiet(stream, asleep = asleep != null, waking = asleep != null && (asleep.record.id in waking || asleep.state == "waking"), cloud = record?.isComputer == false, active = ready && (home.loaded || asleep != null))
    val fixQuiet = {
        haptics.play(Haptic.Light)
        if (asleep != null) PlaceWake.wake(context.applicationContext as DuskApplication, dusk, asleep.record.id) else { trying = true; vm.retryStream() }
    }
    LaunchedEffect(trying) { if (trying) { delay(1_500); trying = false } }
    // the card arrives above a list that holds its place, so a reader at the top is brought up to it
    LaunchedEffect(quiet != null) { if (quiet != null && list.firstVisibleItemIndex <= 1 && !list.isScrollInProgress) list.animateScrollToItem(0) }
    val insets = WindowInsets.statusBars.asPaddingValues()
    // home only makes room for the keyboard it raised itself (search); beside an open chat the keyboard is the chat's
    val bottomBarInsets = if (searching) WindowInsets.navigationBars.union(WindowInsets.ime) else WindowInsets.navigationBars
    val bottomInsets = bottomBarInsets.asPaddingValues()
    val padding = PaddingValues(top = insets.calculateTopPadding() + 64.dp, bottom = bottomInsets.calculateBottomPadding() + if (searching) 88.dp else 16.dp)
    val listShown = shown && !layout.isEmpty && !searching && !arranging
    // read only while drawing: the bar turns to glass once the list slides under it
    val glass: () -> Float = remember(list, listShown) {
        { if (list.firstVisibleItemIndex > 0) 1f else if (!listShown && !searching && !arranging) 0f else (list.firstVisibleItemScrollOffset / glassPx).coerceIn(0f, 1f) }
    }

    Box(Modifier.fillMaxSize().background(c.app)) {
      Box(Modifier.fillMaxSize().duskGlassSource()) {
        when {
            place is PlaceState.Connecting && !home.loaded -> Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                LoadingIndicator(Modifier.size(48.dp), color = c.ink)
                Text("Connecting to ${(place as PlaceState.Connecting).record.label}", style = DuskType.rowPreview, color = c.inkSecondary)
            }
            !ready && place !is PlaceState.Connecting -> ConnectionState(dusk, place, onRelink = onRelink, onOpenAnother = { switcherOpen = true }, modifier = Modifier.fillMaxSize())
            // a sleeping cloud this phone has no list of: say so rather than load without end
            !home.loaded && asleep != null -> Box(Modifier.fillMaxSize().padding(padding)) {
                quiet?.let { ConnectionProblemCard(asleep.record.label, it, trying, fixQuiet, Modifier.padding(horizontal = 16.dp)) }
            }
            !home.loaded -> LoadingIndicator(Modifier.align(Alignment.Center).size(48.dp), color = c.ink)
            else -> {
                val arrive = remember { Animatable(0f) }
                LaunchedEffect(Unit) { arrive.animateTo(1f, tween(DuskMotion.LIST_ARRIVE_MS, easing = DuskMotion.easeOut)) }
                val sixDp = with(LocalDensity.current) { 6.dp.toPx() }
                val refresh = rememberPullToRefreshState()
                RefreshArmHaptic(refresh, refreshing)
                PullToRefreshBox(
                    isRefreshing = refreshing,
                    onRefresh = vm::refresh,
                    state = refresh,
                    threshold = DuskMotion.REFRESH_THRESHOLD_DP.dp,
                    enabled = !searching && !arranging,
                    modifier = Modifier.fillMaxSize().graphicsLayer { alpha = arrive.value; translationY = (1f - arrive.value) * sixDp },
                    indicator = { RefreshIndicator(refresh, refreshing, layout.tiles.firstOrNull() ?: layout.all.firstOrNull(), Modifier.align(Alignment.TopCenter).padding(top = insets.calculateTopPadding() + 64.dp)) },
                ) {
                    val pull by animateFloatAsState(if (refreshing) DuskMotion.REFRESH_HOLD_DP else DuskMotion.REFRESH_THRESHOLD_DP, label = "hold")
                    val density = LocalDensity.current
                    Box(Modifier.fillMaxSize().graphicsLayer { translationY = refresh.distanceFraction.coerceIn(0f, 1.6f) * with(density) { pull.dp.toPx() } }) {
                        when {
                            searching -> SearchResults(layout, query.text.toString(), search, selectedBotId, open, { hit -> (hit.botId ?: hit.groupId)?.let { id -> haptics.play(Haptic.Light); ChatFocus.put(hit.threadId, ChatFocusTarget(hit.messageId, hit.onActivePath)); onOpenChat(id, hit.threadId) } }, vm::retrySearch, padding, list)
                            reordering -> ReorderList(layout, list, padding, onDone = { reordering = false }, onDrop = vm::reorderFolders)
                            reorderingChats -> ChatReorderList(layout, list, padding, reduceMotion, onDone = { reorderingChats = false }, onDrop = vm::reorderChats)
                            layout.isEmpty && home.error != null -> HomeNotice("Your chats didn't load", "Your computer didn't answer this time. It keeps trying by itself, or you can try again now.", "Try again", vm::refresh, Modifier.align(Alignment.Center))
                            layout.isEmpty -> HomeNotice("No bots yet", "Make your first bot here or on your computer, and its chat shows up here.", "New bot", { haptics.play(Haptic.Light); newBot = true }, Modifier.align(Alignment.Center))
                            else -> BoxWithConstraints(Modifier.fillMaxSize()) {
                              val columns = (maxWidth / TILE_SLOT).toInt().coerceIn(4, 6)
                              LazyColumn(Modifier.fillMaxSize().markFirstDraw("home-content"), state = list, contentPadding = padding) {
                                if (quiet != null) item(key = "problem", contentType = "problem") {
                                    ConnectionProblemCard(
                                        name = record?.label ?: "Your computer", quiet = quiet, trying = trying,
                                        onRetry = fixQuiet,
                                        modifier = Modifier.animateItem().padding(horizontal = 16.dp).padding(bottom = 12.dp),
                                    )
                                }
                                homeList(
                                    layout, collapsed, selectedBotId, columns,
                                    canReorder = layout.folders.size > 1,
                                    onToggle = { haptics.play(Haptic.Selection); vm.toggleFolder(it) },
                                    onOpen = open,
                                    onPrefetch = vm::prefetch,
                                    onPin = vm::setPinned,
                                    onRead = vm::setRead,
                                    onMove = { moveTarget = it },
                                    onReorder = { reordering = true },
                                    canReorderChats = canReorderChats(layout),
                                    onReorderChats = { reorderingChats = true },
                                    onProfile = { haptics.play(Haptic.Light); profileOf = it },
                                    onDesktop = { shareToDesktop(context, it) },
                                )
                              }
                            }
                        }
                    }
                }
            }
        }

      }

        HomeTopBar(
            dusk, glass, vm::switchPlace, { vm.retryConnect() }, onOpenSettings, onRelink, switcherOpen, { switcherOpen = it },
            onSearch = if (ready && home.loaded && !arranging) ({ searching = true }) else null,
            onNewChat = if (ready && home.loaded && !arranging) ({ newChat = true }) else null,
        )

        // the bottom bar is only the search field now: Search and New chat live in the top bar
        if (shown && !arranging && searching) {
            HomeBottomBar(
                searching = searching,
                query = query,
                onOpenSearch = { PerfMark.mark("search"); searching = true },
                onCloseSearch = closeSearch,
                onNewChat = { newChat = true },
                modifier = Modifier.align(Alignment.BottomCenter).windowInsetsPadding(bottomBarInsets),
            )
        }
    }

    moveTarget?.let { entry ->
        MoveToSheet(entry, vm.folderNames(home), onPick = { vm.move(entry, it) }, onDismiss = { moveTarget = null })
    }
    if (newChat) {
        NewChatSheet(layout.all, starting, onPick = { entry ->
            vm.newChat(entry.id) { botId, threadId -> newChat = false; haptics.play(Haptic.Light); onOpenChat(botId, threadId) }
        }, onNewBot = { haptics.play(Haptic.Light); newChat = false; newBot = true }, onDismiss = { newChat = false })
    }
    profileOf?.let { entry ->
        BotProfileSheet(
            dusk, entry.id, entry.threadId,
            onDismiss = { profileOf = null },
            onOpenChat = { botId, threadId -> profileOf = null; onOpenChat(botId, threadId) },
            onCopyChat = null,
            onShareChat = null,
            onOpenComputer = null,
        )
    }
    if (newBot) {
        CreateBotSheet(dusk, onCreated = { bot -> onOpenChat(bot.id, bot.threadId) }, onDismiss = { newBot = false })
    }
    // asked once, over Home, as soon as there are bots to send to (design-spec 2.6)
    if (consent == AiConsent.Unset && !consentClosed && ready && home.loaded && !layout.isEmpty) {
        AiConsentSheet(record?.label, providers = null) { consentClosed = true }
    }
    problem?.let { p ->
        LaunchedEffect(p) { haptics.play(Haptic.Error) }
        ProblemDialog(p, vm::dismissProblem)
    }
}

/** How long the live stream has been down, as the problem card's stage; a sleeping cloud says so, and that it is waking. */
@Composable
private fun rememberQuiet(stream: StreamState, asleep: Boolean, waking: Boolean, cloud: Boolean, active: Boolean): Quiet? {
    val down = active && (asleep || stream is StreamState.Retrying || stream is StreamState.Refused || stream is StreamState.Connecting)
    var quiet by remember { mutableStateOf<Quiet?>(null) }
    LaunchedEffect(down, asleep, waking, cloud) {
        quiet = null
        if (!down) return@LaunchedEffect
        val since = SystemClock.uptimeMillis()
        while (true) {
            quiet = quietAfter(SystemClock.uptimeMillis() - since, cloud, waking).let { if (!asleep || it == Quiet.WakeSlow) it else if (waking) Quiet.Waking else Quiet.Asleep }
            delay(500)
        }
    }
    return quiet
}

/** Arming the pull plays the refresh haptic once; dropping back under the line disarms it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RefreshArmHaptic(state: PullToRefreshState, refreshing: Boolean) {
    val haptics = DuskTheme.haptics
    LaunchedEffect(state, refreshing) {
        if (refreshing) return@LaunchedEffect
        snapshotFlow { state.distanceFraction >= 1f }.distinctUntilChanged().drop(1).collect { armed -> if (armed) haptics.play(Haptic.Selection) }
    }
}

/** The first pinned bot's swatch: fades in over 8 to 40px, grows .55 to 1, swells to 1.08 when armed, works while refreshing. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RefreshIndicator(state: PullToRefreshState, refreshing: Boolean, entry: HomeEntry?, modifier: Modifier) {
    entry ?: return
    val density = LocalDensity.current
    val threshold = with(density) { DuskMotion.REFRESH_THRESHOLD_DP.dp.toPx() }
    val armed = refreshing || state.distanceFraction >= 1f
    val swell by animateFloatAsState(if (armed) 1.08f else 1f, DuskMotion.lively(), label = "swell")
    Box(
        modifier.size(30.dp).graphicsLayer {
            val px = state.distanceFraction * threshold
            val fade = if (refreshing) 1f else ((px - with(density) { 8.dp.toPx() }) / with(density) { 32.dp.toPx() }).coerceIn(0f, 1f)
            val grow = if (refreshing) 1f else 0.55f + 0.45f * state.distanceFraction.coerceIn(0f, 1f)
            alpha = fade
            scaleX = grow * swell
            scaleY = grow * swell
            translationY = state.distanceFraction.coerceIn(0f, 1.6f) * threshold * 0.5f - size.height
        },
    ) { BotSwatch(entry, 30.dp, working = refreshing) }
}

@OptIn(ExperimentalFoundationApi::class)
private fun LazyListScope.homeList(
    layout: HomeLayout,
    collapsed: Set<String>,
    selectedBotId: String?,
    columns: Int,
    canReorder: Boolean,
    onToggle: (String) -> Unit,
    onOpen: (HomeEntry) -> Unit,
    onPrefetch: (HomeEntry) -> Unit,
    onPin: (HomeEntry, Boolean) -> Unit,
    onRead: (HomeEntry, Boolean) -> Unit,
    onMove: (HomeEntry) -> Unit,
    onReorder: () -> Unit,
    canReorderChats: Boolean,
    onReorderChats: () -> Unit,
    onProfile: (HomeEntry.Bot) -> Unit,
    onDesktop: (HomeEntry) -> Unit,
) {
    val rowActions = RowActions(canReorder, onOpen, onPrefetch, onPin, onRead, onMove, onReorder, canReorderChats, onReorderChats, onProfile, onDesktop)
    if (layout.tiles.isNotEmpty()) {
        // the list reads flat: no heading over the pinned row or over the chats in no folder
        layout.tiles.chunked(columns).forEachIndexed { i, chunk ->
            item(key = "tiles:$i:" + chunk.joinToString(",") { it.id }, contentType = "tiles") {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp).animateItem()) {
                    chunk.forEach { entry -> Box(Modifier.weight(1f), contentAlignment = Alignment.TopCenter) { PinnedTile(entry, rowActions) } }
                    repeat(columns - chunk.size) { Box(Modifier.weight(1f)) }
                }
            }
        }
    }
    layout.folders.forEach { folder ->
        val isCollapsed = folder.name in collapsed
        item(key = "f:${folder.name}", contentType = "folder") {
            Box(
                Modifier.animateItem(placementSpec = DuskMotion.contentMove())
                    .padding(horizontal = 8.dp).clip(DuskShapes.row)
                    .combinedClickable(role = Role.Button, onClickLabel = if (isCollapsed) "Expand" else "Collapse") { onToggle(folder.name) },
            ) { FolderHeaderContent(folder.name, folder.unread, isCollapsed) }
        }
        if (!isCollapsed) items(folder.entries, key = { it.id }, contentType = { "row" }) { entry ->
            ChatRow(entry, entry.id == selectedBotId, rowActions, Modifier.animateItem(fadeInSpec = tween(DuskMotion.ROW_ENTER_MS), placementSpec = DuskMotion.contentMove(), fadeOutSpec = tween(DuskMotion.ROW_EXIT_MS)))
        }
    }
    if (layout.loose.isNotEmpty()) {
        if (layout.folders.isNotEmpty()) item(key = "h:loose", contentType = "gap") { androidx.compose.foundation.layout.Spacer(Modifier.padding(top = 16.dp).animateItem()) }
        items(layout.loose, key = { it.id }, contentType = { "row" }) { entry ->
            ChatRow(entry, entry.id == selectedBotId, rowActions, Modifier.animateItem(fadeInSpec = tween(DuskMotion.ROW_ENTER_MS), placementSpec = DuskMotion.contentMove(), fadeOutSpec = tween(DuskMotion.ROW_EXIT_MS)))
        }
    }
}

/** The width one pinned tile asks for; the grid fits as many as the pane holds, four to six. */
private val TILE_SLOT = 88.dp

private class RowActions(
    val canReorder: Boolean,
    val open: (HomeEntry) -> Unit,
    /** A finger went down on the row: get its chat ready before the tap lands. */
    val prefetch: (HomeEntry) -> Unit,
    val pin: (HomeEntry, Boolean) -> Unit,
    val read: (HomeEntry, Boolean) -> Unit,
    val move: (HomeEntry) -> Unit,
    val reorder: () -> Unit,
    val canReorderChats: Boolean,
    val reorderChats: () -> Unit,
    val profile: (HomeEntry.Bot) -> Unit,
    /** Hands the chat to the desktop app through the share sheet. */
    val desktop: (HomeEntry) -> Unit,
)

/**
 * One chat row. Tap opens it (Android ripple), hold opens its menu, swipe right pins, swipe left moves it to a folder.
 * Each gesture means one thing; every swipe action is also in the hold menu.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ChatRow(entry: HomeEntry, selected: Boolean, actions: RowActions, modifier: Modifier = Modifier) {
    RecomposeProbe("row")
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    var menu by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val canPin = entry is HomeEntry.Bot && !entry.isDefaultBot
    val canMove = entry is HomeEntry.Bot
    val interaction = remember { MutableInteractionSource() }
    PrefetchOnPress(interaction, entry, actions)
    val swipe = rememberSwipeToDismissBoxState(
        positionalThreshold = { it * 0.32f },
    )
    LaunchedEffect(swipe) {
        snapshotFlow { swipe.targetValue }.distinctUntilChanged().drop(1).collect { if (it != SwipeToDismissBoxValue.Settled) haptics.play(Haptic.Selection) }
    }
    Box(modifier.padding(horizontal = 8.dp)) {
        SwipeToDismissBox(
            state = swipe,
            enableDismissFromStartToEnd = canPin,
            enableDismissFromEndToStart = canMove,
            onDismiss = { value ->
                when (value) {
                    SwipeToDismissBoxValue.StartToEnd -> actions.pin(entry, !entry.pinned)
                    SwipeToDismissBoxValue.EndToStart -> actions.move(entry)
                    SwipeToDismissBoxValue.Settled -> Unit
                }
                scope.launch { swipe.reset() }
            },
            backgroundContent = { SwipeBackground(swipe.dismissDirection, entry.pinned) },
        ) {
            Box(
                Modifier.fillMaxWidth().clip(DuskShapes.row).background(if (selected || menu) c.tonalStrong else c.app)
                    .combinedClickable(
                        interactionSource = interaction,
                        indication = ripple(color = c.ink),
                        role = Role.Button,
                        onLongClickLabel = "Actions for ${entry.name}",
                        onLongClick = { haptics.play(Haptic.Medium); menu = true },
                    ) { actions.open(entry) },
            ) { HomeEntryContent(entry, Modifier.chatZoomSource(entry.id)) }
        }
        RowMenu(
            entry, menu, actions.canReorder, onDismiss = { menu = false },
            onPin = { actions.pin(entry, it) }, onRead = { actions.read(entry, it) }, onMove = { actions.move(entry) }, onReorder = actions.reorder,
            canReorderChats = actions.canReorderChats, onReorderChats = actions.reorderChats,
            onProfile = (entry as? HomeEntry.Bot)?.let { bot -> { actions.profile(bot) } },
            onDesktop = { actions.desktop(entry) },
        )
    }
}

@Composable
private fun PrefetchOnPress(interaction: MutableInteractionSource, entry: HomeEntry, actions: RowActions) {
    val current by rememberUpdatedState(entry)
    val prefetch by rememberUpdatedState(actions.prefetch)
    LaunchedEffect(interaction) {
        interaction.interactions.collect { if (it is PressInteraction.Press) prefetch(current) }
    }
}

@Composable
private fun SwipeBackground(direction: SwipeToDismissBoxValue, pinned: Boolean) {
    val c = DuskTheme.colors
    if (direction == SwipeToDismissBoxValue.Settled) return
    val pin = direction == SwipeToDismissBoxValue.StartToEnd
    Row(
        Modifier.fillMaxSize().clip(DuskShapes.row).background(if (pin) c.ink else c.card).padding(horizontal = 24.dp),
        horizontalArrangement = if (pin) Arrangement.Start else Arrangement.End,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val tint = if (pin) c.app else c.ink
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(painterResource(if (!pin) R.drawable.home_drive_file_move else if (pinned) R.drawable.home_keep_off else R.drawable.home_keep), null, Modifier.size(20.dp), tint = tint)
            Text(if (!pin) "Move to" else if (pinned) "Unpin" else "Pin", style = DuskType.pill.copy(fontSize = DuskType.rowPreview.fontSize), color = tint)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun PinnedTile(entry: HomeEntry, actions: RowActions) {
    val haptics = DuskTheme.haptics
    var menu by remember { mutableStateOf(false) }
    val interaction = remember { MutableInteractionSource() }
    PrefetchOnPress(interaction, entry, actions)
    Box {
        Box(
            Modifier.pressScale(interaction).clip(DuskShapes.tile)
                .combinedClickable(
                    interactionSource = interaction, indication = null, role = Role.Button,
                    onLongClickLabel = "Actions for ${entry.name}",
                    onLongClick = { haptics.play(Haptic.Medium); menu = true },
                ) { actions.open(entry) }
                .padding(4.dp),
        ) { PinnedTileContent(entry, Modifier.chatZoomSource(entry.id)) }
        RowMenu(
            entry, menu, actions.canReorder, onDismiss = { menu = false },
            onPin = { actions.pin(entry, it) }, onRead = { actions.read(entry, it) }, onMove = { actions.move(entry) }, onReorder = actions.reorder,
            canReorderChats = actions.canReorderChats, onReorderChats = actions.reorderChats,
            onProfile = (entry as? HomeEntry.Bot)?.let { bot -> { actions.profile(bot) } },
            onDesktop = { actions.desktop(entry) },
        )
    }
}

/**
 * Search: bots and rooms whose name matches, then every message that matches (from the place's own index). An empty
 * query shows four recent chats.
 */
@Composable
private fun SearchResults(
    layout: HomeLayout,
    query: String,
    search: SearchState,
    selectedBotId: String?,
    open: (HomeEntry) -> Unit,
    openHit: (SearchHit) -> Unit,
    retry: () -> Unit,
    padding: PaddingValues,
    list: androidx.compose.foundation.lazy.LazyListState,
) {
    val q = query.trim()
    val c = DuskTheme.colors
    val names = remember(layout, q) {
        if (q.isEmpty()) layout.all.sortedByDescending { it.lastAt() }.take(4) else layout.all.filter { it.name.contains(q, ignoreCase = true) }
    }
    val byId = remember(layout) { layout.all.associateBy { it.id } }
    val hits = search.hits.takeIf { search.query == q }.orEmpty()
    val settled = search.query == q && !search.loading
    if (q.isNotEmpty() && names.isEmpty() && hits.isEmpty() && settled) {
        Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            if (search.failed) {
                HomeNotice("Search could not load. Try again.", "Search looks through bot and room names and every message.", "Retry", retry)
            } else {
                HomeNotice("No matches for “$q”", "Search looks through bot and room names and every message. Try a shorter word.")
            }
        }
        return
    }
    LazyColumn(Modifier.fillMaxSize().markFirstDraw("search-shown"), state = list, contentPadding = padding) {
        if (names.isNotEmpty()) item(key = "h:names", contentType = "heading") { HomeHeading(if (q.isEmpty()) "Recent" else "Bots and groups", Modifier.animateItem()) }
        items(names, key = { "n:" + it.id }, contentType = { "row" }) { entry ->
            Box(
                Modifier.padding(horizontal = 8.dp).clip(DuskShapes.row).background(if (entry.id == selectedBotId) c.tonalStrong else c.app)
                    .combinedClickable(role = Role.Button) { open(entry) }.animateItem(),
            ) { HomeEntryContent(entry, Modifier.chatZoomSource(entry.id)) }
        }
        if (hits.isNotEmpty()) {
            item(key = "h:messages", contentType = "heading") { HomeHeading("Messages", Modifier.animateItem()) }
            items(hits, key = { "m:" + it.threadId + ":" + it.messageId }, contentType = { "hit" }) { hit ->
                SearchHitRow(hit, byId[hit.botId ?: hit.groupId], Modifier.animateItem()) { openHit(hit) }
            }
        } else if (search.failed && search.query == q && q.isNotEmpty()) {
            item(key = "failed") {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Search could not load. Try again.", Modifier.weight(1f), style = DuskType.rowPreview, color = c.inkSecondary)
                    androidx.compose.material3.TextButton(onClick = retry) { Text("Retry", style = DuskType.quietButton, color = c.ink) }
                }
            }
        }
    }
}

/** One matching message: who it is with, when, and the line with the matched words in semibold. */
@Composable
private fun SearchHitRow(hit: SearchHit, entry: HomeEntry?, modifier: Modifier, onClick: () -> Unit) {
    val c = DuskTheme.colors
    val time = listTime(hit.at)
    val line = remember(hit) {
        buildAnnotatedString {
            val text = hit.snippet
            val start = hit.matchStart.coerceIn(0, text.length)
            val end = (start + hit.matchLength).coerceIn(start, text.length)
            hit.from?.takeIf { it.isNotBlank() }?.let { append("$it: ") }
            append(text.substring(0, start))
            withStyle(SpanStyle(fontWeight = FontWeight(600), color = c.ink)) { append(text.substring(start, end)) }
            append(text.substring(end))
        }
    }
    Row(
        modifier.padding(horizontal = 8.dp).fillMaxWidth().clip(DuskShapes.row).combinedClickable(role = Role.Button, onClick = onClick)
            .heightIn(min = DuskSize.rowMinHeight).padding(12.dp)
            .semantics(mergeDescendants = true) { contentDescription = listOfNotNull(hit.name, time.ifEmpty { null }, hit.snippet).joinToString(", ") },
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (entry != null) BotSwatch(entry, DuskSize.rowAvatar, working = false) else Box(Modifier.size(DuskSize.rowAvatar))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(hit.name, Modifier.weight(1f), style = DuskType.rowName, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (time.isNotEmpty()) Text(time, style = DuskType.rowTime, color = c.inkTertiary)
            }
            Text(line, style = DuskType.rowPreview, color = c.inkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** Reorder folders: a hint, Done, and each folder as one block you hold and drag. Order syncs to the desktop sidebar. */
@Composable
private fun ReorderList(layout: HomeLayout, list: androidx.compose.foundation.lazy.LazyListState, padding: PaddingValues, onDone: () -> Unit, onDrop: (List<String>) -> Unit) {
    val c = DuskTheme.colors
    val drag = rememberFolderDragState(list, onDrop)
    val byName = remember(layout) { layout.folders.associateBy { it.name } }
    LaunchedEffect(layout) { drag.reset(layout.folders.map { it.name }) }
    val base = LocalViewConfiguration.current
    val config = remember(base) { object : ViewConfiguration by base { override val longPressTimeoutMillis = DuskMotion.FOLDER_HOLD_MS } }
    CompositionLocalProvider(LocalViewConfiguration provides config) {
        LazyColumn(Modifier.fillMaxSize(), state = list, contentPadding = padding) {
            item(key = "reorder:bar") {
                Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 12.dp, top = 4.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Hold a folder, then drag it.", Modifier.weight(1f), style = DuskType.rowPreview, color = c.inkSecondary)
                    val interaction = remember { MutableInteractionSource() }
                    Box(
                        Modifier.heightIn(min = 36.dp).clip(CircleShape).background(c.ink).pressScale(interaction)
                            .combinedClickable(interaction, ripple(color = c.app), role = Role.Button, onClick = onDone).padding(horizontal = 16.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text("Done", style = DuskType.pill.copy(fontSize = DuskType.rowPreview.fontSize), color = c.app) }
                }
            }
            items(drag.order.toList(), key = { reorderKey(it) }) { name ->
                val folder = byName[name] ?: return@items
                val held = drag.dragging == name
                val moving = held || drag.settling == name
                val lift by animateFloatAsState(if (held) DuskMotion.FOLDER_LIFT else 1f, DuskMotion.lift(), label = "lift")
                Box(
                    Modifier
                        .then(if (moving) Modifier.zIndex(1f).graphicsLayer { translationY = drag.offset.value; scaleX = lift; scaleY = lift } else Modifier.animateItem(placementSpec = tween(DuskMotion.FOLDER_SLIDE_MS, easing = DuskMotion.easeOut)))
                        .padding(horizontal = 12.dp, vertical = 4.dp)
                        .then(if (held) Modifier.liftShadow(DuskShapes.lifted) else Modifier)
                        .clip(DuskShapes.lifted).background(if (held) c.menu else c.card)
                        .folderDragHandle(drag, name)
                        .semantics { contentDescription = "${folder.name}, ${folder.entries.size} chats. Hold, then drag to reorder." },
                ) {
                    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(start = 20.dp, end = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(folder.name, style = DuskType.rowName, color = c.ink, maxLines = 1)
                            Text("${folder.entries.size} ${if (folder.entries.size == 1) "chat" else "chats"}", style = DuskType.detail, color = c.inkSecondary)
                        }
                        Icon(painterResource(R.drawable.home_drag_indicator), null, Modifier.size(22.dp), tint = c.inkTertiary)
                    }
                }
            }
        }
    }
}

/**
 * "Open on desktop": the share sheet with the link the desktop app opens (duskbot://thread/...), so the person can send
 * it to their computer however they like. There is no place call for it.
 */
private fun shareToDesktop(context: Context, entry: HomeEntry) {
    val link = HomeReorder.desktopLink(entry.threadId, (entry as? HomeEntry.Bot)?.id)
    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, link).putExtra(Intent.EXTRA_TITLE, entry.name)
    context.startActivity(Intent.createChooser(send, null))
}
