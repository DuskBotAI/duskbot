package bot.dusk.mobile.ui.settings

import android.util.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import bot.dusk.core.Dusk
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.ui.account.AccountStore
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.ui.home.PlaceBoard
import bot.dusk.mobile.ui.home.PlaceCard
import bot.dusk.mobile.ui.home.PlaceControl
import bot.dusk.mobile.ui.home.PlaceKind
import bot.dusk.mobile.ui.home.PlaceLamp
import bot.dusk.mobile.ui.home.PlaceStyle
import bot.dusk.mobile.ui.home.PlaceView
import bot.dusk.mobile.ui.home.YouDisc
import bot.dusk.mobile.ui.home.placeSurface
import androidx.compose.foundation.layout.Spacer
import bot.dusk.mobile.ui.home.rememberPlaceStyle
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType

/**
 * Debug lab entry (ScreenLabActivity). [pane]: empty opens Settings itself; `textsize`, `model`, `sharing` open that page;
 * `signout`, `delete` open that question; `identity`, `computers`, `notifications`, `phone`, `model-row`, `privacy`,
 * `about`, `account` scroll the list there; `stub-signin` signs in against a local account stand-in first (only when the
 * account origin is a local address). `search-<words>` opens it with that query typed. `placestyle-<pill|lamp|readout>`
 * picks the top-right place control's look for this debug install; `placegallery` shows every look in every state;
 * `placecard-<online|waking|asleep|offline>` shows the place card open.
 */
@Composable
fun SettingsLab(dusk: Dusk, pane: String, onBack: () -> Unit) {
    val context = LocalContext.current
    var ready by remember { mutableStateOf(pane != "stub-signin") }
    if (pane == "stub-signin") {
        LaunchedEffect(Unit) {
            val account = AccountStore.get(context)
            account.load()
            val local = account.origin.startsWith("http://10.0.2.2") || account.origin.startsWith("http://127.0.0.1")
            if (BuildConfig.DEBUG && local && !account.signedIn) {
                runCatching {
                    account.emailStart("sam@example.com")
                    account.emailVerify("12345678")
                }.onFailure { Log.w("Dusk", "stub sign-in failed: ${it.javaClass.simpleName}") }
            }
            ready = true
        }
    }
    if (!ready) return
    if (pane.startsWith("placestyle-")) {
        val prefs = remember { PhonePrefs.get(context) }
        LaunchedEffect(pane) { PlaceStyle.entries.firstOrNull { it.name.equals(pane.removePrefix("placestyle-"), true) }?.let(prefs::setPlaceStyle) }
        PlaceGallery()
        return
    }
    if (pane.startsWith("search-")) { SettingsHost(dusk, onBack, query = pane.removePrefix("search-").replace('_', ' ')); return }
    if (pane == "placegallery") { PlaceGallery(); return }
    if (pane.startsWith("placecard-")) { PlaceCardLab(pane.removePrefix("placecard-")); return }
    when (pane) {
        "textsize" -> SettingsHost(dusk, onBack, startPane = SettingsPane.TextSize)
        "model" -> SettingsHost(dusk, onBack, startPane = SettingsPane.Model)
        "sharing" -> SettingsHost(dusk, onBack, startPane = SettingsPane.Sharing)
        "signout" -> SettingsHost(dusk, onBack, startAsk = SettingsAsk.SignOut, scrollTo = "account")
        "delete" -> SettingsHost(dusk, onBack, startAsk = SettingsAsk.Delete, scrollTo = "account")
        "model-row" -> SettingsHost(dusk, onBack, scrollTo = "model")
        "", "stub-signin" -> SettingsHost(dusk, onBack)
        else -> SettingsHost(dusk, onBack, scrollTo = pane)
    }
}

private val labPlaces = listOf(
    PlaceView("vps", "prod-vps", PlaceKind.Server, PlaceLamp.Online, current = true),
    PlaceView("cloud", "Studio cloud", PlaceKind.Cloud, PlaceLamp.Waking, current = true),
    PlaceView("cloud2", "Studio cloud", PlaceKind.Cloud, PlaceLamp.Asleep, current = true),
    PlaceView("mac", "MacBook Pro", PlaceKind.Mac, PlaceLamp.Offline, current = true),
)

/** Every look of the top-right place control (A, B, C) in four states, each on a copy of Home's bar. */
@Composable
private fun PlaceGallery() {
    val c = DuskTheme.colors
    val picked = rememberPlaceStyle()
    Column(Modifier.fillMaxSize().background(c.app).windowInsetsPadding(WindowInsets.statusBars).verticalScroll(rememberScrollState()).padding(vertical = 8.dp)) {
        PlaceStyle.entries.forEachIndexed { i, style ->
            Text(
                "${'A' + i}  ${style.name}${if (style == picked) ", in use" else ""}",
                style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(start = 20.dp, top = 14.dp, bottom = 2.dp),
            )
            labPlaces.forEach { view ->
                Row(
                    Modifier.fillMaxWidth().height(60.dp).padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    YouDisc {}
                    Spacer(Modifier.weight(1f))
                    PlaceControl(view, style, onClick = {})
                }
            }
        }
    }
}

/** The place card open over a stand-in Home, with the current place in [state] and two others to switch to. */
@Composable
private fun PlaceCardLab(state: String) {
    val c = DuskTheme.colors
    val current = when (state) {
        "waking" -> labPlaces[1]
        "asleep" -> labPlaces[2]
        "offline" -> labPlaces[3]
        else -> labPlaces[0]
    }
    val others = listOf(
        PlaceView("o1", "MacBook Pro", PlaceKind.Mac, PlaceLamp.Online, current = false),
        PlaceView("o2", "Studio cloud", PlaceKind.Cloud, PlaceLamp.Asleep, current = false),
    ).filterNot { it.name == current.name }
    val board = PlaceBoard(current, others)
    Box(Modifier.fillMaxSize().background(c.app)) {
        Box(Modifier.fillMaxSize().background(c.scrim.copy(alpha = 0.22f)))
        Box(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(top = 6.dp, start = 12.dp, end = 12.dp), contentAlignment = Alignment.TopEnd) {
            Box(Modifier.width(420.dp).placeSurface(RoundedCornerShape(28.dp))) {
                PlaceCard(board, onSwitch = {}, onWake = {}, onRetry = {}, onLink = {}, onManage = {})
            }
        }
    }
}
