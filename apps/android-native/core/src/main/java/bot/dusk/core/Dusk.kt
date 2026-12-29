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
import bot.dusk.core.storage.SecretUnavailableException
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
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.chat.HomeState
import bot.dusk.core.chat.ThreadState
import bot.dusk.core.storage.DiskCache
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import bot.dusk.core.data.PushRepository
import bot.dusk.core.model.DeviceStatus
import bot.dusk.core.net.Cleartext
import bot.dusk.core.net.HttpClients
import bot.dusk.core.net.StreamState
import bot.dusk.core.net.fetch
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.delay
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
    /** The person allowed their words and files to go to the AI their bots use. */
    private val aiAllowed: () -> Boolean,
    /** The app's cache dir: each place keeps its last home list and recent transcripts here, and a removed place's
     * opened attachments (`attachments/<place>/`) go with it. Null keeps nothing on disk. */
    private val cacheDir: File? = null,
) {
    val places = PlaceStore(prefs, secrets)
    private val connector = Connector(places)
    private val learner = RouteLearner(places)
    private var migrated = false
    val pairing by lazy { Pairing(places, prefs, deviceName, appVersion) }

    private val _state = MutableStateFlow<PlaceState>(PlaceState.NoPlace)
    val state: StateFlow<PlaceState> = _state.asStateFlow()
    private val _started = MutableStateFlow(false)
    /** True once [start] has read the saved places; until then [PlaceState.NoPlace] only means "not read yet". */
    val started: StateFlow<Boolean> = _started.asStateFlow()

    private val lock = Mutex()
    private var sessionScope: CoroutineScope? = null
    /** Outlives sessions: a refused stream re-runs the connect walk from here (a session scope closes on connect). */
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default + CoroutineExceptionHandler { _, e -> Log.e(TAG, "dusk task failed", e) })
    /** The process is at least STARTED. Only then does the live stream run; a background wake loads the snapshot at most. */
    @Volatile private var foreground = false
    /** Connect walks the live stream asked for since it was last live; a second refusal in a row settles on Refused. */
    @Volatile private var rewalks = 0

    /**
     * Called by the app as the process goes in front ([on]) or behind. The live stream (`/api/events`) runs only in front,
     * so a push, widget or tile wake never holds a stream open, and a cloud is not kept awake by a phone in a pocket.
     */
    fun setForeground(on: Boolean) {
        foreground = on
        // read the state after the flag: a connect finishing now reads the flag after setting the state, so one of the two sees the other
        val session = (_state.value as? PlaceState.Ready)?.session ?: return
        if (on) session.resume() else session.pause()
    }

    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val caches = java.util.concurrent.ConcurrentHashMap<String, DiskCache>()
    private class Held(val placeId: String, val home: DiskCache.Home, val state: HomeState)
    /** The active place's home list as the disk cache last saw it; shown while that place connects. */
    private val cachedHome = MutableStateFlow<Held?>(null)


    /** What Home lists: the session's list, or while the place connects the list the cache kept. */
    val home: Flow<HomeState> = _state.flatMapLatest { s ->
        when (s) {
            is PlaceState.Ready -> s.session.home.state
            is PlaceState.Asleep -> s.session.home.state
            is PlaceState.Connecting -> cachedHome.map { c -> c?.takeIf { it.placeId == s.record.id }?.state ?: HomeState() }
            else -> flowOf(HomeState())
        }
    }

    /** [home] as it stands now, for a screen's first frame. */
    fun homeNow(): HomeState = when (val s = _state.value) {
        is PlaceState.Ready -> s.session.home.state.value
        is PlaceState.Asleep -> s.session.home.state.value
        is PlaceState.Connecting -> cachedHome.value?.takeIf { it.placeId == s.record.id }?.state ?: HomeState()
        else -> HomeState()
    }

    /** One thread as a chat shows it: the session's, or while the place connects the rows the cache kept. */
    fun thread(threadId: String, botId: String?): Flow<ThreadState> = _state.flatMapLatest { s ->
        when (s) {
            is PlaceState.Ready -> s.session.chats.thread(threadId)
            is PlaceState.Asleep -> s.session.chats.thread(threadId)
            is PlaceState.Connecting -> flow { emit(withContext(Dispatchers.IO) { cachedThread(s.record.id, threadId, botId) } ?: ThreadState(threadId)) }
            else -> flowOf(ThreadState(threadId))
        }
    }

    /** [thread] as it stands now, without reading the disk. */
    fun threadNow(threadId: String, botId: String?): ThreadState = when (val s = _state.value) {
        is PlaceState.Ready -> s.session.chats.thread(threadId).value
        is PlaceState.Asleep -> s.session.chats.thread(threadId).value
        is PlaceState.Connecting -> caches[s.record.id]?.peekThread(threadId)?.let { ChatRepository.cachedState(threadId, botId, it.page) } ?: ThreadState(threadId)
        else -> ThreadState(threadId)
    }

    private fun cachedThread(placeId: String, threadId: String, botId: String?): ThreadState? =
        cache(placeId)?.loadThread(threadId)?.let { ChatRepository.cachedState(threadId, botId, it.page) }

    private fun cache(placeId: String): DiskCache? = cacheDir?.let { dir -> caches.getOrPut(placeId) { DiskCache.forPlace(dir, placeId, io) } }

    // read before the place is dialled, so Home has its list on the first frame
    private suspend fun loadCachedHome(placeId: String) {
        if (cachedHome.value?.placeId == placeId) return
        cachedHome.value = withContext(Dispatchers.IO) { cache(placeId)?.loadHome()?.let { Held(placeId, it, HomeRepository.cachedState(it)) } }
    }

    /** Loads saved places and connects the active one. */
    suspend fun start() {
        val active = try {
            if (!migrated) {
                migrate?.invoke()
                migrated = true
            }
            places.load()
            places.active?.also {
                loadCachedHome(it.id)
                // straight to Home with the cached list; the connect walk below runs while it shows
                if (_state.value is PlaceState.NoPlace) _state.value = PlaceState.Connecting(it)
            }
        } finally {
            if (!_started.value) {
                places.active?.let { if (_state.value is PlaceState.NoPlace) _state.value = PlaceState.Connecting(it) }
                // the screens may draw now, whatever happened above
                _started.value = true
            }
        }
        if (active == null) {
            _state.value = PlaceState.NoPlace
            return
        }
        // the chats at the top of the list are read into memory meanwhile, so the first one opened has its rows at once
        cachedHome.value?.takeIf { it.placeId == active.id }?.let { held ->
            io.launch {
                val threads = held.home.bots.filter { it.hidden != true }.map { it.threadId } + held.home.groups.map { it.threadId }
                threads.take(PRELOAD_THREADS).forEach { cache(active.id)?.loadThread(it) }
            }
        }
        connect(active.id)
    }

    suspend fun connect(placeId: String) {
        lock.withLock { rewalks = 0 }
        walk(placeId)
    }

    private suspend fun walk(placeId: String) = lock.withLock {
        val record = places.places.value.firstOrNull { it.id == placeId } ?: return@withLock
        places.setActive(placeId)
        // the list a reconnect shows meanwhile is the one the closing session had, else the disk's
        val live = when (val s = _state.value) {
            is PlaceState.Ready -> s.session.takeIf { it.record.id == placeId }
            is PlaceState.Asleep -> s.session.takeIf { it.record.id == placeId }
            else -> null
        }?.home?.held()
        if (live != null) cachedHome.value = Held(placeId, live, HomeRepository.cachedState(live)) else loadCachedHome(placeId)
        closeSession()
        _state.value = PlaceState.Connecting(record)
        val token = try {
            places.token(record.id)
        } catch (e: SecretUnavailableException) {
            // the token is still saved, the Keystore just did not answer: a passing failure, never a re-pair
            Log.w(TAG, "token unreadable: ${e.cause?.javaClass?.simpleName}")
            _state.value = PlaceState.Unreachable(record, listOf(DuskException.Network(e)))
            return@withLock
        }
        if (token == null) { _state.value = PlaceState.Refused(record); return@withLock }
        val connection = try {
            connector.connect(record, token)
        } catch (e: DuskException) {
            Connection.Unreachable(listOf(e))
        }
        // the session check on this connect says whether this phone holds the owner's rights; the record follows it
        val held = (connection as? Connection.Ready)?.session?.let { "admin" in it.scopes }
        val current = if (held != null) places.setSettingsWrite(record.id, held) ?: record else record
        _state.value = when (val c = connection) {
            is Connection.Ready -> PlaceState.Ready(current, openSession(current, c.api).also { session ->
                startSession(session)
                sessionScope?.launch { learner.learn(record, c.api, c.route) }
                if (pushAllowed()) sessionScope?.launch { registerPush(session) }
                sessionScope?.launch { watchStream(session) }
            })
            is Connection.Asleep -> PlaceState.Asleep(record, openSession(record, c.api), c.state)
            Connection.Refused -> PlaceState.Refused(record)
            Connection.Gone -> PlaceState.Gone(record)
            is Connection.Unreachable -> PlaceState.Unreachable(record, c.errors)
        }
        if (foreground) (_state.value as? PlaceState.Ready)?.session?.resume()
        (_state.value as? PlaceState.Asleep)?.let { asleep -> sessionScope?.launch { watchAsleep(asleep) } }
        places.touch(record.id)
    }

    /**
     * A stream refused mid-session (401, or the relay dropped this phone's channel) re-runs the connect walk, which
     * reconnects over a route that still works or settles on Refused / Gone. A stream refused again before it was ever
     * live settles on [PlaceState.Refused], so a place that answers the session check but refuses the stream cannot loop.
     */
    private suspend fun watchStream(session: PlaceSession) {
        session.streamState.collect { s ->
            if (s is StreamState.Live) rewalks = 0
            if (s == StreamState.Refused) scope.launch { streamRefused(session) }
        }
    }

    /** A sleeping cloud can be woken from anywhere (another phone, the desktop, a routine): look now and then, and go live once it answers. */
    private suspend fun watchAsleep(asleep: PlaceState.Asleep) {
        while (true) {
            delay(ASLEEP_CHECK_MS)
            if (!foreground) continue
            val awake = try {
                asleep.session.api.send("GET", "/api/auth/session", background = true, timeoutMs = REVOKE_MS)
                true
            } catch (_: DuskException) { false }
            if (!awake) continue
            // the walk closes this session's scope, so it runs outside it
            scope.launch { if (_state.value === asleep) connect(asleep.record.id) }
            return
        }
    }

    private suspend fun streamRefused(session: PlaceSession) {
        val again = lock.withLock {
            if ((_state.value as? PlaceState.Ready)?.session !== session) return
            if (rewalks >= MAX_REWALKS) {
                closeSession()
                _state.value = PlaceState.Refused(session.record)
                false
            } else {
                rewalks++
                true
            }
        }
        if (again) walk(session.record.id)
    }

    /**
     * Runs [block] against the place with [environmentId] without making it the active one: the live session when that
     * place is the connected one, otherwise a session opened for [block] alone and closed after it. Null when no saved
     * place has that id or it does not answer.
     */
    suspend fun <T> withPlace(environmentId: String, block: suspend (PlaceSession) -> T): T? {
        val record = places.places.value.firstOrNull { it.environmentId == environmentId } ?: return null
        (_state.value as? PlaceState.Ready)?.takeIf { it.record.id == record.id }?.let { return block(it.session) }
        // a keystore hiccup reads as "not now", never as a crash in a notification reply
        val token = try { places.token(record.id) } catch (_: SecretUnavailableException) { null } ?: return null
        val api = when (val c = try { connector.connect(record, token) } catch (e: DuskException) { null }) {
            is Connection.Ready -> c.api
            is Connection.Asleep -> { c.api.close(); null }
            else -> null
        } ?: return null
        val failed = CoroutineExceptionHandler { _, e -> Log.e(TAG, "side session task failed", e) }
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default.limitedParallelism(1) + failed)
        val session = PlaceSession(record, api, scope, prefs, DeviceAdopt(deviceName.take(100), "android", appVersion, places.installId()), aiAllowed)
        return try {
            block(session)
        } finally {
            session.close()
            scope.cancel()
        }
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
            try {
                withTimeoutOrNull(REMOTE_FORGET_MS) {
                    revokeDevice(record, live)
                    dropRelayChannel(record)
                }
            } catch (e: SecretUnavailableException) {
                // best effort: without the token or relay keys the place and relay are not told, the phone still forgets
                Log.w(TAG, "remote forget skipped: ${e.cause?.javaClass?.simpleName}")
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
                cacheDir?.let { dir -> withContext(Dispatchers.IO) { attachmentsDir(dir, placeId).deleteRecursively() } }
                cache(placeId)?.clear()
                caches.remove(placeId)
                if (cachedHome.value?.placeId == placeId) cachedHome.value = null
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

    /**
     * Loads the snapshot only; the live stream starts once the app is in front ([setForeground]). A failed snapshot stays
     * visible as `home.state.error`; the stream's hello reloads it.
     */
    private suspend fun startSession(session: PlaceSession) {
        try {
            session.load()
        } catch (e: DuskException) {
            Log.w(TAG, "snapshot failed: ${e.javaClass.simpleName} ${e.detail}")
        }
    }

    private suspend fun openSession(record: PlaceRecord, api: ApiClient): PlaceSession {
        val failed = CoroutineExceptionHandler { _, e -> Log.e(TAG, "session task failed", e) }
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default.limitedParallelism(1) + failed)
        sessionScope = scope
        val device = DeviceAdopt(deviceName.take(100), "android", appVersion, places.installId())
        val home = cachedHome.value?.takeIf { it.placeId == record.id }?.home
        return PlaceSession(record, api, scope, prefs, device, aiAllowed, cache(record.id), home)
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
        private const val ASLEEP_CHECK_MS = 10_000L
        private const val PRELOAD_THREADS = 8
        private const val REMOTE_FORGET_MS = 15_000L
        private const val MAX_REWALKS = 1
        /** The place routes device ids, and the link service channel ids, only of these shapes. */
        private val DEVICE_ID = Regex("^[\\w-]{1,64}$")
        private val RELAY_CHANNEL = Regex("^[a-z2-7]{10}$")

        /** Where the viewers keep a place's opened attachments (ui/viewers/AttachmentFile.kt names them the same way). */
        fun attachmentsDir(cacheDir: File, placeId: String): File = File(cacheDir, "attachments/${placeId.replace(Regex("[^A-Za-z0-9_.-]"), "_")}")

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

        fun create(context: Context, appVersion: String, aiAllowed: () -> Boolean): Dusk {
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
                aiAllowed = aiAllowed,
                cacheDir = app.cacheDir,
            )
        }
    }
}
