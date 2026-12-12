package bot.dusk.mobile

import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import bot.dusk.core.links.OutsideLink
import bot.dusk.mobile.system.Launches
import bot.dusk.mobile.ui.DuskApp
import bot.dusk.mobile.ui.onboarding.PendingLink
import bot.dusk.mobile.ui.onboarding.parts.SystemBarsFor
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.theme.DuskTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val app get() = application as DuskApplication

    override fun onCreate(savedInstanceState: Bundle?) {
        // the splash stays until the saved places are read, so a linked phone never flashes Welcome on a cold start
        val opened = SystemClock.uptimeMillis()
        installSplashScreen().setKeepOnScreenCondition { !app.dusk.started.value && SystemClock.uptimeMillis() - opened < SPLASH_HOLD_MS }
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        handle(intent, fresh = savedInstanceState == null)
        val prefs = PhonePrefs.get(this)
        setContent {
            val appearance by prefs.appearance.collectAsStateWithLifecycle()
            val textSize by prefs.textSize.collectAsStateWithLifecycle()
            val haptics by prefs.haptics.collectAsStateWithLifecycle()
            val dark = appearance.dark(isSystemInDarkTheme())
            SystemBarsFor(dark)
            DuskTheme(dark = dark, textSize = textSize, haptics = haptics) { DuskApp(app.dusk) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent?, fresh: Boolean = true) {
        intent ?: return
        // debug only: `adb shell am start -n bot.dusk.mobile/.MainActivity --es duskUrl http://10.0.2.2:PORT --es duskToken dusk_sess_…`
        val url = intent.getStringExtra(EXTRA_URL)
        val token = intent.getStringExtra(EXTRA_TOKEN)
        if (BuildConfig.DEBUG && url != null && token != null) {
            intent.removeExtra(EXTRA_TOKEN)
            lifecycleScope.launch {
                runCatching { app.dusk.addWithToken(url, token) }.onFailure { Log.w(DuskApplication.TAG, "debug place failed: ${it.javaClass.simpleName}") }
            }
            return
        }
        // a recreated activity (rotation, theme) keeps its screens, and one reopened from Recents replays the intent that
        // first opened it: either way the launch already ran
        val replay = !fresh || (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
        Launches.parse(this, intent)?.let { if (!replay) Launches.post(it); return }
        val link = intent.dataString
        if (replay || intent.action != Intent.ACTION_VIEW || link == null) return
        // pairing and sign-in links are asked about on screen; nothing links or switches place from here
        when (val outside = OutsideLink.classify(link)) {
            is OutsideLink.Pair -> PendingLink.offer(outside.link)
            is OutsideLink.SignIn -> PendingLink.offerSignIn(outside.input)
            else -> Unit
        }
    }

    private companion object {
        const val EXTRA_URL = "duskUrl"
        const val EXTRA_TOKEN = "duskToken"
        const val SPLASH_HOLD_MS = 1_500L
    }
}
