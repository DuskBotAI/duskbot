package bot.dusk.mobile.ui.settings

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.LANGUAGES
import bot.dusk.core.data.LANGUAGE_KEY
import bot.dusk.core.data.SettingsState
import bot.dusk.core.data.effectiveLanguage
import bot.dusk.core.data.languageLabel
import bot.dusk.core.data.serverLanguage
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * The language picked on this phone (`dusk-language`); null until one is picked, so the place's own language applies.
 * The phone keeps its own: it is never sent to the place.
 */
internal class LanguagePrefs private constructor(context: Context) {
    private val prefs: SharedPreferences = context.applicationContext.getSharedPreferences("dusk_phone", Context.MODE_PRIVATE)
    private val _choice = MutableStateFlow(prefs.getString(LANGUAGE_KEY, null))
    val choice: StateFlow<String?> = _choice.asStateFlow()

    fun set(code: String) {
        _choice.value = code
        prefs.edit().putString(LANGUAGE_KEY, code).apply()
    }

    companion object {
        @Volatile private var instance: LanguagePrefs? = null

        fun get(context: Context): LanguagePrefs =
            instance ?: synchronized(this) { instance ?: LanguagePrefs(context.applicationContext).also { instance = it } }
    }
}

/** The language in effect: this phone's pick, else the place's, else "" (System). */
@Composable
internal fun rememberLanguage(session: PlaceSession?): String {
    val context = LocalContext.current
    val choice by remember { LanguagePrefs.get(context) }.choice.collectAsStateWithLifecycle()
    val settings by (session?.settings?.state ?: remember { MutableStateFlow(SettingsState()) }).collectAsStateWithLifecycle()
    return effectiveLanguage(choice, serverLanguage(settings.config))
}

/** What the Language row shows on the Settings list. */
@Composable
internal fun rememberLanguageLabel(session: PlaceSession?): String = languageLabel(rememberLanguage(session))

/** Language: System, then each language the apps ship, the one in effect checked. */
@Composable
internal fun LanguagePane(session: PlaceSession?, onBack: () -> Unit) {
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val prefs = remember { LanguagePrefs.get(context) }
    val current = rememberLanguage(session)
    SettingsPage("Language", onBack) {
        item(key = "choices") {
            SettingsSection {
                LANGUAGES.forEach { language ->
                    ChoiceRow(language.label, language.code == current) {
                        if (language.code != current) haptics.play(Haptic.Selection)
                        prefs.set(language.code)
                    }
                }
            }
        }
    }
}
