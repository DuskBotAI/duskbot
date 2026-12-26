package bot.dusk.mobile.ui.settings

import android.content.Context
import android.content.SharedPreferences
import android.app.LocaleManager
import android.content.res.Resources
import android.os.Build
import android.os.LocaleList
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
import bot.dusk.core.data.languageTag
import bot.dusk.core.data.serverLanguage
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.Locale

/**
 * The language picked on this phone (`dusk-language`); null until one is picked, so the place's own language applies.
 * The phone keeps its own: it is never sent to the place (the server learns a person's language from the desktop's
 * presence pings, which this phone's presence does not carry).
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

/**
 * Makes dates and numbers follow [code]; the app's words stay as they are. On Android 13 and later it is the app's own
 * language, which the system keeps; before that it is this run's default, set again at each start by
 * [applySavedLanguage]. "" gives the phone's own back.
 */
internal fun applyLanguage(context: Context, code: String) {
    val tag = languageTag(code)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val manager = context.getSystemService(LocaleManager::class.java) ?: return
        val next = if (tag == null) LocaleList.getEmptyLocaleList() else LocaleList.forLanguageTags(tag)
        if (manager.applicationLocales != next) manager.applicationLocales = next
    } else {
        Locale.setDefault(tag?.let(Locale::forLanguageTag) ?: Resources.getSystem().configuration.locales[0])
    }
}

/** At start, before Android 13: the pick saved on this phone becomes this run's default again. */
internal fun applySavedLanguage(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) return
    LanguagePrefs.get(context).choice.value?.let { applyLanguage(context, it) }
}

/** What the Language row says it changes. */
internal const val LANGUAGE_DETAIL = "Changes how dates and numbers look on this phone"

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

/** Language: System, then each language the apps ship, the one in effect checked. A pick applies to dates and numbers at once. */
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
                        applyLanguage(context, language.code)
                    }
                }
            }
        }
    }
}
