package bot.dusk.core.migration

/** The Capacitor app's plain preferences (@capacitor/preferences), every key with its string value. */
interface LegacyPrefs {
    fun all(): Map<String, String>
}

/**
 * The Capacitor app's Keystore-sealed secrets (@aparajita/capacitor-secure-storage), by their full stored name
 * (`dusk.token.<id>`, `omb.token.<id>`).
 */
interface LegacySecrets {
    /** Null when nothing is stored under the name or its Keystore key is gone; throws when it is there but does not open. */
    fun get(prefixedKey: String): String?
    fun keys(prefix: String): Set<String>
}
