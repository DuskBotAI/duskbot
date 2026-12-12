package bot.dusk.core.links

/** Which paths and image addresses the app may read. Places send paths; only this phone's own sends point at the phone. */
object LocalPaths {
    // two letters or more, so a Windows drive (C:\…) still reads as a place path
    private val SCHEME = Regex("^[A-Za-z][A-Za-z0-9+.-]+:")

    /** A path with a scheme (content:, file:, http:…) rather than one the place stores. */
    fun hasScheme(path: String): Boolean = SCHEME.containsMatchIn(path.trim())

    /**
     * Whether a message's attachment [path] may be opened. A place's path always; a `content:` or `file:` path only
     * on a send this phone is still holding ([ownPendingSend]): a bot's text naming one must not read the app's files.
     */
    fun attachmentAllowed(path: String, ownPendingSend: Boolean): Boolean {
        if (path.isBlank()) return false
        if (!hasScheme(path)) return true
        return ownPendingSend && (path.startsWith("content:") || path.startsWith("file:"))
    }

    /** Whether a file another app shared in may be read: another app's `content:` provider only, never `file:` or ours. */
    fun sharedInAllowed(scheme: String?, authority: String?, ownAuthorities: Set<String>): Boolean =
        scheme.equals("content", ignoreCase = true) && !authority.isNullOrBlank() && ownAuthorities.none { it.equals(authority, ignoreCase = true) }

    /** Where a markdown image in a bot's reply comes from. */
    sealed interface ImageSource {
        /** On the person's own place: loaded through the place client. */
        data class Place(val path: String) : ImageSource
        /** Anywhere else on the web: shown only after a tap, so a reply can't report back that it was read. */
        data class Remote(val url: String) : ImageSource
        data object Blocked : ImageSource
    }

    fun imageSource(url: String): ImageSource {
        val u = url.trim()
        return when {
            u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/\\") -> ImageSource.Place(u)
            u.startsWith("https://", ignoreCase = true) || u.startsWith("http://", ignoreCase = true) -> ImageSource.Remote(u)
            else -> ImageSource.Blocked
        }
    }
}
