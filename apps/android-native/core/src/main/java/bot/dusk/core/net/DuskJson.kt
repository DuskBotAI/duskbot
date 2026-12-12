package bot.dusk.core.net

import kotlinx.serialization.json.Json

val DuskJson: Json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    coerceInputValues = true
    encodeDefaults = false
}
