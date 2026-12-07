package bot.dusk.core

import android.app.NotificationManager
import android.content.Context
import bot.dusk.core.data.PushTokenSource
import bot.dusk.core.model.PushAnswer
import bot.dusk.core.push.FcmTokenSource
import bot.dusk.core.push.PushPreviewKey
import java.io.File
import android.os.Build
import android.util.Log
import bot.dusk.core.model.AuthSession
import bot.dusk.core.model.DeviceAdopt
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.pairing.Pairing
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.Connection
import bot.dusk.core.place.Connector
import bot.dusk.core.place.PlaceCapabilities
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RouteLearner
import bot.dusk.core.migration.CapacitorMigration
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.DataStoreKeyValueStore
import bot.dusk.core.storage.KeyValueStore
import bot.dusk.core.storage.KeystoreSecretStore
import bot.dusk.core.storage.SecretStore
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.data.PushRepository
import bot.dusk.core.model.DeviceStatus
import bot.dusk.core.net.Cleartext
import bot.dusk.core.net.HttpClients
import bot.dusk.core.net.fetch
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Request
import java.io.IOException
import java.util.UUID
import java.util.concurrent.TimeUnit

/** Where the app stands with its active place. */
sealed interface PlaceState {
    /** Nothing saved yet: onboarding. */
    data object NoPlace : PlaceState
    data class Connecting(val record: PlaceRecord) : PlaceState
    data class Ready(val record: PlaceRecord, val session: PlaceSession) : PlaceState
    /** A sleeping dusk cloud: the session works once it wakes. */
    data class Asleep(val record: PlaceRecord, val session: PlaceSession, val state: String) : PlaceState
    /** The place refused this phone's session: offer re-pairing, keep the place. */
    data class Refused(val record: PlaceRecord) : PlaceState
    data class Unreachable(val record: PlaceRecord, val errors: List<DuskException?>) : PlaceState
    data class Gone(val record: PlaceRecord) : PlaceState
}

/**
 * The app's data graph: saved places, pairing, and the session of the active place. One instance per process.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class Dusk(
    private val prefs: KeyValueStore,
    secrets: SecretStore,
    val appVersion: String,
    val deviceName: String,
    /** Runs once before the first load: carries an older install's stores over (the Capacitor app on Android). */
    private val migrate: (suspend () -> Unit)? = null,
    private val pushTokens: PushTokenSource? = null,
    /** Notifications are allowed for the app, so a registered token is worth having. */
    private val pushAllowed: () -> Boolean = { false },
    /** The phone's preview key (base64url X25519) so pushes carry a sealed line; null for none. */
    private val previewKey: () -> String? = { null },
) {
    val places = PlaceStore(prefs, secrets)
    private val connector = Connector(places)
    private val learner = RouteLearner(places)
    private var migrated = false
    val pairing by lazy { Pairing(places, prefs, deviceName, appVersion) }

    private val _state = MutableStateFlow<PlaceState>(PlaceState.NoPlace)
    val state: StateFlow<PlaceState> = _state.asStateFlow()

    private val lock = Mutex()
    private var sessionScope: CoroutineScope? = null

    /** Loads saved places and connects the active one. */
    suspend fun start() {
        if (!migrated) {
            migrate?.invoke()
            migrated = true
        }
        places.load()
        places.active?.let { connect(it.id) } ?: run { _state.value = PlaceState.NoPlace }
    }

    suspend fun connect(placeId: String) = lock.withLock {
        val record = places.places.value.firstOrNull { it.id == placeId } ?: return@withLock
        places.setActive(placeId)
        closeSession()
        _state.value = PlaceState.Connecting(record)
        val token = places.token(record.id)
        if (token == null) { _state.value = PlaceState.Refused(record); return@withLock }
        val connection = try {
            connector.connect(record, token)
        } catch (e: DuskException) {
            Connection.Unreachable(listOf(e))
        }
        _state.value = when (val c = connection) {
            is Connection.Ready -> PlaceState.Ready(record, openSession(record, c.api).also { session ->
                startSession(session)
                sessionScope?.launch { learner.learn(record, c.api, c.route) }
                if (pushAllowed()) sessionScope?.launch { registerPush(session) }
            })
            is Connection.Asleep -> PlaceState.Asleep(record, openSession(record, c.api), c.state)
            Connection.Refused -> PlaceState.Refused(record)
            Connection.Gone -> PlaceState.Gone(record)
            is Connection.Unreachable -> PlaceState.Unreachable(record, c.errors)
        }
        places.touch(record.id)
    }

    /**
     * Registers this phone's FCM token (and preview key) with the active place. Call it once the person allowed
     * notifications; after that each connect re-sends it only when something changed. Null when nothing was sent.
     */
    suspend fun registerPush(): PushAnswer? {
        val session = (state.value as? PlaceState.Ready)?.session ?: return null
        return registerPush(session)
    }

    private suspend fun registerPush(session: PlaceSession): PushAnswer? {
        val token = pushTokens?.token() ?: return null
        return try {
            session.push.register(token, previewKey())
        } catch (e: DuskException) {
            Log.w(TAG, "push registration failed: ${e.javaClass.simpleName} ${e.detail}")
            null
        }
    }

    /** Pairs from a scanned QR, opened link or typed code, then connects to the new place. */
    suspend fun pair(raw: String): PlaceRecord {
        val record = pairing.pair(PairingInput.parse(raw))
        connect(record.id)
        return record
    }

    /**
     * Saves a place from an address and a session token minted elsewhere (debug intent extras, tests). The token is
     * checked against `/api/auth/session` first.
     */
    suspend fun addWithToken(url: String, token: String): PlaceRecord {
        val origin = PairingInput.origin(url) ?: throw DuskException.Protocol("not an origin: $url")
        val session = ApiClient(origin.toHttpUrl(), { token }).get<AuthSession>("/api/auth/session")
        val id = UUID.randomUUID().toString()
        val now = System.currentTimeMillis()
        val https = origin.startsWith("https://")
        val record = PlaceRecord(
            id = id,
            environmentId = session.environmentId ?: origin,
            label = session.label ?: origin.toHttpUrl().host,
            transport = if (https) "https" else "companion",
            origin = origin,
            via = listOf(if (https) Transport.Https(origin) else Transport.Local(origin)),
            sessionRef = PlaceStore.tokenKey(id),
            sessionId = session.id,
            capabilities = PlaceCapabilities(settingsWrite = "admin" in session.scopes, openOnDesktop = false),
            addedAt = now,
            lastUsedAt = now,
        )
        places.save(record, token)
        connect(record.id)
        return record
    }

    /**
     * Takes a place off this phone: asks the place to forget this phone's device (and its push registration) and the
     * relay to drop the phone's channel, both best effort, then forgets the place here. When it was the place shown,
     * the most recently used place left is connected, or the state becomes [PlaceState.NoPlace].
     */
    suspend fun removePlace(placeId: String) {
        val record = places.places.value.firstOrNull { it.id == placeId }
        if (record != null) {
            val live = when (val s = _state.value) {
                is PlaceState.Ready -> s.session.takeIf { it.record.id == placeId }?.api
                is PlaceState.Asleep -> s.session.takeIf { it.record.id == placeId }?.api
                else -> null
            }
            withTimeoutOrNull(REMOTE_FORGET_MS) {
                revokeDevice(record, live)
                dropRelayChannel(record)
            }
        }
        val shown = withContext(NonCancellable) {
            lock.withLock {
                val shown = _state.value.placeId == placeId
                places.remove(placeId)
                if (shown) {
                    closeSession()
                    // straight to the next place, so the app never passes through first run on the way
                    _state.value = places.places.value.maxByOrNull { it.lastUsedAt }?.let { PlaceState.Connecting(it) } ?: PlaceState.NoPlace
                }
                for (key in listOf(ChatRepository.outboxKey(placeId), PushRepository.lastKey(placeId), CapacitorMigration.enrolledKey(placeId))) {
                    prefs.put(key, null)
                }
                shown
            }
        }
        if (shown) places.places.value.maxByOrNull { it.lastUsedAt }?.let { connect(it.id) }
    }

    /** `DELETE /api/mobile/devices/<id>` over the live session's route, then each direct route, until one settles it. */
    private suspend fun revokeDevice(record: PlaceRecord, live: ApiClient?) {
        val token = places.token(record.id) ?: return
        val direct = (listOfNotNull(record.origin) + record.via.mapNotNull {
            when (it) {
                is Transport.Https -> it.url
                is Transport.Local -> it.url
                is Transport.Relay -> null
            }
        }).distinct().sortedBy { !it.startsWith("https://") }
            .mapNotNull { origin -> origin.toHttpUrlOrNull()?.let { ApiClient(it, { token }) } }
        var deviceId = record.deviceId
        for (api in listOfNotNull(live) + direct) {
            try {
                val id = deviceId ?: api.decode(DeviceStatus.serializer(), api.send("GET", "/api/mobile/device", background = true, timeoutMs = REVOKE_MS)).device?.id ?: return
                deviceId = id
                if (!DEVICE_ID.matches(id)) return
                api.send("DELETE", "/api/mobile/devices/$id", timeoutMs = REVOKE_MS)
                return
            } catch (e: CancellationException) {
                throw e
            } catch (e: DuskException) {
                if (e is DuskException.Unauthorized || e is DuskException.NotFound) return
                Log.w(TAG, "device revoke: ${e.javaClass.simpleName} ${e.detail}")
            }
        }
    }

    /** `DELETE {base}/v1/channels/<channel>` with the phone's channel token (shared/mobile-link.ts). */
    private suspend fun dropRelayChannel(record: PlaceRecord) {
        val relay = record.relay ?: return
        if (!RELAY_CHANNEL.matches(relay.channel)) return
        val secrets = places.relaySecrets(record.id) ?: return
        val url = "${relay.base.trimEnd('/')}/v1/channels/${relay.channel}".toHttpUrlOrNull() ?: return
        try {
            Cleartext.check(url)
            val request = Request.Builder().url(url).delete().header("Authorization", "Bearer ${secrets.token}").build()
            HttpClients.base.newBuilder().callTimeout(REVOKE_MS, TimeUnit.MILLISECONDS).build().newCall(request).fetch()
        } catch (e: CancellationException) {
            throw e
        } catch (e: IOException) {
            Log.w(TAG, "relay channel drop: ${e.javaClass.simpleName}")
        } catch (e: DuskException) {
            Log.w(TAG, "relay channel drop: ${e.javaClass.simpleName} ${e.detail}")
        }
    }

    /** A failed first snapshot stays visible as `home.state.error`; the stream still starts and retries on its own. */
    private suspend fun startSession(session: PlaceSession) {
        try {
            session.start()
        } catch (e: DuskException) {
            Log.w(TAG, "snapshot failed: ${e.javaClass.simpleName} ${e.detail}")
            session.resume()
        }
    }

    private suspend fun openSession(record: PlaceRecord, api: ApiClient): PlaceSession {
        val failed = CoroutineExceptionHandler { _, e -> Log.e(TAG, "session task failed", e) }
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default.limitedParallelism(1) + failed)
        sessionScope = scope
        val device = DeviceAdopt(deviceName.take(100), "android", appVersion, places.installId())
        return PlaceSession(record, api, scope, prefs, device)
    }

    private fun closeSession() {
        when (val s = _state.value) {
            is PlaceState.Ready -> s.session.close()
            is PlaceState.Asleep -> s.session.close()
            else -> Unit
        }
        sessionScope?.cancel()
        sessionScope = null
    }

    companion object {
        private const val TAG = "Dusk"
        private const val REVOKE_MS = 5_000L
        private const val REMOTE_FORGET_MS = 15_000L
        /** The place routes device ids, and the link service channel ids, only of these shapes. */
        private val DEVICE_ID = Regex("^[\\w-]{1,64}$")
        private val RELAY_CHANNEL = Regex("^[a-z2-7]{10}$")

        private val PlaceState.placeId: String?
            get() = when (this) {
                PlaceState.NoPlace -> null
                is PlaceState.Connecting -> record.id
                is PlaceState.Ready -> record.id
                is PlaceState.Asleep -> record.id
                is PlaceState.Refused -> record.id
                is PlaceState.Unreachable -> record.id
                is PlaceState.Gone -> record.id
            }

        fun create(context: Context, appVersion: String): Dusk {
            val app = context.applicationContext
            val prefs = DataStoreKeyValueStore(app)
            val secrets = KeystoreSecretStore(app)
            val previews = PushPreviewKey(File(app.noBackupFilesDir, PushPreviewKey.FILE_NAME))
            return Dusk(
                prefs, secrets, appVersion, Build.MODEL ?: "Android phone",
                migrate = { CapacitorMigration.runOnce(app, prefs, secrets) },
                pushTokens = FcmTokenSource(app),
                pushAllowed = { app.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() == true },
                previewKey = previews::publicKey,
            )
        }
    }
}
