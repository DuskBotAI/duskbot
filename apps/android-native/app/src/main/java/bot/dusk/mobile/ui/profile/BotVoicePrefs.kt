package bot.dusk.mobile.ui.profile

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** A bot's voice-chat speed and language, kept on this phone only. */
internal class BotVoicePrefs(context: Context) {
    private val store = context.getSharedPreferences("bot_voice_prefs", Context.MODE_PRIVATE)
    private val flows = HashMap<String, MutableStateFlow<Pair<String, String>>>()

    fun of(botId: String): StateFlow<Pair<String, String>> = flow(botId).asStateFlow()

    fun setSpeed(botId: String, speed: String) = write(botId, speed = speed)
    fun setLanguage(botId: String, language: String) = write(botId, language = language)

    private fun flow(botId: String) = synchronized(flows) {
        flows.getOrPut(botId) {
            val speed = store.getString("$botId.speed", null)?.takeIf { it in SPEEDS } ?: "1"
            val language = store.getString("$botId.language", null)?.takeIf { l -> LANGUAGES.any { it.first == l } } ?: "auto"
            MutableStateFlow(speed to language)
        }
    }

    private fun write(botId: String, speed: String? = null, language: String? = null) {
        val f = flow(botId)
        val next = (speed ?: f.value.first) to (language ?: f.value.second)
        store.edit { putString("$botId.speed", next.first).putString("$botId.language", next.second) }
        f.value = next
    }

    companion object {
        val SPEEDS = listOf("0.5", "0.75", "1", "1.25", "1.5", "2")
        val LANGUAGES = listOf(
            "auto" to "Auto-detect", "en" to "English", "ar-EG" to "Arabic (Egypt)", "ar-SA" to "Arabic (Saudi Arabia)",
            "ar-AE" to "Arabic (United Arab Emirates)", "bn" to "Bengali", "ca" to "Catalan", "zh-CN" to "Chinese (Simplified)",
            "da" to "Danish", "nl" to "Dutch", "fi" to "Finnish", "fr" to "French", "de" to "German", "hi" to "Hindi",
            "hu" to "Hungarian", "id" to "Indonesian", "it" to "Italian", "ja" to "Japanese", "ko" to "Korean", "pl" to "Polish",
            "pt-BR" to "Portuguese (Brazil)", "pt-PT" to "Portuguese (Portugal)", "ru" to "Russian", "es-MX" to "Spanish (Mexico)",
            "es-ES" to "Spanish (Spain)", "sv" to "Swedish", "th" to "Thai", "tr" to "Turkish", "vi" to "Vietnamese",
        )

        fun speedLabel(speed: String) = "${speed}x"
        fun languageLabel(code: String) = LANGUAGES.firstOrNull { it.first == code }?.second ?: "Auto-detect"
    }
}
