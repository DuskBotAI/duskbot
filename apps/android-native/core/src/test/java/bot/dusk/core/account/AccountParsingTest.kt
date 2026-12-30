package bot.dusk.core.account

import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AccountParsingTest {
    private val now = 1_800_000_000_000L
    private fun j(text: String) = DuskJson.parseToJsonElement(text)
    private val token = "omc_" + "a".repeat(43)

    @Test fun cleansEmails() {
        assertEquals("sid@example.com", AccountParsing.cleanEmail("  Sid​@Example.COM "))
        assertNull(AccountParsing.cleanEmail("no-at-sign"))
        assertNull(AccountParsing.cleanEmail("@example.com"))
        assertNull(AccountParsing.cleanEmail("a@localhost"))
        assertNull(AccountParsing.cleanEmail("a..b@example.com"))
        assertNull(AccountParsing.cleanEmail("a@example.c0m"))
        assertNull(AccountParsing.cleanEmail("a".repeat(65) + "@example.com"))
    }

    @Test fun cleansCodes() {
        assertEquals("12345678", AccountParsing.cleanCode("1234 5678"))
        assertEquals("12345678", AccountParsing.cleanCode("1234-5678"))
        assertNull(AccountParsing.cleanCode("1234567"))
        assertNull(AccountParsing.cleanCode("1234567a"))
        assertEquals("ABCDEFGH", AccountParsing.cleanPhoneSignInCode("abcd-efgh"))
        assertNull(AccountParsing.cleanPhoneSignInCode("ABCD-EFG1"))
        assertNull(AccountParsing.cleanPhoneSignInCode("A".repeat(41)))
        assertEquals("1.2.3+build-4", AccountParsing.cleanAppVersion("1.2.3+build-4"))
        assertEquals("0.0.0", AccountParsing.cleanAppVersion("v 1"))
        assertEquals("0.0.0", AccountParsing.cleanAppVersion(""))
    }

    @Test fun pkceChallengeMatchesRfc7636Vector() {
        assertEquals("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", AccountClient.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
    }

    @Test fun recognisesOnlyAuthLinks() {
        assertTrue(AccountClient.isAuthUrl("duskbot://auth?code=x&state=y"))
        assertTrue(AccountClient.isAuthUrl("duskbot://auth"))
        assertFalse(AccountClient.isAuthUrl("duskbot://pair?m=abc"))
        assertFalse(AccountClient.isAuthUrl("duskbot://auth/x?code=1"))
        assertFalse(AccountClient.isAuthUrl("duskbot://auth?code=1#frag"))
        assertFalse(AccountClient.isAuthUrl("duskbot://user@auth?code=1"))
        assertFalse(AccountClient.isAuthUrl("https://auth?code=1"))
    }

    @Test fun ownCloudsAreOwnerOnlyPrimaryFirst() {
        val clouds = AccountParsing.parseOwnClouds(j("""[
            {"id":"c1","name":" first ","role":"owner","status":"ready","origin":"https://d1.dusk.bot","power":{"state":"asleep"}},
            {"id":"c2","name":"main","role":"owner","status":"ready","primary":true,"origin":"https://d2.dusk.bot/path","power":{"state":"running"}},
            {"id":"c3","role":"member","status":"ready"},
            {"id":"c4","role":"owner","teamId":"t1","status":"ready"},
            {"id":"c5","role":"owner","managed":false,"status":"ready"},
            {"id":"c1","role":"owner","status":"ready"},
            {"id":"bad id","role":"owner","status":"ready"},
            {"id":"c6","role":"owner","status":"ended","deleteAfter":1900000000000,"payment":{"fixBy":1850000000000,"trial":true}},
            {"id":"c7","role":"owner","status":"ready","origin":"http://d7.dusk.bot","power":{"state":"waking"},"teamId":null},
            {"id":"c8","role":"owner"}
        ]"""))
        assertEquals(listOf("c2", "c1", "c6", "c7"), clouds.map { it.id })
        assertTrue(clouds[0].primary)
        assertNull("an origin with a path is no origin", clouds[0].origin)
        assertFalse(clouds[0].asleep)
        assertEquals("first", clouds[1].name)
        assertEquals("https://d1.dusk.bot", clouds[1].origin)
        assertTrue(clouds[1].asleep)
        assertEquals("my cloud", clouds[2].name)
        assertEquals(CloudPayment(1_850_000_000_000L, true), clouds[2].payment)
        assertEquals(1_900_000_000_000L, clouds[2].deleteAfter)
        assertTrue(clouds[3].asleep)
        assertNull("plain http is refused", clouds[3].origin)
        assertEquals(emptyList<AccountCloud>(), AccountParsing.parseOwnClouds(j("""{"id":"c1"}""")))
    }

    @Test fun teamClouds() {
        val teams = AccountParsing.parseTeamClouds(j("""[
            {"id":"t1","name":"team","machine":{"state":"ready","origin":"https://d9.dusk.bot","power":{"state":"asleep"}}},
            {"id":"t2","machine":{"state":"provisioning"}},
            {"id":"t3"},
            {"id":"t1","machine":{"state":"ready"}}
        ]"""))
        assertEquals(listOf(TeamCloud("t1", "team", "ready", "https://d9.dusk.bot", true), TeamCloud("t2", "team cloud", "provisioning", null, false)), teams)
    }

    @Test fun computers() {
        val list = AccountParsing.parseComputers(j("""{"v":1,"computers":[
            {"id":"ws_a","name":"Mac","kind":"mac","presence":"online","environmentId":"env_1"},
            {"id":"ws_b","kind":"vps","presence":"offline","environmentId":"bad id"},
            {"id":"ws_c","kind":"toaster","presence":"online"},
            {"id":"ws_d","kind":"linux","presence":"gone"},
            {"id":"nope","kind":"mac","presence":"online"},
            {"id":"ws_a","kind":"mac","presence":"online"}
        ]}"""))
        assertEquals(listOf(AccountComputer("ws_a", "Mac", "mac", "online", "env_1"), AccountComputer("ws_b", "server", "vps", "offline", null)), list)
        assertEquals(emptyList<AccountComputer>(), AccountParsing.parseComputers(j("""{"v":2,"computers":[]}""")))
    }

    @Test fun computerPairLinkMustBeALiveV2Link() {
        fun pair(link: String, expiresAt: Long) = AccountParsing.parseComputerPair(j("""{"v":1,"link":"$link","expiresAt":$expiresAt}"""), now)
        assertEquals("duskbot://pair?m=abc_-1", pair("duskbot://pair?m=abc_-1", now + 60_000))
        assertNull(pair("duskbot://pair?token=x", now + 60_000))
        assertNull(pair("https://evil.example/pair?m=abc", now + 60_000))
        assertNull(pair("duskbot://pair?m=abc&x=1", now + 60_000))
        assertNull("long dead", pair("duskbot://pair?m=abc", now - 11 * 60_000))
        assertNull("too far ahead", pair("duskbot://pair?m=abc", now + 21 * 60_000))
    }

    @Test fun pairGrantChecksOriginCodeAndWindow() {
        fun grant(origin: String, code: String, expiresAt: Long, expected: String?) =
            AccountParsing.parsePairGrant(j("""{"cloudContractVersion":1,"origin":"$origin","code":"$code","expiresAt":$expiresAt}"""), expected, now)
        assertEquals(CloudPairGrant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", now + 60_000), grant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", now + 60_000, "https://d1.dusk.bot"))
        assertEquals("unknown origin is taken as given", "https://d1.dusk.bot", grant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", now + 60_000, null)?.origin)
        assertNull("other cloud", grant("https://d2.dusk.bot", "ABCD-EFGH-JKLM", now + 60_000, "https://d1.dusk.bot"))
        assertNull("I and O are not in the alphabet", grant("https://d1.dusk.bot", "ABCD-EFGH-IJKO", now + 60_000, null))
        assertNull(grant("http://d1.dusk.bot", "ABCD-EFGH-JKLM", now + 60_000, null))
        assertNull(grant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", now - 11 * 60_000, null))
        assertNull(grant("https://d1.dusk.bot", "ABCD-EFGH-JKLM", now + 21 * 60_000, null))
    }

    @Test fun appGrantValidation() {
        fun grant(accessToken: String = token, expiresAt: Long = now + 1000, device: String = """{"id":"d1"}""", account: String = """{"id":"a1","email":"a@b.co"}""") =
            AccountParsing.parseAppGrant(j("""{"cloudContractVersion":1,"accessToken":"$accessToken","expiresAt":$expiresAt,"device":$device,"account":$account}"""), "https://dusk.bot", now)
        assertEquals("a1", grant()?.account?.id)
        assertNull(grant(accessToken = "omc_short"))
        assertNull(grant(accessToken = "omx_" + "a".repeat(43)))
        assertNull(grant(accessToken = "omc_" + "a".repeat(42) + "!"))
        assertNull(grant(expiresAt = now))
        assertNull(grant(device = """{"id":""}"""))
        assertNull(grant(device = "{}"))
        assertNull(grant(account = """{"id":"a1","email":"not-an-email"}"""))
        assertNull(grant(account = """{"id":"","email":"a@b.co"}"""))
        assertNull(AccountParsing.parseAppGrant(j("""{"cloudContractVersion":2,"accessToken":"$token","expiresAt":${now + 1000},"device":{"id":"d"},"account":{"id":"a","email":"a@b.co"}}"""), "https://dusk.bot", now))
    }

    @Test fun profileKeepsOnlyServiceShapes() {
        val account = AccountParsing.profile("a1", "a@b.co", j("""{"name":"  Sid  ","avatarUrl":"http://x.example/p.png","avatar":"G:UPPER"}""").let { it as kotlinx.serialization.json.JsonObject })
        assertEquals(Account("a1", "a@b.co", "Sid", null, null), account)
        val good = AccountParsing.profile("a1", "a@b.co", j("""{"avatarUrl":"https://x.example/p.png","avatar":"g:abc1"}""") as kotlinx.serialization.json.JsonObject)
        assertEquals("https://x.example/p.png", good.avatarUrl)
        assertEquals("g:abc1", good.avatar)
        assertNull(good.name)
    }

    @Test fun iceServersNeedCredentialsForTurn() {
        val servers = AccountParsing.cleanIce(j("""[
            {"urls":["stun:stun.example.com:3478"]},
            {"urls":"turn:turn.example.com:3478?transport=udp","username":"u","credential":"c"},
            {"urls":["turns:turn.example.com:5349"]},
            {"urls":["https://nope.example"]}
        ]"""))
        assertEquals(2, servers.size)
        assertEquals(IceServer(listOf("stun:stun.example.com:3478")), servers[0])
        assertEquals("u", servers[1].username)
        assertEquals("c", servers[1].credential)
        assertFalse("credentials never print", servers[1].toString().contains("credential") || servers[1].toString().contains("username"))
    }

    @Test fun environmentPreference() = runBlocking {
        val prefs = MemoryKeyValueStore()
        assertEquals(AccountEnvironment.PRODUCTION, AccountEnvironment.origin(prefs))
        AccountEnvironment.choose(AccountEnvironment.PREVIEW, prefs)
        assertEquals("preview", prefs.get(AccountEnvironment.KEY))
        assertEquals(AccountEnvironment.PREVIEW, AccountEnvironment.origin(prefs))
        AccountEnvironment.choose(AccountEnvironment.PRODUCTION, prefs)
        assertNull(prefs.get(AccountEnvironment.KEY))
        assertNull(AccountEnvironment.name(AccountEnvironment.PRODUCTION))
        assertEquals("Preview", AccountEnvironment.name(AccountEnvironment.PREVIEW))
        assertEquals(AccountEnvironment.PREVIEW, AccountEnvironment.serviceSwitch("preview", AccountEnvironment.PRODUCTION))
        assertNull(AccountEnvironment.serviceSwitch("production", AccountEnvironment.PRODUCTION))
        assertNull(AccountEnvironment.serviceSwitch("elsewhere", AccountEnvironment.PRODUCTION))
    }

    @Test fun storedGrantNeverPrintsItsToken() {
        val grant = StoredGrant("https://dusk.bot", token, now, Account("a", "a@b.co"), "d")
        assertFalse(grant.toString().contains(token))
    }
}
