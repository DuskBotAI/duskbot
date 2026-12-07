package bot.dusk.core.place

import bot.dusk.core.model.AuthSession
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.HttpClients
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient

sealed interface Connection {
    /** A route answered the session check. [session] is null when a companion hides the session route. */
    data class Ready(val api: ApiClient, val route: Transport, val session: AuthSession?) : Connection
    /** A sleeping dusk cloud: open on it anyway and wake it. */
    data class Asleep(val api: ApiClient, val route: Transport, val state: String) : Connection
    /** 401 from the place: the phone's session was refused. Keep the place; offer re-pairing. */
    data object Refused : Connection
    /** 410 `x-dusk-cloud-power: gone`: the cloud was deleted. */
    data object Gone : Connection
    data class Unreachable(val errors: List<DuskException?>) : Connection
}

/**
 * The connect walk (src/mobile/connection/connections.ts:67-114): every route raced with head starts on
 * `GET /api/auth/session`; the first 200 wins and is remembered as the place's last route.
 */
class Connector(private val places: PlaceStore, private val http: OkHttpClient = HttpClients.base) {
    suspend fun connect(record: PlaceRecord, token: String): Connection {
        val routes = record.routes
        val ordered = Routes.order(routes, places.lastRoute(record.id))
        val errors = arrayOfNulls<DuskException>(ordered.size)
        val sleeping = arrayOfNulls<Connection.Asleep>(ordered.size)
        var refused = false
        var gone = false
        val result = raceRoutes(ordered, Routes::headStart) { route ->
            val index = ordered.indexOf(route)
            val url = when (route) {
                is Transport.Https -> route.url
                is Transport.Local -> route.url
                // TODO(relay): dial the place's device channel through the link service (protocol 3.2).
                is Transport.Relay -> return@raceRoutes RouteOutcome.Failed
            }
            val api = ApiClient(url.toHttpUrl(), { token }, http)
            val limit = if (route is Transport.Local) Routes.RACED_COMPANION_TRY_MS else Routes.FULL_TRY_MS
            try {
                val session = withTimeoutOrNull(limit) { api.get<AuthSession>("/api/auth/session", background = true) }
                    ?: return@raceRoutes RouteOutcome.Failed
                RouteOutcome.Ok(Connection.Ready(api, route, session))
            } catch (e: CancellationException) {
                throw e
            } catch (e: DuskException) {
                errors[index] = e
                when {
                    route is Transport.Local && (e is DuskException.Forbidden || e is DuskException.NotFound) ->
                        RouteOutcome.Ok(Connection.Ready(api, route, null))
                    e is DuskException.Unauthorized && !(route is Transport.Local && record.relay != null) -> { refused = true; RouteOutcome.Final }
                    e is DuskException.Asleep -> { sleeping[index] = Connection.Asleep(api, route, e.state); RouteOutcome.Failed }
                    e is DuskException.Gone -> { gone = true; RouteOutcome.Failed }
                    else -> RouteOutcome.Failed
                }
            }
        }
        return when (result) {
            is RaceResult.Won -> result.value.also { places.setLastRoute(record.id, ordered[result.index].routeKey) }
            is RaceResult.Lost -> when {
                refused -> Connection.Refused
                sleeping.any { it != null } -> sleeping.firstNotNullOf { it }
                gone -> Connection.Gone
                else -> Connection.Unreachable(errors.toList())
            }
        }
    }
}
