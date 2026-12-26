package bot.dusk.core.relay

import bot.dusk.core.model.AuthSession
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.EventStream
import bot.dusk.core.net.StreamState
import bot.dusk.core.pairing.MobileLinkPayload
import bot.dusk.core.pairing.PairGrant
import bot.dusk.core.pairing.PairWorkspace
import bot.dusk.core.pairing.Pairing
import bot.dusk.core.place.Connection
import bot.dusk.core.place.Connector
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RelayInfo
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.IOException
import java.net.SocketTimeoutException
import java.util.Collections

class RelayChannelTest {
    private val channel = "abcdefgh23"
    private val token = LinkCrypto.randomToken()
    private val agentPriv = LinkCrypto.randomBytes(32)
    private val agentPub = LinkCrypto.b64url(X25519.publicKey(agentPriv))
    private val secrets = LinkCrypto.createRelaySecrets().copy(token = token)
    private val key = LinkCrypto.deviceChannelKey(secrets.priv, agentPub, channel)
    private val server = MockWebServer()
    private var place: (Relayed) -> Answer = { Answer(404) }
    private val link = FakeLink(channel, key, token) { place(it) }
    private val base get() = server.url("/").toString().trimEnd('/')

    @Before fun up() { server.dispatcher = link; server.start() }
    @After fun down() = server.close()

    private fun json(status: Int, body: String) = Answer(status, mapOf("content-type" to "application/json"), listOf(body.toByteArray()))

    @Test fun apiCallsRideTheTunnelWithTheBearer() = runBlocking {
        place = { json(200, """{"kind":"session","environmentId":"env1","scopes":["admin"]}""") }
        val route = RelayRoute(RelayChannel(base, channel, token, key))
        val session = route.api { "dusk_sess_relay" }.get<AuthSession>("/api/auth/session", background = true)
        route.close()
        assertEquals("env1", session.environmentId)
        val asked = link.received.single()
        assertEquals("GET", asked.method)
        assertEquals("/api/auth/session", asked.path)
        assertEquals("Bearer dusk_sess_relay", asked.headers["authorization"])
        assertEquals("1", asked.headers["x-dusk-background"])
        assertNull(asked.headers["origin"])
        assertTrue(link.framesOf("req").single()["end"].toString() == "true")
    }

    @Test fun bigBodiesGoInChunksAndBinaryAnswersComeBack() = runBlocking {
        val upload = ByteArray(300 * 1024) { (it * 31).toByte() }
        val reply = ByteArray(70_000) { (it % 251).toByte() }
        place = { Answer(201, mapOf("content-type" to "application/octet-stream"), listOf(reply.copyOfRange(0, 40_000), reply.copyOfRange(40_000, reply.size)), binary = true) }
        val channel = RelayChannel(base, this@RelayChannelTest.channel, token, key)
        val answer = channel.request("POST", "/api/files?name=a.bin", mapOf("Content-Type" to "application/octet-stream"), upload)
        assertEquals(201, answer.status)
        assertArrayEquals(reply, answer.body.bytes())
        channel.close()
        assertArrayEquals(upload, link.received.single().body)
        assertEquals(3, link.framesOf("body").size)
        assertEquals("false", link.framesOf("req").single()["end"].toString())
        assertEquals("application/octet-stream", link.received.single().headers["content-type"])
    }

    @Test fun eventStreamGoesLiveOverTheRelay() = runBlocking {
        place = {
            Answer(200, mapOf("content-type" to "text/event-stream"), listOf(
                "data: {\"kind\":\"hello\",\"cursor\":\"s:1\",\"resumed\":false}\n\n".toByteArray(),
                "id: s:2\ndata: {\"kind\":\"sections\",\"sections\":[\"Work\"]}\n\n".toByteArray(),
            ), hold = true)
        }
        val route = RelayRoute(RelayChannel(base, channel, token, key))
        val api = route.api { "dusk_sess_relay" }
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val frames = Collections.synchronizedList(mutableListOf<ServerFrame>())
        val stream = EventStream(api, scope, { frames += it }, http = api.streamHttp)
        stream.start()
        withTimeout(10_000) { stream.state.first { it is StreamState.Live } }
        withTimeout(10_000) { while (frames.size < 2) kotlinx.coroutines.delay(20) }
        stream.stop()
        withTimeout(10_000) { while (link.framesOf("cancel").isEmpty()) kotlinx.coroutines.delay(20) }
        scope.cancel()
        route.close()
        assertEquals("/api/events?screens=off", link.received.single().path)
        assertEquals(listOf("Hello", "Sections"), frames.map { it::class.simpleName })
    }

    @Test fun aChannelTheRelayForgotIsGone() = runBlocking {
        link.toVps = { MockResponse.Builder().code(404).body("{}").build() }
        val route = RelayRoute(RelayChannel(base, channel, token, key))
        val error = runCatching { route.api { "t" }.get<AuthSession>("/api/auth/session") }.exceptionOrNull()
        assertTrue(error is DuskException.Network && error.cause is RelayGoneException)
        assertTrue(route.channel.gone)
        assertTrue(runCatching { route.channel.request("GET", "/api/health") }.exceptionOrNull() is RelayGoneException)
        route.close()
    }

    @Test fun followsAMovedChannelToItsNode() = runBlocking {
        val home = MockWebServer()
        home.dispatcher = link
        home.start()
        val homeUrl = home.url("/").toString().trimEnd('/')
        val front = MockWebServer()
        front.dispatcher = object : mockwebserver3.Dispatcher() {
            override fun dispatch(request: mockwebserver3.RecordedRequest) =
                if (request.url.encodedPath.endsWith("/node")) MockResponse.Builder().code(200).body("""{"url":"$homeUrl","nodes":[]}""").build()
                else MockResponse.Builder().code(409).body("""{"code":"moved","url":"$homeUrl","nodes":[{"url":"$homeUrl"}]}""").build()
        }
        front.start()
        try {
            place = { json(200, """{"ok":true}""") }
            val channel = RelayChannel(front.url("/").toString(), this@RelayChannelTest.channel, token, key)
            val answer = channel.request("GET", "/api/health")
            assertEquals(200, answer.status)
            assertEquals("""{"ok":true}""", answer.body.bytes().toString(Charsets.UTF_8))
            channel.close()
        } finally {
            front.close(); home.close()
        }
    }

    @Test fun aSilentPlaceTimesOutAndCancels() = runBlocking {
        place = { Answer(0, silent = true) }
        link.toApp = { MockResponse.Builder().code(200).addHeader("x-link-beat", "5").body("\n").build() }
        val channel = RelayChannel(base, channel, token, key, timings = RelayTimings(headTimeoutMs = 500))
        val error = runCatching { channel.request("GET", "/api/slow") }.exceptionOrNull()
        assertTrue(error is SocketTimeoutException)
        withTimeout(5_000) { while (link.framesOf("cancel").isEmpty()) kotlinx.coroutines.delay(20) }
        channel.close()
    }

    @Test fun anAgentRestartFailsOlderRequests() = runBlocking {
        val holding = Answer(200, mapOf("content-type" to "text/event-stream"), listOf("data: {}\n\n".toByteArray()), hold = true)
        place = { if (it.path == "/api/events") holding else json(200, "{}") }
        val channel = RelayChannel(base, channel, token, key)
        val stream = channel.request("GET", "/api/events")
        Thread.sleep(1_200)
        link.since = System.currentTimeMillis().toDouble()
        assertEquals(200, channel.request("GET", "/api/health").status)
        val error = runCatching { stream.body.bytes() }.exceptionOrNull()
        assertTrue(error is IOException)
        channel.close()
    }

    @Test fun refusesABadRoute() {
        assertTrue(runCatching { RelayChannel("$base/v1", channel, token, key) }.isFailure)
        assertTrue(runCatching { RelayChannel(base, "NOTACHANNEL", token, key) }.isFailure)
        assertTrue(runCatching { RelayChannel(base, channel, token, ByteArray(16)) }.isFailure)
    }

    @Test fun connectorReachesASavedPlaceOverItsRelay() = runBlocking {
        place = { json(200, """{"kind":"session","environmentId":"env-r","scopes":["client"]}""") }
        val store = MemoryKeyValueStore()
        val places = PlaceStore(store, store)
        val record = PlaceRecord(
            id = "p1", environmentId = "env-r", label = "VPS", transport = "relay",
            relay = RelayInfo(base, channel, agentPub),
            via = listOf(Transport.Relay(base, channel, "grant-token", LinkCrypto.b64url(ByteArray(32)))),
            sessionRef = PlaceStore.tokenKey("p1"), addedAt = 0, lastUsedAt = 0,
        )
        places.save(record, "dusk_sess_r")
        store.put(PlaceStore.relayKey("p1"), DuskJson.encodeToString(RelaySecrets.serializer(), secrets))
        val connection = Connector(places).connect(record, "dusk_sess_r")
        assertTrue(connection is Connection.Ready)
        val ready = connection as Connection.Ready
        assertEquals("env-r", ready.session?.environmentId)
        assertTrue(ready.route is Transport.Relay)
        assertEquals("relay", places.lastRoute("p1"))
        ready.api.close()
    }

    @Test fun connectorTreatsAForgottenChannelAsRefused() = runBlocking {
        link.toVps = { MockResponse.Builder().code(404).body("{}").build() }
        val store = MemoryKeyValueStore()
        val places = PlaceStore(store, store)
        val record = PlaceRecord(
            id = "p2", environmentId = "env-g", label = "VPS", transport = "relay", relay = RelayInfo(base, channel, agentPub),
            via = listOf(Transport.Relay(base, channel)), sessionRef = PlaceStore.tokenKey("p2"), addedAt = 0, lastUsedAt = 0,
        )
        places.save(record, "dusk_sess_g")
        store.put(PlaceStore.relayKey("p2"), DuskJson.encodeToString(RelaySecrets.serializer(), secrets))
        assertEquals(Connection.Refused, Connector(places).connect(record, "dusk_sess_g"))
    }

    @Test fun relayLatePlacesGetTheRelayRoute() {
        val record = PlaceRecord(
            id = "p3", environmentId = "e", label = "Mac", transport = "companion", origin = "http://192.168.1.5:7788",
            relay = RelayInfo(base, channel, agentPub), relayLate = true,
            via = listOf(Transport.Local("http://192.168.1.5:7788")), sessionRef = "token.p3", addedAt = 0, lastUsedAt = 0,
        )
        assertEquals(listOf("http://192.168.1.5:7788", "relay"), record.routes.map { it.routeKey })
        assertFalse(record.copy(relayLate = null).routes.any { it is Transport.Relay })
    }

    @Test fun redeemsOverTheGrantChannelAndSavesTheDeviceChannel() = runBlocking {
        val grantKey = LinkCrypto.randomBytes(32)
        val grantToken = LinkCrypto.randomToken()
        val grantLink = FakeLink("grantch234", grantKey, grantToken) { asked ->
            val body = DuskJson.parseToJsonElement(asked.body.toString(Charsets.UTF_8)).jsonObject
            val relay = body["relay"]!!.jsonObject
            assertEquals(64, (relay["verifier"] as JsonPrimitive).content.length)
            json(200, """{"token":"dusk_sess_new","device":{"id":"d1"},"workspace":{"name":"VPS","environmentId":"env-v","kind":"vps"},"scopes":["admin","client"],"relay":{"base":"$base","channel":"$channel","agentPub":"$agentPub"}}""")
        }
        val grantServer = MockWebServer()
        grantServer.dispatcher = grantLink
        grantServer.start()
        try {
            val store = MemoryKeyValueStore()
            val places = PlaceStore(store, store)
            val grantBase = grantServer.url("/").toString().trimEnd('/')
            val payload = MobileLinkPayload(
                v = 2, workspace = PairWorkspace("VPS", "env-v", "vps"),
                grant = PairGrant("g1", "omb_pair_secret", System.currentTimeMillis() + 600_000, System.currentTimeMillis()),
                via = listOf(Transport.Relay(grantBase, "grantch234", grantToken, LinkCrypto.b64url(grantKey))),
            )
            val record = Pairing(places, store, "Pixel", "0.1.0").redeem(payload)
            assertEquals("relay", record.transport)
            assertEquals(RelayInfo(base, channel, agentPub), record.relay)
            assertEquals("env-v", record.environmentId)
            assertEquals("dusk_sess_new", places.token(record.id))
            val saved = places.relaySecrets(record.id)!!
            val sent = DuskJson.parseToJsonElement(grantLink.received.single().body.toString(Charsets.UTF_8)).jsonObject["relay"]!!.jsonObject
            assertEquals(saved.pub, (sent["pub"] as JsonPrimitive).content)
            assertEquals(LinkCrypto.sha256hex(saved.token), (sent["verifier"] as JsonPrimitive).content)
            assertEquals("application/json", grantLink.received.single().headers["content-type"]?.substringBefore(';'))

            place = { json(200, """{"kind":"session","environmentId":"env-v","scopes":["admin"]}""") }
            val device = FakeLink(channel, LinkCrypto.deviceChannelKey(saved.priv, agentPub, channel), saved.token) { place(it) }
            server.dispatcher = device
            val connection = Connector(places).connect(record, "dusk_sess_new")
            assertTrue(connection is Connection.Ready)
            (connection as Connection.Ready).api.close()
        } finally {
            grantServer.close()
        }
    }
}
