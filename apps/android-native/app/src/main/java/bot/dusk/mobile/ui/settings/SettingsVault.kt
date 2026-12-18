package bot.dusk.mobile.ui.settings

import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.VaultBots
import bot.dusk.core.data.VaultItem
import bot.dusk.core.data.VaultRepository
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.profile.QuietRow
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

/**
 * The Vault: the logins and secrets the bots on this place may use, never their values. Each opens its account and
 * which bots may use it, and is deleted there; a 1Password login is changed in 1Password. Adding one is done on the
 * computer.
 */
@Composable
internal fun VaultPane(session: PlaceSession?, onBack: () -> Unit) {
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val repo = remember(session) { session?.api?.let(::VaultRepository) }
    val home by (session?.home?.state ?: remember { MutableStateFlow(null) }).collectAsStateWithLifecycle()
    var items by remember(session) { mutableStateOf<List<VaultItem>?>(null) }
    var failed by remember(session) { mutableStateOf(false) }
    var partly by remember(session) { mutableStateOf(false) }
    var refused by remember(session) { mutableStateOf(false) }
    var loading by remember(session) { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var open by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(repo, attempt) {
        val r = repo ?: run { failed = true; return@LaunchedEffect }
        loading = true
        failed = try {
            val loaded = r.load()
            items = loaded.items
            partly = loaded.partly
            refused = false
            if (loaded.partly) haptics.play(Haptic.Error)
            false
        } catch (e: DuskException) {
            Log.w(TAG, "vault: ${e.javaClass.simpleName} ${e.detail}")
            haptics.play(Haptic.Error)
            refused = ownerOnly(e)
            true
        }
        loading = false
    }
    val bots = home?.bots.orEmpty()

    PaneStack(open, onClose = { open = null }, root = {
        SettingsPage("Vault", onBack) {
            val list = items
            when {
                list == null && failed -> item(key = "error") {
                    SettingsSection {
                        if (refused) NoticeRow(title = "Couldn't open your vault", body = OWNER_ONLY, action = null, onAction = {})
                        else NoticeRow(
                            title = "Couldn't open your vault",
                            body = "Your computer didn't answer in time. Check it's online, then try again.",
                            action = "Try again",
                            onAction = { haptics.play(Haptic.Selection); attempt++ },
                            busy = loading,
                        )
                    }
                }
                list == null -> item(key = "loading") { SettingsSection { repeat(3) { SkeletonRow(listOf(0.5f, 0.62f, 0.44f)[it]) } } }
            }
            if (list != null && partly) item(key = "partly") {
                SettingsSection(Modifier.padding(bottom = 20.dp)) {
                    NoticeRow(
                        title = "Part of your vault didn't load",
                        body = "The items below still work.",
                        action = "Try again",
                        onAction = { haptics.play(Haptic.Selection); attempt++ },
                        busy = loading,
                    )
                }
            }
            when {
                list == null || (list.isEmpty() && partly) -> Unit
                list.isEmpty() -> item(key = "empty") {
                    SettingsSection(hint = { SectionHint(ADD_ON_COMPUTER) }) {
                        QuietRow("Your vault is empty. Save a login once and your bots can sign in for you.")
                    }
                }
                else -> item(key = "items") {
                    SettingsSection(hint = { SectionHint(ADD_ON_COMPUTER) }) {
                        list.forEach { entry ->
                            SettingsRow(
                                entry.title.ifBlank { "Untitled" },
                                detail = "${account(entry)}\n${who(entry.bots, bots)}",
                                leading = { VaultTile() },
                                onClick = { open = key(entry) },
                            )
                        }
                    }
                }
            }
        }
    }) { k ->
        VaultPage(
            entry = items?.firstOrNull { key(it) == k },
            bots = bots,
            onBack = { open = null },
            onDelete = { entry, onDone ->
                val r = repo
                if (r == null) onDone("Could not delete this item. Try again.") else scope.launch {
                    val failure = try {
                        r.delete(entry)
                        items = items?.filterNot { key(it) == key(entry) }
                        open = null
                        null
                    } catch (e: DuskException) {
                        Log.w(TAG, "vault delete: ${e.javaClass.simpleName} ${e.detail}")
                        haptics.play(Haptic.Error)
                        if (ownerOnly(e)) OWNER_ONLY else "Could not delete this item. Try again."
                    }
                    onDone(failure)
                }
            },
        )
    }
}

private const val ADD_ON_COMPUTER = "To add a login, open dusk bot on your computer and go to Settings, Logins."

private fun key(entry: VaultItem) = "${if (entry is VaultItem.Login) "login" else "secret"}:${entry.id}"

private fun account(entry: VaultItem): String = when (entry) {
    is VaultItem.Login -> entry.login.username.ifBlank { "No username saved" }
    is VaultItem.Secret -> "Saved secret"
}

private fun who(access: VaultBots, bots: List<WireBot>): String = when (access) {
    VaultBots.All -> "All bots can use this"
    is VaultBots.Some -> if (access.ids.isEmpty()) "No bots can use this"
    else "Available to: ${access.ids.joinToString(", ") { id -> bots.firstOrNull { it.id == id }?.name ?: "Unknown bot" }}"
}

@Composable
private fun VaultTile() {
    val c = DuskTheme.colors
    Box(Modifier.size(32.dp).background(c.tonal, DuskShapes.capsule), contentAlignment = Alignment.Center) {
        Icon(painterResource(R.drawable.onb_ic_key), null, Modifier.size(18.dp), tint = c.inkSecondary)
    }
}

@Composable
private fun VaultPage(entry: VaultItem?, bots: List<WireBot>, onBack: () -> Unit, onDelete: (VaultItem, onDone: (failure: String?) -> Unit) -> Unit) {
    var asking by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    SettingsPage(entry?.title?.ifBlank { null } ?: "Vault", onBack) {
        if (entry == null) {
            item(key = "gone") { SettingsSection { QuietRow("This item is no longer in your vault.") } }
            return@SettingsPage
        }
        item(key = "about") {
            SettingsSection {
                SettingsRow("Account", detail = account(entry))
                SettingsRow("Bot access", detail = who(entry.bots, bots))
            }
        }
        item(key = "delete") {
            val readOnly = entry is VaultItem.Login && entry.login.readOnly
            if (readOnly) {
                SettingsSection(Modifier.padding(top = 24.dp)) { QuietRow("Manage this login in 1Password.") }
            } else {
                SettingsSection(Modifier.padding(top = 24.dp)) {
                    SettingsRow("Delete", danger = true, chevron = false, onClick = { failure = null; asking = true })
                }
            }
        }
    }
    if (asking && entry != null) {
        SettingsAlert(
            title = "Delete “${entry.title.ifBlank { "this item" }}”?",
            body = "Your bots can't use it anymore. This can't be undone.",
            action = "Delete",
            busy = busy,
            failure = failure,
            onAction = {
                busy = true
                onDelete(entry) { why -> busy = false; failure = why; if (why == null) asking = false }
            },
            onDismiss = { asking = false },
        )
    }
}

private const val TAG = "Dusk"
