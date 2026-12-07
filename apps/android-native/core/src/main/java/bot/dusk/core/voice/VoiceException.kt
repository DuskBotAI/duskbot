package bot.dusk.core.voice

import bot.dusk.core.net.DuskException

/** Voice failures the call screen handles on their own; any other failure is the [DuskException] the call ended in. */
sealed class VoiceException(val detail: String, cause: Throwable? = null) : Exception(detail, cause) {
    /** 409 from the built-in voice: its models are still downloading or loading. Wait with [VoiceClient.awaitReady]. */
    class NotReady(detail: String, cause: Throwable? = null) : VoiceException(detail, cause)
    /** The built-in voice cannot run on this computer. */
    class Unavailable(detail: String, cause: Throwable? = null) : VoiceException(detail, cause)
    /** 409 from the account voice: no voice or no hearing key is set up on the place. */
    class NotConfigured(detail: String, cause: Throwable? = null) : VoiceException(detail, cause)
    /** 413, or refused before sending: the audio or the line is over [limit] (null when only the place knows it). */
    class TooLong(detail: String, val limit: Int?, cause: Throwable? = null) : VoiceException(detail, cause)
}
