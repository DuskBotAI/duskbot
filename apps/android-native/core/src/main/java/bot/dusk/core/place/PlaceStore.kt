package bot.dusk.core.place

import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.RelaySecrets
import bot.dusk.core.storage.KeyValueStore
import bot.dusk.core.storage.SecretStore
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.builtins.ListSerializer
import java.util.UUID

/**
 * Saved places and their tokens, under the same keys the Capacitor app used (protocol 1.1) so a migration can read
 * them. Writes go through one mutex: the list is read-modify-write.
 */
class PlaceStore(private val prefs: KeyValueStore, private val secrets: SecretStore) {
    private val lock = Mutex()
    private val _places = MutableStateFlow<List<PlaceRecord>>(emptyList())
    val places: StateFlow<List<PlaceRecord>> = _places.asStateFlow()
    private val _activeId = MutableStateFlow<String?>(null)
    val activeId: StateFlow<String?> = _activeId.asStateFlow()

    suspend fun load() = lock.withLock {
        _places.value = prefs.get(CONNECTIONS)?.let { raw ->
            runCatching { DuskJson.decodeFromString(LIST, raw) }.getOrNull()
        } ?: emptyList()
        _activeId.value = prefs.get(ACTIVE)?.takeIf { id -> _places.value.any { it.id == id } } ?: _places.value.firstOrNull()?.id
    }

    val active: PlaceRecord? get() = _places.value.firstOrNull { it.id == _activeId.value }

    /** Token first, record last: a record never exists without its token. */
    suspend fun save(record: PlaceRecord, token: String, makeActive: Boolean = true) = lock.withLock {
        secrets.put(tokenKey(record.id), token)
        val replaced = _places.value.filter { it.environmentId == record.environmentId && it.id != record.id }
        val next = _places.value.filterNot { it.id == record.id || it in replaced } + record
        prefs.put(CONNECTIONS, DuskJson.encodeToString(LIST, next))
        _places.value = next
        for (old in replaced) {
            secrets.put(tokenKey(old.id), null)
            if (old.id != record.id) secrets.put(relayKey(old.id), null)
        }
        if (makeActive) { prefs.put(ACTIVE, record.id); _activeId.value = record.id }
    }

    suspend fun remove(id: String) = lock.withLock {
        val next = _places.value.filterNot { it.id == id }
        prefs.put(CONNECTIONS, DuskJson.encodeToString(LIST, next))
        _places.value = next
        secrets.put(tokenKey(id), null)
        secrets.put(relayKey(id), null)
        prefs.put(lastRouteKey(id), null)
        if (_activeId.value == id) {
            _activeId.value = next.firstOrNull()?.id
            prefs.put(ACTIVE, _activeId.value)
        }
    }

    suspend fun setActive(id: String) = lock.withLock {
        if (_places.value.none { it.id == id }) return@withLock
        prefs.put(ACTIVE, id)
        _activeId.value = id
    }

    suspend fun touch(id: String, now: Long = System.currentTimeMillis()) = lock.withLock {
        val next = _places.value.map { if (it.id == id) it.copy(lastUsedAt = now) else it }
        prefs.put(CONNECTIONS, DuskJson.encodeToString(LIST, next))
        _places.value = next
    }

    suspend fun token(id: String): String? = secrets.get(tokenKey(id))

    /** This phone's relay keys for a place (or a pairing attempt), as the Capacitor app kept them. */
    suspend fun relaySecrets(id: String): RelaySecrets? =
        secrets.get(relayKey(id))?.let { runCatching { DuskJson.decodeFromString(RelaySecrets.serializer(), it) }.getOrNull() }

    /** The saved relay keys for [id], made and saved first when there are none. */
    suspend fun relaySecretsOrCreate(id: String): RelaySecrets = lock.withLock {
        relaySecrets(id) ?: LinkCrypto.createRelaySecrets().also { secrets.put(relayKey(id), DuskJson.encodeToString(RelaySecrets.serializer(), it)) }
    }

    /** New routes the place told of (protocol 1.6), and its relay channel for this phone when it has one now. */
    suspend fun setRoutes(id: String, via: List<Transport>, relay: RelayInfo? = null) = lock.withLock {
        val next = _places.value.map { entry ->
            if (entry.id != id) entry
            else if (relay == null) entry.copy(via = via)
            else entry.copy(via = via, relay = relay, relayLate = if (via.any { it is Transport.Relay }) entry.relayLate else true)
        }
        prefs.put(CONNECTIONS, DuskJson.encodeToString(LIST, next))
        _places.value = next
    }
    suspend fun lastRoute(id: String): String? = prefs.get(lastRouteKey(id))
    suspend fun setLastRoute(id: String, key: String) = prefs.put(lastRouteKey(id), key)

    /** One UUID per install, sent with every redeem so re-pairing replaces this phone's old device. */
    suspend fun installId(): String = lock.withLock {
        prefs.get(INSTALL) ?: UUID.randomUUID().toString().also { prefs.put(INSTALL, it) }
    }

    companion object {
        const val CONNECTIONS = "dusk.mobile.connections.v1"
        const val ACTIVE = "dusk.mobile.active.v1"
        const val INSTALL = "dusk.mobile.install"
        fun tokenKey(id: String) = "token.$id"
        fun relayKey(id: String) = "relay.$id"
        fun lastRouteKey(id: String) = "dusk.mobile.route.$id"
        private val LIST = ListSerializer(PlaceRecord.serializer())
    }
}
