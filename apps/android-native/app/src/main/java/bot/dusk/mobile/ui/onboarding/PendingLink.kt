package bot.dusk.mobile.ui.onboarding

import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

/**
 * A pairing link opened from outside (`duskbot://pair`, `https://dusk.bot/m/pair`). With nothing linked yet, first run
 * shows "Link this phone to …?" for it instead of pairing unasked; once a place exists it pairs straight away as before.
 */
object PendingLink {
    private val _link = MutableStateFlow<String?>(null)
    /** The link waiting for an answer; first run reads it and calls [take] when the person answers. */
    val link: StateFlow<String?> = _link.asStateFlow()

    fun take(): String? = _link.value.also { _link.value = null }

    /**
     * Hands [link] to first run, or pairs it when the app turns out to have a place already (its saved places load a
     * moment after launch). Returns once that is decided.
     */
    suspend fun open(dusk: Dusk, link: String, pair: suspend (String) -> Unit) {
        if (dusk.state.value !is PlaceState.NoPlace) return pair(link)
        _link.value = link
        val placed = withTimeoutOrNull(LOAD_GRACE_MS) { dusk.state.first { it !is PlaceState.NoPlace } }
        if (placed != null && _link.value == link) {
            _link.value = null
            pair(link)
        }
    }

    private const val LOAD_GRACE_MS = 3_000L
}
