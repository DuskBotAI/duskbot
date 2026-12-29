@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.settings

import androidx.compose.material3.LoadingIndicator
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import androidx.compose.animation.core.VisibilityThreshold
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.ui.draw.clip
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceSession
import bot.dusk.core.PlaceState
import bot.dusk.core.account.WebPage
import bot.dusk.core.data.ModelsState
import bot.dusk.core.data.SettingsState
import bot.dusk.core.model.Instance
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.DuskException
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.account.AccountGrant
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.home.isComputer
import bot.dusk.mobile.ui.home.PlaceGlyph
import bot.dusk.mobile.ui.home.PlaceKind
import bot.dusk.mobile.ui.home.PlaceLamp
import bot.dusk.mobile.ui.home.PlaceView
import bot.dusk.mobile.ui.home.PlaceWake
import bot.dusk.mobile.ui.home.rememberPlaceBoard
import bot.dusk.mobile.ui.home.statusWord
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.ripple
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalFocusManager
import kotlinx.coroutines.delay
import bot.dusk.mobile.ui.onboarding.parts.WorkingDots
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

/** Pages pushed over the Settings list. */
enum class SettingsPane { TextSize, Model, Sharing, SignIn, Inbox, Plan, Avatar, Routines, Connectors, Vault, Advanced, Updates, WhatsNew, Feedback, SentFeedback, Language }

/** The two confirmations Settings asks before it acts. */
enum class SettingsAsk { SignOut, Delete }

/** Settings. [onAddPlace] opens linking another computer; without it the row is left out. */
@Composable
fun SettingsScreen(dusk: Dusk, onBack: () -> Unit, onAddPlace: (() -> Unit)? = null, onOpenChat: ((ownerId: String, threadId: String) -> Unit)? = null) =
    SettingsHost(dusk, onBack, onAddPlace = onAddPlace, onOpenChat = onOpenChat)

/**
 * Settings: the current place's status, a search field, then the grouped list, with [SettingsPane]s pushed over it on
 * the system spring. [startPane], [startAsk], [scrollTo] (a section key: identity, places, notifications, phone, ai,
 * help, account) and [query] open it part way in, for the screen lab; another screen asks for a section through
 * [SettingsJump].
 */
@Composable
internal fun SettingsHost(
    dusk: Dusk,
    onBack: () -> Unit,
    startPane: SettingsPane? = null,
    startAsk: SettingsAsk? = null,
    scrollTo: String? = null,
    onAddPlace: (() -> Unit)? = null,
    query: String? = null,
    onOpenChat: ((ownerId: String, threadId: String) -> Unit)? = null,
) {
    val context = LocalContext.current
    val jump = remember { SettingsJump.take() }
    val prefs = remember { PhonePrefs.get(context) }
    val account = remember { AccountStore.get(context) }
    val reduce = rememberReduceMotion()
    LaunchedEffect(Unit) { account.load() }

    val placeState by dusk.state.collectAsStateWithLifecycle()
    val session = when (val s = placeState) {
        is PlaceState.Ready -> s.session
        is PlaceState.Asleep -> s.session
        else -> null
    }
    val settingsFlow = remember(dusk) { dusk.fromSession(SettingsState()) { it.settings.state } }
    val modelsFlow = remember(dusk) { dusk.fromSession(ModelsState()) { it.models.state } }
    val settings by settingsFlow.collectAsStateWithLifecycle(SettingsState())
    val repoModels by modelsFlow.collectAsStateWithLifecycle(ModelsState())
    var modelsLoaded by remember(session) { mutableStateOf(false) }
    val models = repoModels
    val scope = rememberCoroutineScope()
    suspend fun loadModels(s: PlaceSession) {
        try {
            s.models.refresh()
        } catch (e: DuskException) {
            Log.w(TAG, "models: ${e.javaClass.simpleName} ${e.detail}")
        }
        modelsLoaded = true
    }
    val refreshModels: () -> Unit = { session?.let { s -> scope.launch { loadModels(s) } } }
    LaunchedEffect(session) {
        session ?: return@LaunchedEffect
        coroutineScope {
            async { try { session.settings.refresh() } catch (e: DuskException) { Log.w(TAG, "settings: ${e.javaClass.simpleName} ${e.detail}") } }
            async { loadModels(session) }
        }
    }

    val stack = remember { mutableStateListOf<Any>(SettingsRoot).apply { startPane?.let(::add) } }
    val pop: () -> Unit = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
    val listState = rememberLazyListState()
    val notify = remember(session) { NotifyState() }
    val activePlace = dusk.places.active
    // a phone linked without the owner's rights (a team member's) can't change the place's apps, vault or settings
    val ownerPhone = canChangePlace(session, activePlace)
    val move = DuskMotion.system(IntOffset.VisibilityThreshold)
    val fade = fadeIn(tween(DuskMotion.fast)) togetherWith fadeOut(tween(DuskMotion.fast))
    val push = if (reduce) fade else slideInHorizontally(move) { it } togetherWith slideOutHorizontally(move) { -it * 3 / 10 }
    val back = (if (reduce) fade else slideInHorizontally(move) { -it * 3 / 10 } togetherWith slideOutHorizontally(move) { it })
        .apply { targetContentZIndex = -1f }

    // each page is its own entry, so the system back gesture shows the list underneath while the finger is still down
    NavDisplay(
        backStack = stack,
        modifier = Modifier.fillMaxSize(),
        onBack = pop,
        transitionSpec = { push },
        popTransitionSpec = { back },
        predictivePopTransitionSpec = { back },
        entryProvider = { key ->
            NavEntry(key) {
                when (key) {
                    SettingsPane.TextSize -> TextSizePane(prefs, pop)
                    SettingsPane.SignIn -> bot.dusk.mobile.ui.account.SignInFlow(onDone = pop, onBack = pop)
                    SettingsPane.Inbox -> InboxPane(session, onOpenChat = { owner, thread -> onOpenChat?.invoke(owner, thread) }, onBack = pop)
                    SettingsPane.Model -> ModelPane(models, modelsLoaded, refreshModels, pop)
                    SettingsPane.Plan -> PlanPane(session, account, pop, showUsage = ownerPhone)
                    SettingsPane.Avatar -> AvatarPane(session, account, pop)
                    is RenamePlaceKey -> RenamePlacePane(dusk, account, key.placeId, pop)
                    SettingsPane.Routines -> RoutinesPane(session, onBack = pop, onOpenChat = { owner, thread -> onOpenChat?.invoke(owner, thread) })
                    SettingsPane.Connectors -> ConnectorsPane(session, onBack = pop)
                    SettingsPane.Vault -> VaultPane(session, onBack = pop)
                    SettingsPane.Advanced -> AdvancedPane(session, onBack = pop)
                    SettingsPane.Updates -> UpdatesPane(session, pop, canApply = ownerPhone)
                    SettingsPane.WhatsNew -> WhatsNewPane(session, pop)
                    SettingsPane.Feedback -> FeedbackPane(session, pop)
                    SettingsPane.SentFeedback -> SentFeedbackPane(pop)
                    SettingsPane.Language -> LanguagePane(session, pop)
                    SettingsPane.Sharing -> SharingPane(
                        prefs,
                        computer = readableWorkspace(activePlace?.label),
                        providers = models.instances.filter { it.available }.map { it.name }.distinct(),
                        onOpenPrivacy = { openLink(context, PRIVACY) },
                        onBack = pop,
                    )
                    else -> SettingsList(
                        dusk = dusk,
                        session = session,
                        placeState = placeState,
                        settings = settings,
                        models = models,
                        modelsLoaded = modelsLoaded,
                        prefs = prefs,
                        account = account,
                        listState = listState,
                        notify = notify,
                        startAsk = startAsk,
                        scrollTo = jump ?: scrollTo,
                        startQuery = query,
                        onAddPlace = onAddPlace,
                        push = { stack.add(it) },
                        onBack = onBack,
                    )
                }
            }
        },
    )
}

private data object SettingsRoot

/** Whether this phone holds the owner's rights on the place shown (its record's settingsWrite); a place not yet known counts as yes. */
private fun canChangePlace(session: PlaceSession?, active: PlaceRecord?): Boolean =
    (session?.record ?: active)?.capabilities?.settingsWrite != false

@Composable
private fun SettingsList(
    dusk: Dusk,
    session: PlaceSession?,
    placeState: PlaceState,
    settings: SettingsState,
    models: ModelsState,
    modelsLoaded: Boolean,
    prefs: PhonePrefs,
    account: AccountStore,
    listState: LazyListState,
    notify: NotifyState,
    startAsk: SettingsAsk?,
    scrollTo: String?,
    startQuery: String?,
    onAddPlace: (() -> Unit)?,
    push: (Any) -> Unit,
    onBack: () -> Unit,
) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current

    val grant by account.grant.collectAsStateWithLifecycle()
    val others by account.others.collectAsStateWithLifecycle()
    val places by dusk.places.places.collectAsStateWithLifecycle()
    val activeId by dusk.places.activeId.collectAsStateWithLifecycle()
    val appearance by prefs.appearance.collectAsStateWithLifecycle()
    val hapticsOn by prefs.haptics.collectAsStateWithLifecycle()
    val textSize by prefs.textSize.collectAsStateWithLifecycle()
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    val reduceChoice by prefs.reduceEffects.collectAsStateWithLifecycle()
    val reduceSystem = rememberSystemReduced()
    val board = rememberPlaceBoard(dusk)

    val active = places.firstOrNull { it.id == activeId }
    val profileName = ((settings.config?.get("profile") as? JsonObject)?.get("name") as? JsonPrimitive)?.contentOrNull?.trim()?.ifEmpty { null }
    val identity = identityOf(grant, profileName, active)
    val computerPlace = grant == null && active?.isComputer == true
    val ownerPhone = canChangePlace(session, active)
    val keepsComputers = places.any { it.isComputer }

    var switching by remember { mutableStateOf<String?>(null) }
    var placeError by remember { mutableStateOf<String?>(null) }
    var ask by remember { mutableStateOf(startAsk) }
    var asking by remember { mutableStateOf(false) }
    var askFailed by remember { mutableStateOf<String?>(null) }
    var removing by remember { mutableStateOf<PlaceRecord?>(null) }
    val logIn: () -> Unit = { push(SettingsPane.SignIn) }
    val query = rememberTextFieldState(startQuery.orEmpty())
    val typed = query.text.toString().trim()
    var jumpTo by remember { mutableStateOf<SettingHit?>(null) }
    var highlight by remember { mutableStateOf<String?>(null) }
    val wake: (PlaceView) -> Unit = { view -> haptics.play(Haptic.Light); PlaceWake.wake(context.applicationContext as bot.dusk.mobile.DuskApplication, dusk, view.id) }

    val switchTo: (PlaceRecord) -> Unit = { place ->
        haptics.play(Haptic.Selection)
        switching = place.id
        placeError = null
        scope.launch {
            dusk.connect(place.id)
            val name = readableWorkspace(place.label) ?: "Your computer"
            when (dusk.state.value) {
                is PlaceState.Ready, is PlaceState.Asleep -> Unit
                is PlaceState.Unreachable -> {
                    haptics.play(Haptic.Error)
                    placeError = "$name is asleep or not running right now. Try again in a moment."
                }
                else -> {
                    haptics.play(Haptic.Error)
                    placeError = "That computer could not be switched. Try again."
                }
            }
            switching = null
        }
    }

    val hits = remember(typed, grant != null, places.isNotEmpty()) {
        if (typed.isEmpty()) emptyList() else settingHits(signedIn = grant != null, hasPlaces = places.isNotEmpty()).filter { it.matches(typed) }
    }

    val keys = if (typed.isNotEmpty()) listOf("search", "results") else buildList {
        if (board.current != null) add("status")
        add("search")
        add("identity")
        add("places")
        add("notifications")
        add("phone")
        add("bots")
        add("ai")
        add("help")
        if (computerPlace || grant != null || active?.isComputer == true) add("account")
        if (grant != null) add("delete")
        add("version")
    }
    var scrolled by remember { mutableStateOf(false) }
    LaunchedEffect(keys, scrollTo) {
        val at = scrollTo?.let { keys.indexOf(sectionAlias(it)) } ?: -1
        if (!scrolled && at >= 0) {
            scrolled = true
            listState.scrollToItem(at)
        }
    }
    // a search hit lands on its section, then its row lights up for a moment
    LaunchedEffect(jumpTo, keys) {
        val hit = jumpTo ?: return@LaunchedEffect
        val at = keys.indexOf((hit.go as? SettingGo.Section)?.key ?: return@LaunchedEffect)
        if (at < 0) return@LaunchedEffect
        listState.animateScrollToItem(at)
        jumpTo = null
        highlight = hit.row
        delay(HIGHLIGHT_MS)
        highlight = null
    }

    CompositionLocalProvider(LocalRowHighlight provides highlight) {
    SettingsPage("Settings", onBack, listState) {
            items(keys, key = { it }) { key ->
                val gap = Modifier.padding(top = if (key in FLUSH) 0.dp else 28.dp)
                when (key) {
                    "status" -> board.current?.let { view ->
                        PlaceStatusCard(
                            view,
                            onWake = if (view.lamp == PlaceLamp.Asleep && view.kind == PlaceKind.Cloud) ({ wake(view) }) else null,
                            onOpen = { jumpTo = SettingHit(view.name, "Your clouds and computers", R.drawable.home_cloud, "", SettingGo.Section("places")) },
                            modifier = Modifier.padding(horizontal = 16.dp).padding(bottom = 12.dp),
                        )
                    }
                    "search" -> SettingsSearchField(query, Modifier.padding(horizontal = 16.dp).padding(bottom = 20.dp))
                    "results" -> SearchResults(typed, hits) { hit ->
                        haptics.play(Haptic.Selection)
                        when (val go = hit.go) {
                            is SettingGo.Pane -> { query.clearText(); focus.clearFocus(force = true); push(go.pane) }
                            is SettingGo.Section -> { query.clearText(); focus.clearFocus(force = true); jumpTo = hit }
                            is SettingGo.Link -> openLink(context, go.url)
                            SettingGo.Mail -> openMail(context)
                        }
                    }
                    "identity" -> SettingsSection(gap) {
                        IdentityCard(identity, face = grant?.account, onAvatar = if (grant != null) ({ push(SettingsPane.Avatar) }) else null)
                        if (grant != null) SettingsRow("Account dashboard", icon = R.drawable.onb_ic_person, onClick = { scope.launch { openSignedIn(context, account, WebPage.Account) } })
                        if (grant == null && active == null) {
                            SettingsRow("Log in", icon = R.drawable.settings_ic_login, detail = "Only needed for dusk cloud", onClick = logIn)
                        }
                        others.forEach { other ->
                            val name = other.account.name?.trim()?.ifEmpty { null }
                            SettingsRow(
                                name ?: other.account.email,
                                icon = R.drawable.onb_ic_person,
                                detail = if (name != null) other.account.email else "Also signed in here. Tap to switch.",
                                onClick = {
                                    haptics.play(Haptic.Selection)
                                    scope.launch { account.switchTo(other) }
                                },
                            )
                        }
                        if (grant != null) SettingsRow("Add another account", icon = R.drawable.settings_ic_person_add, onClick = logIn)
                    }
                    "places" -> SettingsSection(gap, title = "Your clouds and computers", hint = placeHint(placeError)) {
                        board.all.forEach { view ->
                            val place = places.firstOrNull { it.id == view.id } ?: return@forEach
                            val connecting = (view.current && placeState is PlaceState.Connecting) || switching == place.id
                            PlaceRow(
                                view = view,
                                working = connecting,
                                onWake = if (view.current && view.lamp == PlaceLamp.Asleep && view.kind == PlaceKind.Cloud) ({ wake(view) }) else null,
                                onRemove = { removing = place },
                                onRename = { push(RenamePlaceKey(place.id)) },
                                onClick = if (view.current || switching != null) null else ({ switchTo(place) }),
                            )
                        }
                        if (board.all.isEmpty()) SettingsRow("No computer on this phone yet", icon = R.drawable.home_laptop_mac, chevron = false, detail = "Link one with its QR or code.")
                        if (onAddPlace != null) SettingsRow("Add a computer or server", icon = R.drawable.place_ic_add, chevron = false, onClick = onAddPlace)
                    }
                    "notifications" -> NotificationsSection(session, prefs, notify, gap) {
                        val unread = rememberInboxUnread(session)
                        SettingsRow(
                            "All notifications", icon = R.drawable.onb_ic_notifications,
                            value = unread?.takeIf { it > 0 }?.let { if (it > 99) "99+" else "$it" },
                            onClick = { push(SettingsPane.Inbox) },
                        )
                    }
                    "phone" -> SettingsSection(gap, title = "This phone") {
                        Row(
                            Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).clip(RoundedCornerShape(4.dp)).background(rowColor("Appearance")).padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Icon(painterResource(R.drawable.onb_ic_palette), null, Modifier.size(20.dp), tint = c.inkSecondary)
                            Segmented(
                                listOf("System", "Light", "Dark"),
                                Appearance.entries.indexOf(appearance),
                                onSelect = { i ->
                                    val next = Appearance.entries[i]
                                    if (next != appearance) haptics.play(Haptic.Selection)
                                    prefs.setAppearance(next)
                                },
                                label = "Appearance",
                                modifier = Modifier.weight(1f),
                            )
                        }
                        SettingsRow("Text size", icon = R.drawable.onb_ic_text_fields, value = textSize.label, onClick = { push(SettingsPane.TextSize) })
                        SettingsRow("Language", icon = R.drawable.computer_globe, value = rememberLanguageLabel(session), detail = LANGUAGE_DETAIL, onClick = { push(SettingsPane.Language) })
                        SwitchRow("Haptics", hapticsOn, prefs::setHaptics, icon = R.drawable.settings_ic_vibration)
                        SwitchRow(
                            "Reduce effects",
                            reduceChoice ?: reduceSystem,
                            prefs::setReduceEffects,
                            icon = R.drawable.settings_ic_reduce,
                            detail = if (reduceChoice == null) "Turns off glass and moving effects. Follows battery saver until you change it." else "Turns off glass and moving effects.",
                        )
                    }
                    "bots" -> SettingsSection(gap, title = "Your bots") {
                        SettingsRow("Routines", icon = R.drawable.settings_ic_schedule, onClick = { push(SettingsPane.Routines) })
                        if (ownerPhone) {
                            SettingsRow("Connected apps", icon = R.drawable.onb_ic_link, onClick = { push(SettingsPane.Connectors) })
                            SettingsRow("Vault", icon = R.drawable.onb_ic_key, onClick = { push(SettingsPane.Vault) })
                            SettingsRow("Advanced", icon = R.drawable.settings_ic_tune, onClick = { push(SettingsPane.Advanced) })
                        }
                    }
                    "ai" -> SettingsSection(gap, title = "Your AI") {
                        val headline = models.headline()
                        val waiting: (@Composable RowScope.() -> Unit)? =
                            if (headline == null && models.error == null && (!modelsLoaded || models.loading)) ({ SkeletonValue() }) else null
                        SettingsRow(
                            "Model",
                            icon = R.drawable.settings_ic_memory,
                            value = headline,
                            trailing = waiting,
                            onClick = { push(SettingsPane.Model) },
                        )
                        if (grant != null || (session != null && ownerPhone)) SettingsRow("Plan and usage", icon = R.drawable.onb_ic_graphic_eq, onClick = { push(SettingsPane.Plan) })
                        SettingsRow(
                            "Sharing with your AI",
                            icon = R.drawable.settings_ic_verified_user,
                            value = if (consent == AiConsent.Allowed) "On" else "Off",
                            onClick = { push(SettingsPane.Sharing) },
                        )
                    }
                    "help" -> SettingsSection(gap, title = "Help and about") {
                        SettingsRow("Check for updates", icon = R.drawable.onb_ic_refresh, onClick = { push(SettingsPane.Updates) })
                        SettingsRow("What's new", icon = R.drawable.settings_ic_sparkles, onClick = { push(SettingsPane.WhatsNew) })
                        SettingsRow("Help and support", icon = R.drawable.settings_ic_help, onClick = { openLink(context, HELP) })
                        SettingsRow("Give feedback", icon = R.drawable.settings_ic_feedback, onClick = { push(SettingsPane.Feedback) })
                        if (rememberSentFeedback()) SettingsRow("Sent feedback", icon = R.drawable.settings_ic_history, onClick = { push(SettingsPane.SentFeedback) })
                        SettingsRow("Contact us", icon = R.drawable.onb_ic_mail, onClick = { openMail(context) })
                        SettingsRow("Privacy policy", icon = R.drawable.settings_ic_lock, onClick = { openLink(context, PRIVACY) })
                        SettingsRow("Terms of use", icon = R.drawable.settings_ic_description, onClick = { openLink(context, TERMS) })
                    }
                    "account" -> SettingsSection(gap) {
                        if (active?.isComputer == true) {
                            SettingsRow("Remove this computer", icon = R.drawable.home_laptop_mac, chevron = false, danger = true, onClick = {
                                removing = active
                            })
                        }
                        if (grant != null) {
                            SettingsRow("Sign out", icon = R.drawable.onb_ic_logout, chevron = false, onClick = {
                                askFailed = null
                                ask = SettingsAsk.SignOut
                            })
                        } else {
                            SettingsRow("Sign in to dusk cloud", icon = R.drawable.settings_ic_login, detail = "Only needed for dusk cloud", onClick = logIn)
                        }
                    }
                    "delete" -> Box(gap.fillMaxWidth().padding(top = 0.dp), contentAlignment = Alignment.Center) {
                        Text(
                            "Delete account",
                            style = DuskType.detail,
                            color = c.danger,
                            modifier = Modifier
                                .heightIn(min = DuskSize.touch)
                                .clickable(role = Role.Button) { askFailed = null; ask = SettingsAsk.Delete }
                                .padding(horizontal = 16.dp, vertical = 13.dp),
                        )
                    }
                    "version" -> Text(
                        versionLine(account.origin),
                        style = DuskType.detail,
                        color = c.inkTertiary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().padding(top = if (grant != null) 4.dp else 24.dp).padding(horizontal = 16.dp, vertical = 13.dp),
                    )
                }
            }
    }
    }

    when (ask) {
        SettingsAsk.SignOut -> {
            val email = grant?.account?.email
            SettingsAlert(
                title = if (others.isNotEmpty() && email != null) "Sign out of $email?" else "Sign out of dusk bot?",
                body = when {
                    others.isNotEmpty() -> "Its dusk clouds leave this phone, with their notifications and the chats saved here. Your other accounts stay signed in."
                    keepsComputers -> "Your dusk clouds leave this phone, with their notifications and the chats saved here. Computers you linked with a QR or code stay."
                    else -> "Your dusk clouds leave this phone, with their notifications and the chats saved here. You'll start again from the first screen."
                },
                action = "Sign out",
                busy = asking,
                onAction = {
                    asking = true
                    // its clouds leave too, which can swap the screen under this one, so it runs on the app's scope
                    (context.applicationContext as bot.dusk.mobile.DuskApplication).appScope.launch {
                        account.signOut()
                        haptics.play(Haptic.Success)
                        asking = false
                        ask = null
                    }
                },
                onDismiss = { ask = null },
            )
        }
        SettingsAsk.Delete -> SettingsAlert(
            title = "Delete your dusk bot account?",
            body = "This deletes the account ${grant?.account?.email ?: account.email.orEmpty()} right away, for good, and signs it out on every device. A paid plan on the account is cancelled and does not renew, and what it keeps for you is deleted 30 days after its paid time ends. Chats kept on your own computer stay there.",
            action = "Delete my account",
            busy = asking,
            failure = askFailed,
            onAction = {
                asking = true
                askFailed = null
                (context.applicationContext as bot.dusk.mobile.DuskApplication).appScope.launch {
                    try {
                        account.deleteAccount()
                        haptics.play(Haptic.Success)
                        ask = null
                    } catch (e: DuskException) {
                        Log.w(TAG, "delete account: ${e.javaClass.simpleName} ${e.detail}")
                        haptics.play(Haptic.Error)
                        askFailed = "Couldn't delete the account. Check your connection and try again."
                    }
                    asking = false
                }
            },
            onDismiss = { ask = null },
        )
        null -> Unit
    }

    removing?.let { place ->
        val name = readableWorkspace(place.label) ?: if (place.isComputer) "Your computer" else "Your dusk cloud"
        SettingsAlert(
            title = "Remove $name from this phone?",
            body = if (place.isComputer) {
                "This phone stops reaching $name, and the chats saved here are cleared. You can link it again with its QR or code."
            } else {
                "This phone disconnects from $name, and the chats saved here are cleared. Your dusk cloud stays on your account and can be opened again anytime."
            },
            action = "Remove",
            busy = asking,
            onAction = {
                asking = true
                // removing the place shown swaps the screen under this one, so it runs on the app's scope
                (context.applicationContext as bot.dusk.mobile.DuskApplication).appScope.launch {
                    dusk.removePlace(place.id)
                    haptics.play(Haptic.Success)
                    asking = false
                    removing = null
                }
            },
            onDismiss = { removing = null },
        )
    }
}

private fun placeHint(error: String?): (@Composable () -> Unit)? = if (error == null) null else ({ SectionHint(error, danger = true) })

private data class Identity(val title: String, val subtitle: String, val initial: String?)

private fun identityOf(grant: AccountGrant?, profileName: String?, active: PlaceRecord?): Identity {
    val email = grant?.account?.email?.trim().orEmpty()
    val title = grant?.account?.name?.trim()?.ifEmpty { null } ?: profileName ?: email.substringBefore('@').ifEmpty { null } ?: "You"
    val subtitle = when {
        email.isNotEmpty() -> email
        active != null && !active.isComputer -> readableWorkspace(active.label) ?: "dusk cloud"
        active != null -> "Connected to ${readableWorkspace(active.label) ?: "your computer"}"
        else -> "On your computer"
    }
    val initial = if (title == "You") null else title.firstOrNull { it.isLetterOrDigit() }?.uppercase()
    return Identity(title, subtitle, initial)
}

/** Who this phone is: a 56 disc with the first letter (or a person), the name, then the email or the place. */
@Composable
private fun IdentityCard(identity: Identity, face: bot.dusk.core.account.Account? = null, onAvatar: (() -> Unit)? = null) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(c.menu).padding(horizontal = 16.dp, vertical = 14.dp).semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        if (face != null && onAvatar != null) {
            AccountFace(face, 56.dp, Modifier.clip(CircleShape).clickable(role = Role.Button, onClickLabel = "Change avatar") { onAvatar() }.semantics { contentDescription = "Change avatar" })
        } else Box(Modifier.size(56.dp).background(c.tonalStrong, DuskShapes.capsule), contentAlignment = Alignment.Center) {
            if (identity.initial != null) {
                Text(identity.initial, style = DuskType.mdH1.copy(fontSize = 20.sp, lineHeight = 24.sp), color = c.ink)
            } else {
                Icon(painterResource(R.drawable.onb_ic_person), null, Modifier.size(24.dp), tint = c.ink)
            }
        }
        Column(Modifier.weight(1f)) {
            Text(
                identity.title,
                style = DuskType.mdH1.copy(fontSize = 19.sp, lineHeight = 24.sp, letterSpacing = (-0.01).em),
                color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
            Text(identity.subtitle, style = DuskType.rowPreview.copy(fontSize = 14.sp), color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** A place: its glyph and lamp, its name, the status word; the current one says so; a "..." menu removes it. */
@Composable
private fun PlaceRow(view: PlaceView, working: Boolean, onWake: (() -> Unit)?, onRemove: () -> Unit, onRename: () -> Unit, onClick: (() -> Unit)?) {
    val c = DuskTheme.colors
    var menu by remember { mutableStateOf(false) }
    val status = view.statusWord()
    SettingsRow(
        view.name,
        detail = if (view.current) "$status, open on this phone" else status,
        chevron = false,
        onClick = onClick,
        leading = { PlaceGlyph(view.kind, view.lamp, 22.dp, c.menu, tint = if (view.current) c.ink else c.inkSecondary) },
        modifier = Modifier.semantics { if (view.current) contentDescription = "${view.name}, $status, current" },
        trailing = {
            when {
                working -> LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Working" }, color = c.inkSecondary)
                onWake != null -> SmallInkButton("Wake it", onWake)
            }
            Box {
                Box(
                    Modifier.size(DuskSize.touch).clip(CircleShape).clickable(role = Role.Button) { menu = true }.semantics { contentDescription = "More for ${view.name}" },
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(R.drawable.chat_more), null, Modifier.size(20.dp), tint = c.inkSecondary) }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }, shape = DuskShapes.menu, containerColor = c.menu) {
                    DropdownMenuItem(
                        text = { Text("Rename", style = DuskType.rowPreview, color = c.ink) },
                        onClick = { menu = false; onRename() },
                    )
                    DropdownMenuItem(
                        text = { Text("Remove connection", style = DuskType.rowPreview, color = c.danger) },
                        onClick = { menu = false; onRemove() },
                    )
                }
            }
        },
    )
}

/**
 * The first thing Settings shows: the place this phone is working in, its lamp and its state in words, and the one
 * thing that helps when it is asleep. Tapping it goes to the places group.
 */
@Composable
private fun PlaceStatusCard(view: PlaceView, onWake: (() -> Unit)?, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        modifier
            .fillMaxWidth()
            .heightIn(min = 72.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(c.menu)
            .clickable(source, ripple(color = c.ink), role = Role.Button, onClickLabel = "Show places", onClick = onOpen)
            .padding(start = 16.dp, end = 12.dp, top = 12.dp, bottom = 12.dp)
            .semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(Modifier.size(44.dp).background(c.tonal, CircleShape), contentAlignment = Alignment.Center) {
            PlaceGlyph(view.kind, view.lamp, 22.dp, c.menu.blendTonal(c.tonal), Modifier.padding(start = 2.dp, top = 2.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(view.name, style = RowLabel, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("${view.kind.noun}, ${view.statusWord().lowercase()}", style = DuskType.detail, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (onWake != null) SmallInkButton("Wake it", onWake)
        else Icon(painterResource(R.drawable.onb_ic_chevron_right), null, Modifier.size(18.dp), tint = c.inkTertiary)
    }
}

/** Old lab and jump keys for the sections that were renamed. */
private fun sectionAlias(key: String): String = when (key) {
    "computers" -> "places"
    "model", "privacy" -> "ai"
    "about" -> "help"
    else -> key
}

private val FLUSH = setOf("identity", "search", "results", "status")
private const val HIGHLIGHT_MS = 1_400L

/** A label a person would recognise for a place: never an address like 127.0.0.1:5331 or a URL. */
internal fun readableWorkspace(label: String?): String? {
    val value = label?.trim().orEmpty()
    if (value.isEmpty()) return null
    if ("://" in value || ADDRESS.matches(value) || HOST_PORT.matches(value) || value.equals("localhost", ignoreCase = true)) return null
    return value
}

private val ADDRESS = Regex("^\\[?[0-9a-f:.]+]?(:\\d+)?$", RegexOption.IGNORE_CASE)
private val HOST_PORT = Regex("^[\\w.-]+:\\d+$")

private fun versionLine(origin: String): String {
    val environment = when (origin) {
        "https://dusk.bot" -> null
        "https://preview.dusk.bot" -> "Preview"
        else -> Uri.parse(origin).authority ?: origin
    }
    return if (environment != null) "Version ${BuildConfig.VERSION_NAME} on $environment servers" else "Version ${BuildConfig.VERSION_NAME}"
}


internal fun openLink(context: Context, url: String) {
    try {
        CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(url))
    } catch (e: ActivityNotFoundException) {
        try { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e2: ActivityNotFoundException) { Log.w(TAG, "no browser for $url") }
    }
}

private fun openMail(context: Context) {
    val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:hello@dusk.bot?subject=dusk%20bot%20app")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try { context.startActivity(intent) } catch (e: ActivityNotFoundException) { Log.w(TAG, "no mail app") }
}

private const val TAG = "Dusk"
