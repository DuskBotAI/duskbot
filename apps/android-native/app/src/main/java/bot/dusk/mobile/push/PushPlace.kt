package bot.dusk.mobile.push

import bot.dusk.core.Dusk
import bot.dusk.core.PlaceSession
import bot.dusk.core.PlaceState
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Runs [block] on the place a push came from, leaving the active place as it is. Null when the push names no place,
 * the place is not on this phone, or it does not answer.
 */
suspend fun <T> Dusk.onPushPlace(environmentId: String?, waitMs: Long = 10_000, block: suspend (PlaceSession) -> T): T? {
    if (environmentId.isNullOrEmpty()) return null
    // a reply can start a cold process: the saved places load with the app's start()
    withTimeoutOrNull(waitMs) { state.first { it !is PlaceState.NoPlace || places.places.value.isNotEmpty() } }
    return withTimeoutOrNull(waitMs * 3) { withPlace(environmentId, block) }
}
