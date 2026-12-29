package bot.dusk.mobile.ui

import androidx.compose.animation.ContentTransform
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.adaptive.ExperimentalMaterial3AdaptiveApi
import androidx.compose.material3.adaptive.navigation.BackNavigationBehavior
import androidx.compose.material3.adaptive.navigation3.ListDetailSceneStrategy
import androidx.compose.material3.adaptive.navigation3.rememberListDetailSceneStrategy
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntOffset
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.navigation3.rememberViewModelStoreNavEntryDecorator
import androidx.navigation3.runtime.NavBackStack
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.runtime.rememberSaveableStateHolderNavEntryDecorator
import androidx.navigation3.ui.NavDisplay
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.mobile.ui.chat.ChatScreen
import bot.dusk.mobile.ui.glass.ProvideDuskGlass
import bot.dusk.mobile.ui.home.ChatPlaceholder
import bot.dusk.mobile.ui.home.HomeScreen
import bot.dusk.mobile.ui.rooms.ProvideRoomBots
import bot.dusk.mobile.ui.rooms.RoomScreen
import bot.dusk.mobile.ui.rooms.isRoom
import bot.dusk.mobile.ui.onboarding.OnboardingScreen
import bot.dusk.mobile.ui.onboarding.PendingLink
import bot.dusk.mobile.ui.onboarding.Step
import bot.dusk.mobile.ui.settings.SettingsScreen
import bot.dusk.mobile.ui.shell.LocalSharedTransitionScope
import bot.dusk.mobile.ui.shell.LocalTwoPane
import bot.dusk.mobile.ui.shell.chatZoomTarget
import bot.dusk.mobile.ui.shell.MarkSettled
import bot.dusk.mobile.ui.shell.PerfMark
import bot.dusk.mobile.ui.shell.markFirstDraw
import bot.dusk.mobile.ui.shell.rememberPaneDirective
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.voice.VoiceScreen
import bot.dusk.mobile.system.ComposeHandoffEffect
import bot.dusk.mobile.system.Destination
import bot.dusk.mobile.system.Launch
import bot.dusk.mobile.system.LaunchAskSheet
import bot.dusk.mobile.system.Launches
import bot.dusk.mobile.system.askedBotName
import bot.dusk.mobile.system.confirmed
import bot.dusk.mobile.system.needsAsking
import bot.dusk.mobile.system.resolve
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable

@Serializable data object Onboarding : NavKey
@Serializable data object Home : NavKey
/** A chat of a bot, or of a room when [room] ([botId] is then the room's id). */
@Serializable data class Chat(val botId: String, val threadId: String, val room: Boolean = false) : NavKey
@Serializable data object Settings : NavKey
@Serializable data class Voice(val botId: String, val threadId: String) : NavKey
@Serializable data object Relink : NavKey
/** A pairing or sign-in link opened from outside while a place is linked: first run's question as its own page. */
@Serializable data object LinkAsk : NavKey

// pushes slide in on the nav spring and the page underneath drifts 30%
private val push: ContentTransform =
    slideInHorizontally(DuskMotion.nav(IntOffset(1, 1))) { it } togetherWith
        slideOutHorizontally(DuskMotion.nav(IntOffset(1, 1))) { -it * 3 / 10 }
private val pop: ContentTransform =
    (slideInHorizontally(DuskMotion.nav(IntOffset(1, 1))) { -it * 3 / 10 } togetherWith
        slideOutHorizontally(DuskMotion.nav(IntOffset(1, 1))) { it }).apply { targetContentZIndex = -1f }

// a chat grows out of its home swatch (chatZoomSource / chatZoomTarget) while home recedes a little under it; the
// page leaving is held fully drawn (a scale to 1) so the swatch always has something to grow over or shrink into
private val zoomIn: ContentTransform =
    EnterTransition.None togetherWith scaleOut(DuskMotion.nav(), targetScale = 0.96f)
private val zoomOut: ContentTransform =
    (scaleIn(DuskMotion.nav(), initialScale = 0.96f) togetherWith scaleOut(DuskMotion.nav(), targetScale = 1f))
        .apply { targetContentZIndex = -1f }
// the back gesture's live preview: the page under the finger shrinks a little toward the far edge while the one below
// slides back into place. Linear, so the pages move with the finger: a seeked spring covers most of its distance in
// the first third of the swipe and the preview would be gone before the thumb is halfway
private val scrub = tween<IntOffset>(DuskMotion.slow, easing = LinearEasing)
private val predictivePop: ContentTransform =
    (slideInHorizontally(scrub) { -it * 3 / 10 } togetherWith
        (slideOutHorizontally(scrub) { it } + scaleOut(tween(DuskMotion.slow, easing = LinearEasing), targetScale = 0.9f)))
        .apply { targetContentZIndex = -1f }
private val fade: ContentTransform = fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))

/** Goes back one page; the root page is never popped, so a fast double Back can't empty the stack. */
private fun NavBackStack<NavKey>.pop() { if (size > 1) removeAt(lastIndex) }

/** Takes [key] off the stack when it is still there and is not the root. */
private fun NavBackStack<NavKey>.close(key: NavKey) { if (size > 1 && lastIndexOf(key) > 0) removeAt(lastIndexOf(key)) }

/** Opens [key] as the chat: pushed on a phone, swapped into the detail pane when home and a chat share the window. */
private fun NavBackStack<NavKey>.openChat(key: Chat) {
    if ((lastOrNull() as? Chat)?.let { it.botId == key.botId && it.threadId == key.threadId } == true) return
    if (lastOrNull() is Chat) removeAt(lastIndex)
    add(key)
}

@OptIn(ExperimentalMaterial3AdaptiveApi::class)
@Composable
fun DuskApp(dusk: Dusk) {
    val started by dusk.started.collectAsStateWithLifecycle()
    // until the saved places are read NoPlace means "not read yet": wait (under the splash) rather than show Welcome
    // and throw away the screens a restored activity brought back
    if (!started) { Box(Modifier.fillMaxSize().background(DuskTheme.colors.app)); return }
    val place by dusk.state.collectAsStateWithLifecycle()
    val backStack = rememberNavBackStack(if (place is PlaceState.NoPlace) Onboarding else Home)

    // a place appearing (paired, debug extras) or disappearing swaps the root
    LaunchedEffect(place is PlaceState.NoPlace) {
        val root: NavKey = if (place is PlaceState.NoPlace) Onboarding else Home
        if (backStack.firstOrNull() != root) { backStack.clear(); backStack.add(root) }
    }

    // a chat, call or share asked for from outside the app (widget, tile, shortcut, share sheet, notification)
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val launch by Launches.pending.collectAsStateWithLifecycle()
    var confirming by remember { mutableStateOf<Pair<Launch, String>?>(null) }
    fun go(to: Destination) {
        if (backStack.firstOrNull() != Home) return
        while (backStack.size > 1) backStack.removeAt(backStack.lastIndex)
        when (to) {
            is Destination.Chat -> backStack.openChat(Chat(to.botId, to.threadId, to.room))
            is Destination.Call -> { backStack.openChat(Chat(to.botId, to.threadId)); backStack.add(Voice(to.botId, to.threadId)) }
        }
    }
    LaunchedEffect(launch) {
        val asked = launch ?: return@LaunchedEffect
        // a call or a new chat asked for by another app or a web page waits for a yes before anything starts
        if (asked.needsAsking) {
            Launches.take(asked)
            if (backStack.firstOrNull() == Home) confirming = asked to askedBotName(dusk, asked)
            return@LaunchedEffect
        }
        val to = asked.resolve(dusk, context)
        Launches.take(asked)
        if (to != null) go(to)
    }
    confirming?.let { (asked, name) ->
        LaunchAskSheet(asked, name) { yes ->
            confirming = null
            if (yes) scope.launch { asked.confirmed().resolve(dusk, context)?.let(::go) }
        }
    }

    // a pairing or sign-in link from outside while a place is linked opens first run's question over Home; on first
    // run itself, and on the relink page, that flow asks on its own
    val askLink by PendingLink.link.collectAsStateWithLifecycle()
    val askSignIn by PendingLink.signIn.collectAsStateWithLifecycle()
    LaunchedEffect(askLink, askSignIn, backStack.firstOrNull()) {
        if (askLink == null && askSignIn == null) return@LaunchedEffect
        if (backStack.firstOrNull() != Home || Relink in backStack || LinkAsk in backStack) return@LaunchedEffect
        backStack.add(LinkAsk)
    }

    val directive = rememberPaneDirective()
    val twoPane = directive.maxHorizontalPartitions > 1
    // Back closes the open chat beside the list too, rather than leaving the app from it
    val listDetail = rememberListDetailSceneStrategy<NavKey>(backNavigationBehavior = BackNavigationBehavior.PopLatest, directive = directive)
    val selected = (backStack.lastOrNull() as? Chat)?.botId

    ProvideDuskGlass {
        SharedTransitionLayout(Modifier.fillMaxSize().background(DuskTheme.colors.app)) {
            CompositionLocalProvider(LocalSharedTransitionScope provides if (twoPane) null else this, LocalTwoPane provides twoPane) {
                NavDisplay(
                    backStack = backStack,
                    onBack = { PerfMark.mark("back"); backStack.pop() },
                    entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator(), rememberViewModelStoreNavEntryDecorator()),
                    sceneStrategies = listOf(listDetail),
                    sharedTransitionScope = this@SharedTransitionLayout,
                    transitionSpec = { push },
                    popTransitionSpec = { pop },
                    predictivePopTransitionSpec = { predictivePop },
                    entryProvider = entryProvider {
                        entry<Onboarding>(metadata = NavDisplay.transitionSpec { fade }) { OnboardingScreen(dusk) }
                        entry<Home>(metadata = ListDetailSceneStrategy.listPane(detailPlaceholder = { ChatPlaceholder() })) {
                            ProvideRoomBots(dusk) {
                                HomeScreen(
                                    dusk = dusk,
                                    selectedBotId = if (twoPane) selected else null,
                                    onOpenChat = { botId, threadId -> backStack.openChat(Chat(botId, threadId, dusk.isRoom(botId))) },
                                    onOpenSettings = { PerfMark.mark("settings"); backStack.add(Settings) },
                                    onRelink = { backStack.add(Relink) },
                                )
                            }
                            MarkSettled("home")
                        }
                        entry<Chat>(
                            metadata = ListDetailSceneStrategy.detailPane() +
                                NavDisplay.transitionSpec { zoomIn } +
                                NavDisplay.popTransitionSpec { zoomOut } +
                                NavDisplay.predictivePopTransitionSpec { predictivePop },
                        ) { key ->
                            // the key says so when the room was known at the tap; after a restart the live home list does,
                            // and once a room the page stays one
                            val listed by remember(key.botId) { dusk.home.map { h -> h.groups.any { it.id == key.botId } }.distinctUntilChanged() }
                                .collectAsStateWithLifecycle(initialValue = key.room || dusk.isRoom(key.botId))
                            var wasRoom by rememberSaveable(key.botId) { mutableStateOf(key.room) }
                            LaunchedEffect(listed) { if (listed) wasRoom = true }
                            Box(Modifier.fillMaxSize().chatZoomTarget(key.botId).background(DuskTheme.colors.app)) {
                                if (key.room || wasRoom || listed) {
                                    RoomScreen(dusk, key.botId, key.threadId, onBack = { PerfMark.mark("back"); backStack.close(key) })
                                } else {
                                    ChatScreen(dusk, key.botId, key.threadId, onBack = { PerfMark.mark("back"); backStack.close(key) }, onVoice = { backStack.add(Voice(key.botId, key.threadId)) }, onOpenChat = { b, t -> backStack.openChat(Chat(b, t)) })
                                    ComposeHandoffEffect(dusk, key.botId, key.threadId)
                                }
                            }
                            MarkSettled("chat")
                        }
                        entry<Relink>(metadata = NavDisplay.transitionSpec { fade } + NavDisplay.popTransitionSpec { fade }) {
                            OnboardingScreen(dusk, onLinked = { backStack.close(Relink) })
                        }
                        entry<LinkAsk>(metadata = NavDisplay.transitionSpec { fade } + NavDisplay.popTransitionSpec { fade }) {
                            val start = remember {
                                PendingLink.link.value?.let { Step.Confirm(it) }
                                    ?: PendingLink.signIn.value?.let { Step.SignInFor(it.email) }
                                    ?: Step.Welcome
                            }
                            OnboardingScreen(dusk, start = start, onLinked = { backStack.close(LinkAsk) }, onClose = { PendingLink.take(); PendingLink.takeSignIn(); backStack.close(LinkAsk) })
                        }
                        entry<Settings> {
                            Box(Modifier.fillMaxSize().markFirstDraw("settings-content")) {
                                SettingsScreen(dusk, onBack = { backStack.close(Settings) }, onAddPlace = { backStack.add(Relink) }, onOpenChat = { owner, thread -> backStack.close(Settings); backStack.openChat(Chat(owner, thread, dusk.isRoom(owner))) })
                            }
                            MarkSettled("settings")
                        }
                        entry<Voice> { key ->
                            VoiceScreen(key.botId, key.threadId, onBack = { backStack.close(key) }, onHangUp = { backStack.close(key) })
                        }
                    },
                )
            }
        }
    }
}
