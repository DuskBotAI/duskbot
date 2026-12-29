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
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import java.util.UUID

/**
 * Saved places and their tokens, under the same keys the Capacitor app used (protocol 1.1) so a migration can read
 * them. Writes go through one mutex: the list is read-modify-write.
 *
 * Records are read one by one: one this build cannot read is skipped and kept as it was on every write, never wiped.
 * Nothing is written until the list was read once, so a failed read can never overwrite the saved places.
 */
class PlaceStore(private val prefs: KeyValueStore, private val secrets: SecretStore) {
    private val lock = Mutex()
    private val _places = MutableStateFlow<List<PlaceRecord>>(emptyList())
    val places: StateFlow<List<PlaceRecord>> = _places.asStateFlow()
    private val _activeId = MutableStateFlow<String?>(null)
    val activeId: StateFlow<String?> = _activeId.asStateFlow()
    private var loaded = false
    /** Saved entries this build could not read, written back untouched. */
    private var unreadable: List<JsonElement> = emptyList()

    suspend fun load() = lock.withLock { read() }

    /** @throws Exception when the store itself cannot be read; nothing in memory changes then. */
    private suspend fun read() {
        val raw = prefs.get(CONNECTIONS)
        val entries = raw?.let { text ->
            try {
                DuskJson.parseToJsonElement(text) as? JsonArray
            } catch (_: SerializationException) {
                null
            } ?: run {
                // not a list at all: set it aside once so the next write cannot lose it
                if (prefs.get(UNREADABLE) == null) prefs.put(UNREADABLE, text)
                JsonArray(emptyList())
            }
        } ?: JsonArray(emptyList())
        val good = mutableListOf<PlaceRecord>()
        val bad = mutableListOf<JsonElement>()
        var scrub = false
        for (entry in entries) {
            val record = try {
                DuskJson.decodeFromJsonElement(PlaceRecord.serializer(), entry)
            } catch (_: SerializationException) {
                null
            } catch (_: IllegalArgumentException) {
                null
            }
            if (record == null) { bad += entry; continue }
            val kept = stored(record)
            if (kept != record) scrub = true
            good += kept
        }
        _places.value = good
        unreadable = bad
        loaded = true
        // a grant channel's token and key saved by an older build leave the plain prefs now
        if (scrub) persist(good)
        _activeId.value = prefs.get(ACTIVE)?.takeIf { id -> good.any { it.id == id } } ?: good.firstOrNull()?.id
    }

    /** Reads first when [load] never succeeded, so a write never replaces places it did not see. */
    private suspend fun ready() { if (!loaded) read() }

    private suspend fun persist(next: List<PlaceRecord>) {
        val all = JsonArray(next.map { DuskJson.encodeToJsonElement(PlaceRecord.serializer(), stored(it)) } + unreadable)
        prefs.put(CONNECTIONS, DuskJson.encodeToString(JsonArray.serializer(), all))
    }

    val active: PlaceRecord? get() = _places.value.firstOrNull { it.id == _activeId.value }

    /** Token first, record last: a record never exists without its token. */
    suspend fun save(record: PlaceRecord, token: String, makeActive: Boolean = true) = lock.withLock {
        ready()
        secrets.put(tokenKey(record.id), token)
        val replaced = _places.value.filter { it.environmentId == record.environmentId && it.id != record.id }
        val next = _places.value.filterNot { it.id == record.id || it in replaced } + stored(record)
        persist(next)
        _places.value = next
        for (old in replaced) {
            secrets.put(tokenKey(old.id), null)
            if (old.id != record.id) secrets.put(relayKey(old.id), null)
        }
        if (makeActive) { prefs.put(ACTIVE, record.id); _activeId.value = record.id }
    }

    suspend fun remove(id: String) = lock.withLock {
        ready()
        val next = _places.value.filterNot { it.id == id }
        persist(next)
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
        ready()
        if (_places.value.none { it.id == id }) return@withLock
        prefs.put(ACTIVE, id)
        _activeId.value = id
    }

    suspend fun touch(id: String, now: Long = System.currentTimeMillis()) = lock.withLock {
        ready()
        val next = _places.value.map { if (it.id == id) it.copy(lastUsedAt = now) else it }
        persist(next)
        _places.value = next
    }

    /**
     * Keeps a place's owner rights as its session says them on each connect, so a record saved without them (an older
     * build, a migrated install) catches up. Returns the record as saved, or null when there is no such place.
     */
    suspend fun setSettingsWrite(id: String, on: Boolean): PlaceRecord? = lock.withLock {
        ready()
        val record = _places.value.firstOrNull { it.id == id } ?: return@withLock null
        if (record.capabilities.settingsWrite == on) return@withLock record
        val updated = record.copy(capabilities = record.capabilities.copy(settingsWrite = on))
        val next = _places.value.map { if (it.id == id) updated else it }
        persist(next)
        _places.value = next
        updated
    }

    /** Remembers which account's dusk cloud each place is, by place id. */
    suspend fun setClouds(clouds: Map<String, PlaceCloud>) = lock.withLock {
        ready()
        val next = _places.value.map { r -> clouds[r.id]?.let { r.copy(cloud = it) } ?: r }
        if (next == _places.value) return@withLock
        persist(next)
        _places.value = next
    }

    /** Renames a place on this phone only. False when there is no such place or [name] is not a name ([cleanLabel]). */
    suspend fun rename(id: String, name: String): Boolean = lock.withLock {
        val label = cleanLabel(name) ?: return@withLock false
        ready()
        if (_places.value.none { it.id == id }) return@withLock false
        val next = _places.value.map { if (it.id == id) it.copy(label = label) else it }
        persist(next)
        _places.value = next
        true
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
        ready()
        val next = _places.value.map { entry ->
            if (entry.id != id) entry
            else if (relay == null) stored(entry.copy(via = via))
            else stored(entry.copy(via = via, relay = relay, relayLate = if (via.any { it is Transport.Relay }) entry.relayLate else true))
        }
        persist(next)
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
        /** A connections value that was not a list, set aside before anything is written over it. */
        const val UNREADABLE = "dusk.mobile.connections.v1.unreadable"
        fun tokenKey(id: String) = "token.$id"
        fun relayKey(id: String) = "relay.$id"
        fun lastRouteKey(id: String) = "dusk.mobile.route.$id"

        /** A place name as typed: trimmed, at most 60 characters, never empty and with no control characters; else null. */
        fun cleanLabel(raw: String): String? {
            val name = raw.trim().take(60).trimEnd()
            return name.takeIf { it.isNotEmpty() && it.none { ch -> ch.code < 32 || ch.code == 127 } }
        }

        /**
         * The record as it may sit in plain prefs: a pairing payload's relay route carries the one-time grant channel's
         * token and key, which open nothing after redeem (the place's own channel uses [relaySecrets]), so they are dropped.
         */
        fun stored(record: PlaceRecord): PlaceRecord =
            if (record.via.none { it is Transport.Relay && (it.token != null || it.key != null) }) record
            else record.copy(via = record.via.map { if (it is Transport.Relay) it.copy(token = null, key = null) else it })
    }
}
