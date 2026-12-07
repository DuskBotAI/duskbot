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
import okhttp3.HttpUrl.Companion.toHttpUrl
import java.util.UUID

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
