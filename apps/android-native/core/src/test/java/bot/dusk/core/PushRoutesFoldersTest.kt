package bot.dusk.core

import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RelayInfo
import bot.dusk.core.place.RouteLearner
import bot.dusk.core.place.Transport
import bot.dusk.core.push.PushPayload
import bot.dusk.core.push.PushPreviewKey
import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.X25519
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.Base64

class PushRoutesFoldersTest {
    @get:Rule val tmp = TemporaryFolder()
    private val server = MockWebServer()
    private val vectors = DuskJson.parseToJsonElement(javaClass.getResource("/relay/vectors.json")!!.readText()).jsonObject

    @Before fun up() = server.start()
    @After fun down() = server.close()

    private fun dataOf(message: JsonObject) = (message["data"] as JsonObject).mapValues { (it.value as JsonPrimitive).content }

    @Test fun parsesTheServersFcmData() {
        val fcm = vectors["fcm"]!!.jsonObject
        val push = PushPayload.parse(dataOf(fcm["message"]!!.jsonObject))!!
        assertEquals("approval", push.kind)
        assertEquals("t1", push.threadId)
        assertEquals("Nova", push.botName)
        assertEquals("req1", push.requestId)
        assertEquals("env1", push.environmentId)
        assertEquals(3, push.badge)
        assertEquals("duskbot://open?env=env1&bot=b1&thread=t1&message=m1", push.openLink())
        assertTrue(PushPayload.parse(dataOf(fcm["read"]!!.jsonObject))!!.isRead)
        assertNull(PushPayload.parse(mapOf("threadId" to "t1")))
        assertNull(PushPayload.parse(mapOf("dusk" to "1", "threadId" to "bad id/../")))
    }

    @Test fun opensAPreviewTheServerSealedInTheCapacitorKeyFile() {
        val preview = vectors["pushPreview"]!!.jsonObject
        val priv = LinkCrypto.unb64(preview["phonePriv"]!!.jsonPrimitive.content)
        val file = File(tmp.root, PushPreviewKey.FILE_NAME)
        file.writeText(Base64.getEncoder().encodeToString(X25519.publicKey(priv) + X25519.pkcs8(priv)))
        val key = PushPreviewKey(file)
        assertEquals(preview["phonePub"]!!.jsonPrimitive.content, key.publicKey())
        assertEquals(preview["text"]!!.jsonPrimitive.content, key.open(preview["sealed"]!!.jsonPrimitive.content))
        assertNull(key.open("not-sealed"))
        assertNull(key.open(null))
    }

    @Test fun makesAPreviewKeyOnceAndKeepsIt() {
        val file = File(tmp.root, "nested/${PushPreviewKey.FILE_NAME}")
        val first = PushPreviewKey(file).publicKey()
        assertNotNull(first)
        assertEquals(first, PushPreviewKey(file).publicKey())
        assertEquals(32, LinkCrypto.unb64(first!!).size)
    }

    private fun place(via: List<Transport>, relay: RelayInfo? = null) = PlaceRecord(
        id = "p1", environmentId = "e1", label = "Mac", transport = "companion", origin = "http://192.168.1.5:7788",
        relay = relay, via = via, sessionRef = "token.p1", addedAt = 0, lastUsedAt = 0,
    )

    @Test fun mergesNewAddressesAndKeepsTheWorkingOne() {
        val wifi = Transport.Local("http://192.168.1.5:7788", "lan", 30)
        val record = place(listOf(wifi))
        val merged = RouteLearner.merged(record, listOf(Transport.Https("https://mac.example.com")), listOf(Transport.Local("http://192.168.1.9:7788", "lan", 30)), wifi)!!
        assertEquals(listOf("http://192.168.1.5:7788", "https://mac.example.com", "http://192.168.1.9:7788"), merged.map { it.routeKey })
        assertNull(RouteLearner.merged(record, emptyList(), null, wifi))
    }

    @Test fun opensARelayChannelForAPhonePairedOnWifi() = runBlocking {
        val agentPub = LinkCrypto.b64url(X25519.publicKey(LinkCrypto.randomBytes(32)))
        server.enqueue(MockResponse.Builder().code(200).body("""{"https":[],"companion":null,"relay":null}""").build())
        server.enqueue(MockResponse.Builder().code(200).body("""{"base":"https://link.dusk.bot","channel":"qrstuvwxyz","agentPub":"$agentPub"}""").build())
        val store = MemoryKeyValueStore()
        val places = PlaceStore(store, store)
        val wifi = Transport.Local(server.url("/").toString().trimEnd('/'))
        val record = place(listOf(wifi))
        places.save(record, "dusk_sess_w")
        RouteLearner(places).learn(record, ApiClient(server.url("/"), { "dusk_sess_w" }), wifi)
        assertEquals("/api/mobile/routes", server.takeRequest().url.encodedPath)
        val ask = server.takeRequest()
        assertEquals("/api/mobile/relay", ask.url.encodedPath)
        val body = DuskJson.parseToJsonElement(ask.body!!.utf8()).jsonObject
        val keys = places.relaySecrets("p1")!!
        assertEquals(keys.pub, body["pub"]!!.jsonPrimitive.content)
        assertEquals(LinkCrypto.sha256hex(keys.token), body["verifier"]!!.jsonPrimitive.content)
        val saved = places.places.value.single()
        assertEquals(RelayInfo("https://link.dusk.bot", "qrstuvwxyz", agentPub), saved.relay)
        assertEquals(true, saved.relayLate)
        assertEquals(listOf(wifi.routeKey, "relay"), saved.routes.map { it.routeKey })
    }

    @Test fun folderOrderFollowsTheDesktopLive() = runBlocking {
        val order = { names: String -> """{"prefs":{"${HomeRepository.FOLDER_ORDER_PREF}":{"value":${DuskJson.encodeToString(JsonPrimitive.serializer(), JsonPrimitive(names))},"at":5}}}""" }
        server.enqueue(MockResponse.Builder().code(200).body(order("""["builtin:pinned","section:Work","section:Home"]""")).build())
        server.enqueue(MockResponse.Builder().code(200).body(order("""["builtin:pinned","section:Home","section:Work"]""")).build())
        val home = HomeRepository(ApiClient(server.url("/"), { "t" }))
        home.refreshFolderOrder()
        assertEquals(listOf("Work", "Home"), home.state.value.folderOrder)
        home.refreshFolderOrder()
        assertEquals(listOf("Home", "Work"), home.state.value.folderOrder)
        assertEquals("/api/settings-sync/ui", server.takeRequest().url.encodedPath)
    }
}
