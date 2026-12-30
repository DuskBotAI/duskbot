package bot.dusk.mobile.ui.onboarding

import android.util.Log
import bot.dusk.core.net.DuskException
import bot.dusk.core.pairing.PairException
import bot.dusk.core.pairing.PairFailure
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.Transport
import bot.dusk.mobile.ui.onboarding.parts.Problem

/** Which of the spec's pairing failures a thrown pairing ended in (design-spec 2.5 failure table). */
enum class PairProblem { Expired, Unknown, StoreQr, Used, SignIn, Limited, Unreachable, Network, Mismatch, Refused, RelayUnavailable, Invalid, Unsupported, AccountOffline }

const val LOG_IN_INSTEAD = "Log in instead"

/** The title, one sentence and (for sign-in and unknown) the "Log in instead" fix. */
fun PairProblem.problem(name: String): Problem = when (this) {
    PairProblem.Expired -> Problem("That code expired", "Codes last ten minutes. On your computer, open Settings › Phone and choose New code, then try again.")
    PairProblem.Unknown -> Problem("We couldn't find that code", "Check the code and try again. Only a code from Settings › Phone on your computer works here, and it lasts ten minutes.", LOG_IN_INSTEAD)
    PairProblem.StoreQr -> Problem("That's the App Store code", "You already have the app. On your computer, choose Scan a QR code in Settings › Phone and scan the code it shows.")
    PairProblem.Used -> Problem("That code was already used", "Each code links one phone. Make a new one on your computer.")
    PairProblem.SignIn -> Problem("This is a dusk cloud", "A phone opens a dusk cloud by logging in with your account. No code needed.", LOG_IN_INSTEAD)
    PairProblem.Limited -> Problem("Too many tries", "Wait a minute, then try again.")
    PairProblem.Unreachable -> Problem("Can't reach your computer", "Couldn't reach $name. Check that it's on and online, then try again.")
    PairProblem.Network -> Problem("Not on the same network", "Your phone couldn't reach $name directly. Join the same Wi-Fi as your computer and try again.")
    PairProblem.Mismatch -> Problem("That code is for another computer", "Make a new code on the computer you want to link.")
    PairProblem.Refused -> Problem("The link was refused", "$name turned down this phone. Make a new code and try again.")
    PairProblem.RelayUnavailable -> Problem("The link service didn't answer", "Couldn't reach $name through the link service. Try again in a moment.")
    PairProblem.Invalid -> Problem("That isn't a phone code", "Scan the QR code in settings, phone on your computer, or check the code and try again.")
    PairProblem.Unsupported -> Problem("This phone can't link securely", "It's missing the encryption the link needs. Update the system, or link from another phone.")
    PairProblem.AccountOffline -> Problem("Can't reach dusk cloud", "Check that your phone is online, then try again.")
}

/** Maps what pairing threw to its spec failure; [input] tells a LAN-only link (not on the same network) from the rest. */
fun pairProblemOf(error: Throwable, input: PairingInput): PairProblem {
    Log.w("Dusk", "pairing failed: ${error.javaClass.simpleName} ${(error as? PairException)?.failure ?: (error as? DuskException)?.detail.orEmpty()}")
    val lanOnly = (input as? PairingInput.V2)?.payload?.via?.all { it is Transport.Local } == true ||
        (input as? PairingInput.Legacy)?.code?.length == 6
    return when (error) {
        is PairException -> when (error.failure) {
            PairFailure.Expired -> PairProblem.Expired
            PairFailure.UnknownCode -> PairProblem.Unknown
            PairFailure.StoreQr -> PairProblem.StoreQr
            PairFailure.Used -> PairProblem.Used
            PairFailure.SignInInstead -> PairProblem.SignIn
            PairFailure.Limited -> PairProblem.Limited
            PairFailure.Unreachable -> if (lanOnly) PairProblem.Network else PairProblem.Unreachable
            PairFailure.Mismatch -> PairProblem.Mismatch
            PairFailure.Refused -> PairProblem.Refused
            PairFailure.RelayUnavailable -> PairProblem.RelayUnavailable
            PairFailure.Invalid -> PairProblem.Invalid
        }
        is DuskException.Network -> if (input is PairingInput.TypedCode) PairProblem.AccountOffline else if (lanOnly) PairProblem.Network else PairProblem.Unreachable
        is DuskException.RateLimited -> PairProblem.Limited
        is DuskException.CleartextRefused, is DuskException.Protocol -> PairProblem.Invalid
        is DuskException -> if (input is PairingInput.TypedCode) PairProblem.AccountOffline else PairProblem.Unreachable
        is java.security.GeneralSecurityException -> PairProblem.Unsupported
        else -> PairProblem.Invalid
    }
}

/** The computer's name a payload carries, for the sentences above; "Your computer" when it has none. */
fun nameOf(input: PairingInput): String = when (input) {
    is PairingInput.V2 -> input.payload.workspace.name
    is PairingInput.Legacy -> input.name
    else -> null
}?.trim()?.ifEmpty { null } ?: "Your computer"
