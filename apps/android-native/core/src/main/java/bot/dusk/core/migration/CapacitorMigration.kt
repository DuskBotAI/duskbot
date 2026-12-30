package bot.dusk.core.migration

import android.content.Context
import android.util.Log
import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.OutboxEntry
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.storage.KeyValueStore
import bot.dusk.core.storage.SecretStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

/** What one migration run did. Counts and key names only, never a value. */
data class MigrationReport(
    /** An earlier run finished; this one did nothing. */
    val alreadyDone: Boolean = false,
    /** The done marker was written: later launches skip the migration. */
    val finished: Boolean = false,
    val placesCopied: Int = 0,
    val placesAlreadyThere: Int = 0,
    /** Saved places whose session token was not stored, so they could not be carried. */
    val placesWithoutToken: Int = 0,
    /** Saved places for a computer this app is already paired with under another id. */
    val placesDuplicate: Int = 0,
    /** Saved places, or whole lists, that did not decode. */
    val placesMalformed: Int = 0,
    val secretsCopied: Int = 0,
    val prefsCopied: Int = 0,
    val sendsDropped: Int = 0,
    /** Secrets that are stored but did not open (a Keystore failure). Until a retry clears them the run is not done. */
    val secretFailures: Int = 0,
    /** Set when the run stopped on an error ([runOnce] only); the exception's class, nothing more. */
    val error: String? = null,
)

/**
 * Carries the Capacitor app's paired places, their tokens and relay keys, the account sign-ins and the settings worth
 * keeping into the native stores, on the first launch after the upgrade (same app id, same data dir).
 *
 * It only fills what the native stores lack and never deletes the old data. Every step is a fill, so a run that dies
 * part way is finished by the next one; the done marker is written last. A place is copied only with its token, and
 * its token before the place, so the native list never names a place it has no token for. A stored secret that does
 * not open is retried on the next launch, up to [MAX_TRIES] runs.
 */
class CapacitorMigration(
    private val prefs: KeyValueStore,
    private val secrets: SecretStore,
    private val legacyPrefs: LegacyPrefs,
    private val legacySecrets: LegacySecrets,
    private val log: (String) -> Unit = {},
) {
    private sealed interface Secret {
        class Read(val value: String) : Secret
        data object Missing : Secret
        data object Failed : Secret
    }

    private var placesCopied = 0
    private var placesAlreadyThere = 0
    private var placesWithoutToken = 0
    private var placesDuplicate = 0
    private var placesMalformed = 0
    private var secretsCopied = 0
    private var prefsCopied = 0
    private var sendsDropped = 0
    private var secretFailures = 0
    private var listed: Set<String>? = null

    suspend fun run(): MigrationReport {
        if (prefs.get(DONE) != null) return MigrationReport(alreadyDone = true)
        val tries = (prefs.get(TRIES)?.toIntOrNull() ?: 0) + 1
        prefs.put(TRIES, tries.toString())

        val all = legacyPrefs.all()
        val old = carried(all)
        listed = try {
            legacySecrets.keys(NEW_PREFIX) + legacySecrets.keys(OLD_PREFIX)
        } catch (e: Exception) {
            log("legacy secret list failed: ${e.javaClass.simpleName}")
            null
        }

        for (key in ACCOUNT_SECRETS) fillSecret(key)
        for (key in KEPT_PREFS) old[key]?.let { fillPref(key, it) }
        for ((key, value) in old) if (KEPT_PREFIXES.any { key.startsWith(it) }) fillPref(key, value)

        carryPlaces(all, old)
        if (prefs.get(PlaceStore.ACTIVE) == null) {
            val activeId = old[PlaceStore.ACTIVE]
            if (activeId != null && activeId in nativeIds()) fillPref(PlaceStore.ACTIVE, activeId)
        }

        val finished = secretFailures == 0 || tries >= MAX_TRIES
        if (finished) prefs.put(DONE, "1")
        return MigrationReport(
            finished = finished,
            placesCopied = placesCopied,
            placesAlreadyThere = placesAlreadyThere,
            placesWithoutToken = placesWithoutToken,
            placesDuplicate = placesDuplicate,
            placesMalformed = placesMalformed,
            secretsCopied = secretsCopied,
            prefsCopied = prefsCopied,
            sendsDropped = sendsDropped,
            secretFailures = secretFailures,
        ).also { log("migration run $tries: $it") }
    }

    private suspend fun carryPlaces(all: Map<String, String>, old: Map<String, String>) {
        val nativeRaw = prefs.get(PlaceStore.CONNECTIONS)
        val native = if (nativeRaw == null) JsonArray(emptyList()) else LegacyRecords.array(nativeRaw)
        if (native == null) {
            log("native place list does not decode; left as it is")
            placesMalformed++
            return
        }
        val nativeIds = native.mapNotNull { it.field("id") }.toSet()
        val nativeEnvironments = native.mapNotNull { it.field("environmentId") }.toSet()

        val current = LegacyRecords.places(all[PlaceStore.CONNECTIONS], strictRef = true)
        val renamed = LegacyRecords.places(all[OLD_PREFIX + PlaceStore.CONNECTIONS.removePrefix(NEW_PREFIX)], strictRef = false)
        placesMalformed += current.dropped + renamed.dropped
        val records = (current.items + renamed.items).distinctBy { it.id }

        val added = ArrayList<PlaceRecord>()
        for (record in records) {
            val there = record.id in nativeIds
            if (!there && record.environmentId in nativeEnvironments) {
                placesDuplicate++
                continue
            }
            if (!there && secrets.get(PlaceStore.tokenKey(record.id)) == null) {
                when (val token = legacySecret(PlaceStore.tokenKey(record.id))) {
                    is Secret.Read -> { secrets.put(PlaceStore.tokenKey(record.id), token.value); secretsCopied++ }
                    Secret.Missing -> { placesWithoutToken++; continue }
                    Secret.Failed -> continue
                }
            }
            fillSecret(relayKey(record.id))
            old[PlaceStore.lastRouteKey(record.id)]?.let { fillPref(PlaceStore.lastRouteKey(record.id), it) }
            old[pushKey(record.id)]?.let { fillPref(pushKey(record.id), it) }
            old[enrolledKey(record.id)]?.let { fillPref(enrolledKey(record.id), it) }
            carryOutbox(record.id, old[ChatRepository.outboxKey(record.id)])
            if (there) placesAlreadyThere++ else added += record
        }
        if (added.isEmpty()) return
        val next = JsonArray(native + added.map { DuskJson.encodeToJsonElement(PlaceRecord.serializer(), it) })
        prefs.put(PlaceStore.CONNECTIONS, DuskJson.encodeToString(JsonArray.serializer(), next))
        placesCopied += added.size
    }

    private suspend fun nativeIds(): Set<String> =
        LegacyRecords.array(prefs.get(PlaceStore.CONNECTIONS))?.mapNotNull { it.field("id") }?.toSet() ?: emptySet()

    private suspend fun carryOutbox(placeId: String, raw: String?) {
        if (raw == null) return
        val key = ChatRepository.outboxKey(placeId)
        if (prefs.get(key) != null) return
        val sends = LegacyRecords.outbox(raw)
        sendsDropped += sends.dropped
        if (sends.items.isEmpty()) return
        prefs.put(key, DuskJson.encodeToString(OUTBOX, sends.items))
        prefsCopied++
    }

    private suspend fun fillPref(key: String, value: String) {
        if (prefs.get(key) != null) return
        prefs.put(key, value)
        prefsCopied++
    }

    private suspend fun fillSecret(key: String) {
        if (secrets.get(key) != null) return
        val secret = legacySecret(key)
        if (secret is Secret.Read) {
            secrets.put(key, secret.value)
            secretsCopied++
        }
    }

    /** `dusk.<key>` first, then the app's first name `omb.<key>`. */
    private fun legacySecret(key: String): Secret {
        var failed = false
        for (stored in listOf(NEW_PREFIX + key, OLD_PREFIX + key)) {
            if (listed?.contains(stored) == false) continue
            val value = try {
                legacySecrets.get(stored)
            } catch (e: Exception) {
                log("legacy secret $stored did not open: ${e.javaClass.simpleName}")
                failed = true
                null
            }
            if (value != null) return Secret.Read(value)
        }
        if (failed) secretFailures++
        return if (failed) Secret.Failed else Secret.Missing
    }

    companion object {
        const val DONE = "dusk.native.migrated.v1"
        const val TRIES = "dusk.native.migration.tries.v1"
        const val MAX_TRIES = 3
        private const val NEW_PREFIX = "dusk."
        private const val OLD_PREFIX = "omb."
        private val ACCOUNT_SECRETS = listOf("dusk.account", "dusk.account.others")
        private val KEPT_PREFS = listOf(PlaceStore.INSTALL, "dusk.mobile.textSize", "dusk.mobile.haptics")
        private val KEPT_PREFIXES = listOf("dusk.mobile.attempt.", "dusk.mobile.pairAttempt.", "dusk.mobile.grantSeen.", "dusk.mobile.ai-consent.v1.")
        private val OUTBOX = ListSerializer(OutboxEntry.serializer())
        private val lock = Mutex()
        private const val TAG = "DuskMigration"

        fun relayKey(id: String) = "relay.$id"
        fun pushKey(id: String) = "dusk.mobile.push.$id"
        fun enrolledKey(id: String) = "dusk.account.enrolled.$id"

        /**
         * The app's entry point: runs the migration from the Capacitor app's stores into [prefs] and [secrets], once.
         * Call it before anything reads the native stores. Never throws (cancellation aside); a failed run is logged
         * and tried again on the next launch.
         */
        suspend fun runOnce(context: Context, prefs: KeyValueStore, secrets: SecretStore): MigrationReport = lock.withLock {
            withContext(Dispatchers.IO) {
                try {
                    val log: (String) -> Unit = { Log.i(TAG, it) }
                    CapacitorMigration(prefs, secrets, CapacitorPrefs(context), CapacitorSecureStorage(context), log).run()
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.w(TAG, "migration stopped: ${e.javaClass.simpleName}")
                    MigrationReport(error = e.javaClass.simpleName)
                }
            }
        }

        /** The preferences this build reads, with a pre-rename `omb.` key standing in where its `dusk.` twin is absent. */
        internal fun carried(all: Map<String, String>): Map<String, String> {
            val out = HashMap<String, String>()
            for ((key, value) in all) if (key.startsWith(NEW_PREFIX)) out[key] = value
            for ((key, value) in all) if (key.startsWith(OLD_PREFIX)) out.putIfAbsent(NEW_PREFIX + key.removePrefix(OLD_PREFIX), value)
            return out
        }

        private fun JsonElement.field(name: String): String? =
            ((this as? JsonObject)?.get(name) as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
    }
}
