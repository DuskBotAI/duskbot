package bot.dusk.mobile.ui.account

import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import bot.dusk.core.account.AccountClouds
import bot.dusk.core.account.PausedCloud
import bot.dusk.mobile.DuskApplication
import bot.dusk.core.account.AccountClient
import bot.dusk.core.account.AccountDevice
import bot.dusk.core.account.AccountEnvironment
import bot.dusk.core.account.AccountPlaces
import bot.dusk.core.account.AuthResult
import bot.dusk.core.account.DeleteAccount
import bot.dusk.core.account.EmailStart
import bot.dusk.core.account.EmailVerify
import bot.dusk.core.account.OAuthProvider
import bot.dusk.core.account.OAuthRefusal
import bot.dusk.core.account.PhoneCode
import bot.dusk.core.net.DuskException
import bot.dusk.core.storage.DataStoreKeyValueStore
import bot.dusk.core.storage.KeystoreSecretStore
import bot.dusk.mobile.BuildConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull

/**
 * The screens' view of the phone's dusk bot account over :core's [AccountClient] (protocol 1.7): who is signed in, the
 * steps of each sign-in as one plain sentence when they fail, and the account's clouds and computers. One per process.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class AccountStore private constructor(context: Context) {
    private val app = context.applicationContext
    private val prefs: SharedPreferences = app.getSharedPreferences("dusk_account", Context.MODE_PRIVATE)
    private val kv = DataStoreKeyValueStore(app)
    private val secrets = KeystoreSecretStore(app)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val lock = Mutex()

    private val _client = MutableStateFlow<AccountClient?>(null)

    /** The account in use, or null when signed out. */
    val grant: StateFlow<AccountGrant?> = _client.flatMapLatest { c -> c?.account?.map { it?.let(::AccountGrant) } ?: MutableStateFlow(null) }
        .stateIn(scope, SharingStarted.Eagerly, null)

    /** Other accounts still signed in on this phone. */
    val others: StateFlow<List<AccountGrant>> = _client.flatMapLatest { c ->
        c?.let { combine(it.account, it.accounts) { now, all -> all.filter { a -> a.id != now?.id }.map(::AccountGrant) } } ?: MutableStateFlow(emptyList())
    }.stateIn(scope, SharingStarted.Eagerly, emptyList())

    private val _places = MutableStateFlow<AccountPlaces?>(null)
    val places: StateFlow<AccountPlaces?> = _places.asStateFlow()
    private val _listing = MutableStateFlow(Listing.Idle)
    val listing: StateFlow<Listing> = _listing.asStateFlow()
    private val _providers = MutableStateFlow<List<OAuthProvider>?>(null)
    /** Sign-in providers the service has switched on; null until asked or when it can't be asked. */
    val providers: StateFlow<List<OAuthProvider>?> = _providers.asStateFlow()

    enum class Listing { Idle, Loading, Loaded, Failed }

    val email: String? get() = grant.value?.account?.email
    val signedIn: Boolean get() = grant.value != null

    /** The service in use: dusk.bot, preview when a tester chose it, or a local stand-in in debug builds. */
    val origin: String get() = _client.value?.origin ?: AccountEnvironment.PRODUCTION

    private suspend fun wantedOrigin(): String =
        (if (BuildConfig.DEBUG) prefs.getString(DEBUG_ORIGIN, null) else null) ?: AccountEnvironment.origin(kv)

    private suspend fun client(): AccountClient = lock.withLock {
        val wanted = wantedOrigin()
        _client.value?.takeIf { it.origin == wanted.trimEnd('/') }?.let { return@withLock it }
        val device = AccountDevice((Build.MODEL ?: "Android phone").take(100), "android", BuildConfig.VERSION_NAME)
        AccountClient(wanted, secrets, device).also {
            it.cached()
            _client.value = it
        }
    }

    /** Reads the saved sign-in without the network, then checks it with the service in the background. */
    suspend fun load() {
        val c = client()
        scope.launch { try { c.restore() } catch (_: Exception) {} }
    }

    // email code

    suspend fun emailStart(address: String): EmailStart.Sent = when (val r = client().emailStart(address)) {
        is EmailStart.Sent -> r
        EmailStart.InvalidEmail -> throw AccountFailure.InvalidEmail
        EmailStart.Sso -> throw AccountFailure.Sso
        EmailStart.RateLimited -> throw AccountFailure.RateLimited
        EmailStart.Browser -> throw AccountFailure.Browser
        else -> throw AccountFailure.Failed
    }

    suspend fun emailVerify(code: String) {
        when (val r = client().emailVerify(code)) {
            EmailVerify.SignedIn -> placesChanged()
            is EmailVerify.WrongCode -> throw AccountFailure.WrongCode(r.triesLeft)
            EmailVerify.Expired -> throw AccountFailure.Expired
            EmailVerify.Sso -> throw AccountFailure.Sso
            EmailVerify.TwoFactor -> throw AccountFailure.TwoFactor
            EmailVerify.SignupClosed -> throw AccountFailure.SignupClosed
            EmailVerify.DeviceLimit -> throw AccountFailure.DeviceLimit
            EmailVerify.RateLimited -> throw AccountFailure.RateLimited
            EmailVerify.Browser -> throw AccountFailure.Browser
            EmailVerify.Failed -> throw AccountFailure.Failed
        }
    }

    suspend fun cancelEmail() = client().cancelEmail()

    /** An 8-letter code a signed-in desktop showed, typed or carried by its QR. */
    suspend fun phoneCode(code: String) {
        when (client().phoneCode(code)) {
            PhoneCode.SignedIn -> placesChanged()
            PhoneCode.WrongCode -> throw AccountFailure.WrongCode(0)
            PhoneCode.Expired, PhoneCode.Used -> throw AccountFailure.Expired
            PhoneCode.Limited -> throw AccountFailure.RateLimited
            else -> throw AccountFailure.Failed
        }
    }

    // browser

    suspend fun loadProviders() { _providers.value = client().providers() }

    /** The URL to open in a Custom Tab; `duskbot://auth` comes back through [AuthCallbackActivity]. */
    suspend fun browserStart(provider: OAuthProvider): String = client().oauthStart(provider)

    private val _browserResult = MutableStateFlow<Result<Unit>?>(null)
    /** The outcome of the last browser sign-in, for the screen that started it; [consumeBrowserResult] clears it. */
    val browserResult: StateFlow<Result<Unit>?> = _browserResult.asStateFlow()
    fun consumeBrowserResult() { _browserResult.value = null }

    suspend fun browserFinish(url: String) {
        val outcome = when (val r = client().handleAuthUrl(url)) {
            null -> return
            AuthResult.SignedIn -> { placesChanged(); Result.success(Unit) }
            AuthResult.InvalidState -> Result.failure(AccountFailure.BrowserExpired)
            is AuthResult.Refused -> Result.failure(
                when (r.reason) {
                    OAuthRefusal.Denied -> AccountFailure.Canceled
                    OAuthRefusal.Expired -> AccountFailure.BrowserExpired
                    OAuthRefusal.ProviderUnavailable -> AccountFailure.ProviderUnavailable
                    OAuthRefusal.SignupClosed -> AccountFailure.SignupClosed
                    OAuthRefusal.IdentityTaken -> AccountFailure.IdentityTaken
                    OAuthRefusal.Failed -> AccountFailure.BrowserFailed
                },
            )
            AuthResult.Failed -> Result.failure(AccountFailure.BrowserFailed)
        }
        _browserResult.value = outcome
    }

    // clouds and computers

    suspend fun loadPlaces() {
        if (!signedIn) return
        _listing.value = Listing.Loading
        val c = client()
        val owner = c.account.value?.id
        val read = c.places()
        _places.value = read ?: _places.value
        if (read != null && owner != null) learnClouds(mapOf(owner to read))
        _listing.value = if (read == null) Listing.Failed else Listing.Loaded
    }

    private val dusk get() = (app as DuskApplication).dusk

    private suspend fun learnClouds(answers: Map<String, AccountPlaces>) {
        val refs = dusk.places.places.value.mapNotNull { r -> answers.firstNotNullOfOrNull { (id, places) -> AccountClouds.refOf(r, id, places) }?.let { r.id to it } }
        dusk.places.setClouds(refs.toMap())
    }

    private val _paused = MutableStateFlow<Map<String, PausedCloud>>(emptyMap())
    /** Saved places that are a dusk cloud stopped for its plan, by place id, as the accounts here last said. */
    val paused: StateFlow<Map<String, PausedCloud>> = _paused.asStateFlow()

    /** Asks every account signed in here which saved places are its paused clouds; one that doesn't answer changes nothing. */
    suspend fun checkPaused() {
        val c = client()
        val answers = c.accounts.value.mapNotNull { a -> c.places(a.id)?.let { a.id to it } }.toMap()
        if (answers.isEmpty()) return
        learnClouds(answers)
        _paused.value = dusk.places.places.value.mapNotNull { r ->
            val ref = r.cloud?.takeIf { it.accountId in answers }
            val now = if (ref != null) answers[ref.accountId]?.clouds?.firstOrNull { it.id == ref.id }?.let(AccountClouds::paused) else _paused.value[r.id]
            now?.let { r.id to it }
        }.toMap()
    }

    private suspend fun cloudsHere(c: AccountClient): List<String> {
        val owner = c.account.value?.id ?: return emptyList()
        val listed = _places.value ?: withTimeoutOrNull(LIST_MS) { c.places() }
        return AccountClouds.leaving(dusk.places.places.value, owner, listed, onlyAccount = c.accounts.value.size <= 1)
    }

    /** Each cloud drops this phone, so it stops sending it notifications, and leaves with what was saved from it. */
    private suspend fun leave(placeIds: List<String>) {
        // the open place goes last: the app would open the next one, which may be leaving too
        val open = dusk.places.activeId.value
        placeIds.sortedBy { it == open }.forEach { dusk.removePlace(it) }
    }

    private fun placesChanged() {
        _places.value = null
        _listing.value = Listing.Idle
    }

    suspend fun accountClient(): AccountClient = client()

    // leaving

    /** Signs the account in use out, here and on its dusk clouds. */
    suspend fun signOut() {
        val c = client()
        val clouds = cloudsHere(c)
        c.signOut()
        placesChanged()
        leave(clouds)
    }

    suspend fun switchTo(other: AccountGrant) {
        client().switchAccount(other.account.id)
        placesChanged()
    }

    /** Throws when the service could not delete it, so the alert can say so. */
    suspend fun deleteAccount() {
        val c = client()
        val clouds = cloudsHere(c)
        if (c.deleteAccount() == DeleteAccount.Failed) throw DuskException.Protocol("delete account failed")
        placesChanged()
        leave(clouds)
    }

    /** Debug builds only: the account service address, so sign-in can run against a local stand-in. */
    fun setDebugOrigin(url: String?) {
        if (!BuildConfig.DEBUG) return
        prefs.edit().apply { if (url == null) remove(DEBUG_ORIGIN) else putString(DEBUG_ORIGIN, url) }.commit()
        _client.value = null
    }

    companion object {
        private const val LIST_MS = 8_000L
        private const val DEBUG_ORIGIN = "debug.accountOrigin"

        @Volatile private var instance: AccountStore? = null

        fun get(context: Context): AccountStore =
            instance ?: synchronized(this) { instance ?: AccountStore(context.applicationContext).also { instance = it } }
    }
}
