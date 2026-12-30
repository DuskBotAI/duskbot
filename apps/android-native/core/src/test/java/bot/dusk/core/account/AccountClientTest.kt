package bot.dusk.core.account

import bot.dusk.core.account.FakeAccountService.Companion.json
import bot.dusk.core.net.DuskJson
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AccountClientTest {
    private val server = MockWebServer()
    private val service = FakeAccountService()
    private val store = MemoryKeyValueStore()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var clock = 1_800_000_000_000L
    private lateinit var origin: String

    private val tokenA = "omc_" + "A".repeat(43)
    private val tokenB = "omc_" + "B".repeat(43)
    private val tokenA2 = "omc_" + "C".repeat(43)
    private val day = 86_400_000L

    @Before fun up() {
        server.dispatcher = service
        server.start()
        origin = server.url("/").toString().trimEnd('/')
    }

    @After fun down() {
        scope.cancel()
        server.close()
    }

    private fun client(version: String = "1.4.0", name: String = "  Pixel 9  ") =
        AccountClient(origin, store, AccountDevice(name, appVersion = version), now = { clock }, background = scope)

    private fun grant(token: String, id: String = "acc_a", email: String = "a@b.co", expiresAt: Long = clock + day) =
        """{"cloudContractVersion":1,"accessToken":"$token","expiresAt":$expiresAt,"device":{"id":"dev_$id"},"account":{"id":"$id","email":"$email","name":" Sid ","avatar":"g:abc"}}"""

    private fun stored(token: String, id: String = "acc_a", expiresAt: Long = clock + day, at: String = origin) =
        """{"origin":"$at","token":"$token","expiresAt":$expiresAt,"account":{"id":"$id","email":"$id@b.co"},"deviceId":"dev_$id"}"""

    private fun body(r: RecordedRequest): JsonObject = DuskJson.parseToJsonElement(r.body!!.utf8()).jsonObject
    private fun JsonObject.s(key: String) = this[key]?.jsonPrimitive?.content

    private suspend fun eventually(check: () -> Boolean) = withTimeout(5_000) { while (!check()) delay(10) }

    private suspend fun signIn(c: AccountClient, token: String, id: String = "acc_a") {
        service.on("POST", "/api/cloud/app/sign-in/phone", json(200, grant(token, id, "$id@b.co")))
        assertEquals(PhoneCode.SignedIn, c.phoneCode("ABCD-EFGH"))
    }

    @Test fun emailStartSendsNormalisedEmailAndDeviceFields() = runBlocking {
        service.on("POST", "/api/cloud/app/sign-in/start", json(200, """{"cloudContractVersion":1,"attempt":"${"x".repeat(43)}","expiresIn":600,"resendAfter":30,"signupOpen":false}"""))
        val longName = "P".repeat(150)
        val result = client(version = "dev build", name = longName).emailStart(" Sid@Example.com ")
        assertEquals(EmailStart.Sent("sid@example.com", clock + 600_000, clock + 30_000, false), result)
        val r = service.requests.single()
        assertEquals("POST", r.method)
        assertEquals("/api/cloud/app/sign-in/start", r.url.encodedPath)
        assertTrue(r.headers["Content-Type"]!!.startsWith("application/json"))
        assertEquals("application/json", r.headers["Accept"])
        assertNull(r.headers["Authorization"])
        assertNull(r.headers["Origin"])
        assertNull(r.headers["Cookie"])
        val b = body(r)
        assertEquals("sid@example.com", b.s("email"))
        assertEquals("P".repeat(100), b.s("deviceName"))
        assertEquals("android", b.s("platform"))
        assertEquals("0.0.0", b.s("appVersion"))
    }

    @Test fun emailStartFailures() = runBlocking {
        val c = client()
        assertEquals(EmailStart.InvalidEmail, c.emailStart("nope"))
        assertEquals(0, service.requests.size)
        val path = "/api/cloud/app/sign-in/start"
        service.on("POST", path, json(403, """{"error":"sso"}"""))
        assertEquals(EmailStart.Sso, c.emailStart("a@b.co"))
        service.on("POST", path, json(429, """{"error":"rate_limited"}"""))
        assertEquals(EmailStart.RateLimited, c.emailStart("a@b.co"))
        service.on("POST", path, MockResponse.Builder().code(404).addHeader("Content-Type", "text/html").body("<html>missing</html>").build())
        assertEquals(EmailStart.Browser, c.emailStart("a@b.co"))
        service.on("POST", path, json(400, """{"error":"invalid_email"}"""))
        assertEquals(EmailStart.InvalidEmail, c.emailStart("a@b.co"))
        service.on("POST", path, json(200, """{"cloudContractVersion":1,"attempt":"short","expiresIn":600}"""))
        assertEquals(EmailStart.Failed, c.emailStart("a@b.co"))
        service.on("POST", path, MockResponse.Builder().code(429).body("<html>proxy</html>").build())
        assertEquals("a page from in between names no reason", EmailStart.Failed, c.emailStart("a@b.co"))
    }

    @Test fun emailVerifySignsInAndStoresTheGrant() = runBlocking {
        val attempt = "y".repeat(43)
        service.on("POST", "/api/cloud/app/sign-in/start", json(200, """{"cloudContractVersion":1,"attempt":"$attempt","expiresIn":600}"""))
        service.on("POST", "/api/cloud/app/sign-in/verify", json(200, grant(tokenA)))
        val c = client()
        assertTrue(c.emailStart("a@b.co") is EmailStart.Sent)
        assertEquals(EmailVerify.SignedIn, c.emailVerify("1234 5678"))
        val b = body(service.requests("POST", "/api/cloud/app/sign-in/verify").single())
        assertEquals(mapOf("attempt" to attempt, "code" to "12345678"), b.mapValues { it.value.jsonPrimitive.content })
        assertEquals(Account("acc_a", "a@b.co", "Sid", null, "g:abc"), c.account.value)
        assertEquals(tokenA, c.token())
        val saved = DuskJson.parseToJsonElement(store.get(AccountClient.SECRET)!!).jsonObject
        assertEquals(tokenA, saved.s("token"))
        assertEquals(origin, saved.s("origin"))
        assertEquals("dev_acc_a", saved.s("deviceId"))
        assertEquals(EmailVerify.Expired, c.emailVerify("12345678"))
    }

    @Test fun fiveWrongCodesEndTheAttempt() = runBlocking {
        service.on("POST", "/api/cloud/app/sign-in/start", json(200, """{"cloudContractVersion":1,"attempt":"${"z".repeat(43)}","expiresIn":600}"""))
        service.on("POST", "/api/cloud/app/sign-in/verify", json(400, """{"error":"invalid_code"}"""))
        val c = client()
        c.emailStart("a@b.co")
        assertEquals("a malformed code costs no try", EmailVerify.WrongCode(5), c.emailVerify("12"))
        val answers = (1..5).map { c.emailVerify("12345678") }
        assertEquals(listOf(EmailVerify.WrongCode(4), EmailVerify.WrongCode(3), EmailVerify.WrongCode(2), EmailVerify.WrongCode(1), EmailVerify.Expired), answers)
        assertEquals(5, service.requests("POST", "/api/cloud/app/sign-in/verify").size)
        assertEquals(EmailVerify.Expired, c.emailVerify("12345678"))
        assertEquals(5, service.requests("POST", "/api/cloud/app/sign-in/verify").size)
    }

    @Test fun emailAttemptRunsOut() = runBlocking {
        service.on("POST", "/api/cloud/app/sign-in/start", json(200, """{"cloudContractVersion":1,"attempt":"${"z".repeat(43)}","expiresIn":60}"""))
        val c = client()
        c.emailStart("a@b.co")
        clock += 60_000
        assertEquals(EmailVerify.Expired, c.emailVerify("12345678"))
        assertEquals(0, service.requests("POST", "/api/cloud/app/sign-in/verify").size)
    }

    @Test fun badGrantsAreRefused() = runBlocking {
        val c = client()
        for (bad in listOf(grant("omc_tooShort"), grant("omc_" + "a".repeat(44)), grant(tokenA, expiresAt = clock - 1), grant(tokenA, email = "nope"))) {
            service.on("POST", "/api/cloud/app/sign-in/phone", json(200, bad))
            assertEquals(PhoneCode.Failed, c.phoneCode("ABCDEFGH"))
        }
        assertNull(c.account.value)
        assertNull(store.get(AccountClient.SECRET))
    }

    @Test fun phoneCodeShapeAndErrors() = runBlocking {
        val c = client()
        assertEquals(PhoneCode.WrongCode, c.phoneCode("ABC1"))
        assertEquals(0, service.requests.size)
        val path = "/api/cloud/app/sign-in/phone"
        service.on("POST", path, json(400, """{"error":"invalid_code"}"""))
        assertEquals(PhoneCode.WrongCode, c.phoneCode("abcd efgh"))
        val b = body(service.requests.single())
        assertEquals("ABCDEFGH", b.s("code"))
        assertEquals("Pixel 9", b.s("deviceName"))
        assertEquals("android", b.s("platform"))
        assertEquals("1.4.0", b.s("appVersion"))
        service.on("POST", path, json(410, """{"error":"expired"}"""))
        assertEquals(PhoneCode.Expired, c.phoneCode("ABCDEFGH"))
        service.on("POST", path, json(409, """{"error":"used"}"""))
        assertEquals(PhoneCode.Used, c.phoneCode("ABCDEFGH"))
        service.on("POST", path, json(429, """{"error":"rate_limited"}"""))
        assertEquals(PhoneCode.Limited, c.phoneCode("ABCDEFGH"))
        service.on("POST", path, json(500, """{"error":"boom"}"""))
        assertEquals(PhoneCode.Failed, c.phoneCode("ABCDEFGH"))
    }

    @Test fun offlineIsSaidAsOffline() = runBlocking {
        val dead = AccountClient("http://127.0.0.1:1", store, AccountDevice("p", appVersion = "1"), now = { clock }, background = scope)
        assertEquals(PhoneCode.Offline, dead.phoneCode("ABCDEFGH"))
        assertNull(dead.providers())
    }

    @Test fun providersListsOnlyEnabledKnownOnes() = runBlocking {
        service.on("GET", "/v1/auth/providers", json(200, """{"v":1,"providers":[{"id":"apple","enabled":true},{"id":"google","enabled":false},{"id":"x","enabled":true}],"signupOpen":true}"""))
        assertEquals(listOf(OAuthProvider.Apple), client().providers())
    }

    @Test fun oauthStartBuildsPkceUrlAndExchangesTheCode() = runBlocking {
        val c = client()
        val url = c.oauthStart(OAuthProvider.Google).toHttpUrl()
        assertEquals("/v1/auth/app/start", url.encodedPath)
        assertEquals("google", url.queryParameter("provider"))
        assertEquals("S256", url.queryParameter("code_challenge_method"))
        assertEquals("duskbot://auth", url.queryParameter("redirect_uri"))
        assertEquals("page", url.queryParameter("landing"))
        assertEquals(0, service.requests.size)
        val pending = DuskJson.parseToJsonElement(store.get(AccountClient.PENDING)!!).jsonObject
        val verifier = pending.s("verifier")!!
        assertTrue(Regex("^[A-Za-z0-9_-]{43}$").matches(verifier))
        assertFalse("the verifier never goes in the url", url.toString().contains(verifier))
        assertEquals(AccountClient.challenge(verifier), url.queryParameter("code_challenge"))
        assertEquals(pending.s("state"), url.queryParameter("state"))
        assertEquals("google", pending.s("provider"))
        assertEquals(origin, pending.s("origin"))

        service.on("POST", "/v1/auth/app/token", json(200, grant(tokenA)))
        val code = "k".repeat(43)
        assertEquals(AuthResult.SignedIn, c.handleAuthUrl("duskbot://auth?code=$code&state=${pending.s("state")}"))
        val b = body(service.requests("POST", "/v1/auth/app/token").single())
        assertEquals(code, b.s("code"))
        assertEquals(verifier, b.s("codeVerifier"))
        assertEquals("android", b.s("platform"))
        assertEquals(tokenA, c.token())
        assertNull("a pending attempt is spent", store.get(AccountClient.PENDING))
    }

    @Test fun authLinkRefusals() = runBlocking {
        val c = client()
        assertNull("pairing links are not ours", c.handleAuthUrl("duskbot://pair?m=abc"))
        assertEquals(AuthResult.InvalidState, c.handleAuthUrl("duskbot://auth?code=x&state=y"))

        c.oauthStart(OAuthProvider.Apple)
        assertEquals(AuthResult.InvalidState, c.handleAuthUrl("duskbot://auth?code=${"k".repeat(43)}&state=someoneelse"))
        assertNull("a mismatch clears the pending attempt", store.get(AccountClient.PENDING))

        val state1 = c.oauthStart(OAuthProvider.Apple).toHttpUrl().queryParameter("state")
        assertEquals(AuthResult.Refused(OAuthRefusal.Denied), c.handleAuthUrl("duskbot://auth?error=oauth_denied&state=$state1"))

        val state2 = c.oauthStart(OAuthProvider.Apple).toHttpUrl().queryParameter("state")
        clock += 15 * 60_000
        assertEquals("an attempt 15 minutes old is refused", AuthResult.InvalidState, c.handleAuthUrl("duskbot://auth?code=${"k".repeat(43)}&state=$state2"))

        val state3 = c.oauthStart(OAuthProvider.Apple).toHttpUrl().queryParameter("state")
        service.on("POST", "/v1/auth/app/token", json(400, """{"error":"bad","code":"invalid_grant"}"""))
        assertEquals(AuthResult.Failed, c.handleAuthUrl("duskbot://auth?code=${"k".repeat(43)}&state=$state3"))
        assertEquals(1, service.requests("POST", "/v1/auth/app/token").size)
        assertNull(c.account.value)
    }

    @Test fun restoreSlidesTheSessionAndRefreshesTheProfile() = runBlocking {
        store.put(AccountClient.SECRET, stored(tokenA))
        service.on("GET", "/api/cloud/desktop/session", json(200, """{"expiresAt":${clock + 30 * day},"account":{"id":"acc_a","email":"x@y.zz","name":"New name"}}"""), token = tokenA)
        val c = client()
        assertEquals("acc_a", c.cached()?.id)
        assertEquals(0, service.requests.size)
        val account = c.restore()
        assertEquals("New name", account?.name)
        assertEquals("the email stays the one signed in with", "acc_a@b.co", account?.email)
        assertEquals("Bearer $tokenA", service.requests.single().headers["Authorization"])
        val saved = DuskJson.parseToJsonElement(store.get(AccountClient.SECRET)!!).jsonObject
        assertEquals((clock + 30 * day).toString(), saved.s("expiresAt"))
    }

    @Test fun restoreKeepsASessionThroughOutagesAndPortals() = runBlocking {
        store.put(AccountClient.SECRET, stored(tokenA))
        service.on("GET", "/api/cloud/desktop/session", MockResponse.Builder().code(200).body("<html>wifi login</html>").build())
        assertEquals("acc_a", client().restore()?.id)
        service.on("GET", "/api/cloud/desktop/session", json(503, """{"error":"down"}"""))
        assertEquals("acc_a", client().restore()?.id)
        service.on("GET", "/api/cloud/desktop/session", json(401, """{"error":"unauthorized"}"""))
        assertEquals("only invalid_token signs out", "acc_a", client().restore()?.id)
        assertNotNull(store.get(AccountClient.SECRET))
    }

    @Test fun restoreForgetsAnInvalidTokenAndPromotesTheNextAccount() = runBlocking {
        store.put(AccountClient.SECRET, stored(tokenA, "acc_a"))
        store.put(AccountClient.OTHERS, "[${stored(tokenB, "acc_b")}]")
        service.on("GET", "/api/cloud/desktop/session", json(401, """{"error":"invalid_token"}"""), token = tokenA)
        service.on("GET", "/api/cloud/desktop/session", json(200, """{"expiresAt":${clock + 9 * day}}"""), token = tokenB)
        val c = client()
        assertEquals("acc_b", c.restore()?.id)
        assertEquals(tokenB, c.token())
        assertEquals(listOf("acc_b"), c.accounts.value.map { it.id })
        val saved = DuskJson.parseToJsonElement(store.get(AccountClient.SECRET)!!).jsonObject
        assertEquals(tokenB, saved.s("token"))
        eventually { service.requests.count { it.headers["Authorization"] == "Bearer $tokenB" } >= 1 }
    }

    @Test fun restoreIgnoresAnotherServiceAndBrokenSecrets() = runBlocking {
        store.put(AccountClient.SECRET, stored(tokenA, at = "https://preview.dusk.bot"))
        assertNull(client().restore())
        assertNotNull("another service's sign-in is kept for it", store.get(AccountClient.SECRET))
        store.put(AccountClient.SECRET, stored("omc_bad"))
        assertNull(client().restore())
        assertNull(store.get(AccountClient.SECRET))
        assertEquals(0, service.requests.size)
    }

    @Test fun answersOver64KbAreRefused() = runBlocking {
        val big = """{"v":1,"providers":[],"pad":"${"x".repeat(70_000)}"}"""
        service.on("GET", "/v1/auth/providers", json(200, big))
        assertNull("declared length", client().providers())
        service.on("GET", "/v1/auth/providers", MockResponse.Builder().code(200).chunkedBody(big, 4096).build())
        assertNull("streamed", client().providers())
        service.on("GET", "/v1/auth/providers", json(200, """{"v":1,"providers":[{"id":"google","enabled":true}],"pad":"${"x".repeat(60_000)}"}"""))
        assertEquals("just under the cap is fine", listOf(OAuthProvider.Google), client().providers())
    }

    @Test fun redirectsAreNeverFollowed() = runBlocking {
        service.on("GET", "/v1/auth/providers", MockResponse.Builder().code(302).addHeader("Location", "https://elsewhere.example/").build())
        assertNull(client().providers())
        assertEquals(1, service.requests.size)
    }

    @Test fun placesListsCloudsTeamsAndComputersWithTheBearer() = runBlocking {
        val c = client()
        assertNull("signed out", c.places())
        signIn(c, tokenA)
        service.on("GET", "/api/cloud/desktop/session", json(200, """{"clouds":[
            {"id":"c1","role":"owner","status":"ready","origin":"https://d1.dusk.bot"},
            {"id":"c2","role":"owner","status":"ready","primary":true,"origin":"https://d2.dusk.bot","power":{"state":"asleep"}},
            {"id":"c3","role":"member","status":"ready"}],
            "teams":[{"id":"t1","machine":{"state":"ready"}}]}"""))
        service.on("GET", "/v1/app/computers", json(200, """{"v":1,"computers":[{"id":"ws_1","kind":"mac","presence":"online"}]}"""))
        val places = c.places()!!
        assertEquals(listOf("c2", "c1"), places.clouds.map { it.id })
        assertTrue(places.clouds[0].asleep)
        assertEquals(listOf("t1"), places.teams.map { it.id })
        assertEquals(listOf("ws_1"), places.computers.map { it.id })
        assertTrue(service.requests("GET", "/v1/app/computers").all { it.headers["Authorization"] == "Bearer $tokenA" })
        service.on("GET", "/v1/app/computers", json(404, """{"error":"x","code":"not_found"}"""))
        assertEquals("a service without computers answers none", emptyList<AccountComputer>(), c.places()!!.computers)
        service.on("GET", "/api/cloud/desktop/session", json(500, "{}"))
        assertNull(c.places())
    }

    @Test fun cloudPairingWakesAnAsleepPrimaryAndRetries() = runBlocking {
        val c = client()
        signIn(c, tokenA)
        val cloud = AccountCloud("c1", "home", "ready", "https://d1.dusk.bot", primary = true, asleep = true)
        val grantBody = """{"cloudContractVersion":1,"origin":"https://d1.dusk.bot","code":"ABCD-EFGH-JKLM","expiresAt":${clock + 5 * 60_000}}"""
        val asleep = json(409, """{"error":"not_running"}""")
        service.on("POST", "/api/cloud/desktop/pairing", asleep, asleep, asleep, json(200, grantBody))
        service.on("POST", "/api/cloud/desktop/wake", json(200, """{"ok":true}"""))
        var waking = 0
        val waits = mutableListOf<Long>()
        val result = CloudPairing.pair(c, cloud, onWaking = { waking++ }, wait = { waits += it })
        assertEquals(CloudPair.Paired(CloudPairGrant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", clock + 5 * 60_000)), result)
        assertEquals(1, waking)
        assertEquals(listOf(3_000L, 3_000L, 3_000L), waits)
        val pairs = service.requests("POST", "/api/cloud/desktop/pairing")
        assertEquals(4, pairs.size)
        assertEquals("c1", body(pairs[0]).s("cloudId"))
        assertEquals("Bearer $tokenA", pairs[0].headers["Authorization"])
        assertEquals("click", body(service.requests("POST", "/api/cloud/desktop/wake").single()).s("intent"))
        assertEquals(PairingInput.Legacy("https://d1.dusk.bot", null, "ABCDEFGHJKLM", "home"), CloudPairing.legacyInput(cloud.name, (result as CloudPair.Paired).grant))
    }

    @Test fun cloudPairingGivesUpAndDoesNotWakeOthers() = runBlocking {
        val c = client()
        signIn(c, tokenA)
        service.on("POST", "/api/cloud/desktop/pairing", json(409, """{"error":"not_running"}"""))
        service.on("POST", "/api/cloud/desktop/wake", json(200, """{"ok":true}"""))
        val other = AccountCloud("c2", "other", "ready", null, primary = false, asleep = true)
        assertEquals(CloudPair.Asleep, CloudPairing.pair(c, other, wait = {}))
        assertEquals(0, service.requests("POST", "/api/cloud/desktop/wake").size)
        val primary = other.copy(primary = true)
        assertEquals(CloudPair.Asleep, CloudPairing.pair(c, primary, tries = 3, wait = {}))
        assertEquals(1 + 4, service.requests("POST", "/api/cloud/desktop/pairing").size)
        service.on("POST", "/api/cloud/desktop/pairing", json(409, """{"error":"gone"}"""))
        assertEquals(CloudPair.Unavailable, c.pairCloud(primary))
        service.on("POST", "/api/cloud/desktop/pairing", json(401, """{"error":"invalid_token"}"""))
        assertEquals(CloudPair.SignedOut, c.pairCloud(primary))
        service.on("POST", "/api/cloud/desktop/pairing", json(200, """{"cloudContractVersion":1,"origin":"https://d9.dusk.bot","code":"ABCD-EFGH-JKLM","expiresAt":${clock + 60_000}}"""))
        assertEquals("a grant for another origin than listed", CloudPair.Failed, c.pairCloud(primary.copy(origin = "https://d1.dusk.bot")))
        assertEquals(CloudPair.SignedOut, client().also { it.signOut() }.pairCloud(primary))
    }

    @Test fun teamCloudPairingPath() = runBlocking {
        val c = client()
        signIn(c, tokenA)
        service.on("POST", "/api/cloud/desktop/teams/t%201/pairing", json(200, """{"cloudContractVersion":1,"origin":"https://d3.dusk.bot","code":"ABCD-EFGH-JKLM","expiresAt":${clock + 60_000}}"""))
        assertTrue(c.pairTeamCloud(TeamCloud("t 1", "team", "ready", null, false)) is CloudPair.Paired)
    }

    @Test fun computerPairingAndActions() = runBlocking {
        val c = client()
        assertEquals(ComputerPair.SignedOut, c.pairComputer("ws_1"))
        signIn(c, tokenA)
        val path = "/v1/app/computers/ws_1/pair"
        service.on("POST", path, json(200, """{"v":1,"link":"duskbot://pair?m=eyJ2IjoyfQ","expiresAt":${clock + 5 * 60_000}}"""))
        assertEquals(ComputerPair.Paired("duskbot://pair?m=eyJ2IjoyfQ"), c.pairComputer("ws_1"))
        service.on("POST", path, json(200, """{"v":1,"link":"https://evil.example/?m=x","expiresAt":${clock + 5 * 60_000}}"""))
        assertEquals(ComputerPair.Failed, c.pairComputer("ws_1"))
        service.on("POST", path, json(409, """{"error":"offline","code":"computer_offline"}"""))
        assertEquals(ComputerPair.Asleep, c.pairComputer("ws_1"))
        service.on("POST", path, json(409, """{"error":"x","code":"computer_unreachable"}"""))
        assertEquals(ComputerPair.Unavailable, c.pairComputer("ws_1"))
        service.on("POST", path, json(429, """{"error":"x","code":"rate_limited"}"""))
        assertEquals(ComputerPair.Limited, c.pairComputer("ws_1"))

        assertEquals(ComputerAction.Invalid, c.renameComputer("ws_1", "   "))
        service.on("PATCH", "/v1/app/computers/ws_1", json(200, """{"v":1}"""))
        assertEquals(ComputerAction.Ok, c.renameComputer("ws_1", "  Studio  "))
        assertEquals("Studio", body(service.requests("PATCH", "/v1/app/computers/ws_1").single()).s("name"))
        service.on("DELETE", "/v1/app/computers/ws_1", json(404, """{"error":"x","code":"not_found"}"""))
        assertEquals(ComputerAction.NotFound, c.removeComputer("ws_1"))
    }

    @Test fun secondAccountKeepsTheFirstAndSwitches() = runBlocking {
        val c = client()
        signIn(c, tokenA, "acc_a")
        signIn(c, tokenB, "acc_b")
        assertEquals(listOf("acc_b", "acc_a"), c.accounts.value.map { it.id })
        assertEquals(tokenA, c.token("acc_a"))
        assertEquals("acc_a", c.switchAccount("acc_a")?.id)
        assertEquals(listOf("acc_a", "acc_b"), c.accounts.value.map { it.id })
        assertNull(c.switchAccount("acc_nobody"))
        assertEquals(0, service.requests("DELETE", "/api/cloud/desktop/session").size)
    }

    @Test fun sameAccountSigningInAgainEndsTheOldSession() = runBlocking {
        val c = client()
        service.on("DELETE", "/api/cloud/desktop/session", json(200, """{"ok":true}"""))
        signIn(c, tokenA, "acc_a")
        signIn(c, tokenA2, "acc_a")
        assertEquals(listOf("acc_a"), c.accounts.value.map { it.id })
        eventually { service.requests("DELETE", "/api/cloud/desktop/session").any { it.headers["Authorization"] == "Bearer $tokenA" } }
    }

    @Test fun signOutEndsTheSessionAndPromotesTheNext() = runBlocking {
        val c = client()
        service.on("DELETE", "/api/cloud/desktop/session", json(200, """{"ok":true}"""))
        signIn(c, tokenA, "acc_a")
        signIn(c, tokenB, "acc_b")
        assertEquals("acc_a", c.signOut()?.id)
        val ended = service.requests("DELETE", "/api/cloud/desktop/session").single()
        assertEquals("Bearer $tokenB", ended.headers["Authorization"])
        assertEquals("{}", ended.body!!.utf8())
        assertEquals("acc_a", c.account.value?.id)
        assertNull(store.get(AccountClient.OTHERS))
        assertNull(c.signOut())
        assertNull(c.account.value)
        assertNull(c.token())
        assertNull(store.get(AccountClient.SECRET))
        assertEquals(2, service.requests("DELETE", "/api/cloud/desktop/session").size)
    }

    @Test fun signOutAllEndsEverySession() = runBlocking {
        val c = client()
        service.on("DELETE", "/api/cloud/desktop/session", json(200, """{"ok":true}"""))
        signIn(c, tokenA, "acc_a")
        signIn(c, tokenB, "acc_b")
        c.signOutAll()
        assertNull(c.account.value)
        assertEquals(emptyList<Account>(), c.accounts.value)
        assertNull(store.get(AccountClient.SECRET))
        assertNull(store.get(AccountClient.OTHERS))
        val ended = service.requests("DELETE", "/api/cloud/desktop/session").map { it.headers["Authorization"] }.toSet()
        assertEquals(setOf("Bearer $tokenA", "Bearer $tokenB"), ended)
    }

    @Test fun deleteAccountPostsTheEmailAndForgetsTheSession() = runBlocking {
        val c = client()
        assertEquals(DeleteAccount.SignedOut, c.deleteAccount())
        signIn(c, tokenA, "acc_a")
        service.on("POST", "/v1/app/delete-account", json(500, """{"error":"x","code":"failed"}"""))
        assertEquals(DeleteAccount.Failed, c.deleteAccount())
        assertEquals("acc_a", c.account.value?.id)
        service.on("POST", "/v1/app/delete-account", json(200, """{"ok":true}"""))
        assertEquals(DeleteAccount.Deleted, c.deleteAccount())
        val r = service.requests("POST", "/v1/app/delete-account").last()
        assertEquals("acc_a@b.co", body(r).s("email"))
        assertEquals("Bearer $tokenA", r.headers["Authorization"])
        assertNull(c.account.value)
        assertNull(store.get(AccountClient.SECRET))
    }

    @Test fun avatarEnrollAndIce() = runBlocking {
        val c = client()
        signIn(c, tokenA, "acc_a")
        assertEquals(AvatarSave.Failed, c.setAvatar("not a choice"))
        service.on("POST", "/v1/app/avatar", json(200, """{"avatar":"g:xyz"}"""))
        assertEquals(AvatarSave.Saved, c.setAvatar("g:xyz"))
        assertEquals("g:xyz", c.account.value?.avatar)
        service.on("POST", "/v1/app/avatar", json(200, """{"avatar":null}"""))
        assertEquals(AvatarSave.Saved, c.setAvatar(null))
        assertEquals("null", body(service.requests("POST", "/v1/app/avatar").last())["avatar"].toString())
        assertNull(c.account.value?.avatar)

        service.on("POST", "/v1/app/enroll-grant", json(200, """{"v":1,"enrollToken":"${"e".repeat(43)}","expiresAt":${clock + 60_000},"dashboardUrl":"$origin/dash"}"""))
        assertEquals(EnrollGrant("e".repeat(43), "$origin/dash"), c.enrollGrant())
        service.on("POST", "/v1/app/enroll-grant", json(200, """{"v":1,"enrollToken":"${"e".repeat(43)}","dashboardUrl":"https://evil.example/dash"}"""))
        assertNull("a dashboard on another origin", c.enrollGrant())

        service.on("POST", "/v1/app/screen-ice", json(200, """{"v":1,"expiresAt":${clock + day},"iceServers":[{"urls":["stun:s.example.com"]}]}"""))
        assertEquals(1, c.screenIce().size)
        assertEquals(1, c.screenIce().size)
        assertEquals("cached", 1, service.requests("POST", "/v1/app/screen-ice").size)

        service.on("POST", "/v1/app/avatar", json(401, """{"error":"invalid_token"}"""))
        assertEquals(AvatarSave.SignedOut, c.setAvatar("photo"))
        assertNull(c.account.value)
        assertEquals(emptyList<IceServer>(), c.screenIce())
    }

    @Test fun planReadsTheEntitlement() = runBlocking {
        val c = client()
        assertNull("signed out", c.plan())
        signIn(c, tokenA)
        val session = "/api/cloud/desktop/session"
        service.on("GET", session, json(200, """{"expiresAt":${clock + day},"entitlement":{"plan":"pro","tier":"starter","status":"active","expiresAt":${clock + 30 * day}}}"""))
        assertEquals(AccountPlan(true, "starter", clock + 30 * day), c.plan())
        assertEquals("Plus", c.plan()?.label)
        assertEquals("Bearer $tokenA", service.requests("GET", session).last().headers["Authorization"])
        service.on("GET", session, json(200, """{"entitlement":{"plan":"pro","status":"active","expiresAt":null},"trial":{"state":"ending","endsAt":${clock + 3 * day}}}"""))
        assertEquals(AccountPlan(true, null, null, clock + 3 * day), c.plan())
        service.on("GET", session, json(200, """{"entitlement":{"plan":"free","status":"inactive","expiresAt":null}}"""))
        assertEquals(AccountPlan(false, null, null), c.plan())
        service.on("GET", session, json(200, """{"entitlement":{"plan":"pro","tier":"max","status":"inactive","expiresAt":${clock + day}}}"""))
        assertEquals("an ended plan is free", "Free", c.plan()?.label)
        service.on("GET", session, json(200, """{"account":{}}"""))
        assertEquals(AccountPlan(false, null, null), c.plan())
        service.on("GET", session, json(500, """{"error":"failed"}"""))
        assertNull(c.plan())
    }

    @Test fun webHandoffOnlyOpensTheServicesOwnHandoffPage() = runBlocking {
        val c = client()
        assertNull("signed out", c.webHandoff(WebPage.Billing))
        signIn(c, tokenA)
        val path = "/v1/app/web-handoff"
        val token = "h".repeat(43)
        service.on("POST", path, json(200, """{"v":1,"url":"$origin/handoff#t=$token","expiresAt":${clock + 120_000}}"""))
        assertEquals("$origin/handoff#t=$token", c.webHandoff(WebPage.Billing))
        val r = service.requests("POST", path).last()
        assertEquals("billing", body(r).s("next"))
        assertEquals("Bearer $tokenA", r.headers["Authorization"])
        service.on("POST", path, json(200, """{"v":1,"url":"$origin/dashboard/handoff#t=$token"}"""))
        assertEquals("$origin/dashboard/handoff#t=$token", c.webHandoff(WebPage.Account))
        assertEquals("account", body(service.requests("POST", path).last()).s("next"))

        for (bad in listOf(
            "https://evil.example/handoff#t=$token",
            "$origin/account#t=$token",
            "$origin/handoff?next=x#t=$token",
            "$origin/handoff#t=short",
            "$origin/handoff",
            origin.replace("://", "://user:pw@") + "/handoff#t=$token",
        )) {
            service.on("POST", path, json(200, """{"v":1,"url":"$bad"}"""))
            assertNull(bad, c.webHandoff(WebPage.Plans))
        }
        service.on("POST", path, json(200, """{"v":2,"url":"$origin/handoff#t=$token"}"""))
        assertNull("another contract version", c.webHandoff(WebPage.Plans))
        service.on("POST", path, json(401, """{"error":"invalid_token"}"""))
        assertNull(c.webHandoff(WebPage.Plans))
        assertEquals("a refused handoff leaves the sign-in alone", "acc_a", c.account.value?.id)
    }
}
