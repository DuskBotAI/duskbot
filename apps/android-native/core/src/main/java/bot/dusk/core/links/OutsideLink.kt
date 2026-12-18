package bot.dusk.core.links

import bot.dusk.core.pairing.PairingInput
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/**
 * What a link opened from outside the app asks for: another app, the browser, a QR read elsewhere or a link in a
 * bot's reply. Classifying never acts; pairing and switching place are always asked first.
 */
sealed interface OutsideLink {
    /** Links this phone to a place: asked as "Link this phone to [label]?" before anything is sent. */
    data class Pair(val link: String, val label: String) : OutsideLink

    /** Account sign-in; the email and phone code are filled in when the link carries them. */
    data class SignIn(val input: PairingInput.SignInLink) : OutsideLink

    /** A chat or view in the place already linked, as its `duskbot://open?…` form. */
    data class Open(val link: String) : OutsideLink

    data object Other : OutsideLink

    companion object {
        fun classify(raw: String): OutsideLink {
            val text = raw.trim()
            val app = PairingInput.appLinkFromUniversal(text) ?: text.takeIf { it.startsWith("duskbot:", ignoreCase = true) } ?: return Other
            val host = app.substringAfter(':').trimStart('/').substringBefore('?').substringBefore('#').trimEnd('/').lowercase()
            return when (host) {
                "open" -> Open(app)
                "signin" -> (PairingInput.parse(app) as? PairingInput.SignInLink)?.let(::SignIn) ?: Other
                "pair" -> when (val input = PairingInput.parse(app)) {
                    is PairingInput.V2, is PairingInput.Legacy -> Pair(app, labelOf(input) ?: "Your computer")
                    else -> Other
                }
                else -> Other
            }
        }

        /** The place a pairing input names: its own name, else (older links) the host it points at. */
        fun labelOf(input: PairingInput): String? = when (input) {
            is PairingInput.V2 -> input.payload.workspace.name.clean()
            is PairingInput.Legacy -> input.name.clean() ?: input.origin.toHttpUrlOrNull()?.host
            else -> null
        }

        private fun String?.clean(): String? = this?.filter { !it.isISOControl() }?.trim()?.take(80)?.ifEmpty { null }
    }
}
