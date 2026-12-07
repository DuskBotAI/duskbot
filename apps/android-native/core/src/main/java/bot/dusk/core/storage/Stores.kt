package bot.dusk.core.storage

import java.util.concurrent.ConcurrentHashMap

/** Plain preferences (connections list, active place, last route, install id, outbox). */
interface KeyValueStore {
    suspend fun get(key: String): String?
    suspend fun put(key: String, value: String?)
    suspend fun keys(prefix: String): Set<String>
}

/** Secrets (place session tokens). Values never appear in logs. */
interface SecretStore {
    suspend fun get(key: String): String?
    suspend fun put(key: String, value: String?)
}

class MemoryKeyValueStore : KeyValueStore, SecretStore {
    private val map = ConcurrentHashMap<String, String>()
    override suspend fun get(key: String): String? = map[key]
    override suspend fun put(key: String, value: String?) { if (value == null) map.remove(key) else map[key] = value }
    override suspend fun keys(prefix: String): Set<String> = map.keys.filter { it.startsWith(prefix) }.toSet()
}
