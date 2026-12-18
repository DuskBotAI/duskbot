@file:OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.settings

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.ConnectedApps
import bot.dusk.core.data.ConnectorAccount
import bot.dusk.core.data.ConnectorCard
import bot.dusk.core.data.ConnectorCatalog
import bot.dusk.core.data.ConnectorSetupNotice
import bot.dusk.core.data.ConnectorsRepository
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.profile.QuietRow
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import coil3.compose.AsyncImage
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/**
 * The apps the bots on this place can use: the connected ones first, then the rest to search and connect. Connect opens
 * the app's sign-in page in a browser tab; the list reads what is connected again when the app comes back to the front.
 * A connected app's row opens its accounts, each one removable.
 */
@Composable
internal fun ConnectorsPane(session: PlaceSession?, onBack: () -> Unit) {
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val repo = remember(session) { session?.api?.let(::ConnectorsRepository) }
    var catalog by remember(session) { mutableStateOf<ConnectorCatalog?>(null) }
    var connected by remember(session) { mutableStateOf<ConnectedApps?>(null) }
    var partly by remember(session) { mutableStateOf(false) }
    var failed by remember(session) { mutableStateOf(false) }
    var loading by remember(session) { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var line by remember { mutableStateOf<String?>(null) }
    var starting by remember { mutableStateOf<String?>(null) }
    var waiting by remember { mutableStateOf(false) }
    var expanded by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf<String?>(null) }
    var refused by remember(session) { mutableStateOf(false) }
    // the app whose next account is being named, what is typed, and why the place refused the last name
    var naming by remember { mutableStateOf<ConnectorCard?>(null) }
    var typed by remember { mutableStateOf("") }
    var aliasLine by remember { mutableStateOf<String?>(null) }
    val query = rememberTextFieldState()

    suspend fun readConnected() {
        val r = repo ?: return
        try {
            connected = r.connected()
        } catch (e: DuskException) {
            Log.w(TAG, "connected apps: ${e.javaClass.simpleName} ${e.detail}")
        }
    }

    LaunchedEffect(repo, attempt) {
        val r = repo ?: run { failed = true; return@LaunchedEffect }
        loading = true
        coroutineScope {
            var owner = false
            val cards = async { try { r.catalog() } catch (e: DuskException) { Log.w(TAG, "app catalog: ${e.javaClass.simpleName} ${e.detail}"); owner = owner || ownerOnly(e); null } }
            val on = async { try { r.connected() } catch (e: DuskException) { Log.w(TAG, "connected apps: ${e.javaClass.simpleName} ${e.detail}"); owner = owner || ownerOnly(e); null } }
            val c = cards.await()
            val o = on.await()
            if (c != null) catalog = c
            if (o != null) connected = o
            refused = owner
            failed = c == null && catalog == null
            partly = !failed && (c == null || o == null)
        }
        if (failed || partly) haptics.play(Haptic.Error)
        loading = false
    }
    // back from the sign-in tab: what was connected there shows here
    LifecycleResumeEffect(repo) {
        if (waiting) {
            waiting = false
            scope.launch { readConnected() }
        }
        onPauseOrDispose { }
    }

    /**
     * Opens [card]'s sign-in page. [alias] names a second account; [replacing] is the account that stopped working, taken
     * off first so signing in again leaves no dead account (use-connectors.ts runOnce). A place that wants a name for
     * the new account asks for one.
     */
    fun connect(card: ConnectorCard, alias: String? = null, replacing: ConnectorAccount? = null) {
        val r = repo ?: return
        if (starting != null) return
        haptics.play(Haptic.Selection)
        starting = card.slug
        line = null
        aliasLine = null
        scope.launch {
            try {
                if (replacing != null) {
                    try { r.removeAccount(card.slug, replacing.id) } catch (e: DuskException.NotFound) { /* already gone */ }
                }
                val page = r.authorize(card.slug, alias)
                naming = null
                waiting = true
                openTab(context, page.url)
            } catch (e: DuskException) {
                Log.w(TAG, "authorize ${card.slug}: ${e.javaClass.simpleName} ${e.detail}")
                haptics.play(Haptic.Error)
                when {
                    ConnectorsRepository.needsAlias(e) -> {
                        if (naming == null) typed = ConnectorsRepository.nextAccountName(connected?.services?.get(card.slug)?.accounts.orEmpty())
                        naming = card
                        aliasLine = "${card.label} already has an account. Give this one a name, like work or personal."
                        readConnected()
                    }
                    ConnectorsRepository.aliasTaken(e) -> {
                        naming = card
                        aliasLine = "Another ${card.label} account already has that name. Choose another."
                    }
                    naming != null -> aliasLine = if (ownerOnly(e)) OWNER_ONLY else "Couldn't start connecting ${card.label}. Try again."
                    e is DuskException.Forbidden && e.code == "managed_policy" -> line = "Your team doesn't allow ${card.label}."
                    ownerOnly(e) -> line = OWNER_ONLY
                    else -> line = "Couldn't start connecting ${card.label}. Try again."
                }
            }
            starting = null
        }
    }

    /** Asks a name for one more account of [card], with the next free one filled in. */
    fun nameAnother(card: ConnectorCard) {
        if (starting != null) return
        haptics.play(Haptic.Selection)
        typed = ConnectorsRepository.nextAccountName(connected?.services?.get(card.slug)?.accounts.orEmpty())
        aliasLine = null
        naming = card
    }

    PaneStack(open, onClose = { open = null; line = null }, root = {
        SettingsPage("Connected apps", onBack) {
            line?.let { text -> item(key = "line") { PaneLine(text) } }
            val cat = catalog
            val notice = ConnectorsRepository.setupNotice(cat, connected)
            when {
                cat == null && failed -> item(key = "error") {
                    SettingsSection {
                        if (refused) NoticeRow(title = "Apps didn't load", body = OWNER_ONLY, action = null, onAction = {})
                        else NoticeRow(
                            title = "Apps didn't load",
                            body = "Your computer didn't answer in time. Check it's online, then try again.",
                            action = "Try again",
                            onAction = { haptics.play(Haptic.Selection); attempt++ },
                            busy = loading,
                        )
                    }
                }
                cat == null -> item(key = "loading") {
                    SettingsSection { repeat(4) { SkeletonRow(listOf(0.5f, 0.66f, 0.42f, 0.58f)[it], dot = false) } }
                }
                notice != null -> item(key = "setup") {
                    SettingsSection {
                        NoticeRow(
                            title = if (notice == ConnectorSetupNotice.NeedsSetup) "Connected apps aren't set up" else "Connected apps are unavailable",
                            body = if (notice == ConnectorSetupNotice.NeedsSetup) "Connected apps are not set up on the host yet. Add a connected apps key under models, apps and tools, in the host's settings."
                            else "Connected apps are temporarily unavailable. Retry after restarting the host, or configure the connection service there.",
                            action = "Try again",
                            onAction = { haptics.play(Haptic.Selection); attempt++ },
                            busy = loading,
                        )
                    }
                }
                else -> {
                    if (partly) item(key = "partly") {
                        SettingsSection(Modifier.padding(bottom = 20.dp)) {
                            NoticeRow(
                                title = "Some apps didn't load",
                                body = "The ones below still work.",
                                action = "Try again",
                                onAction = { haptics.play(Haptic.Selection); attempt++ },
                                busy = loading,
                            )
                        }
                    }
                    item(key = "search") { AppSearch(query, Modifier.padding(horizontal = 16.dp).padding(bottom = 20.dp)) }
                    val searching = query.text.isNotBlank()
                    val list = ConnectorsRepository.list(cat, connected, query.text.toString())
                    if (list.connected.isNotEmpty()) item(key = "connected") {
                        SettingsSection(Modifier.padding(bottom = 24.dp), title = "Connected") {
                            list.connected.forEach { card -> AppRow(card, AppState.Connected) { line = null; open = card.slug } }
                        }
                    }
                    val shown = if (expanded || searching) list.rest else list.rest.take(REST_SHOWN)
                    if (shown.isNotEmpty()) item(key = "rest") {
                        SettingsSection(title = if (list.connected.isEmpty() && !searching) null else "More apps") {
                            shown.forEach { card ->
                                val state = when {
                                    card.noAuth -> AppState.Ready
                                    starting == card.slug -> AppState.Starting
                                    else -> AppState.Connect
                                }
                                AppRow(card, state, onClick = if (card.noAuth) null else ({ connect(card) }))
                            }
                            if (shown.size < list.rest.size) {
                                SettingsRow("Show all ${list.rest.size}", chevron = false, onClick = { haptics.play(Haptic.Selection); expanded = true })
                            }
                        }
                    }
                    if (list.connected.isEmpty() && list.rest.isEmpty()) item(key = "none") {
                        SettingsSection {
                            QuietRow(if (searching) "No apps match your search" else "The app list hasn't loaded yet. Try again in a moment.")
                        }
                    }
                }
            }
        }
    }) { slug ->
        val card = catalog?.cards?.firstOrNull { it.slug == slug }
        val accounts = connected?.services?.get(slug)?.accounts.orEmpty()
        AppPage(
            card = card,
            accounts = accounts,
            line = line,
            starting = starting == slug,
            onBack = { open = null; line = null },
            onConnect = { again ->
                if (card != null) {
                    if (again) ConnectorsRepository.accountToReconnect(accounts).let { old -> connect(card, old?.alias, old) }
                    else nameAnother(card)
                }
            },
            onRemove = { account, onDone ->
                val r = repo
                if (r == null) onDone("Couldn't remove this account. Try again.") else scope.launch {
                    val failure = try {
                        try { r.removeAccount(slug, account.id) } catch (e: DuskException.NotFound) { /* already gone */ }
                        readConnected()
                        null
                    } catch (e: DuskException) {
                        Log.w(TAG, "remove account: ${e.javaClass.simpleName} ${e.detail}")
                        haptics.play(Haptic.Error)
                        if (ownerOnly(e)) OWNER_ONLY else "Couldn't remove this account. Try again."
                    }
                    onDone(failure)
                }
            },
        )
    }
    naming?.let { card ->
        val clean = typed.trim()
        SettingsAskText(
            title = "Name this account",
            body = "A short name tells your ${card.label} accounts apart.",
            label = "Account name",
            value = typed,
            onValueChange = { typed = it.take(ConnectorsRepository.ALIAS_MAX); aliasLine = null },
            action = "Continue",
            onAction = { if (clean.isNotEmpty()) connect(card, clean) },
            onDismiss = { naming = null; aliasLine = null },
            busy = starting == card.slug,
            failure = aliasLine,
        )
    }
}

private enum class AppState { Connected, Connect, Starting, Ready }

private const val REST_SHOWN = 30

/** An app: its logo, name and what it does, and where it stands: connected, ready with no sign-in, or Connect. */
@Composable
private fun AppRow(card: ConnectorCard, state: AppState, onClick: (() -> Unit)?) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier.fillMaxWidth().heightIn(min = 64.dp).segment(source, rowColor(card.label))
            .then(if (onClick != null) Modifier.clickable(source, ripple(color = c.ink), enabled = state != AppState.Starting, role = Role.Button, onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        AppFace(card)
        Column(Modifier.weight(1f)) {
            Text(card.label, style = RowLabel, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (card.blurb.isNotBlank()) Text(card.blurb, style = DuskType.detail, color = c.inkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
        }
        when (state) {
            AppState.Connected -> Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Icon(painterResource(R.drawable.onb_ic_check), null, Modifier.size(16.dp), tint = c.success)
                Text("Connected", style = DuskType.quietButton, color = c.success)
            }
            AppState.Ready -> Text("Ready", style = RowValue, color = c.inkSecondary)
            AppState.Connect, AppState.Starting -> Box(
                Modifier.heightIn(min = 32.dp).clip(DuskShapes.capsule).background(c.tonal).padding(horizontal = 12.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text("Connect", style = DuskType.quietButton, color = c.ink, modifier = Modifier.graphicsLayer { alpha = if (state == AppState.Starting) 0f else 1f })
                if (state == AppState.Starting) LoadingIndicator(Modifier.size(20.dp).semantics { contentDescription = "Connecting" }, color = c.ink)
            }
        }
    }
}

/** The app's logo on a quiet tile, or its first letter when it has none or it does not load. */
@Composable
private fun AppFace(card: ConnectorCard) {
    val c = DuskTheme.colors
    var broken by remember(card.logo) { mutableStateOf(false) }
    Box(
        Modifier.size(40.dp).clip(RoundedCornerShape(11.dp)).background(c.tonal).clearAndSetSemantics { },
        contentAlignment = Alignment.Center,
    ) {
        Text(card.label.trim().take(1).uppercase(), style = DuskType.quietButton, color = c.inkSecondary)
        val logo = card.logo?.takeIf { it.startsWith("https://") }
        if (logo != null && !broken) {
            AsyncImage(
                model = logo,
                contentDescription = null,
                contentScale = ContentScale.Fit,
                onError = { broken = true },
                modifier = Modifier.fillMaxSize().background(c.menu).padding(7.dp),
            )
        }
    }
}

/** Search over the app list. */
@Composable
private fun AppSearch(state: androidx.compose.foundation.text.input.TextFieldState, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    Row(
        modifier.fillMaxWidth().heightIn(min = DuskSize.touch).clip(DuskShapes.capsule).background(c.menu).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(painterResource(R.drawable.home_search), null, Modifier.size(20.dp), tint = c.inkSecondary)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (state.text.isEmpty()) Text("Search apps", style = DuskType.rowPreview, color = c.inkTertiary)
            BasicTextField(
                state,
                Modifier.fillMaxWidth().semantics { contentDescription = "Search apps" },
                textStyle = DuskType.rowPreview.copy(color = c.ink),
                lineLimits = TextFieldLineLimits.SingleLine,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                cursorBrush = SolidColor(c.ink),
            )
        }
    }
}

/** A connected app: each account and how it stands, removable, and a way to connect another or sign in again. */
@Composable
private fun AppPage(
    card: ConnectorCard?,
    accounts: List<ConnectorAccount>,
    line: String?,
    starting: Boolean,
    onBack: () -> Unit,
    onConnect: (again: Boolean) -> Unit,
    onRemove: (ConnectorAccount, onDone: (failure: String?) -> Unit) -> Unit,
) {
    var removing by remember { mutableStateOf<ConnectorAccount?>(null) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    val label = card?.label ?: "App"
    SettingsPage(label, onBack) {
        line?.let { text -> item(key = "line") { PaneLine(text) } }
        if (card == null) {
            item(key = "gone") { SettingsSection { QuietRow("This app is no longer listed.") } }
            return@SettingsPage
        }
        item(key = "accounts") {
            SettingsSection(title = "Accounts") {
                if (accounts.isEmpty()) QuietRow("Connected through dusk cloud.")
                accounts.forEachIndexed { i, account ->
                    SettingsRow(
                        account.alias?.takeIf { it.isNotBlank() } ?: if (accounts.size == 1) label else "Account ${i + 1}",
                        detail = when {
                            account.active -> "Connected"
                            account.unfinished -> "Sign-in not finished"
                            else -> "Needs signing in again"
                        },
                        value = "Remove",
                        chevron = false,
                        onClick = { failure = null; removing = account },
                    )
                }
            }
        }
        item(key = "add") {
            SettingsSection(Modifier.padding(top = 24.dp)) {
                val again = accounts.isNotEmpty() && accounts.none { it.active }
                SettingsRow(
                    if (starting) "Opening…" else if (again) "Sign in again" else "Add another account",
                    chevron = false,
                    onClick = { if (!starting) onConnect(again) },
                )
            }
        }
    }
    removing?.let { account ->
        SettingsAlert(
            title = "Remove this account?",
            body = "Your bots stop using $label through it. You can connect it again later.",
            action = "Remove",
            busy = busy,
            failure = failure,
            onAction = {
                busy = true
                onRemove(account) { why -> busy = false; failure = why; if (why == null) removing = null }
            },
            onDismiss = { removing = null },
        )
    }
}

/** Opens [url] in a browser tab over the app, or the browser itself when there is no tab support. */
private fun openTab(context: Context, url: String) {
    val uri = Uri.parse(url)
    try {
        CustomTabsIntent.Builder().build().launchUrl(context, uri)
    } catch (e: ActivityNotFoundException) {
        try { context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e2: ActivityNotFoundException) { Log.w(TAG, "no browser for a sign-in page") }
    }
}

private const val TAG = "Dusk"
