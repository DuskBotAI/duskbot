package bot.dusk.core.chat

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull

// JSON as the web app reads it: a missing member is null all the way down, and "truthy" is JavaScript's

internal operator fun JsonElement?.get(key: String): JsonElement? = (this as? JsonObject)?.get(key)
internal fun JsonElement?.list(): List<JsonElement> = (this as? JsonArray).orEmpty()
internal fun JsonElement?.string(): String? = (this as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
internal fun JsonElement?.words(): String? = string().words()

/** Trimmed of plain spaces only, since a command's reader must see zero-width ones; null when nothing is left. */
internal fun String?.words(): String? = this?.trim(' ', '\n', '\r', '\t')?.ifEmpty { null }

internal val JsonElement?.truthy: Boolean
    get() = when (this) {
        null, JsonNull -> false
        is JsonPrimitive -> if (isString) content.isNotEmpty() else booleanOrNull ?: ((doubleOrNull ?: 0.0) != 0.0)
        else -> true
    }
