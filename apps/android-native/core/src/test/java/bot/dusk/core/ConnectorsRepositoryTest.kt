package bot.dusk.core

import bot.dusk.core.data.ConnectedApps
import bot.dusk.core.data.ConnectorAccount
import bot.dusk.core.data.ConnectorCatalog
import bot.dusk.core.data.ConnectorSetupNotice
import bot.dusk.core.data.ConnectorsRepository
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

class ConnectorsRepositoryTest {
    private val server = MockWebServer()
    private lateinit var repo: ConnectorsRepository

    @Before fun up() {
        server.start()
        repo = ConnectorsRepository(ApiClient(server.url("/"), { "t" }))
    }

    @After fun down() = server.close()

    private fun ok(body: String, code: Int = 200) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject

    private val catalogJson = """{"configured":true,"mode":"managed","setup":"ready","source":"live","cards":[
        {"slug":"gmail","label":"Gmail","blurb":"Mail","logo":"https://logos.example/gmail.png","domain":"gmail.com","categories":["communication"]},
        {"slug":"slack","label":"Slack","blurb":"Team chat","logo":null,"domain":null},
        {"slug":"twitter","label":"X","blurb":"Posts","logo":null,"domain":null},
        {"slug":"weather","label":"Weather","blurb":"Forecasts","logo":null,"domain":null,"noAuth":true},
        {"slug":"gmail","label":"Gmail again","blurb":"","logo":null,"domain":null}]}"""

    private val connectedJson = """{"configured":true,"credentialStore":"ok","inventoryComplete":true,"services":{
        "gmail":{"connected":true,"accounts":[{"id":"ca_1","alias":"work","status":"ACTIVE"},{"id":"ca_2","status":"EXPIRED"}]},
        "slack":{"connected":true,"pending":false,"accounts":[{"id":"ca_3","status":"EXPIRED"}]}},"composioConnect":["notion"]}"""

    @Test fun readsTheCatalogAndWhatIsConnected() = runBlocking {
        ok(catalogJson)
        val catalog = repo.catalog()
        take().let { assertEquals("GET", it.method); assertEquals("/api/connectors/catalog", it.url.encodedPath) }
        assertEquals("managed", catalog.mode)
        assertEquals(5, catalog.cards.size)
        assertNull(catalog.cards[1].logo)
        assertTrue(catalog.cards[3].noAuth)

        ok(connectedJson)
        val connected = repo.connected()
        take().let { assertEquals("/api/connectors/connected", it.url.encodedPath) }
        assertTrue(connected.isConnected("gmail"))
        assertFalse("an expired account is not a connection", connected.isConnected("slack"))
        assertTrue(connected.isConnected("notion"))
        assertFalse(connected.isConnected("github"))
        assertEquals("work", connected.services.getValue("gmail").accounts[0].alias)
    }

    @Test fun listsConnectedFirstOnceEachAndHidesSelfHostOnlyApps() {
        val catalog = DuskJson.decodeFromString(ConnectorCatalog.serializer(), catalogJson)
        val connected = DuskJson.decodeFromString(ConnectedApps.serializer(), connectedJson)
        val list = ConnectorsRepository.list(catalog, connected)
        assertEquals(listOf("gmail"), list.connected.map { it.slug })
        assertEquals(listOf("slack", "weather"), list.rest.map { it.slug })
        assertEquals(listOf("slack", "twitter", "weather"), ConnectorsRepository.list(catalog.copy(mode = "self-hosted"), connected).rest.map { it.slug })
        assertEquals(listOf("weather"), ConnectorsRepository.list(catalog, connected, " forecast ").rest.map { it.slug })
        assertTrue(ConnectorsRepository.list(catalog, null).connected.isEmpty())
    }

    @Test fun saysWhyItCannotConnectYet() {
        val ready = ConnectorCatalog(configured = true, setup = "ready")
        assertNull(ConnectorsRepository.setupNotice(ready, null))
        assertNull(ConnectorsRepository.setupNotice(null, null))
        assertEquals(ConnectorSetupNotice.NeedsSetup, ConnectorsRepository.setupNotice(ConnectorCatalog(setup = "needs-setup"), ConnectedApps()))
        assertEquals(ConnectorSetupNotice.Unavailable, ConnectorsRepository.setupNotice(ConnectorCatalog(setup = "service-unavailable"), ConnectedApps()))
        assertEquals(ConnectorSetupNotice.Unavailable, ConnectorsRepository.setupNotice(ConnectorCatalog(setup = "needs-setup"), ConnectedApps(credentialStore = "unavailable")))
        assertNull(ConnectorsRepository.setupNotice(ConnectorCatalog(setup = "service-unavailable"), ConnectedApps(composioConnect = listOf("notion"))))
    }

    @Test fun authorizesAndRemovesAnAccount() = runBlocking {
        ok("""{"url":"https://connect.example/abc","returnsHere":true}""")
        val started = repo.authorize("gmail", " work ")
        assertEquals("https://connect.example/abc", started.url)
        assertTrue(started.returnsHere)
        take().let {
            assertEquals("POST", it.method)
            assertEquals("/api/connectors/gmail/authorize", it.url.encodedPath)
            assertEquals("work", it.json()["alias"]!!.jsonPrimitive.content)
        }

        ok("""{"url":"https://connect.example/def"}""")
        assertFalse(repo.authorize("slack").returnsHere)
        assertTrue(take().json().isEmpty())

        ok("""{"removed":1}""")
        assertEquals(1, repo.removeAccount("gmail", "ca_1"))
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/connectors/gmail/accounts/ca_1", it.url.encodedPath) }
    }

    @Test fun refusalsAndBadAnswers() = runBlocking {
        ok("""{"error":"Your team doesn't allow this app","code":"managed_policy"}""", code = 403)
        try { repo.authorize("gmail"); fail() } catch (e: DuskException.Forbidden) { assertEquals("managed_policy", e.code) }
        ok("""{"url":"javascript:alert(1)"}""")
        try { repo.authorize("gmail"); fail() } catch (e: DuskException.Protocol) { }
        try { repo.authorize("../x"); fail() } catch (e: DuskException.Protocol) { }
        try { repo.removeAccount("gmail", "a/b"); fail() } catch (e: DuskException.Protocol) { }
        assertEquals(2, server.requestCount)
    }

    @Test fun aSecondAccountSendsItsNameAndARefusalSaysWhy() = runBlocking {
        ok("""{"error":"Add an account alias so the existing connection is not replaced"}""", code = 400)
        val refused = try { repo.authorize("gmail"); null } catch (e: DuskException) { e }!!
        assertTrue(ConnectorsRepository.needsAlias(refused))
        assertFalse(ConnectorsRepository.aliasTaken(refused))
        assertTrue(take().json().isEmpty())

        ok("""{"url":"https://connect.example/two"}""")
        repo.authorize("gmail", "Personal")
        assertEquals("Personal", take().json()["alias"]!!.jsonPrimitive.content)

        ok("""{"error":"Account alias \"Personal\" is already in use for gmail"}""", code = 409)
        val taken = try { repo.authorize("gmail", "Personal"); null } catch (e: DuskException) { e }!!
        assertTrue(ConnectorsRepository.aliasTaken(taken))
        assertFalse(ConnectorsRepository.needsAlias(taken))
        take()

        ok("""{"url":"https://connect.example/three"}""")
        repo.authorize("gmail", "x".repeat(60))
        assertEquals(ConnectorsRepository.ALIAS_MAX, take().json()["alias"]!!.jsonPrimitive.content.length)
    }

    @Test fun signInAgainPicksTheAccountThatStoppedWorking() {
        val work = ConnectorAccount("ca_1", "work", "ACTIVE")
        val dead = ConnectorAccount("ca_2", "home", "EXPIRED")
        val starting = ConnectorAccount("ca_3", null, "INITIATED")
        assertNull(ConnectorsRepository.accountToReconnect(listOf(work, dead)))
        assertEquals(dead, ConnectorsRepository.accountToReconnect(listOf(starting, dead)))
        assertNull(ConnectorsRepository.accountToReconnect(listOf(starting)))
        assertNull(ConnectorsRepository.accountToReconnect(emptyList()))
    }

    @Test fun theNextAccountNameIsFree() {
        assertEquals("Account 2", ConnectorsRepository.nextAccountName(listOf(ConnectorAccount("a", null, "ACTIVE"))))
        assertEquals("Account 3", ConnectorsRepository.nextAccountName(listOf(ConnectorAccount("a", "account 2", "ACTIVE"))))
        assertEquals("Account 3", ConnectorsRepository.nextAccountName(listOf(ConnectorAccount("a", "work", "ACTIVE"), ConnectorAccount("b", "home", "ACTIVE"))))
    }
}
