package bot.dusk.mobile.ui.settings

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.ApplyOutcome
import bot.dusk.core.data.NOTES_SHOWN_FIRST
import bot.dusk.core.data.PhoneCheck
import bot.dusk.core.data.Release
import bot.dusk.core.data.ServerCheck
import bot.dusk.core.data.UpdateAct
import bot.dusk.core.data.UpdatesRepository
import bot.dusk.core.data.groupChanges
import bot.dusk.core.data.kindLabel
import bot.dusk.core.data.phoneRow
import bot.dusk.core.data.releasesFor
import bot.dusk.core.data.serverRow
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch

/** Every release's notes, on dusk.bot. */
internal const val RELEASES_PAGE = "https://dusk.bot/changelog"

private val updates by lazy { UpdatesRepository() }

/**
 * Check for updates: this phone's build against the newest APK, and the place's server, each with the one tap that fixes
 * it (the APK in the browser, the server's own updater, its update command copied, or its release page).
 */
@Composable
internal fun UpdatesPane(session: PlaceSession?, onBack: () -> Unit, canApply: Boolean = true) {
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    var phone by remember { mutableStateOf<PhoneCheck>(PhoneCheck.Checking) }
    var server by remember(session) { mutableStateOf<ServerCheck>(if (session == null) ServerCheck.Failed else ServerCheck.Checking) }
    var phoneTry by remember { mutableIntStateOf(0) }
    var serverTry by remember(session) { mutableIntStateOf(0) }
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(phoneTry) {
        phone = PhoneCheck.Checking
        phone = PhoneCheck.Done(updates.latest())
    }
    LaunchedEffect(session, serverTry) {
        val api = session?.api ?: return@LaunchedEffect
        server = ServerCheck.Checking
        val check = try {
            updates.check(api)
        } catch (e: DuskException) {
            Log.w(TAG, "update check: ${e.javaClass.simpleName} ${e.detail}")
            server = ServerCheck.Failed
            return@LaunchedEffect
        }
        server = ServerCheck.Done(check)
        // an update started earlier is still going: follow it here too
        if (check.compose?.phase == "updating") server = settle(updates.waitForUpdate(api, check))
    }

    val app = phoneRow(phone, BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE)
    val srv = serverRow(server, canApply = canApply)
    val onApp: (() -> Unit)? = when (app.act) {
        UpdateAct.Download -> ({ haptics.play(Haptic.Light); app.url?.let { openInBrowser(context, it) } })
        UpdateAct.Check -> ({ haptics.play(Haptic.Light); phoneTry++ })
        else -> null
    }
    val onServer: (() -> Unit)? = when (srv.act) {
        UpdateAct.Check -> if (session != null) ({ haptics.play(Haptic.Light); serverTry++ }) else null
        UpdateAct.Release -> ({ haptics.play(Haptic.Light); srv.url?.let { openPage(context, it) } })
        UpdateAct.Copy -> ({
            val command = (server as? ServerCheck.Done)?.check?.command
            if (command != null && copyText(context, command)) { haptics.play(Haptic.Success); copied = true }
        })
        UpdateAct.Apply -> ({
            val api = session?.api
            val before = (server as? ServerCheck.Done)?.check
            if (api != null && before != null) {
                haptics.play(Haptic.Light)
                server = ServerCheck.Updating
                scope.launch {
                    val started = try {
                        updates.apply(api)
                    } catch (e: DuskException) {
                        Log.w(TAG, "update apply: ${e.javaClass.simpleName} ${e.detail}")
                        haptics.play(Haptic.Error)
                        server = ServerCheck.ApplyFailed(refusal(e))
                        return@launch
                    }
                    server = if (started.phase == "failed") ServerCheck.ApplyFailed(started.message?.trim()?.ifEmpty { null })
                    else settle(updates.waitForUpdate(api, before))
                    haptics.play(if (server is ServerCheck.Done) Haptic.Success else Haptic.Error)
                }
            }
        })
        else -> null
    }

    SettingsPage("Check for updates", onBack) {
        item(key = "phone") {
            SettingsSection(title = "This phone") {
                SettingsRow(app.label, icon = R.drawable.settings_ic_smartphone, detail = app.detail, value = app.value, onClick = onApp, chevron = false)
            }
        }
        item(key = "server") {
            SettingsSection(Modifier.padding(top = 28.dp), title = "Server") {
                SettingsRow(
                    srv.label, icon = R.drawable.place_ic_server, detail = srv.detail,
                    value = if (copied && srv.act == UpdateAct.Copy) "Copied" else srv.value,
                    onClick = onServer, chevron = false,
                )
            }
        }
    }
}

/**
 * What's new: the newest release's notes for the phone and its server under New, Better and Fixed, the first few and
 * the rest a press away, read from dusk.bot and else from the place.
 */
@Composable
internal fun WhatsNewPane(session: PlaceSession?, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    var releases by remember { mutableStateOf<List<Release>?>(null) }
    var expanded by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    LaunchedEffect(session, attempt) {
        loading = true
        failed = try {
            releases = releasesFor(updates.changelog(session?.api)).take(1)
            false
        } catch (e: DuskException) {
            Log.w(TAG, "changelog: ${e.javaClass.simpleName} ${e.detail}")
            if (attempt > 0) haptics.play(Haptic.Error)
            true
        }
        loading = false
    }
    val list = releases
    val release = list?.firstOrNull()

    SettingsPage("What's new", onBack) {
        when {
            list == null && failed -> item(key = "error") {
                SettingsSection {
                    NoticeRow(
                        title = "What's new didn't load",
                        body = "Check your connection, then try again.",
                        action = "Try again",
                        onAction = { haptics.play(Haptic.Selection); attempt++ },
                        busy = loading,
                    )
                }
            }
            list == null -> item(key = "loading") {
                SettingsSection(Modifier.semantics { contentDescription = "Loading what's new" }) {
                    listOf(0.62f, 0.48f, 0.56f).forEach { SkeletonRow(it, dot = false) }
                }
            }
            release == null -> item(key = "none") {
                Text(
                    "No release notes yet.", style = DuskType.emptyBody, color = c.inkSecondary,
                    modifier = Modifier.padding(horizontal = 32.dp, vertical = 8.dp).semantics { liveRegion = LiveRegionMode.Polite },
                )
            }
            else -> item(key = "notes") {
                val all = release!!.items
                val shown = if (expanded) all else all.take(NOTES_SHOWN_FIRST)
                Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp)) {
                    Text("Version ${release.version}", style = DuskType.detail, color = c.inkSecondary)
                    groupChanges(shown).forEach { group ->
                        Column(Modifier.padding(top = 16.dp)) {
                            group.kind?.let { kind ->
                                Text(kindLabel(kind), style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(bottom = 4.dp).semantics { heading() })
                            }
                            group.items.forEach { change ->
                                Row(Modifier.padding(vertical = 5.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Box(Modifier.padding(top = 8.dp).size(6.dp).background(c.ink.copy(alpha = 0.4f), DuskShapes.capsule))
                                    Text(change.text, style = DuskType.rowPreview, color = c.ink)
                                }
                            }
                        }
                    }
                    if (!expanded && all.size > NOTES_SHOWN_FIRST) {
                        Text(
                            "See all ${all.size} changes", style = DuskType.quietButton, color = c.ink,
                            modifier = Modifier.padding(top = 4.dp).heightIn(min = DuskSize.touch).clickable(role = Role.Button) { expanded = true }.padding(vertical = 12.dp),
                        )
                    }
                    PrimaryButton("Got it", onBack, Modifier.padding(top = 20.dp))
                }
            }
        }
        if (list != null || failed) item(key = "all") {
            SettingsSection(Modifier.padding(top = 20.dp)) {
                SettingsRow("All releases", icon = R.drawable.onb_ic_open_in_new, onClick = { openPage(context, RELEASES_PAGE) }, chevron = false)
            }
        }
    }
}

/** A web page in a custom tab, else the browser. */
internal fun openPage(context: Context, url: String) {
    try {
        CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(url))
    } catch (e: ActivityNotFoundException) {
        openInBrowser(context, url)
    }
}

/** A link handed to the browser itself, so a download lands in the phone's downloads. */
private fun openInBrowser(context: Context, url: String) {
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
        Log.w(TAG, "no browser")
    }
}

private fun copyText(context: Context, text: String): Boolean {
    val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return false
    clipboard.setPrimaryClip(ClipData.newPlainText("Update command", text))
    return true
}

/** Where the server's row lands once an update it started has ended. */
private fun settle(outcome: ApplyOutcome): ServerCheck = when (outcome) {
    is ApplyOutcome.Done -> ServerCheck.Done(outcome.check)
    is ApplyOutcome.Failed -> ServerCheck.ApplyFailed(outcome.message)
    ApplyOutcome.Lost -> ServerCheck.ApplyFailed("The server hasn't come back yet. Check it on its computer, then check again.")
}

/** Why the server refused to start an update, in its own words when it gave a sentence. */
private fun refusal(e: DuskException): String? = when {
    ownerOnly(e) -> OWNER_ONLY
    e is DuskException.Conflict -> e.code?.trim()?.takeIf { it.isNotEmpty() && it.contains(' ') }
    else -> null
}

private const val TAG = "Dusk"
