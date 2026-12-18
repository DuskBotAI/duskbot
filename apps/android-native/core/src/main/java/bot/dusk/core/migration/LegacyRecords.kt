package bot.dusk.core.migration

import bot.dusk.core.chat.OutboxEntry
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.Transport
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.longOrNull

internal class Decoded<T>(val items: List<T>, val dropped: Int)

internal object LegacyRecords {
    private val KNOWN_ROUTES = setOf("https", "companion", "relay")

    fun array(raw: String?): JsonArray? = raw?.let { runCatching { DuskJson.parseToJsonElement(it) as? JsonArray }.getOrNull() }

    /**
     * Each record on its own: one that does not decode is dropped, never the list. A route of a kind this build does not
     * know is dropped from `via`, keeping the place. [strictRef] mirrors the Capacitor app's own read, which hid a record
     * whose `sessionRef` is not `token.<id>`.
     */
    fun places(raw: String?, strictRef: Boolean): Decoded<PlaceRecord> {
        val list = array(raw) ?: return Decoded(emptyList(), if (raw == null) 0 else 1)
        var dropped = 0
        val out = ArrayList<PlaceRecord>()
        for (element in list) {
            val record = place(element, strictRef)
            if (record == null) dropped++ else out += record
        }
        return Decoded(out, dropped)
    }

    private fun place(element: JsonElement, strictRef: Boolean): PlaceRecord? {
        val obj = element as? JsonObject ?: return null
        val id = obj.string("id")?.takeIf { it.isNotBlank() } ?: return null
        if (obj.string("environmentId").isNullOrBlank()) return null
        val ref = "token.$id"
        if (strictRef && obj.string("sessionRef") != ref) return null
        val via = (obj["via"] as? JsonArray)?.filter(::knownRoute)
        val fixed = JsonObject(buildMap {
            putAll(obj)
            put("sessionRef", JsonPrimitive(ref))
            if (via != null) put("via", JsonArray(via))
            if (obj["addedAt"] == null) put("addedAt", JsonPrimitive(0))
            if (obj["lastUsedAt"] == null) put("lastUsedAt", obj["addedAt"] ?: JsonPrimitive(0))
        })
        return try {
            DuskJson.decodeFromJsonElement(PlaceRecord.serializer(), fixed)
        } catch (e: SerializationException) {
            null
        } catch (e: IllegalArgumentException) {
            null
        }
    }

    private fun knownRoute(element: JsonElement): Boolean {
        val kind = (element as? JsonObject)?.string("kind") ?: return false
        if (kind !in KNOWN_ROUTES) return false
        return runCatching { DuskJson.decodeFromJsonElement(Transport.serializer(), element) }.isSuccess
    }

    /**
     * The Capacitor outbox (`{kind, ownerId, threadId, sendId, text, at, tries, replyToId?, mode?}`) as native
     * [OutboxEntry]s. Room sends and goal sends have no native form and are dropped.
     */
    fun outbox(raw: String?): Decoded<OutboxEntry> {
        val list = array(raw) ?: return Decoded(emptyList(), if (raw == null) 0 else 1)
        var dropped = 0
        val out = ArrayList<OutboxEntry>()
        for (element in list) {
            val entry = (element as? JsonObject)?.let(::send)
            if (entry == null) dropped++ else out += entry
        }
        return Decoded(out, dropped)
    }

    private fun send(obj: JsonObject): OutboxEntry? {
        if (obj.string("kind") != "bot") return null
        val mode = obj.string("mode")
        if (mode != null && mode != "chat") return null
        val botId = obj.string("ownerId")?.takeIf { it.isNotEmpty() } ?: return null
        val threadId = obj.string("threadId")?.takeIf { it.isNotEmpty() } ?: return null
        val sendId = obj.string("sendId")?.takeIf { it.isNotEmpty() } ?: return null
        val text = obj.string("text")?.takeIf { it.isNotEmpty() } ?: return null
        val at = (obj["at"] as? JsonPrimitive)?.longOrNull ?: return null
        val tries = (obj["tries"] as? JsonPrimitive)?.intOrNull ?: 0
        return OutboxEntry(sendId, botId, threadId, text, at, replyToId = obj.string("replyToId"), tries = tries)
    }

    private fun JsonObject.string(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
}
