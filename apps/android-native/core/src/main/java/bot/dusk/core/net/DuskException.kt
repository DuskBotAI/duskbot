package bot.dusk.core.net

/**
 * Every failure a place call can end in. UI shows a plain sentence per type; [cause] and [detail] go to logs only.
 */
sealed class DuskException(val detail: String, cause: Throwable? = null) : Exception(detail, cause) {
    /** 401: the session ended; run the connect walk again, re-pair if it is refused. */
    class Unauthorized(detail: String) : DuskException(detail)
    class Forbidden(detail: String, val code: String?) : DuskException(detail)
    class NotFound(detail: String, val code: String?) : DuskException(detail)
    /** 409: a conflict or a limit; `code` says which. */
    class Conflict(detail: String, val code: String?) : DuskException(detail)
    /** 503 with `x-dusk-cloud-power: asleep|waking`: a sleeping dusk cloud, not a failure. */
    class Asleep(val state: String, val retryAfterSeconds: Long?) : DuskException("cloud $state")
    /** 410 with `x-dusk-cloud-power: gone`, or a pairing grant that expired / was used. */
    class Gone(detail: String, val code: String?) : DuskException(detail)
    class RateLimited(detail: String, val retryAfterSeconds: Long?) : DuskException(detail)
    class Http(val status: Int, detail: String, val code: String?) : DuskException(detail)
    /** No answer: offline, DNS, refused, timed out. */
    class Network(cause: Throwable) : DuskException(cause.message ?: cause.javaClass.simpleName, cause)
    /** The answer was not the JSON it should be. */
    class Protocol(detail: String, cause: Throwable? = null) : DuskException(detail, cause)
    /** Plain http to a host that is not an IP literal, localhost, `.local` or `.ts.net`. */
    class CleartextRefused(val host: String) : DuskException("cleartext refused for $host")
    /** A 3xx: never followed, so the bearer never reaches another origin. */
    class Redirect(val status: Int) : DuskException("redirect $status refused")

    /** The person has not allowed sharing with the AI; nothing was sent. */
    class ConsentNeeded : DuskException("ai sharing not allowed")

    /** Worth trying again later on its own (network blip, 5xx, rate limit, sleeping cloud). */
    val retryable: Boolean
        get() = this is Network || this is Asleep || this is RateLimited || (this is Http && (status >= 500 || status == 408 || status == 425))
}
