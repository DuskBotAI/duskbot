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
enum class SettingsPane { TextSize, Model, Sharing, SignIn }

/** The two confirmations Settings asks before it acts. */
enum class SettingsAsk { SignOut, Delete }

@Composable
fun SettingsScreen(dusk: Dusk, onBack: () -> Unit) = SettingsHost(dusk, onBack)

/**
 * Settings: the grouped list, with [SettingsPane]s pushed over it on the system spring. [startPane], [startAsk] and
 * [scrollTo] (a section key: identity, computers, notifications, phone, model, privacy, about, account) open it part way
 * in, for the screen lab.
 */
@Composable
internal fun SettingsHost(
    dusk: Dusk,
    onBack: () -> Unit,
    startPane: SettingsPane? = null,
    startAsk: SettingsAsk? = null,
    scrollTo: String? = null,
) {
    val context = LocalContext.current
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
                    SettingsPane.Model -> ModelPane(models, modelsLoaded, refreshModels, pop)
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
                        scrollTo = scrollTo,
                        push = { stack.add(it) },
                        onBack = onBack,
                    )
                }
            }
        },
    )
}

private data object SettingsRoot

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
    push: (SettingsPane) -> Unit,
    onBack: () -> Unit,
) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()

    val grant by account.grant.collectAsStateWithLifecycle()
    val others by account.others.collectAsStateWithLifecycle()
    val places by dusk.places.places.collectAsStateWithLifecycle()
    val activeId by dusk.places.activeId.collectAsStateWithLifecycle()
    val appearance by prefs.appearance.collectAsStateWithLifecycle()
    val hapticsOn by prefs.haptics.collectAsStateWithLifecycle()
    val textSize by prefs.textSize.collectAsStateWithLifecycle()
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()

    val active = places.firstOrNull { it.id == activeId }
    val profileName = ((settings.config?.get("profile") as? JsonObject)?.get("name") as? JsonPrimitive)?.contentOrNull?.trim()?.ifEmpty { null }
    val identity = identityOf(grant, profileName, active)
    val computerPlace = grant == null && active?.isComputer == true
    val keepsComputers = places.any { it.isComputer }

    var switching by remember { mutableStateOf<String?>(null) }
    var placeError by remember { mutableStateOf<String?>(null) }
    var ask by remember { mutableStateOf(startAsk) }
    var asking by remember { mutableStateOf(false) }
    var askFailed by remember { mutableStateOf<String?>(null) }
    var removing by remember { mutableStateOf<PlaceRecord?>(null) }
    val logIn: () -> Unit = { push(SettingsPane.SignIn) }

    val keys = buildList {
        add("identity")
        if (places.isNotEmpty()) add("computers")
        add("notifications")
        add("phone")
        add("model")
        add("privacy")
        add("about")
        if (computerPlace || grant != null) add("account")
        if (grant != null) add("delete")
        add("version")
    }
    var scrolled by remember { mutableStateOf(false) }
    LaunchedEffect(keys, scrollTo) {
        val at = scrollTo?.let(keys::indexOf) ?: -1
        if (!scrolled && at >= 0) {
            scrolled = true
            listState.scrollToItem(at)
        }
    }

    SettingsPage("Settings", onBack, listState) {
            items(keys, key = { it }) { key ->
                val gap = Modifier.padding(top = if (key == "identity") 0.dp else 28.dp)
                when (key) {
                    "identity" -> SettingsSection(gap) {
                        IdentityCard(identity)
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
                    "computers" -> SettingsSection(gap, title = "Computers", hint = placeHint(placeError)) {
                        places.forEach { place ->
                            val isActive = place.id == activeId
                            val status = if (isActive) statusOf(placeState) else PlaceStatus.Offline
                            val connecting = (isActive && placeState is PlaceState.Connecting) || switching == place.id
                            PlaceRow(
                                name = readableWorkspace(place.label) ?: "Your computer",
                                status = status,
                                active = isActive,
                                working = connecting,
                                onRemove = { removing = place },
                                onClick = if (isActive || switching != null) null else {
                                    {
                                        haptics.play(Haptic.Selection)
                                        switching = place.id
                                        placeError = null
                                        scope.launch {
                                            dusk.connect(place.id)
                                            when (dusk.state.value) {
                                                is PlaceState.Ready -> Unit
                                                is PlaceState.Asleep, is PlaceState.Unreachable -> {
                                                    haptics.play(Haptic.Error)
                                                    placeError = "${readableWorkspace(place.label) ?: "Your computer"} is asleep or not running right now. Try again in a moment."
                                                }
                                                else -> {
                                                    haptics.play(Haptic.Error)
                                                    placeError = "That computer could not be switched. Try again."
                                                }
                                            }
                                            switching = null
                                        }
                                    }
                                },
                            )
                        }
                    }
                    "notifications" -> NotificationsSection(session, prefs, notify, gap)
                    "phone" -> SettingsSection(gap, title = "This phone") {
                        Row(
                            Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).clip(RoundedCornerShape(4.dp)).background(c.menu).padding(horizontal = 16.dp, vertical = 10.dp),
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
                        SwitchRow("Haptics", hapticsOn, prefs::setHaptics, icon = R.drawable.settings_ic_vibration)
                        SettingsRow("Text size", icon = R.drawable.onb_ic_text_fields, value = textSize.label, onClick = { push(SettingsPane.TextSize) })
                    }
                    "model" -> SettingsSection(gap) {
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
                    }
                    "privacy" -> SettingsSection(gap, title = "Privacy") {
                        SettingsRow(
                            "Sharing with your AI",
                            icon = R.drawable.settings_ic_verified_user,
                            value = if (consent == AiConsent.Allowed) "On" else "Off",
                            onClick = { push(SettingsPane.Sharing) },
                        )
                    }
                    "about" -> SettingsSection(gap, title = "About") {
                        SettingsRow("Help and support", icon = R.drawable.settings_ic_help, onClick = { openLink(context, HELP) })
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
                    scope.launch {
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
                scope.launch {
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
private fun IdentityCard(identity: Identity) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(c.menu).padding(horizontal = 16.dp, vertical = 14.dp).semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Box(Modifier.size(56.dp).background(c.tonalStrong, DuskShapes.capsule), contentAlignment = Alignment.Center) {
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

@Composable
private fun PlaceRow(name: String, status: PlaceStatus, active: Boolean, working: Boolean, onRemove: () -> Unit, onClick: (() -> Unit)?) {
    val c = DuskTheme.colors
    var menu by remember { mutableStateOf(false) }
    SettingsRow(
        name,
        bold = active,
        chevron = false,
        onClick = onClick,
        leading = { StatusDot(status) },
        modifier = Modifier.semantics { if (active) contentDescription = "$name, ${status.label}, current" },
        trailing = {
            if (working) {
                LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Working" }, color = c.inkSecondary)
            } else {
                Text(status.label, style = RowValue, color = c.inkSecondary)
            }
            Box {
                Box(
                    Modifier.size(DuskSize.touch).clip(CircleShape).clickable(role = Role.Button) { menu = true }.semantics { contentDescription = "More for $name" },
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(R.drawable.chat_more), null, Modifier.size(20.dp), tint = c.inkSecondary) }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }, shape = DuskShapes.menu, containerColor = c.menu) {
                    DropdownMenuItem(
                        text = { Text("Remove connection", style = DuskType.rowPreview, color = c.danger) },
                        onClick = { menu = false; onRemove() },
                    )
                }
            }
        },
    )
}

private val PlaceStatus.label: String
    get() = when (this) {
        PlaceStatus.Online -> "Online"
        PlaceStatus.Asleep -> "Asleep"
        PlaceStatus.Offline -> "Not connected"
    }

private fun statusOf(state: PlaceState): PlaceStatus = when (state) {
    is PlaceState.Ready -> PlaceStatus.Online
    is PlaceState.Asleep -> PlaceStatus.Asleep
    else -> PlaceStatus.Offline
}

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

private const val HELP = "https://dusk.bot/support"
private const val PRIVACY = "https://dusk.bot/privacy"
private const val TERMS = "https://dusk.bot/terms"

private fun openLink(context: Context, url: String) {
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
