package bot.dusk.core.place

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.LinkCrypto
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/**
 * After a connect, asks the place for its routes now (protocol 1.6, src/mobile/connection/learn-routes.ts) and saves them,
 * so a changed address is learned instead of walked past forever, and a phone paired without a relay channel (on the
 * computer's Wi-Fi) gets one and keeps working away from home. Quiet: no answer keeps what is saved.
 */
class RouteLearner(private val places: PlaceStore) {
    @Serializable private data class RelayAsk(val pub: String, val verifier: String)

    suspend fun learn(record: PlaceRecord, api: ApiClient, working: Transport) {
        try {
            val answer = withTimeoutOrNull(15_000) {
                DuskJson.parseToJsonElement(api.send("GET", "/api/mobile/routes", background = true).text).jsonObject
            } ?: return
            val https = (answer["https"] as? JsonArray) ?: return
            val companionRaw = answer["companion"]
            if (companionRaw != null && companionRaw !is JsonNull && companionRaw !is JsonArray) return
            val now = parseRoutes(https) to (companionRaw as? JsonArray)?.let(::parseRoutes)
            val via = merged(record, now.first.filterIsInstance<Transport.Https>(), now.second?.filterIsInstance<Transport.Local>(), working)
            val relay = runCatching { healedRelay(record, answer, api) }.getOrNull()
            if (relay != null) places.setRoutes(record.id, via ?: saved(record), relay)
            else if (via != null) places.setRoutes(record.id, via)
        } catch (e: CancellationException) {
            throw e
        } catch (_: DuskException) {
            // an older place without the route, or no answer: the saved routes stay
        } catch (_: IllegalArgumentException) {
            // not the answer the route gives
        }
    }

    private suspend fun healedRelay(record: PlaceRecord, answer: JsonObject, api: ApiClient): RelayInfo? {
        if (!answer.containsKey("relay")) return null
        val said = answer["relay"]
        relayChannel(said)?.let { return if (same(record.relay, it)) null else it }
        if (said !is JsonNull) return null
        val keys = places.relaySecretsOrCreate(record.id)
        val opened = withTimeoutOrNull(20_000) {
            api.json<RelayAsk, JsonObject>("POST", "/api/mobile/relay", RelayAsk(keys.pub, LinkCrypto.sha256hex(keys.token)), background = true)
        } ?: return null
        return relayChannel(opened)?.takeIf { !same(record.relay, it) }
    }

    companion object {
        private val CHANNEL = Regex("^[a-z2-7]{10}$")
        private val AGENT_PUB = Regex("^[A-Za-z0-9_-]{43}$")
        private val BASE = Regex("^https?://[^/\\s]+$")

        fun saved(record: PlaceRecord): List<Transport> = record.via.ifEmpty {
            listOfNotNull(record.origin?.let { if (record.transport == "companion") Transport.Local(it) else Transport.Https(it) })
        }

        fun relayChannel(value: JsonElement?): RelayInfo? {
            val obj = value as? JsonObject ?: return null
            val base = (obj["base"] as? JsonPrimitive)?.contentOrNull?.takeIf(BASE::matches) ?: return null
            val channel = (obj["channel"] as? JsonPrimitive)?.contentOrNull?.takeIf(CHANNEL::matches) ?: return null
            val agentPub = (obj["agentPub"] as? JsonPrimitive)?.contentOrNull?.takeIf(AGENT_PUB::matches) ?: return null
            return RelayInfo(base, channel, agentPub)
        }

        private fun same(a: RelayInfo?, b: RelayInfo) = a?.base == b.base && a.channel == b.channel && a.agentPub == b.agentPub

        private fun parseRoutes(list: JsonArray): List<Transport> = list.mapNotNull { entry ->
            runCatching { DuskJson.decodeFromJsonElement(Transport.serializer(), entry) }.getOrNull()?.takeIf(::valid)
        }

        private fun valid(route: Transport): Boolean = when (route) {
            is Transport.Https -> route.url.toHttpUrlOrNull()?.let { it.isHttps && route.url.trimEnd('/') == "${it.scheme}://${it.host}${if (it.port == 443) "" else ":${it.port}"}" } == true
            is Transport.Local -> route.url.toHttpUrlOrNull() != null
            is Transport.Relay -> CHANNEL.matches(route.channel)
        }

        private fun key(route: Transport): String = when (route) {
            is Transport.Https -> "https ${route.url}"
            is Transport.Local -> "companion ${route.url}"
            is Transport.Relay -> "relay ${route.base} ${route.channel}"
        }

        /** The saved routes with the place's current ones in; null when nothing changes (learn-routes.ts mergedRoutes). */
        fun merged(record: PlaceRecord, https: List<Transport.Https>, companion: List<Transport.Local>?, working: Transport): List<Transport>? {
            val saved = saved(record)
            val fresh = (https + saved.filterIsInstance<Transport.Relay>() + (companion ?: saved.filterIsInstance<Transport.Local>()))
                .distinctBy(::key).take(10)
            val urlOf = { route: Transport -> (route as? Transport.Https)?.url ?: (route as? Transport.Local)?.url }
            val workingUrl = urlOf(working)
            val kept = workingUrl?.let { url -> saved.firstOrNull { urlOf(it) == url } }
            val merged = if (kept != null && fresh.none { urlOf(it) == urlOf(kept) }) listOf(kept) + fresh else fresh
            return if (merged == saved) null else merged
        }
    }
}
