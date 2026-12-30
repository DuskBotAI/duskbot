package bot.dusk.core.account

import bot.dusk.core.storage.KeyValueStore
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/** The account service a build signs in to: dusk.bot, or the preview stack when someone testing chose it. */
object AccountEnvironment {
    const val PRODUCTION = "https://dusk.bot"
    const val PREVIEW = "https://preview.dusk.bot"
    const val KEY = "dusk.mobile.environment"

    suspend fun origin(prefs: KeyValueStore): String = if (prefs.get(KEY) == "preview") PREVIEW else PRODUCTION

    suspend fun choose(origin: String, prefs: KeyValueStore) = prefs.put(KEY, if (origin == PREVIEW) "preview" else null)

    /** A short name for any service but dusk.bot itself, so a phone on another stack always says so. */
    fun name(origin: String): String? = when (origin) {
        PRODUCTION -> null
        PREVIEW -> "Preview"
        else -> origin.toHttpUrlOrNull()?.host ?: origin
    }

    /** The service a sign-in link's `s=` names, when it is not [current]; null to go on here. */
    fun serviceSwitch(service: String?, current: String): String? {
        val wanted = when (service) {
            "production" -> PRODUCTION
            "preview" -> PREVIEW
            else -> null
        }
        return wanted?.takeIf { it != current }
    }
}
