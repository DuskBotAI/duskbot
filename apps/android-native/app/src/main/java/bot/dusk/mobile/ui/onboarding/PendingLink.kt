package bot.dusk.mobile.ui.onboarding

import bot.dusk.core.pairing.PairingInput
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * A pairing or sign-in link opened from outside (`duskbot://pair`, `https://dusk.bot/m/pair`, `duskbot://signin`,
 * `https://dusk.bot/m/signin`, or one in a bot's reply). Nothing pairs, switches place or signs in on its own: first run,
 * or a first-run sheet over Home when a place is already linked, asks "Link this phone to …?" first.
 */
object PendingLink {
    private val _link = MutableStateFlow<String?>(null)
    /** The pairing link waiting for an answer; whoever shows the question calls [take] when the person answers. */
    val link: StateFlow<String?> = _link.asStateFlow()

    private val _signIn = MutableStateFlow<PairingInput.SignInLink?>(null)
    /** A sign-in link waiting to open the sign-in step, its email filled in. */
    val signIn: StateFlow<PairingInput.SignInLink?> = _signIn.asStateFlow()

    fun offer(link: String) { _link.value = link }

    fun offerSignIn(link: PairingInput.SignInLink) { _signIn.value = link }

    fun take(): String? = _link.value.also { _link.value = null }

    fun takeSignIn(): PairingInput.SignInLink? = _signIn.value.also { _signIn.value = null }
}
