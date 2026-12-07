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

/**
 * Debug lab entry (ScreenLabActivity). [pane]: empty opens Settings itself; `textsize`, `model`, `sharing` open that page;
 * `signout`, `delete` open that question; `identity`, `computers`, `notifications`, `phone`, `model-row`, `privacy`,
 * `about`, `account` scroll the list there; `stub-signin` signs in against a local account stand-in first (only when the
 * account origin is a local address).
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
