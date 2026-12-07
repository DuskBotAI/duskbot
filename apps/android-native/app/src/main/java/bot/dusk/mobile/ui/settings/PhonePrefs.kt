package bot.dusk.mobile.ui.settings

import android.content.Context
import android.content.SharedPreferences
import bot.dusk.mobile.ui.theme.TextSize
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Light, dark or the phone's own scheme, stored as the web app's `dusk.mobile.appearance` values. */
enum class Appearance(val wire: String) {
    System("system"), Light("light"), Dark("dark");

    /** Whether the theme should be dark, given the phone's own setting. */
    fun dark(systemDark: Boolean): Boolean = when (this) {
        System -> systemDark
        Light -> false
        Dark -> true
    }

    companion object {
        fun of(wire: String?): Appearance = entries.firstOrNull { it.wire == wire } ?: System
    }
}

/** The answer to "Sharing with your AI" on this phone (`dusk.mobile.aiConsent`). */
enum class AiConsent(val wire: String) {
    Unset("unset"), Allowed("allowed"), Declined("declined");

    companion object {
        fun of(wire: String?): AiConsent = entries.firstOrNull { it.wire == wire } ?: Unset
    }
}

/**
 * Choices that belong to this phone, not to a place or an account: appearance, text size, haptics and AI sharing. One per
 * process ([get]); every value is a StateFlow so the theme and Settings follow a change at once.
 */
class PhonePrefs private constructor(context: Context) {
    private val prefs: SharedPreferences = context.applicationContext.getSharedPreferences("dusk_phone", Context.MODE_PRIVATE)

    private val _appearance = MutableStateFlow(Appearance.of(prefs.getString(APPEARANCE, null)))
    val appearance: StateFlow<Appearance> = _appearance.asStateFlow()

    private val _textSize = MutableStateFlow(textSizeOf(prefs.getString(TEXT_SIZE, null)))
    val textSize: StateFlow<TextSize> = _textSize.asStateFlow()

    private val _haptics = MutableStateFlow(prefs.getString(HAPTICS, "on") != "off")
    val haptics: StateFlow<Boolean> = _haptics.asStateFlow()

    private val _aiConsent = MutableStateFlow(AiConsent.of(prefs.getString(AI_CONSENT, null)))
    val aiConsent: StateFlow<AiConsent> = _aiConsent.asStateFlow()

    fun setAppearance(value: Appearance) {
        _appearance.value = value
        prefs.edit().putString(APPEARANCE, value.wire).apply()
    }

    fun setTextSize(value: TextSize) {
        _textSize.value = value
        prefs.edit().putString(TEXT_SIZE, value.wire).apply()
    }

    fun setHaptics(on: Boolean) {
        _haptics.value = on
        prefs.edit().putString(HAPTICS, if (on) "on" else "off").apply()
    }

    fun setAiConsent(value: AiConsent) {
        _aiConsent.value = value
        prefs.edit().putString(AI_CONSENT, value.wire).apply()
    }

    /** Whether this phone already asked for the notification permission once, so a refusal reads as "off in settings". */
    internal var askedNotifications: Boolean
        get() = prefs.getBoolean(NOTIFY_ASKED, false)
        set(value) { prefs.edit().putBoolean(NOTIFY_ASKED, value).apply() }

    companion object {
        private const val APPEARANCE = "dusk.mobile.appearance"
        private const val TEXT_SIZE = "dusk.mobile.textSize"
        private const val HAPTICS = "dusk.mobile.haptics"
        private const val AI_CONSENT = "dusk.mobile.aiConsent"
        private const val NOTIFY_ASKED = "dusk.mobile.notifyAsked"

        @Volatile private var instance: PhonePrefs? = null

        fun get(context: Context): PhonePrefs =
            instance ?: synchronized(this) { instance ?: PhonePrefs(context.applicationContext).also { instance = it } }

        private fun textSizeOf(wire: String?): TextSize = TextSize.entries.firstOrNull { it.wire == wire } ?: TextSize.System
    }
}

/** The web app's stored name for a text size: `system`, `small`, `default`, `large`, `larger`. */
val TextSize.wire: String get() = name.lowercase()
