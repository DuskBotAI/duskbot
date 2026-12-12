package bot.dusk.core.storage

import java.io.IOException
import java.util.concurrent.ConcurrentHashMap

/** Plain preferences (connections list, active place, last route, install id, outbox). */
interface KeyValueStore {
    suspend fun get(key: String): String?
    suspend fun put(key: String, value: String?)
    suspend fun keys(prefix: String): Set<String>
}

/** Secrets (place session tokens). Values never appear in logs. */
interface SecretStore {
    /** Null when nothing is saved under [key] (or what is saved can never open again). @throws SecretUnavailableException */
    suspend fun get(key: String): String?
    suspend fun put(key: String, value: String?)
}

/**
 * The secret store could not be read or written right now (a Keystore hiccup): the secret is still there, so callers
 * treat it as a passing failure, never as a missing session.
 */
class SecretUnavailableException(cause: Throwable) : IOException("secret store unavailable", cause)

class MemoryKeyValueStore : KeyValueStore, SecretStore {
    private val map = ConcurrentHashMap<String, String>()
    override suspend fun get(key: String): String? = map[key]
    override suspend fun put(key: String, value: String?) { if (value == null) map.remove(key) else map[key] = value }
    override suspend fun keys(prefix: String): Set<String> = map.keys.filter { it.startsWith(prefix) }.toSet()
}
