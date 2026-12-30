package bot.dusk.core.account

import bot.dusk.core.account.AccountParsing.obj
import bot.dusk.core.account.AccountParsing.safeLong
import bot.dusk.core.account.AccountParsing.str
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.HttpClients
import bot.dusk.core.storage.SecretStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import java.io.IOException
import java.net.URI
import java.net.URLDecoder
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import java.util.concurrent.atomic.AtomicInteger

/**
 * The phone's dusk account (protocol 1.7): sign-in by email code, desktop phone code or browser PKCE, the session kept in
 * [SecretStore] under `dusk.account` with up to five more signed-in accounts beside it, and the account's clouds and
 * computers. Tokens never leave the store except as the bearer to [origin], and are never put in a URL or a log.
 */
class AccountClient(
    origin: String,
    private val secrets: SecretStore,
    private val device: AccountDevice,
    http: OkHttpClient = HttpClients.base,
    private val now: () -> Long = System::currentTimeMillis,
    private val background: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO),
) : CloudPairer {
    val origin: String = AccountParsing.originOf(origin.toHttpUrl())
    private val api = AccountHttp(this.origin, http)
    private val lock = Mutex()
    private val generation = AtomicInteger()
    private val random = SecureRandom()

    @Volatile private var grant: StoredGrant? = null
    @Volatile private var others: List<StoredGrant> = emptyList()
    @Volatile private var attempt: EmailAttempt? = null
    @Volatile private var iceCache: IceCache? = null

    private class EmailAttempt(val id: String, val email: String, val expiresAt: Long) { @Volatile var wrong = 0 }
    private class IceCache(val grant: StoredGrant, val until: Long, val servers: List<IceServer>)

    private val _account = MutableStateFlow<Account?>(null)
    private val _accounts = MutableStateFlow<List<Account>>(emptyList())
    /** The account in use, or null when signed out. */
    val account: StateFlow<Account?> = _account.asStateFlow()
    /** Every account signed in on this phone, the one in use first. */
    val accounts: StateFlow<List<Account>> = _accounts.asStateFlow()

    /** The account bearer for [accountId] (the one in use when null), or null when it is not signed in here. */
    fun token(accountId: String? = null): String? {
        val current = grant
        if (accountId == null || accountId == current?.account?.id) return current?.token
        return others.firstOrNull { it.account.id == accountId }?.takeIf(::usable)?.token
    }

    /** The saved sign-in as the store has it, without the network. */
    suspend fun cached(): Account? = lock.withLock {
        val saved = readGrant(secrets.get(SECRET))
        others = readOthers()
        if (saved != null && saved.origin == origin && saved.expiresAt > now()) grant = saved
        publish()
        grant?.account
    }

    /** Checks the saved session with the service, which slides its end; only a 401 `invalid_token` signs it out, and then
     * the next account still signed in here takes over. */
    suspend fun restore(): Account? {
        val stamp = generation.get()
        val raw = lock.withLock {
            others = readOthers()
            secrets.get(SECRET)
        }
        if (others.isNotEmpty()) background.launch { runCatching { refreshOthers() } }
        val value = raw?.let { runCatching { DuskJson.parseToJsonElement(it) }.getOrNull() }.obj()
        if (value == null || value.str("origin") != origin) return lock.withLock { grant = null; promoteLocked()?.account.also { publish() } }
        val saved = readGrant(raw)
        if (saved == null) return lock.withLock { grant = null; secrets.put(SECRET, null); promoteLocked()?.account.also { publish() } }
        try {
            val session = api.request(api.url(APP_SESSION), token = saved.token).obj()
            return lock.withLock {
                if (stamp != generation.get()) return@withLock null
                val renewed = session?.get("expiresAt").safeLong()?.takeIf { it > saved.expiresAt } ?: saved.expiresAt
                val refreshed = session?.get("account").obj()?.let { AccountParsing.profile(saved.account.id, saved.account.email, it) } ?: saved.account
                val next = saved.copy(expiresAt = renewed, account = refreshed)
                grant = next
                if (next != saved) secrets.put(SECRET, encode(next))
                publish()
                next.account
            }
        } catch (e: AccountRequestError) {
            return lock.withLock {
                if (stamp != generation.get()) return@withLock null
                if (e.status == 401 && e.code == "invalid_token") {
                    grant = null
                    secrets.put(SECRET, null)
                    promoteLocked()
                } else grant = saved.takeIf { it.expiresAt > now() }
                publish()
                grant?.account
            }
        } catch (e: IOException) {
            return lock.withLock {
                if (stamp != generation.get()) return@withLock null
                grant = saved.takeIf { it.expiresAt > now() }
                publish()
                grant?.account
            }
        }
    }

    suspend fun emailStart(email: String): EmailStart {
        val address = AccountParsing.cleanEmail(email) ?: return EmailStart.InvalidEmail
        if (attempt?.email != address) attempt = null
        val stamp = generation.get()
        return try {
            val body = deviceBody { put("email", address) }
            val started = AccountParsing.parseSignInStart(api.request(api.url(EMAIL_START), "POST", body))
            if (started == null || stamp != generation.get()) return EmailStart.Failed
            val at = now()
            val next = EmailAttempt(started.attempt, address, at + started.expiresIn * 1000)
            attempt = next
            EmailStart.Sent(address, next.expiresAt, at + started.resendAfter * 1000, started.signupOpen)
        } catch (e: AccountRequestError) {
            startFailure(e)
        } catch (e: IOException) {
            EmailStart.Failed
        }
    }

    /** Five wrong codes end the attempt; the sixth answer is [EmailVerify.Expired]. */
    suspend fun emailVerify(code: String): EmailVerify {
        val pending = attempt
        if (pending == null || now() >= pending.expiresAt) { attempt = null; return EmailVerify.Expired }
        val digits = AccountParsing.cleanCode(code) ?: return EmailVerify.WrongCode(AccountParsing.SIGN_IN_TRIES - pending.wrong)
        val stamp = generation.get()
        val outcome = try {
            val value = api.request(api.url(EMAIL_VERIFY), "POST", buildJsonObject { put("attempt", pending.id); put("code", digits) })
            return if (adopt(value, stamp)) EmailVerify.SignedIn else EmailVerify.Failed
        } catch (e: AccountRequestError) {
            verifyFailure(e)
        } catch (e: IOException) {
            EmailVerify.Failed
        }
        if (outcome is EmailVerify.WrongCode && attempt === pending && ++pending.wrong < AccountParsing.SIGN_IN_TRIES) {
            return EmailVerify.WrongCode(AccountParsing.SIGN_IN_TRIES - pending.wrong)
        }
        if (attempt === pending) attempt = null
        return if (outcome is EmailVerify.WrongCode) EmailVerify.Expired else outcome
    }

    fun cancelEmail() { attempt = null }

    /** A code a signed-in desktop showed logs this phone in to that account; the account in use before stays signed in. */
    suspend fun phoneCode(code: String): PhoneCode {
        val typed = AccountParsing.cleanPhoneSignInCode(code) ?: return PhoneCode.WrongCode
        val stamp = generation.incrementAndGet()
        return try {
            val value = api.request(api.url(PHONE_SIGN_IN), "POST", deviceBody { put("code", typed) })
            if (adopt(value, stamp)) PhoneCode.SignedIn else PhoneCode.Failed
        } catch (e: AccountRequestError) {
            when {
                e.code == "invalid_code" -> PhoneCode.WrongCode
                e.code == "expired" -> PhoneCode.Expired
                e.code == "used" -> PhoneCode.Used
                e.status == 429 -> PhoneCode.Limited
                else -> PhoneCode.Failed
            }
        } catch (e: IOException) {
            PhoneCode.Offline
        }
    }

    /** The providers the service has switched on; null when it cannot be asked. */
    suspend fun providers(): List<OAuthProvider>? = try {
        AccountParsing.parseProviders(api.request(api.url(PROVIDERS)))
    } catch (e: AccountRequestError) {
        null
    } catch (e: IOException) {
        null
    }

    /**
     * Starts a browser sign-in with PKCE S256 and returns the URL the app opens in a Custom Tab. The browser comes back to
     * `duskbot://auth?code=…&state=…`, which goes to [handleAuthUrl]. Starting again replaces the pending attempt.
     */
    suspend fun oauthStart(provider: OAuthProvider): String {
        val verifier = randomToken(32)
        val state = randomToken(24)
        lock.withLock { secrets.put(PENDING, DuskJson.encodeToString(PendingOAuth.serializer(), PendingOAuth(verifier, state, provider.wire, now(), origin))) }
        return api.url(APP_START).newBuilder()
            .addQueryParameter("provider", provider.wire)
            .addQueryParameter("code_challenge", challenge(verifier))
            .addQueryParameter("code_challenge_method", "S256")
            .addQueryParameter("state", state)
            .addQueryParameter("redirect_uri", APP_AUTH_REDIRECT)
            .addQueryParameter("landing", "page")
            .build().toString()
    }

    /** Null when [url] is not a `duskbot://auth` link (leave it to pairing); otherwise the outcome of that sign-in. */
    suspend fun handleAuthUrl(url: String): AuthResult? {
        if (!isAuthUrl(url)) return null
        val query = query(URI(url).rawQuery.orEmpty())
        val stamp = generation.incrementAndGet()
        val pending = lock.withLock {
            val raw = secrets.get(PENDING)
            secrets.put(PENDING, null)
            raw?.let { runCatching { DuskJson.decodeFromString(PendingOAuth.serializer(), it) }.getOrNull() }
        }
        val at = now()
        if (pending == null || pending.origin != origin || query["state"] != pending.state || !AccountParsing.OPAQUE.matches(pending.verifier) ||
            pending.at > at || at - pending.at >= PENDING_MS) return AuthResult.InvalidState
        query["error"]?.takeIf { it.isNotEmpty() }?.let { error ->
            return AuthResult.Refused(OAuthRefusal.entries.firstOrNull { it.wire == error } ?: OAuthRefusal.Failed)
        }
        val code = query["code"]?.takeIf { it.isNotEmpty() } ?: return AuthResult.Failed
        return try {
            val value = api.request(api.url(APP_TOKEN), "POST", deviceBody { put("code", code); put("codeVerifier", pending.verifier) })
            if (adopt(value, stamp)) AuthResult.SignedIn else AuthResult.Failed
        } catch (e: AccountRequestError) {
            AuthResult.Failed
        } catch (e: IOException) {
            AuthResult.Failed
        }
    }

    /** Another signed-in account becomes the one in use; the one before stays signed in. */
    suspend fun switchAccount(accountId: String): Account? {
        grant?.takeIf { it.account.id == accountId }?.let { return it.account }
        val (target, ending) = lock.withLock {
            val target = readOthers().firstOrNull { it.account.id == accountId }?.takeIf(::usable) ?: return null
            generation.incrementAndGet()
            attempt = null
            target to takeLocked(target)
        }
        ending?.let { endSessionLater(it) }
        return target.account
    }

    /** Signs the account in use out; the next account still signed in here takes over and is returned. */
    suspend fun signOut(): Account? {
        generation.incrementAndGet()
        val (token, next) = lock.withLock {
            val token = grant?.token
            grant = null
            attempt = null
            iceCache = null
            secrets.put(SECRET, null)
            secrets.put(PENDING, null)
            val next = promoteLocked()
            publish()
            token to next
        }
        token?.let { endSession(it) }
        return next?.account
    }

    /** Every account on the phone signs out, as for a move to another account service. */
    suspend fun signOutAll() {
        val kept = lock.withLock {
            val kept = readOthers()
            writeOthers(emptyList())
            kept
        }
        signOut()
        coroutineScope { kept.filter { it.origin == origin }.map { async { endSession(it.token) } }.awaitAll() }
    }

    /** Deletes the account for good, then signs the phone out of it. */
    suspend fun deleteAccount(): DeleteAccount {
        val signedIn = grant ?: return DeleteAccount.SignedOut
        var outcome = DeleteAccount.Deleted
        try {
            api.request(api.url(DELETE_ACCOUNT), "POST", buildJsonObject { put("email", signedIn.account.email) }, signedIn.token)
        } catch (e: AccountRequestError) {
            if (e.status != 401) return DeleteAccount.Failed
            outcome = DeleteAccount.SignedOut
        } catch (e: IOException) {
            return DeleteAccount.Failed
        }
        generation.incrementAndGet()
        lock.withLock {
            grant = null
            attempt = null
            iceCache = null
            secrets.put(SECRET, null)
            secrets.put(PENDING, null)
            promoteLocked()
            publish()
        }
        return outcome
    }

    /** The account's own clouds (primary first), its teams' clouds and its computers; null when signed out or unreadable. */
    suspend fun places(accountId: String? = null): AccountPlaces? {
        val token = token(accountId) ?: return null
        return try {
            coroutineScope {
                val computers = async {
                    try {
                        AccountParsing.parseComputers(api.request(api.url(APP_COMPUTERS), token = token))
                    } catch (e: AccountRequestError) {
                        emptyList()
                    } catch (e: IOException) {
                        emptyList()
                    }
                }
                val session = api.request(api.url(APP_SESSION), token = token).obj()
                AccountPlaces(AccountParsing.parseOwnClouds(session?.get("clouds")), AccountParsing.parseTeamClouds(session?.get("teams")), computers.await())
            }
        } catch (e: AccountRequestError) {
            null
        } catch (e: IOException) {
            null
        }
    }

    override suspend fun pairCloud(cloud: AccountCloud, accountId: String?): CloudPair =
        pairing(api.url(CLOUD_PAIRING), buildJsonObject { put("cloudId", cloud.id) }, cloud.origin, accountId)

    suspend fun pairTeamCloud(cloud: TeamCloud, accountId: String? = null): CloudPair =
        pairing(api.url(TEAM_PAIRING, cloud.id, "pairing"), JsonObject(emptyMap()), cloud.origin, accountId)

    /** Wakes the account's primary cloud, the one the wake route answers for. */
    override suspend fun wakeCloud(accountId: String?): Boolean {
        val token = token(accountId) ?: return false
        return try {
            api.request(api.url(CLOUD_WAKE), "POST", buildJsonObject { put("intent", "click") }, token)
            true
        } catch (e: AccountRequestError) {
            false
        } catch (e: IOException) {
            false
        }
    }

    /** A one-time `duskbot://pair?m=…` link from one of the account's computers, asked of it while it is online. */
    suspend fun pairComputer(computerId: String, accountId: String? = null): ComputerPair {
        val token = token(accountId) ?: return ComputerPair.SignedOut
        return try {
            AccountParsing.parseComputerPair(api.request(api.url(APP_COMPUTERS, computerId, "pair"), "POST", JsonObject(emptyMap()), token), now())
                ?.let { ComputerPair.Paired(it) } ?: ComputerPair.Failed
        } catch (e: AccountRequestError) {
            when {
                e.opaque -> ComputerPair.Failed
                e.status == 401 -> ComputerPair.SignedOut
                e.status == 429 -> ComputerPair.Limited
                e.status == 409 && e.code == "computer_offline" -> ComputerPair.Asleep
                e.status == 409 || e.status == 404 -> ComputerPair.Unavailable
                else -> ComputerPair.Failed
            }
        } catch (e: IOException) {
            ComputerPair.Failed
        }
    }

    suspend fun renameComputer(computerId: String, name: String, accountId: String? = null): ComputerAction {
        val token = token(accountId) ?: return ComputerAction.SignedOut
        val trimmed = name.trim()
        if (trimmed.isEmpty() || trimmed.length > 60) return ComputerAction.Invalid
        return computerAction(400) { api.request(api.url(APP_COMPUTERS, computerId), "PATCH", buildJsonObject { put("name", trimmed) }, token) }
    }

    suspend fun removeComputer(computerId: String, accountId: String? = null): ComputerAction {
        val token = token(accountId) ?: return ComputerAction.SignedOut
        return computerAction(null) { api.request(api.url(APP_COMPUTERS, computerId), "DELETE", token = token) }
    }

    /** `choice`: "photo", "drawn", "g:<seed>", or null for the default. */
    suspend fun setAvatar(choice: String?): AvatarSave {
        val signedIn = grant ?: return AvatarSave.SignedOut
        if (choice != null && AccountParsing.avatarChoice(choice) == null) return AvatarSave.Failed
        return try {
            val result = api.request(api.url(APP_AVATAR), "POST", buildJsonObject { put("avatar", choice?.let(::JsonPrimitive) ?: JsonNull) }, signedIn.token).obj()
            lock.withLock {
                val answered = result?.get("avatar")
                val matches = if (choice == null) answered == null || answered == JsonNull else result?.str("avatar") == choice
                if (grant !== signedIn || !matches) return@withLock AvatarSave.Failed
                val next = signedIn.copy(account = signedIn.account.copy(avatar = choice))
                grant = next
                secrets.put(SECRET, encode(next))
                publish()
                AvatarSave.Saved
            }
        } catch (e: AccountRequestError) {
            if (e.status == 401 && e.code == "invalid_token") {
                lock.withLock {
                    if (grant === signedIn) {
                        grant = null
                        secrets.put(SECRET, null)
                        promoteLocked()
                        publish()
                    }
                }
                AvatarSave.SignedOut
            } else AvatarSave.Failed
        } catch (e: IOException) {
            AvatarSave.Failed
        }
    }

    /** The account's dusk plan from the session read; null when signed out or unreadable. */
    suspend fun plan(accountId: String? = null): AccountPlan? {
        val token = token(accountId) ?: return null
        return try {
            AccountParsing.parsePlan(api.request(api.url(APP_SESSION), token = token))
        } catch (e: AccountRequestError) {
            null
        } catch (e: IOException) {
            null
        }
    }

    /**
     * A one-time link that opens [page] of the website already signed in to this account (`POST /v1/app/web-handoff`):
     * only the service's own handoff page, the token in the fragment. Null when signed out or refused; the caller then
     * opens the page plain.
     */
    suspend fun webHandoff(page: WebPage, accountId: String? = null): String? {
        val token = token(accountId) ?: return null
        return try {
            AccountParsing.parseHandoff(api.request(api.url(WEB_HANDOFF), "POST", buildJsonObject { put("next", page.wire) }, token), origin)
        } catch (e: AccountRequestError) {
            null
        } catch (e: IOException) {
            null
        }
    }

    /** A one-time token a place takes to enroll into this account's dashboard (`POST {place}/api/dashboard/link`). */
    suspend fun enrollGrant(): EnrollGrant? {
        val signedIn = grant ?: return null
        return try {
            val value = api.request(api.url(ENROLL_GRANT), "POST", JsonObject(emptyMap()), signedIn.token).obj() ?: return null
            val token = value.str("enrollToken")?.takeIf { AccountParsing.OPAQUE.matches(it) } ?: return null
            val dashboard = value.str("dashboardUrl") ?: return null
            val url = dashboard.toHttpUrlOrNull() ?: return null
            if (AccountParsing.originOf(url) != origin || url.username.isNotEmpty() || url.password.isNotEmpty()) return null
            EnrollGrant(token, dashboard)
        } catch (e: AccountRequestError) {
            null
        } catch (e: IOException) {
            null
        }
    }

    /** TURN servers for the direct screen link, minted for this sign-in; none when signed out or switched off. */
    suspend fun screenIce(): List<IceServer> {
        val signedIn = grant ?: return emptyList()
        iceCache?.takeIf { it.grant === signedIn && it.until > now() }?.let { return it.servers }
        return try {
            val value = api.request(api.url(SCREEN_ICE), "POST", JsonObject(emptyMap()), signedIn.token).obj() ?: return emptyList()
            if (value["v"].safeLong() != 1L) return emptyList()
            val expiresAt = value["expiresAt"].safeLong()?.takeIf { it > 0 } ?: return emptyList()
            val servers = AccountParsing.cleanIce(value["iceServers"])
            iceCache = IceCache(signedIn, minOf(expiresAt - 10 * 60_000, now() + 60 * 60_000), servers)
            servers
        } catch (e: AccountRequestError) {
            emptyList()
        } catch (e: IOException) {
            emptyList()
        }
    }

    private suspend fun computerAction(invalidStatus: Int?, call: suspend () -> Unit): ComputerAction = try {
        call()
        ComputerAction.Ok
    } catch (e: AccountRequestError) {
        when {
            e.opaque -> ComputerAction.Failed
            e.status == 401 -> ComputerAction.SignedOut
            e.status == 404 -> ComputerAction.NotFound
            e.status == invalidStatus -> ComputerAction.Invalid
            else -> ComputerAction.Failed
        }
    } catch (e: IOException) {
        ComputerAction.Failed
    }

    private suspend fun pairing(url: okhttp3.HttpUrl, body: JsonElement, cloudOrigin: String?, accountId: String?): CloudPair {
        val token = token(accountId) ?: return CloudPair.SignedOut
        return try {
            AccountParsing.parsePairGrant(api.request(url, "POST", body, token), cloudOrigin, now())?.let { CloudPair.Paired(it) } ?: CloudPair.Failed
        } catch (e: AccountRequestError) {
            when {
                e.opaque -> CloudPair.Failed
                e.status == 401 -> CloudPair.SignedOut
                e.status == 409 && e.code == "not_running" -> CloudPair.Asleep
                e.status == 409 || e.status == 404 -> CloudPair.Unavailable
                else -> CloudPair.Failed
            }
        } catch (e: IOException) {
            CloudPair.Failed
        }
    }

    private suspend fun adopt(value: JsonElement, stamp: Int): Boolean {
        if (stamp != generation.get()) return false
        val next = AccountParsing.parseAppGrant(value, origin, now()) ?: return false
        val ending = lock.withLock {
            if (stamp != generation.get()) return false
            takeLocked(next)
        }
        attempt = null
        ending?.let { endSessionLater(it) }
        return true
    }

    /** `next` becomes the account in use; the one it replaces stays signed in beside it unless it is the same account.
     * Returns the replaced session's token when the same account signed in again, for the caller to end. */
    private suspend fun takeLocked(next: StoredGrant?): String? {
        val before = grant
        val kept = readOthers().filter { it.account.id != next?.account?.id && it.account.id != before?.account?.id }
        val keepBefore = if (before != null && next != null && before.account.id != next.account.id) listOf(before) else emptyList()
        secrets.put(SECRET, next?.let(::encode))
        writeOthers(keepBefore + kept)
        grant = next
        iceCache = null
        publish()
        return if (before != null && next != null && before.account.id == next.account.id && before.token != next.token) before.token else null
    }

    private suspend fun promoteLocked(): StoredGrant? {
        grant = null
        val next = readOthers().firstOrNull(::usable) ?: return null
        takeLocked(next)?.let { endSessionLater(it) }
        return next
    }

    /** Each kept session is checked, which slides its end on the service; one the service no longer knows is forgotten. */
    private suspend fun refreshOthers() {
        val kept = others.filter { it.origin == origin }
        val answers = coroutineScope {
            kept.map { one ->
                async {
                    try {
                        val session = api.request(api.url(APP_SESSION), token = one.token).obj()
                        val renewed = session?.get("expiresAt").safeLong()?.takeIf { it > one.expiresAt } ?: one.expiresAt
                        val account = session?.get("account").obj()?.let { AccountParsing.profile(one.account.id, one.account.email, it) } ?: one.account
                        one.copy(expiresAt = renewed, account = account)
                    } catch (e: AccountRequestError) {
                        if (e.status == 401 && e.code == "invalid_token") null else one
                    } catch (e: IOException) {
                        one
                    }
                }
            }.awaitAll()
        }
        val checked = kept.map { it.token }.zip(answers).toMap()
        lock.withLock {
            writeOthers(readOthers().mapNotNull { one -> if (one.token in checked) checked[one.token] else one })
            publish()
        }
    }

    private suspend fun endSession(token: String) {
        try {
            api.request(api.url(APP_SESSION), "DELETE", JsonObject(emptyMap()), token)
        } catch (e: AccountRequestError) {
        } catch (e: IOException) {
        }
    }

    private fun endSessionLater(token: String) { background.launch { endSession(token) } }

    private fun usable(one: StoredGrant) = one.origin == origin && one.expiresAt > now()

    private fun publish() {
        val current = grant
        _account.value = current?.account
        _accounts.value = listOfNotNull(current?.account) + others.filter { usable(it) && it.account.id != current?.account?.id }.map { it.account }
    }

    private suspend fun readOthers(): List<StoredGrant> {
        val raw = secrets.get(OTHERS) ?: return emptyList()
        val list = try {
            DuskJson.decodeFromString(ListSerializer(JsonElement.serializer()), raw)
        } catch (e: SerializationException) {
            return emptyList()
        } catch (e: IllegalArgumentException) {
            return emptyList()
        }
        return list.mapNotNull { readGrant(it.toString()) }.take(MAX_OTHERS)
    }

    private suspend fun writeOthers(next: List<StoredGrant>) {
        others = next.take(MAX_OTHERS)
        secrets.put(OTHERS, if (others.isEmpty()) null else DuskJson.encodeToString(ListSerializer(StoredGrant.serializer()), others))
    }

    private fun readGrant(raw: String?): StoredGrant? {
        if (raw == null) return null
        val grant = runCatching { DuskJson.decodeFromString(StoredGrant.serializer(), raw) }.getOrNull() ?: return null
        return grant.takeIf(AccountParsing::validStored)
    }

    private fun encode(grant: StoredGrant) = DuskJson.encodeToString(StoredGrant.serializer(), grant)

    private fun deviceBody(extra: kotlinx.serialization.json.JsonObjectBuilder.() -> Unit) = buildJsonObject {
        extra()
        put("deviceName", device.deviceName.trim().take(100))
        put("platform", device.platform)
        put("appVersion", AccountParsing.cleanAppVersion(device.appVersion))
    }

    private fun randomToken(bytes: Int): String = ByteArray(bytes).also(random::nextBytes).let(::base64url)

    private fun startFailure(e: AccountRequestError): EmailStart = when {
        said(e, 403, "sso") -> EmailStart.Sso
        said(e, 429) -> EmailStart.RateLimited
        noEmailRoute(e) -> EmailStart.Browser
        said(e, 400, "invalid_request") || said(e, 400, "invalid_email") || said(e, 400, "email_undeliverable") -> EmailStart.InvalidEmail
        else -> EmailStart.Failed
    }

    private fun verifyFailure(e: AccountRequestError): EmailVerify = when {
        said(e, 400, "invalid_code") -> EmailVerify.WrongCode(0)
        said(e, 410) -> EmailVerify.Expired
        said(e, 403, "sso") -> EmailVerify.Sso
        said(e, 403, "two_factor") -> EmailVerify.TwoFactor
        said(e, 403, "signup_closed") -> EmailVerify.SignupClosed
        said(e, 403, "device_limit") -> EmailVerify.DeviceLimit
        said(e, 429) -> EmailVerify.RateLimited
        noEmailRoute(e) -> EmailVerify.Browser
        else -> EmailVerify.Failed
    }

    companion object {
        const val SECRET = "dusk.account"
        const val OTHERS = "dusk.account.others"
        const val PENDING = "dusk.account.pending"
        const val APP_AUTH_REDIRECT = "duskbot://auth"
        private const val MAX_OTHERS = 5
        private const val PENDING_MS = 15 * 60_000L

        private const val PROVIDERS = "/v1/auth/providers"
        private const val APP_START = "/v1/auth/app/start"
        private const val APP_TOKEN = "/v1/auth/app/token"
        private const val EMAIL_START = "/api/cloud/app/sign-in/start"
        private const val EMAIL_VERIFY = "/api/cloud/app/sign-in/verify"
        private const val PHONE_SIGN_IN = "/api/cloud/app/sign-in/phone"
        private const val APP_SESSION = "/api/cloud/desktop/session"
        private const val CLOUD_PAIRING = "/api/cloud/desktop/pairing"
        private const val TEAM_PAIRING = "/api/cloud/desktop/teams"
        private const val CLOUD_WAKE = "/api/cloud/desktop/wake"
        private const val APP_COMPUTERS = "/v1/app/computers"
        private const val DELETE_ACCOUNT = "/v1/app/delete-account"
        private const val ENROLL_GRANT = "/v1/app/enroll-grant"
        private const val SCREEN_ICE = "/v1/app/screen-ice"
        private const val APP_AVATAR = "/v1/app/avatar"
        private const val WEB_HANDOFF = "/v1/app/web-handoff"

        /** Only the service's own JSON answer names a reason; a page from in between is a failure to reach it. */
        private fun said(e: AccountRequestError, status: Int, code: String? = null) = !e.opaque && e.status == status && (code == null || e.code == code)

        /** An older or single sign-on service without the email route: the browser sign-in is the way in. */
        private fun noEmailRoute(e: AccountRequestError) =
            e.status in setOf(404, 405, 501) && (e.opaque || e.code == null || e.code == "unsupported" || e.code == "not_found")

        internal fun base64url(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

        /** The S256 code challenge of a PKCE verifier (RFC 7636 4.2). */
        fun challenge(verifier: String): String = base64url(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)))

        /** `duskbot://auth?…` exactly: no path, user, password or fragment. */
        fun isAuthUrl(value: String): Boolean {
            if (value.length > 4096) return false
            val uri = runCatching { URI(value) }.getOrNull() ?: return false
            return uri.scheme.equals("duskbot", ignoreCase = true) && uri.rawAuthority == "auth" && uri.rawPath.isNullOrEmpty() && uri.rawFragment == null
        }

        private fun query(raw: String): Map<String, String> {
            val out = mutableMapOf<String, String>()
            for (part in raw.split('&')) {
                if (part.isEmpty()) continue
                val key = decode(part.substringBefore('='))
                if (key !in out) out[key] = decode(part.substringAfter('=', ""))
            }
            return out
        }

        private fun decode(value: String) = runCatching { URLDecoder.decode(value, "UTF-8") }.getOrDefault(value)
    }
}

/** What [CloudPairing] needs from the account. */
interface CloudPairer {
    suspend fun pairCloud(cloud: AccountCloud, accountId: String? = null): CloudPair
    suspend fun wakeCloud(accountId: String? = null): Boolean
}
