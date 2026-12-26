package bot.dusk.core

import bot.dusk.core.data.VaultBots
import bot.dusk.core.data.VaultItem
import bot.dusk.core.data.VaultRepository
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

class VaultRepositoryTest {
    private val server = MockWebServer()
    private lateinit var repo: VaultRepository

    @Before fun up() {
        server.start()
        repo = VaultRepository(ApiClient(server.url("/"), { "t" }))
    }

    @After fun down() = server.close()

    private fun ok(body: String, code: Int = 200) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())
    private fun take(): RecordedRequest = server.takeRequest()

    private val logins = """{"logins":[
        {"id":"l1","site":"GitHub","hosts":["github.com"],"exactHost":false,"username":"sam","hasTotp":true,"source":"settings","bots":"all","createdAt":1},
        {"id":"l2","site":"","hosts":["shop.example"],"exactHost":true,"username":"","hasTotp":false,"source":"card","bots":["b1","b2"],"createdAt":2,"lastUsedAt":3,"needsCheck":4},
        {"id":"1password:v1:i1","site":"Bank","hosts":["bank.example"],"exactHost":false,"username":"me","hasTotp":false,"source":"1password","bots":[],"createdAt":5}],
        "onePassword":{"connected":true}}"""

    @Test fun loadsLoginsThenSecrets() = runBlocking {
        ok(logins)
        ok("""{"secrets":[{"id":"s1","label":"Stripe key","bots":["b1"],"createdAt":1,"updatedAt":2}]}""")
        val loaded = repo.load()
        val items = loaded.items
        assertFalse(loaded.partly)
        assertEquals("/api/logins", take().url.encodedPath)
        assertEquals("/api/saved-secrets", take().url.encodedPath)
        assertEquals(listOf("l1", "l2", "1password:v1:i1", "s1"), items.map { it.id })
        assertEquals(VaultBots.All, items[0].bots)
        assertEquals(VaultBots.Some(listOf("b1", "b2")), items[1].bots)
        assertEquals("shop.example", items[1].title)
        assertEquals(VaultBots.Some(emptyList()), items[2].bots)
        assertTrue((items[2] as VaultItem.Login).login.readOnly)
        assertFalse((items[0] as VaultItem.Login).login.readOnly)
        assertEquals("Stripe key", items[3].title)
    }

    @Test fun aMissingSecretsListIsEmpty() = runBlocking {
        ok("""{"logins":[]}""")
        ok("""{}""")
        assertTrue(repo.load().items.isEmpty())
    }

    @Test fun aSecretStoreThatCannotOpenStillShowsTheLogins() = runBlocking {
        ok(logins)
        ok("""{"error":"locked"}""", code = 503)
        val loaded = repo.load()
        assertTrue(loaded.partly)
        assertEquals(listOf("l1", "l2", "1password:v1:i1"), loaded.items.map { it.id })
    }

    @Test fun loginsThatFailStillShowTheSecrets() = runBlocking {
        ok("""{"error":"boom"}""", code = 500)
        ok("""{"secrets":[{"id":"s1","label":"Stripe key","bots":[]}]}""")
        val loaded = repo.load()
        assertTrue(loaded.partly)
        assertEquals(listOf("s1"), loaded.items.map { it.id })
    }

    @Test fun bothListsFailingFailsWithTheLoginsError() = runBlocking {
        ok("""{"error":"Sign in as the server owner."}""", code = 403)
        ok("""{"error":"locked"}""", code = 503)
        try { repo.load(); fail() } catch (e: DuskException.Forbidden) { }
    }

    @Test fun deletesALoginOrASecretButNever1Password() = runBlocking {
        ok(logins)
        ok("""{"secrets":[{"id":"s1","label":"Stripe key","bots":[]}]}""")
        val items = repo.load().items
        take(); take()

        ok("""{"ok":true}""")
        repo.delete(items[0])
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/logins/l1", it.url.encodedPath) }

        ok("""{"removed":true}""")
        repo.delete(items[3])
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/saved-secrets/s1", it.url.encodedPath) }

        try { repo.delete(items[2]); fail() } catch (e: DuskException.Conflict) { }
        assertEquals(4, server.requestCount)

        ok("""{"error":"no such login"}""", code = 404)
        repo.delete(items[1])
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/logins/l2", it.url.encodedPath) }

        ok("""{"error":"locked"}""", code = 503)
        try { repo.delete(items[3]); fail() } catch (e: DuskException.Http) { assertEquals(503, e.status) }
    }
}
