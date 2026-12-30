package bot.dusk.core.place

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.selects.select

/** Port of src/mobile/connection/route-order.ts. Native Android has no mixed-content limit, so the web view's
 * relay-first exception for Android is dropped (protocol 1.2 allows it). */
object Routes {
    const val DIRECT_TRY_MS = 2_500L
    const val HTTPS_BEFORE_RELAY_MS = 5_000L
    const val COMPANION_HEAD_START_MS = 300L
    const val HTTPS_HEAD_START_MS = 1_000L
    const val RACED_COMPANION_TRY_MS = 8_000L
    const val FULL_TRY_MS = 15_000L

    private fun relayed(routes: List<Transport>) = routes.any { it is Transport.Relay }

    fun order(routes: List<Transport>, last: String? = null): List<Transport> {
        val direct = routes.filterIsInstance<Transport.Local>()
        val rest = routes.filter { it !is Transport.Local }
        val ordered = if (!relayed(routes)) routes else direct + rest
        val known = last?.let { key -> ordered.firstOrNull { it.routeKey == key } } ?: return ordered
        return listOf(known) + ordered.filter { it !== known }
    }

    fun headStart(route: Transport): Long = if (route is Transport.Local) COMPANION_HEAD_START_MS else HTTPS_HEAD_START_MS

    fun timeout(route: Transport, routes: List<Transport>, fullMs: Long = FULL_TRY_MS): Long = when {
        route is Transport.Https && relayed(routes) -> minOf(HTTPS_BEFORE_RELAY_MS, fullMs)
        route is Transport.Local && relayed(routes) -> DIRECT_TRY_MS
        else -> fullMs
    }
}

sealed interface RouteOutcome<out T> {
    data class Ok<T>(val value: T) : RouteOutcome<T>
    data object Failed : RouteOutcome<Nothing>
    /** This route's answer settles the walk with no route (a refused session). */
    data object Final : RouteOutcome<Nothing>
}

sealed interface RaceResult<out T> {
    data class Won<T>(val value: T, val index: Int) : RaceResult<T>
    data class Lost<T>(val outcomes: List<RouteOutcome<T>?>) : RaceResult<T>
}

/**
 * Tries routes in order, each starting once the one before it failed or had its head start, and settles on the first
 * that works; the rest are cancelled. With none working (or one Final) it gives what each said, in route order.
 */
suspend fun <R, T> raceRoutes(
    routes: List<R>,
    headStart: (R) -> Long,
    attempt: suspend (R) -> RouteOutcome<T>,
): RaceResult<T> = coroutineScope {
    if (routes.isEmpty()) return@coroutineScope RaceResult.Lost(emptyList())
    val outcomes = arrayOfNulls<RouteOutcome<T>>(routes.size)
    val settledCh = Channel<Pair<Int, RouteOutcome<T>>>(Channel.UNLIMITED)
    val jobs = mutableListOf<Job>()
    var started = 0
    var timer: Job? = null
    val kick = Channel<Unit>(Channel.UNLIMITED)

    fun startNext() {
        timer?.cancel()
        if (started >= routes.size) return
        val index = started++
        val route = routes[index]
        jobs += launch {
            val outcome = try { attempt(route) } catch (e: CancellationException) { throw e } catch (_: Exception) { RouteOutcome.Failed }
            settledCh.send(index to outcome)
        }
        if (started < routes.size) timer = launch { delay(headStart(route)); kick.send(Unit) }
    }

    startNext()
    var settled = 0
    var result: RaceResult<T>? = null
    try {
        while (result == null) {
            val next = select<Pair<Int, RouteOutcome<T>>?> {
                settledCh.onReceive { it }
                kick.onReceive { null }
            }
            if (next == null) { startNext(); continue }
            val (index, outcome) = next
            outcomes[index] = outcome
            settled++
            result = when {
                outcome is RouteOutcome.Ok -> RaceResult.Won(outcome.value, index)
                outcome is RouteOutcome.Final || settled == routes.size -> RaceResult.Lost(outcomes.toList())
                else -> { if (index == started - 1) startNext(); null }
            }
        }
        result
    } finally {
        timer?.cancel()
        jobs.forEach { it.cancel() }
    }
}
