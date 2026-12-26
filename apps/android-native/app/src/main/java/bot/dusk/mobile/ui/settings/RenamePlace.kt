package bot.dusk.mobile.ui.settings

import androidx.activity.compose.BackHandler
import android.util.Log
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.account.ComputerAction
import bot.dusk.core.place.PlaceStore
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.home.placeName
import bot.dusk.mobile.ui.onboarding.parts.DuskField
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch

/** The Settings page that renames one place, pushed with its id. */
internal data class RenamePlaceKey(val placeId: String)

/**
 * Renames a place. The name always changes on this phone; when the place is also one of the account's computers, the
 * account learns the new name too, so the account's other devices show it.
 */
@Composable
internal fun RenamePlacePane(dusk: Dusk, account: AccountStore, placeId: String, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val places by dusk.places.places.collectAsStateWithLifecycle()
    val accountPlaces by account.places.collectAsStateWithLifecycle()
    val place = places.firstOrNull { it.id == placeId }
    val shown = place?.let(::placeName).orEmpty()
    var name by remember(placeId) { mutableStateOf(readableWorkspace(place?.label).orEmpty()) }
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    val clean = PlaceStore.cleanLabel(name)
    val changed = clean != null && clean != place?.label

    val save: () -> Unit = save@{
        if (place == null || clean == null || !changed || busy) return@save
        busy = true
        failure = null
        scope.launch {
            if (!dusk.places.rename(place.id, clean)) {
                haptics.play(Haptic.Error)
                failure = "That name couldn't be saved. Try another one."
                busy = false
                return@launch
            }
            val computer = accountPlaces?.computers?.firstOrNull { it.environmentId != null && it.environmentId == place.environmentId }
            if (computer != null && account.signedIn) {
                val outcome = account.accountClient().renameComputer(computer.id, clean)
                if (outcome == ComputerAction.Ok) account.loadPlaces() else Log.w(TAG, "rename computer: $outcome")
            }
            haptics.play(Haptic.Success)
            busy = false
            onBack()
        }
    }

    // the account learns the new name after this phone does: leaving halfway would rename it here only
    BackHandler(busy) {}
    SettingsPage("Rename", { if (!busy) onBack() }) {
        if (place == null) {
            item("gone") { SettingsSection { QuietGone() } }
            return@SettingsPage
        }
        item("field") {
            Column(Modifier.padding(horizontal = 16.dp)) {
                DuskField(
                    name,
                    { name = it.take(MAX_TYPED) ; failure = null },
                    "Name",
                    placeholder = shown,
                    invalid = clean == null,
                    autoFocus = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { save() }),
                )
            }
        }
        item("save") {
            Column(Modifier.padding(horizontal = 16.dp).padding(top = 24.dp)) {
                PrimaryButton("Save", save, Modifier.fillMaxWidth(), enabled = changed && !busy, busy = busy)
                failure?.let {
                    Text(it, style = DuskType.detail, color = c.danger, modifier = Modifier.padding(top = 8.dp, start = 4.dp).semantics { liveRegion = LiveRegionMode.Assertive })
                }
            }
        }
    }
}

@Composable
private fun QuietGone() {
    NoticeRow("This place is gone", "It was removed from this phone.", null, {})
}

/** room to type past 60 so a paste is cut, not refused; [PlaceStore.cleanLabel] keeps the first 60 */
private const val MAX_TYPED = 80
private const val TAG = "Dusk"
