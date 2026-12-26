@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class, androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.profile

import androidx.compose.animation.core.VisibilityThreshold
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import bot.dusk.core.Dusk
import bot.dusk.core.data.ModelsState
import bot.dusk.core.model.WireBot
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.chat.Mascot
import bot.dusk.mobile.ui.chat.MascotMood
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.onboarding.parts.RoundIconButton
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.settings.SettingsAlert
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.botFill
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/** Pages pushed over the profile, inside its sheet. */
internal sealed interface ProfileKey {
    data object Root : ProfileKey
    data object Thinking : ProfileKey
    data object Voice : ProfileKey
    data object Speed : ProfileKey
    data object Language : ProfileKey
    data object Identity : ProfileKey
    data object Instructions : ProfileKey
    data object Memory : ProfileKey
    data object Skills : ProfileKey
    data object Sessions : ProfileKey
    data object Folder : ProfileKey
    data object Backups : ProfileKey
    data object Limit : ProfileKey
    data class Routine(val id: String) : ProfileKey
    data class SkillPage(val name: String) : ProfileKey
}

internal enum class ProfileTab(val label: String) { Details("Details"), Computer("Computer"), Advanced("Advanced") }

/**
 * A bot's profile, full height over its chat: who it is, then Details, Computer and Advanced, with each setting's page
 * pushed inside the sheet. [onOpenChat] opens another of its conversations; [onOpenComputer] its screen.
 */
@Composable
fun BotProfileSheet(
    dusk: Dusk,
    botId: String,
    threadId: String,
    onDismiss: () -> Unit,
    onOpenChat: ((botId: String, threadId: String) -> Unit)?,
    onCopyChat: (() -> Unit)?,
    onShareChat: (() -> Unit)?,
    onOpenComputer: (() -> Unit)?,
    startTab: Int = 0,
    startPage: ProfileKeyName? = null,
) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val model = remember(botId, threadId) { ProfileModel(dusk, botId, threadId, scope, context) }
    val botFlow = remember(dusk, botId) { dusk.fromSession<WireBot?>(null) { s -> s.home.state.map { h -> h.bots.firstOrNull { it.id == botId } } } }
    val modelsFlow = remember(dusk) { dusk.fromSession(ModelsState()) { it.models.state } }
    val bot by botFlow.collectAsStateWithLifecycle(null)
    val models by modelsFlow.collectAsStateWithLifecycle(ModelsState())
    LaunchedEffect(Unit) { runCatching { dusk.session?.models?.refresh() } }

    val close: () -> Unit = { scope.launch { sheet.hide() }.invokeOnCompletion { onDismiss() } }
    val openChat: ((String) -> Unit)? = onOpenChat?.let { go -> { t: String -> close(); if (t != threadId) go(botId, t) } }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        modifier = Modifier.windowInsetsPadding(WindowInsets.statusBars).padding(top = 10.dp),
        sheetState = sheet,
        shape = DuskShapes.sheet,
        containerColor = c.sheetPage,
        contentColor = c.ink,
        tonalElevation = 0.dp,
        scrimColor = c.scrim.copy(alpha = 0.42f),
        dragHandle = null,
        contentWindowInsets = { WindowInsets(0) },
    ) {
        Box(Modifier.fillMaxSize()) {
            val b = bot
            if (b == null) {
                Box(Modifier.fillMaxSize())
            } else {
                ProfileNav(
                    model = model, bot = b, models = models, startTab = startTab, startPage = startPage,
                    onClose = close, onOpenChat = openChat,
                    onCopyChat = onCopyChat?.let { f -> { close(); f() } },
                    onShareChat = onShareChat?.let { f -> { close(); f() } },
                    onOpenComputer = onOpenComputer?.let { f -> { close(); f() } },
                    afterDeleteAll = {
                        val now = dusk.session?.home?.state?.value?.bots?.firstOrNull { it.id == botId }?.threadId
                        close()
                        if (now != null && now != threadId) onOpenChat?.invoke(botId, now)
                    },
                )
            }
            NotePill(model, Modifier.align(Alignment.TopCenter).padding(top = 64.dp))
        }
    }
}

/** A page to open the profile on, for the screen lab. */
enum class ProfileKeyName { Thinking, Voice, Speed, Language, Identity, Instructions, Memory, Skills, Sessions, Folder, Backups, Limit, Routine, Skill, Avatar, Share }

@Composable
private fun ProfileNav(
    model: ProfileModel,
    bot: WireBot,
    models: ModelsState,
    startTab: Int,
    startPage: ProfileKeyName?,
    onClose: () -> Unit,
    onOpenChat: ((String) -> Unit)?,
    onCopyChat: (() -> Unit)?,
    onShareChat: (() -> Unit)?,
    onOpenComputer: (() -> Unit)?,
    afterDeleteAll: () -> Unit,
) {
    val reduce = rememberReduceMotion()
    // entries keep their content lambda, so they read the bot and models through state
    val liveBot by rememberUpdatedState(bot)
    val liveModels by rememberUpdatedState(models)
    val stack = remember { mutableStateListOf<ProfileKey>(ProfileKey.Root) }
    val pager = rememberPagerState(initialPage = startTab) { ProfileTab.entries.size }
    var avatarOpen by remember { mutableStateOf(startPage == ProfileKeyName.Avatar) }
    var shareOpen by remember { mutableStateOf(startPage == ProfileKeyName.Share) }
    val pop: () -> Unit = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
    val push: (ProfileKey) -> Unit = { stack.add(it) }
    LaunchedEffect(startPage) {
        when (startPage) {
            null, ProfileKeyName.Avatar, ProfileKeyName.Share -> Unit
            ProfileKeyName.Routine -> {
                model.loadRoutines(keep = false)
                while (model.routines !is Load.Ready && model.routines !is Load.Failed) delay(50)
                model.routines.ready?.firstOrNull()?.let { push(ProfileKey.Routine(it.id)) }
            }
            ProfileKeyName.Skill -> {
                model.loadSkills(keep = false)
                while (model.skills !is Load.Ready && model.skills !is Load.Failed) delay(50)
                model.skills.ready?.firstOrNull()?.let { push(ProfileKey.SkillPage(it.name)) }
            }
            else -> push(
                when (startPage) {
                    ProfileKeyName.Thinking -> ProfileKey.Thinking
                    ProfileKeyName.Voice -> ProfileKey.Voice
                    ProfileKeyName.Speed -> ProfileKey.Speed
                    ProfileKeyName.Language -> ProfileKey.Language
                    ProfileKeyName.Identity -> ProfileKey.Identity
                    ProfileKeyName.Instructions -> ProfileKey.Instructions
                    ProfileKeyName.Memory -> ProfileKey.Memory
                    ProfileKeyName.Skills -> ProfileKey.Skills
                    ProfileKeyName.Sessions -> ProfileKey.Sessions
                    ProfileKeyName.Folder -> ProfileKey.Folder
                    ProfileKeyName.Backups -> ProfileKey.Backups
                    else -> ProfileKey.Limit
                },
            )
        }
    }

    val move = DuskMotion.system(IntOffset.VisibilityThreshold)
    val fade = fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))
    val forward = if (reduce) fade else slideInHorizontally(move) { it } togetherWith slideOutHorizontally(move) { -it * 3 / 10 }
    val back = (if (reduce) fade else slideInHorizontally(move) { -it * 3 / 10 } togetherWith slideOutHorizontally(move) { it })
        .apply { targetContentZIndex = -1f }

    NavDisplay(
        backStack = stack,
        modifier = Modifier.fillMaxSize(),
        onBack = pop,
        transitionSpec = { forward },
        popTransitionSpec = { back },
        predictivePopTransitionSpec = { back },
        entryProvider = { key ->
            NavEntry(key) {
                when (key) {
                    ProfileKey.Root -> ProfileRoot(
                        model, liveBot, liveModels, pager,
                        onAvatar = { avatarOpen = true },
                        shareOpen = shareOpen, onShare = { shareOpen = it },
                        onClose = onClose, push = push, onOpenChat = onOpenChat,
                        onCopyChat = onCopyChat, onShareChat = onShareChat, onOpenComputer = onOpenComputer,
                        afterDeleteAll = afterDeleteAll,
                    )
                    else -> ProfileSubPage(key, model, liveBot, liveModels, pop, push)
                }
            }
        },
    )
    if (avatarOpen) AvatarSheet(bot, onPick = { model.patchBot(it, "Couldn't change the look. Try again.") }, onDismiss = { avatarOpen = false })
}

@Composable
private fun ProfileRoot(
    model: ProfileModel,
    bot: WireBot,
    models: ModelsState,
    pager: PagerState,
    onAvatar: () -> Unit,
    shareOpen: Boolean,
    onShare: (Boolean) -> Unit,
    onClose: () -> Unit,
    push: (ProfileKey) -> Unit,
    onOpenChat: ((String) -> Unit)?,
    onCopyChat: (() -> Unit)?,
    onShareChat: (() -> Unit)?,
    onOpenComputer: (() -> Unit)?,
    afterDeleteAll: () -> Unit,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val reduce = rememberReduceMotion()
    var duplicating by remember { mutableStateOf(false) }
    val duplicate: () -> Unit = {
        if (!duplicating) {
            duplicating = true
            haptics.play(Haptic.Light)
            scope.launch { model.duplicate(bot); duplicating = false }
        }
    }
    Column(Modifier.fillMaxSize().background(c.sheetPage)) {
        Box(Modifier.fillMaxWidth().padding(top = 8.dp), contentAlignment = Alignment.Center) {
            Box(Modifier.size(36.dp, 5.dp).background(c.ink.copy(alpha = 0.14f), DuskShapes.capsule))
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)) {
            Box {
                RoundIconButton(R.drawable.chat_share, "Share and more", { haptics.play(Haptic.Light); onShare(true) }, fill = c.menu)
                DropdownMenu(expanded = shareOpen, onDismissRequest = { onShare(false) }, containerColor = c.menu, shape = DuskShapes.groupedCard) {
                    ShareItem("Duplicate bot", R.drawable.home_edit_square) { onShare(false); duplicate() }
                    if (onCopyChat != null) ShareItem("Copy chat", R.drawable.chat_copy) { onShare(false); onCopyChat() }
                    if (onShareChat != null) ShareItem("Share chat", R.drawable.chat_share) { onShare(false); onShareChat() }
                }
            }
            RoundIconButton(R.drawable.onb_ic_close, "Close", onClose, fill = c.menu)
        }
        Hero(bot, onAvatar = { haptics.play(Haptic.Light); onAvatar() }, onName = { haptics.play(Haptic.Light); push(ProfileKey.Identity) })
        Spacer(Modifier.height(20.dp))
        Tabs(pager) { i -> haptics.play(Haptic.Selection); scope.launch { if (reduce) pager.scrollToPage(i) else pager.animateScrollToPage(i, animationSpec = DuskMotion.system()) } }
        Spacer(Modifier.height(8.dp))
        HorizontalPager(pager, Modifier.fillMaxWidth().weight(1f), beyondViewportPageCount = 1, verticalAlignment = Alignment.Top) { page ->
            when (ProfileTab.entries[page]) {
                ProfileTab.Details -> DetailsTab(model, bot, models, push, onOpenChat)
                ProfileTab.Computer -> ComputerTab(bot, onOpenComputer)
                ProfileTab.Advanced -> AdvancedTab(model, bot, push, duplicate, duplicating, afterDeleteAll)
            }
        }
    }
}

@Composable
private fun ShareItem(text: String, icon: Int, onClick: () -> Unit) {
    val c = DuskTheme.colors
    DropdownMenuItem(
        text = { Text(text, style = DuskType.rowPreview.copy(fontSize = 16.sp), color = c.ink) },
        leadingIcon = { Icon(painterResource(icon), null, Modifier.size(20.dp), tint = c.ink) },
        onClick = onClick,
        modifier = Modifier.heightIn(min = 48.dp),
    )
}

private val NameStyle = DuskType.body.copy(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight(600))

@Composable
private fun Hero(bot: WireBot, onAvatar: () -> Unit, onName: () -> Unit) {
    val c = DuskTheme.colors
    val fill = botFill(bot.color, c.dark)
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(72.dp)
                .clickable(remember { MutableInteractionSource() }, ripple(bounded = false, radius = 40.dp, color = c.ink), role = Role.Button, onClickLabel = "Edit avatar", onClick = onAvatar)
                .semantics { contentDescription = "Edit ${bot.name}'s avatar" },
            contentAlignment = Alignment.Center,
        ) {
            Mascot(bot.mascotBody, ink = fill.mascot, eye = Color.White, mood = MascotMood.Waiting, still = true, modifier = Modifier.size(64.dp))
            Box(
                Modifier.align(Alignment.BottomEnd).offset(x = 2.dp, y = 2.dp).size(32.dp)
                    .border(3.dp, c.sheetPage, CircleShape).padding(3.dp)
                    .background(if (c.dark) Color(0xFF3B3B3B) else Color(0xFF1C1C1C), CircleShape),
                contentAlignment = Alignment.Center,
            ) { Icon(painterResource(R.drawable.onb_ic_edit), null, Modifier.size(14.dp), tint = Color.White) }
        }
        Spacer(Modifier.height(12.dp))
        Text(
            bot.name,
            style = NameStyle,
            color = c.ink,
            textAlign = TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 32.dp).clip(DuskShapes.capsule)
                .clickable(role = Role.Button, onClickLabel = "Rename", onClick = onName).padding(horizontal = 8.dp, vertical = 2.dp),
        )
    }
}

/** Details, Computer, Advanced: the chosen one sits on a tonal capsule that follows the pages as they slide. */
@Composable
private fun Tabs(pager: PagerState, onSelect: (Int) -> Unit) {
    val c = DuskTheme.colors
    val bounds = remember { mutableStateMapOf<Int, Pair<Float, Float>>() }
    val pill = c.ink.copy(alpha = 0.07f)
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Row(
            Modifier.selectableGroup().drawBehind {
                val at = (pager.currentPage + pager.currentPageOffsetFraction).coerceIn(0f, ProfileTab.entries.lastIndex.toFloat())
                val i = at.toInt()
                val f = at - i
                val a = bounds[i] ?: return@drawBehind
                val b = bounds[(i + 1).coerceAtMost(ProfileTab.entries.lastIndex)] ?: a
                val x = a.first + (b.first - a.first) * f
                val w = a.second + (b.second - a.second) * f
                drawRoundRect(pill, Offset(x, 0f), Size(w, size.height), CornerRadius(size.height / 2))
            },
        ) {
            ProfileTab.entries.forEachIndexed { i, tab ->
                val chosen = pager.targetPage == i
                Box(
                    Modifier
                        .onGloballyPositioned { bounds[i] = it.positionInParent().x to it.size.width.toFloat() }
                        .heightIn(min = 44.dp)
                        .clip(DuskShapes.capsule)
                        .clickable(remember { MutableInteractionSource() }, ripple(color = c.ink), role = Role.Tab) { onSelect(i) }
                        .semantics { selected = chosen }
                        .padding(horizontal = 16.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(tab.label, style = DuskType.rowPreview.copy(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight(500)), color = if (chosen) c.ink else c.inkSecondary)
                }
            }
        }
    }
}

@Composable
internal fun NotePill(model: ProfileModel, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val note = model.note ?: return
    LaunchedEffect(note) {
        haptics.play(if (note.error) Haptic.Error else Haptic.Success)
        delay(if (note.error) 2800 else 1600)
        model.clearNote(note)
    }
    Surface(
        color = c.ink, contentColor = c.app, shape = DuskShapes.capsule,
        modifier = modifier.padding(horizontal = 24.dp).semantics { liveRegion = if (note.error) LiveRegionMode.Assertive else LiveRegionMode.Polite },
    ) {
        Text(note.text, style = DuskType.detail.copy(fontWeight = FontWeight.Medium), textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp))
    }
}

/** The confirm every destructive profile action asks first. */
@Composable
internal fun Confirm(title: String, body: String, action: String, busy: Boolean, onAction: () -> Unit, onDismiss: () -> Unit) =
    SettingsAlert(title = title, body = body, action = action, onAction = onAction, onDismiss = onDismiss, busy = busy)

/**
 * Debug lab entry: the profile of [botId] open on its own. [state] is `<tab>[:<page>]`, the tab one of details, computer,
 * advanced and the page a [ProfileKeyName] in lower case.
 */
@Composable
fun ProfileLab(dusk: Dusk, state: String, botId: String?, threadId: String?, onBack: () -> Unit) {
    val tab = ProfileTab.entries.indexOfFirst { it.name.equals(state.substringBefore(':'), true) }.coerceAtLeast(0)
    val page = ProfileKeyName.entries.firstOrNull { it.name.equals(state.substringAfter(':', ""), true) }
    val bots by remember(dusk) { dusk.fromSession(emptyList<WireBot>()) { s -> s.home.state.map { it.bots } } }.collectAsStateWithLifecycle(emptyList())
    val bot = bots.firstOrNull { it.id == botId } ?: bots.firstOrNull { it.name == botId } ?: return
    BotProfileSheet(dusk, bot.id, threadId ?: bot.threadId, onDismiss = onBack, onOpenChat = null, onCopyChat = {}, onShareChat = {}, onOpenComputer = {}, startTab = tab, startPage = page)
}
