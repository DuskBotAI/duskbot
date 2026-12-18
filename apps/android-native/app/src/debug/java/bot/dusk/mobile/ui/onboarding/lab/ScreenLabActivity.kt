package bot.dusk.mobile.ui.onboarding.lab

import bot.dusk.mobile.ui.glass.ProvideDuskGlass
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.onboarding.OnboardingLab
import bot.dusk.mobile.ui.settings.SettingsLab
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.TextSize
import bot.dusk.mobile.ui.voice.VoiceLab

/**
 * Debug builds only: opens one screen or state on its own so it can be screenshotted.
 * `adb shell am start -n bot.dusk.mobile/.ui.onboarding.lab.ScreenLabActivity --es screen settings[:pane] --ez dark true`
 * Screens: `onboarding[:state]`, `settings[:pane]`, `voice[:state]`, `profile[:tab[:page]]` (with `--es botId --es threadId`).
 * `--es accountOrigin http://10.0.2.2:PORT` points account sign-in at a local stand-in (empty string clears it).
 */
class ScreenLabActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        val dusk = (application as DuskApplication).dusk
        intent.getStringExtra("accountOrigin")?.let { AccountStore.get(this).setDebugOrigin(it.ifEmpty { null }) }
        val screen = intent.getStringExtra("screen").orEmpty()
        val dark = intent.getBooleanExtra("dark", false)
        val size = intent.getStringExtra("textSize")?.let { s -> TextSize.entries.firstOrNull { it.name.equals(s, true) } } ?: TextSize.System
        val name = screen.substringBefore(':')
        val state = screen.substringAfter(':', "")
        setContent {
            bot.dusk.mobile.ui.onboarding.parts.SystemBarsFor(dark)
            DuskTheme(dark = dark, textSize = size) {
                ProvideDuskGlass {
                    Box(Modifier.fillMaxSize().background(DuskTheme.colors.app)) {
                        when (name) {
                            "settings" -> SettingsLab(dusk, state, onBack = ::finish)
                            "profile" -> bot.dusk.mobile.ui.profile.ProfileLab(dusk, state, intent.getStringExtra("botId"), intent.getStringExtra("threadId"), onBack = ::finish)
                            "voice" -> VoiceLab(dusk, state, intent.getStringExtra("botId"), intent.getStringExtra("threadId"), onBack = ::finish)
                            else -> OnboardingLab(dusk, state, intent.getStringExtra("link"), onBack = ::finish)
                        }
                    }
                }
            }
        }
    }
}
