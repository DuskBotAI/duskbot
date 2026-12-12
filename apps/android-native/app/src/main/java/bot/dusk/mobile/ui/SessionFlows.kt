package bot.dusk.mobile.ui

import bot.dusk.core.Dusk
import bot.dusk.core.PlaceSession
import bot.dusk.core.PlaceState
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

/** The active place's session, or null while there is none ready. */
val Dusk.session: PlaceSession?
    get() = when (val s = state.value) {
        is PlaceState.Ready -> s.session
        is PlaceState.Asleep -> s.session
        else -> null
    }

fun Dusk.sessions(): Flow<PlaceSession?> = state.map {
    when (it) {
        is PlaceState.Ready -> it.session
        is PlaceState.Asleep -> it.session
        else -> null
    }
}.distinctUntilChanged()

/** [pick] from the active session, following place switches; [empty] while none is ready. */
@OptIn(ExperimentalCoroutinesApi::class)
fun <T> Dusk.fromSession(empty: T, pick: (PlaceSession) -> Flow<T>): Flow<T> =
    sessions().flatMapLatest { it?.let(pick) ?: flowOf(empty) }
