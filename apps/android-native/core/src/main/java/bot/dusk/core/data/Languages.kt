package bot.dusk.core.data

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

/** A language the app can be set to; [code] "" is the phone's own (System). */
data class Language(val code: String, val label: String)

/** The choices, System first, then the packs the apps ship (src/locales/index.ts localeChoices), in its order. */
val LANGUAGES: List<Language> = listOf(
    Language("", "System"),
    Language("en", "English"),
    Language("de", "Deutsch"),
    Language("es", "Español"),
    Language("fr", "Français"),
    Language("hi", "हिन्दी"),
    Language("ja", "日本語"),
    Language("pt-br", "Português (Brasil)"),
    Language("zh", "简体中文"),
    Language("zh-tw", "繁體中文（台灣）"),
    Language("uk", "Українська"),
    Language("vi", "Tiếng Việt"),
    Language("tr", "Türkçe"),
    Language("pl", "Polski"),
    Language("ru", "Русский"),
    Language("it", "Italiano"),
    Language("ko", "한국어"),
)

/** The key the phone keeps its own choice under (src/lib/language-preference.ts LANGUAGE_KEY). */
const val LANGUAGE_KEY = "dusk-language"

/** The phone's own choice, else the place's `config.language`, else "" (System). */
fun effectiveLanguage(choice: String?, serverDefault: String?): String = choice ?: serverDefault ?: ""

/** `config.language` of `GET /api/config`, when it is a string. */
fun serverLanguage(config: JsonObject?): String? = (config?.get("language") as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull

/** What the Language row shows for [code]: its own name, or System for "" and anything unknown. */
fun languageLabel(code: String): String = LANGUAGES.firstOrNull { it.code == code }?.label ?: "System"

/** The BCP 47 tag the phone's own locale takes for [code] ("pt-br" is "pt-BR"), or null for "" (System) and anything unknown. */
fun languageTag(code: String): String? {
    if (code.isEmpty() || LANGUAGES.none { it.code == code }) return null
    val parts = code.split('-')
    return (listOf(parts[0]) + parts.drop(1).map { it.uppercase() }).joinToString("-")
}
