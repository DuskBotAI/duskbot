package bot.dusk.mobile.ui.settings

import android.content.Context
import android.content.SharedPreferences
import android.os.PowerManager
import android.provider.Settings
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.ui.home.PlaceStyle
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

    private val _reduceEffects = MutableStateFlow(prefs.getString(REDUCE_EFFECTS, null)?.let { it == "on" })
    /** "Reduce effects": null follows the phone (battery saver, animations off); true or false is the person's choice. */
    val reduceEffects: StateFlow<Boolean?> = _reduceEffects.asStateFlow()

    fun setReduceEffects(on: Boolean) {
        _reduceEffects.value = on
        prefs.edit().putString(REDUCE_EFFECTS, if (on) "on" else "off").apply()
    }

    private val _placeStyle = MutableStateFlow(
        (if (BuildConfig.DEBUG) PlaceStyle.entries.firstOrNull { it.name == prefs.getString(PLACE_STYLE, null) } else null) ?: PlaceStyle.Readout,
    )
    /** The top-right place control's look; only a debug build can change it (the screen lab). */
    val placeStyle: StateFlow<PlaceStyle> = _placeStyle.asStateFlow()

    fun setPlaceStyle(value: PlaceStyle) {
        if (!BuildConfig.DEBUG) return
        _placeStyle.value = value
        prefs.edit().putString(PLACE_STYLE, value.name).apply()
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
        private const val PLACE_STYLE = "debug.placeStyle"
        private const val REDUCE_EFFECTS = "dusk.mobile.reduceEffects"

        @Volatile private var instance: PhonePrefs? = null

        fun get(context: Context): PhonePrefs =
            instance ?: synchronized(this) { instance ?: PhonePrefs(context.applicationContext).also { instance = it } }

        private fun textSizeOf(wire: String?): TextSize = TextSize.entries.firstOrNull { it.wire == wire } ?: TextSize.System
    }
}

/** The web app's stored name for a text size: `system`, `small`, `default`, `large`, `larger`. */
val TextSize.wire: String get() = name.lowercase()

/** Whether the phone itself asks for fewer effects: battery saver on, or animations turned off. */
fun systemReducesEffects(context: Context): Boolean {
    val power = context.getSystemService(PowerManager::class.java)
    if (power?.isPowerSaveMode == true) return true
    return Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
}

/** [systemReducesEffects], checked again whenever the screen comes back. */
@Composable
fun rememberSystemReduced(): Boolean {
    val context = LocalContext.current
    var reduced by remember { mutableStateOf(systemReducesEffects(context)) }
    LifecycleResumeEffect(Unit) {
        reduced = systemReducesEffects(context)
        onPauseOrDispose { }
    }
    return reduced
}

/** Whether glass, morphs and breathing lamps stay off: the person's "Reduce effects" choice, else the phone's. */
@Composable
fun rememberReduceEffects(): Boolean {
    val context = LocalContext.current
    val choice by PhonePrefs.get(context).reduceEffects.collectAsStateWithLifecycle()
    return choice ?: rememberSystemReduced()
}
