package bot.dusk.core.relay

import bot.dusk.core.model.BotsSnapshot
import bot.dusk.core.model.SendAnswer
import bot.dusk.core.model.SendBody
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.EventStream
import bot.dusk.core.net.StreamState
import bot.dusk.core.pairing.CodeLookup
import bot.dusk.core.pairing.Pairing
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.Connection
import bot.dusk.core.place.Connector
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.util.Collections
import java.util.UUID

/**
 * Pairs and chats over a real link service and link agent in front of an isolated harness fixture, nothing but the
 * relay between them. Needs `node apps/android-native/core/vectors/relay-fixture.mjs <file>` running and
 * `DUSK_RELAY_FIXTURE=<file>`; skipped without it.
 */
class RelayLiveTest {
    @Test fun pairsAndChatsOverTheRelay() = runBlocking {
        val path = System.getenv("DUSK_RELAY_FIXTURE").orEmpty()
        assumeTrue("DUSK_RELAY_FIXTURE not set", path.isNotEmpty())
        val info = DuskJson.parseToJsonElement(File(path).readText()).jsonObject
        val link = info["link"]!!.jsonPrimitive.content
        val linkBase = info["linkBase"]!!.jsonPrimitive.content
        val botId = info["botId"]!!.jsonPrimitive.content

        val scanned = PairingInput.parse(link) as PairingInput.V2
        assertEquals(listOf("relay"), scanned.payload.via.map { it.routeKey })
        val code = info["code"]!!.jsonPrimitive.content
        val typed = CodeLookup(linkBase).lookup(code)
        assertEquals(scanned.payload.grant.id, typed.grant.id)

        val store = MemoryKeyValueStore()
        val places = PlaceStore(store, store)
        val record = Pairing(places, store, "Relay Android", "0.1.0", lookup = CodeLookup(linkBase)).pair(PairingInput.TypedCode(code))
        assertEquals("relay", record.transport)
        assertTrue(record.relay?.agentPub != null)
        val token = places.token(record.id)!!
        assertTrue(token.startsWith("dusk_sess_"))

        val connection = Connector(places).connect(record, token)
        assertTrue("connected over the relay: $connection", connection is Connection.Ready)
        val ready = connection as Connection.Ready
        assertTrue(ready.route is Transport.Relay)
        assertEquals(record.environmentId, ready.session?.environmentId)
        val api = ready.api

        val bots = api.get<BotsSnapshot>("/api/bots", mapOf("messages" to "0"))
        val bot = bots.bots.first { it.id == botId }

        val frames = Collections.synchronizedList(mutableListOf<ServerFrame>())
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val stream = EventStream(api, scope, { frames += it }, http = api.streamHttp)
        stream.start(bots.cursor)
        withTimeout(20_000) { stream.state.first { it is StreamState.Live } }

        val sendId = UUID.randomUUID().toString()
        val sent = api.json<SendBody, SendAnswer>("POST", "/api/bots/$botId/messages", SendBody("hi over the relay", bot.threadId, sendId))
        assertTrue(sent.ok)
        withTimeout(60_000) {
            while (true) {
                val reply = synchronized(frames) { frames.filterIsInstance<ServerFrame.Message>().firstOrNull { it.message.role == "bot" && it.message.text?.contains("Hello from the fixture") == true } }
                if (reply != null) break
                delay(100)
            }
        }
        val deltas = synchronized(frames) { frames.filterIsInstance<ServerFrame.Runtime>().count { it.event.type == "content.delta" } }
        assertTrue("streamed deltas: $deltas", deltas > 0)

        val note = ByteArray(200_000) { ('a'.code + it % 26).toByte() }
        val upload = api.send("POST", "/api/files", mapOf("name" to "note.txt", "uploadId" to UUID.randomUUID().toString()), note.toRequestBody("text/plain".toMediaType()))
        assertEquals(201, upload.status)

        stream.stop()
        scope.cancel()
        api.close()
        println("relay live: paired ${record.id} env ${record.environmentId}, ${frames.size} frames, $deltas deltas, upload ${upload.text}")
    }
}
