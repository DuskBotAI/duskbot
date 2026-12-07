package bot.dusk.core.pairing

import bot.dusk.core.model.AuthSession
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.HttpClients
import bot.dusk.core.place.PlaceCapabilities
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RaceResult
import bot.dusk.core.place.RelayInfo
import bot.dusk.core.place.RouteOutcome
import bot.dusk.core.place.Routes
import bot.dusk.core.place.Transport
import bot.dusk.core.place.raceRoutes
import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.RelayRoute
import bot.dusk.core.storage.KeyValueStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.Serializable
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import java.util.UUID

enum class PairFailure { Expired, UnknownCode, StoreQr, Used, SignInInstead, Limited, Unreachable, Mismatch, Refused, RelayUnavailable, Invalid }

class PairException(val failure: PairFailure, detail: String) : Exception(detail)

@Serializable
data class RedeemDevice(val name: String, val platform: String, val app: String, val install: String)

/** The phone's relay key and the sha256 hex of its channel token, so the place opens this phone its own channel. */
@Serializable
data class RedeemRelay(val pub: String, val verifier: String)

@Serializable
data class RedeemBody(val secret: String, val attemptId: String, val device: RedeemDevice, val relay: RedeemRelay? = null)

@Serializable
data class RedeemWorkspace(val name: String, val environmentId: String? = null, val kind: String? = null)

@Serializable
data class RedeemedDevice(val id: String, val name: String? = null)

@Serializable
data class RedeemAnswer(
    val token: String,
    val device: RedeemedDevice,
    val workspace: RedeemWorkspace,
    val scopes: List<String> = emptyList(),
    val relay: RelayInfo? = null,
)

@Serializable
data class LegacyPairBody(val credential: String? = null, val code: String? = null, val deviceName: String, val pairRequestId: String)

@Serializable
data class LegacyPairAnswer(val token: String, val device: RedeemedDevice? = null, val serverName: String? = null)

/**
 * Turns a pairing payload into a saved place with its session token (protocol 1.4, 1.5). Every retry of one grant reuses
 * its `attemptId`, so the place answers with the same device instead of a second one.
 */
class Pairing(
    private val places: PlaceStore,
    private val prefs: KeyValueStore,
    private val deviceName: String,
    private val appVersion: String,
    private val http: OkHttpClient = HttpClients.base,
    private val lookup: CodeLookup = CodeLookup(),
    private val relayGrant: (Transport.Relay) -> RelayRoute = { RelayRoute.forGrant(it.base, it.channel, it.token!!, it.key!!) },
) {
    suspend fun pair(input: PairingInput): PlaceRecord = when (input) {
        is PairingInput.V2 -> redeem(input.payload)
        is PairingInput.TypedCode -> redeem(lookup.lookup(input.code))
        is PairingInput.Legacy -> pairLegacy(input)
        is PairingInput.StoreLink -> throw PairException(PairFailure.StoreQr, "store qr")
        else -> throw PairException(PairFailure.Invalid, "not a pairing")
    }

    suspend fun redeem(payload: MobileLinkPayload, now: Long = System.currentTimeMillis()): PlaceRecord {
        if (grantLapsed(payload.grant, now)) throw PairException(PairFailure.Expired, "grant lapsed")
        val attemptKey = "dusk.mobile.attempt.${payload.grant.id}"
        val attemptId = prefs.get(attemptKey) ?: UUID.randomUUID().toString().also { prefs.put(attemptKey, it) }
        val keys = if (payload.via.any { it is Transport.Relay }) places.relaySecretsOrCreate(attemptId) else null
        val body = RedeemBody(
            payload.grant.secret, attemptId, RedeemDevice(deviceName.take(100), "android", appVersion, places.installId()),
            keys?.let { RedeemRelay(it.pub, LinkCrypto.sha256hex(it.token)) },
        )
        val routes = Routes.order(payload.via)
        val errors = arrayOfNulls<PairException>(routes.size)
        val result = withTimeoutOrNull(LINK_DEADLINE_MS) {
            raceRoutes(routes, Routes::headStart) { route ->
                val index = routes.indexOf(route)
                val grant = (route as? Transport.Relay)?.let { relay ->
                    if (relay.token == null || relay.key == null) { errors[index] = PairException(PairFailure.RelayUnavailable, "relay route without its grant channel"); return@raceRoutes RouteOutcome.Failed }
                    try {
                        relayGrant(relay)
                    } catch (e: IllegalArgumentException) {
                        errors[index] = PairException(PairFailure.Invalid, "relay route invalid")
                        return@raceRoutes RouteOutcome.Failed
                    }
                }
                val api = when (route) {
                    is Transport.Https -> ApiClient(route.url.toHttpUrl(), { null }, http)
                    is Transport.Local -> ApiClient(route.url.toHttpUrl(), { null }, http)
                    is Transport.Relay -> grant!!.api { null }
                }
                val limit = if (route is Transport.Relay) RELAY_REDEEM_MS else Routes.timeout(route, routes)
                val answer: RedeemAnswer = try {
                    val ask = suspend { withTimeoutOrNull(limit) { api.json<RedeemBody, RedeemAnswer>("POST", "/api/mobile/redeem", body) } }
                    var got = ask() ?: run { errors[index] = PairException(PairFailure.Unreachable, "${route.routeKey} timed out"); return@raceRoutes RouteOutcome.Failed }
                    // without its device channel the phone could never use the relay again; the same attempt asked again
                    // gets the device it already opened, now with the channel once the link agent has opened it
                    if (route is Transport.Relay && got.relay == null) got = runCatching { ask() }.getOrNull()?.takeIf { it.relay != null } ?: got
                    got
                } catch (e: CancellationException) {
                    throw e
                } catch (e: DuskException) {
                    val failure = failureOf(e)
                    errors[index] = PairException(failure, e.detail)
                    return@raceRoutes if (failure == PairFailure.Unreachable) RouteOutcome.Failed else RouteOutcome.Final
                } finally {
                    grant?.close()
                }
                val expected = payload.workspace.environmentId
                if (expected != null && answer.workspace.environmentId != null && expected != answer.workspace.environmentId) {
                    errors[index] = PairException(PairFailure.Mismatch, "environment mismatch")
                    return@raceRoutes RouteOutcome.Final
                }
                RouteOutcome.Ok(route to answer)
            }
        } ?: throw PairException(PairFailure.Unreachable, "link deadline")
        val (route, answer) = when (result) {
            is RaceResult.Won -> result.value
            is RaceResult.Lost -> {
                val final = result.outcomes.indexOfFirst { it is RouteOutcome.Final }
                throw (if (final >= 0) errors[final] else null)
                    ?: errors.firstOrNull { it != null && it.failure != PairFailure.Unreachable }
                    ?: errors.lastOrNull { it != null }
                    ?: PairException(PairFailure.Unreachable, "no route answered")
            }
        }
        val id = attemptId
        val origin = when (route) { is Transport.Https -> route.url; is Transport.Local -> route.url; is Transport.Relay -> null }
        val relay = answer.relay ?: (route as? Transport.Relay)?.let { RelayInfo(it.base, it.channel) }
        val kind = when (route) { is Transport.Https -> "https"; is Transport.Local -> "companion"; is Transport.Relay -> "relay" }
        val companion = route is Transport.Local
        // the grant channel's token and key are spent: the saved record never carries them (PlaceStore.stored)
        val record = PlaceStore.stored(PlaceRecord(
            id = id,
            environmentId = answer.workspace.environmentId ?: origin ?: relay?.channel ?: id,
            label = answer.workspace.name,
            transport = kind,
            origin = origin,
            relay = relay,
            via = payload.via,
            sessionRef = PlaceStore.tokenKey(id),
            deviceId = answer.device.id,
            capabilities = PlaceCapabilities(computerControl = !companion, routines = !companion, settingsWrite = "admin" in answer.scopes, openOnDesktop = false),
            addedAt = now,
            lastUsedAt = now,
        ))
        places.save(record, answer.token)
        places.setLastRoute(id, route.routeKey)
        prefs.put(attemptKey, null)
        return record
    }

    suspend fun pairLegacy(input: PairingInput.Legacy, now: Long = System.currentTimeMillis()): PlaceRecord {
        val base = input.origin.toHttpUrl()
        val companion = input.code != null && input.code.length == 6
        val requestKey = "dusk.mobile.attempt.${input.credential ?: input.code}@${input.origin}"
        val pairRequestId = prefs.get(requestKey) ?: UUID.randomUUID().toString().also { prefs.put(requestKey, it) }
        val api = ApiClient(base, { null }, http)
        val paired: LegacyPairAnswer = try {
            withTimeoutOrNull(LINK_DEADLINE_MS) {
                api.json<LegacyPairBody, LegacyPairAnswer>("POST", "/api/pair", LegacyPairBody(input.credential, input.code, deviceName.take(100), pairRequestId))
            } ?: throw PairException(PairFailure.Unreachable, "pair timed out")
        } catch (e: DuskException) {
            throw PairException(failureOf(e), e.detail)
        }
        val session: AuthSession? = try {
            ApiClient(base, { paired.token }, http).get<AuthSession>("/api/auth/session")
        } catch (e: DuskException) {
            if (companion && (e is DuskException.Forbidden || e is DuskException.NotFound)) null else throw PairException(failureOf(e), e.detail)
        }
        val id = UUID.randomUUID().toString()
        val record = PlaceRecord(
            id = id,
            environmentId = session?.environmentId ?: input.origin,
            label = input.name ?: paired.serverName ?: base.host,
            transport = if (companion) "companion" else "https",
            origin = input.origin,
            via = listOf(if (companion) Transport.Local(input.origin) else Transport.Https(input.origin)),
            sessionRef = PlaceStore.tokenKey(id),
            sessionId = session?.id ?: paired.device?.id,
            capabilities = PlaceCapabilities(computerControl = !companion, routines = !companion, settingsWrite = session?.scopes?.contains("admin") == true, openOnDesktop = false),
            addedAt = now,
            lastUsedAt = now,
        )
        places.save(record, paired.token)
        prefs.put(requestKey, null)
        return record
    }

    /** A grant that says when it was issued lives its lifetime from when this phone first read it, on this phone's clock. */
    private suspend fun grantLapsed(grant: PairGrant, now: Long): Boolean {
        val issued = grant.issuedAt ?: return grant.expiresAt + CLOCK_SKEW_MS <= now
        val key = "dusk.mobile.grantSeen.${grant.id}"
        val seen = prefs.get(key)?.toLongOrNull()
        if (seen == null || seen <= 0 || seen > now) { prefs.put(key, now.toString()); return false }
        return now - seen >= grant.expiresAt - issued
    }

    companion object {
        const val LINK_DEADLINE_MS = 15_000L
        private const val RELAY_REDEEM_MS = 12_000L
        private const val CLOCK_SKEW_MS = 10 * 60_000L

        fun failureOf(e: DuskException): PairFailure {
            val said = when (e) {
                is DuskException.Forbidden -> e.code
                is DuskException.Gone -> e.code
                is DuskException.Http -> e.code
                else -> null
            }.orEmpty() + " " + e.detail
            return when {
                e is DuskException.Gone -> PairFailure.Expired
                (e is DuskException.Unauthorized || (e is DuskException.Http && e.status == 400)) && said.contains("expired", true) -> PairFailure.Expired
                e is DuskException.Forbidden && said.contains("sign_in_instead") -> PairFailure.SignInInstead
                e is DuskException.Conflict -> PairFailure.Used
                e is DuskException.RateLimited -> PairFailure.Limited
                e is DuskException.Unauthorized || e is DuskException.Forbidden -> PairFailure.Refused
                e is DuskException.Network || e is DuskException.Asleep || (e is DuskException.Http && e.status >= 500) -> PairFailure.Unreachable
                e is DuskException.CleartextRefused -> PairFailure.Invalid
                else -> PairFailure.Invalid
            }
        }

    }
}
