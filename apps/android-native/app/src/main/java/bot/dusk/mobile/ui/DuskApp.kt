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
import androidx.compose.material3.adaptive.navigation3.ListDetailSceneStrategy
import androidx.compose.material3.adaptive.navigation3.rememberListDetailSceneStrategy
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import bot.dusk.mobile.ui.onboarding.OnboardingScreen
import bot.dusk.mobile.ui.settings.SettingsScreen
import bot.dusk.mobile.ui.shell.LocalSharedTransitionScope
import bot.dusk.mobile.ui.shell.LocalTwoPane
import bot.dusk.mobile.ui.shell.chatZoomTarget
import bot.dusk.mobile.ui.shell.rememberPaneDirective
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.voice.VoiceScreen
import bot.dusk.mobile.system.ComposeHandoffEffect
import bot.dusk.mobile.system.Destination
import bot.dusk.mobile.system.Launches
import bot.dusk.mobile.system.call.OngoingCallEffect
import bot.dusk.mobile.system.resolve
import kotlinx.serialization.Serializable

@Serializable data object Onboarding : NavKey
@Serializable data object Home : NavKey
@Serializable data class Chat(val botId: String, val threadId: String) : NavKey
@Serializable data object Settings : NavKey
@Serializable data class Voice(val botId: String, val threadId: String) : NavKey
@Serializable data object Relink : NavKey

// pushes slide in on the system spring and the page underneath drifts 30%
private val push: ContentTransform =
    slideInHorizontally(DuskMotion.system(IntOffset(1, 1))) { it } togetherWith
        slideOutHorizontally(DuskMotion.system(IntOffset(1, 1))) { -it * 3 / 10 }
private val pop: ContentTransform =
    (slideInHorizontally(DuskMotion.system(IntOffset(1, 1))) { -it * 3 / 10 } togetherWith
        slideOutHorizontally(DuskMotion.system(IntOffset(1, 1))) { it }).apply { targetContentZIndex = -1f }

// a chat grows out of its home swatch (chatZoomSource / chatZoomTarget) while home recedes a little under it; the
// page leaving is held fully drawn (a scale to 1) so the swatch always has something to grow over or shrink into
private val zoomIn: ContentTransform =
    EnterTransition.None togetherWith scaleOut(tween(DuskMotion.slow, easing = DuskMotion.easeOutB), targetScale = 0.96f)
private val zoomOut: ContentTransform =
    (scaleIn(tween(DuskMotion.slow, easing = DuskMotion.easeOutB), initialScale = 0.96f) togetherWith scaleOut(tween(DuskMotion.slow), targetScale = 1f))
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

/** Opens [key] as the chat: pushed on a phone, swapped into the detail pane when home and a chat share the window. */
private fun NavBackStack<NavKey>.openChat(key: Chat) {
    if (lastOrNull() == key) return
    if (lastOrNull() is Chat) removeAt(lastIndex)
    add(key)
}

@OptIn(ExperimentalMaterial3AdaptiveApi::class)
@Composable
fun DuskApp(dusk: Dusk) {
    val place by dusk.state.collectAsStateWithLifecycle()
    val backStack = rememberNavBackStack(if (place is PlaceState.NoPlace) Onboarding else Home)

    // a place appearing (paired, debug extras) or disappearing swaps the root
    LaunchedEffect(place is PlaceState.NoPlace) {
        val root: NavKey = if (place is PlaceState.NoPlace) Onboarding else Home
        if (backStack.firstOrNull() != root) { backStack.clear(); backStack.add(root) }
    }

    // a chat, call or share asked for from outside the app (widget, tile, shortcut, share sheet, notification)
    val context = LocalContext.current
    val launch by Launches.pending.collectAsStateWithLifecycle()
    LaunchedEffect(launch) {
        val asked = launch ?: return@LaunchedEffect
        val to = asked.resolve(dusk, context)
        Launches.take(asked)
        if (to == null || backStack.firstOrNull() != Home) return@LaunchedEffect
        while (backStack.size > 1) backStack.removeAt(backStack.lastIndex)
        when (to) {
            is Destination.Chat -> backStack.openChat(Chat(to.botId, to.threadId))
            is Destination.Call -> { backStack.openChat(Chat(to.botId, to.threadId)); backStack.add(Voice(to.botId, to.threadId)) }
        }
    }

    val directive = rememberPaneDirective()
    val twoPane = directive.maxHorizontalPartitions > 1
    val listDetail = rememberListDetailSceneStrategy<NavKey>(directive = directive)
    val selected = (backStack.lastOrNull() as? Chat)?.botId

    ProvideDuskGlass {
        SharedTransitionLayout(Modifier.fillMaxSize().background(DuskTheme.colors.app)) {
            CompositionLocalProvider(LocalSharedTransitionScope provides if (twoPane) null else this, LocalTwoPane provides twoPane) {
                NavDisplay(
                    backStack = backStack,
                    onBack = { backStack.removeLastOrNull() },
                    entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator(), rememberViewModelStoreNavEntryDecorator()),
                    sceneStrategies = listOf(listDetail),
                    sharedTransitionScope = this@SharedTransitionLayout,
                    transitionSpec = { push },
                    popTransitionSpec = { pop },
                    predictivePopTransitionSpec = { predictivePop },
                    entryProvider = entryProvider {
                        entry<Onboarding>(metadata = NavDisplay.transitionSpec { fade }) { OnboardingScreen(dusk) }
                        entry<Home>(metadata = ListDetailSceneStrategy.listPane(detailPlaceholder = { ChatPlaceholder() })) {
                            HomeScreen(
                                dusk = dusk,
                                selectedBotId = if (twoPane) selected else null,
                                onOpenChat = { botId, threadId -> backStack.openChat(Chat(botId, threadId)) },
                                onOpenSettings = { backStack.add(Settings) },
                                onRelink = { backStack.add(Relink) },
                            )
                        }
                        entry<Chat>(
                            metadata = ListDetailSceneStrategy.detailPane() +
                                NavDisplay.transitionSpec { zoomIn } +
                                NavDisplay.popTransitionSpec { zoomOut } +
                                NavDisplay.predictivePopTransitionSpec { predictivePop },
                        ) { key ->
                            Box(Modifier.fillMaxSize().chatZoomTarget(key.botId).background(DuskTheme.colors.app)) {
                                ChatScreen(dusk, key.botId, key.threadId, onBack = { backStack.removeLastOrNull() }, onVoice = { backStack.add(Voice(key.botId, key.threadId)) }, onOpenChat = { b, t -> backStack.openChat(Chat(b, t)) })
                                ComposeHandoffEffect(dusk, key.botId, key.threadId)
                            }
                        }
                        entry<Relink>(metadata = NavDisplay.transitionSpec { fade } + NavDisplay.popTransitionSpec { fade }) {
                            OnboardingScreen(dusk, onLinked = { backStack.remove(Relink) })
                        }
                        entry<Settings> { SettingsScreen(dusk, onBack = { backStack.removeLastOrNull() }, onAddPlace = { backStack.add(Relink) }) }
                        entry<Voice> { key ->
                            VoiceScreen(key.botId, key.threadId, onBack = { backStack.removeLastOrNull() })
                            OngoingCallEffect(key.botId, onHangUp = { backStack.remove(key) })
                        }
                    },
                )
            }
        }
    }
}
