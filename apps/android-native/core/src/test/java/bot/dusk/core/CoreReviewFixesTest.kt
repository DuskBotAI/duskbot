package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.OutboxEntry
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.EventStream
import bot.dusk.core.net.HttpClients
import bot.dusk.core.net.StreamState
import bot.dusk.core.place.Connector
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RelayInfo
import bot.dusk.core.place.Transport
import bot.dusk.core.relay.RelayChannel
import bot.dusk.core.relay.RelayGoneException
import bot.dusk.core.relay.RelayRoute
import bot.dusk.core.storage.KeyValueStore
import bot.dusk.core.storage.KeystoreSecretStore
import bot.dusk.core.storage.MemoryKeyValueStore
import bot.dusk.core.storage.SecretStore
import bot.dusk.core.storage.SecretUnavailableException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.jsonArray
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.io.IOException
import java.nio.file.Files
import java.security.KeyStoreException
import java.security.ProviderException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import javax.crypto.AEADBadTagException

/** Fixes from the 2026-12-08 core review (android-core.md #3, #6-#10 and its notes). */
class CoreReviewFixesTest {
    private val server = MockWebServer()
    private val store = MemoryKeyValueStore()
    private val paths = CopyOnWriteArrayList<String>()

    @Before fun up() = server.start()
    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun here() = server.url("/").toString().trimEnd('/')

    private fun record(id: String, url: String = here(), via: List<Transport> = listOf(Transport.Local(url)), relay: RelayInfo? = null) = PlaceRecord(
        id = id, environmentId = "env-$id", label = id, transport = "companion", origin = url, relay = relay, via = via,
        sessionRef = PlaceStore.tokenKey(id), addedAt = 1, lastUsedAt = 1,
    )

    /** A place: session check per [session], snapshot ok, an open live stream per [events]. */
    private fun place(session: (Int) -> MockResponse = { json(200, """{"kind":"session","scopes":[]}""") }, events: (Int) -> MockResponse = { openStream() }) {
        val sessions = AtomicInteger()
        val streams = AtomicInteger()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.url.encodedPath
                paths += path
                return when (path) {
                    "/api/auth/session" -> session(sessions.incrementAndGet())
                    "/api/bots" -> json(200, """{"bots":[],"cursor":"s:1"}""")
                    "/api/events" -> events(streams.incrementAndGet())
                    else -> json(404, """{"error":"not here"}""")
                }
            }
        }
    }

    private fun openStream() = MockResponse.Builder().code(200).addHeader("Content-Type", "text/event-stream")
        .body("data: {\"kind\":\"hello\",\"cursor\":\"s:1\",\"resumed\":true}\n\n" + ":\n".repeat(2000))
        .throttleBody(64, 100, TimeUnit.MILLISECONDS)
        .build()

    private suspend fun waitFor(what: String, ms: Long = 5_000, check: () -> Boolean) {
        withTimeoutOrNull(ms) { while (!check()) delay(20) } ?: fail("timed out waiting for $what")
    }

    // #3: a background-only wake (push, widget, tile) loads the snapshot; the stream runs only in front

    @Test fun backgroundWakeLoadsTheSnapshotButNeverOpensTheStream() = runBlocking {
        place()
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.places.save(record("p1"), "tok")
        dusk.connect("p1")
        val session = (dusk.state.value as PlaceState.Ready).session
        waitFor("snapshot") { "/api/bots" in paths }
        delay(300)
        assertFalse("no stream in the background", "/api/events" in paths)
        assertEquals(StreamState.Idle, session.streamState.value)

        dusk.setForeground(true)
        withTimeout(5_000) { session.streamState.first { it is StreamState.Live } }
        assertTrue("/api/events" in paths)

        dusk.setForeground(false)
        assertEquals(StreamState.Idle, session.streamState.value)
    }

    @Test fun connectingInFrontGoesLiveAtOnce() = runBlocking {
        place()
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.setForeground(true)
        dusk.places.save(record("p1"), "tok")
        dusk.connect("p1")
        val session = (dusk.state.value as PlaceState.Ready).session
        withTimeout(5_000) { session.streamState.first { it is StreamState.Live } }
        // the first dial resumes from the snapshot's cursor
        assertEquals("s:1", server.takeRequestWhere { it.url.encodedPath == "/api/events" }.headers["Last-Event-ID"])
    }

    private fun MockWebServer.takeRequestWhere(match: (RecordedRequest) -> Boolean): RecordedRequest {
        while (true) {
            val r = takeRequest(5, TimeUnit.SECONDS) ?: error("no such request")
            if (match(r)) return r
        }
    }

    // #6: 401 or the relay channel gone mid-session re-runs the connect walk, then settles on Refused

    @Test fun streamRefusedMidSessionRewalksAndSettlesOnRefused() = runBlocking {
        place(session = { n -> if (n == 1) json(200, """{"kind":"session"}""") else json(401, """{"error":"unauthorized"}""") }, events = { json(401, """{"error":"unauthorized"}""") })
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.setForeground(true)
        dusk.places.save(record("p1"), "tok")
        dusk.connect("p1")
        withTimeout(5_000) { dusk.state.first { it is PlaceState.Refused } }
        assertEquals(2, paths.count { it == "/api/auth/session" })
        assertEquals(1, paths.count { it == "/api/events" })
    }

    @Test fun aPlaceThatPassesTheSessionCheckButRefusesTheStreamDoesNotLoop() = runBlocking {
        place(events = { json(401, """{"error":"unauthorized"}""") })
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.setForeground(true)
        dusk.places.save(record("p1"), "tok")
        dusk.connect("p1")
        withTimeout(5_000) { dusk.state.first { it is PlaceState.Refused } }
        delay(300)
        assertEquals(2, paths.count { it == "/api/auth/session" })
        assertEquals(2, paths.count { it == "/api/events" })
    }

    @Test fun relayChannelGoneEndsTheStreamAsRefused() = runBlocking {
        val gone = OkHttpClient.Builder().addInterceptor { throw RelayGoneException() }.build()
        val api = ApiClient("http://127.0.0.1:9/".toHttpUrl(), { "t" }, gone, streamHttp = gone)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val stream = EventStream(api, scope, {}, http = gone)
        stream.start()
        withTimeout(5_000) { stream.state.first { it == StreamState.Refused } }
        scope.cancel()
    }

    // #7: a Keystore hiccup is a passing failure, not a missing session

    @Test fun keystoreHiccupsThrowAndOnlyAnUnopenableValueReadsAsGone() {
        for (hiccup in listOf(ProviderException("keystore busy"), KeyStoreException("keystore down"))) {
            try {
                KeystoreSecretStore.opening("token.p1") { throw hiccup }
                fail("expected SecretUnavailableException for ${hiccup.javaClass.simpleName}")
            } catch (e: SecretUnavailableException) {
                assertTrue(e.cause === hiccup)
            }
        }
        assertNull(KeystoreSecretStore.opening("token.p1") { throw AEADBadTagException() })
        assertNull(KeystoreSecretStore.opening("token.p1") { throw IllegalArgumentException("bad base64") })
        assertEquals("ok", KeystoreSecretStore.opening("token.p1") { "ok" })
    }

    @Test fun anUnreadableTokenIsUnreachableNotRefused() = runBlocking {
        val secrets = HiccupSecrets()
        val dusk = Dusk(store, secrets, "1.0", "Pixel", aiAllowed = { true })
        dusk.places.save(record("p1"), "tok")
        secrets.down = true
        dusk.connect("p1")
        val state = dusk.state.value
        assertTrue("was $state", state is PlaceState.Unreachable)
        assertTrue((state as PlaceState.Unreachable).errors.single() is DuskException.Network)
        assertEquals(0, server.requestCount)
        // the token is still there once the Keystore answers
        secrets.down = false
        place()
        dusk.connect("p1")
        assertTrue(dusk.state.value is PlaceState.Ready)
    }

    @Test fun removingAPlaceStillForgetsItWhenTheKeystoreHiccups() = runBlocking {
        val secrets = HiccupSecrets()
        val dusk = Dusk(store, secrets, "1.0", "Pixel", aiAllowed = { true })
        dusk.places.save(record("p1"), "tok")
        secrets.down = true
        dusk.removePlace("p1")
        assertTrue(dusk.places.places.value.isEmpty())
    }

    private class HiccupSecrets : SecretStore {
        val map = MemoryKeyValueStore()
        @Volatile var down = false
        override suspend fun get(key: String): String? { if (down) throw SecretUnavailableException(ProviderException("busy")); return map.get(key) }
        override suspend fun put(key: String, value: String?) = map.put(key, value)
    }

    // #8: one bad record is skipped, not all; nothing is written over a list that was not read

    @Test fun oneBadRecordIsSkippedAndKeptNotWiped() = runBlocking {
        val good = DuskJson.encodeToJsonElement(PlaceRecord.serializer(), record("a"))
        val good2 = DuskJson.encodeToJsonElement(PlaceRecord.serializer(), record("b"))
        store.put(PlaceStore.CONNECTIONS, "[$good,{\"id\":3,\"label\":[]},$good2]")
        val places = PlaceStore(store, store)
        places.load()
        assertEquals(listOf("a", "b"), places.places.value.map { it.id })
        places.touch("a", now = 99)
        val saved = DuskJson.parseToJsonElement(store.get(PlaceStore.CONNECTIONS)!!).jsonArray
        assertEquals(3, saved.size)
        assertTrue("the unreadable record is written back as it was", saved.any { it.toString() == """{"id":3,"label":[]}""" })
        assertEquals(listOf("a", "b"), PlaceStore(store, store).also { it.load() }.places.value.map { it.id })
    }

    @Test fun aListThatIsNotJsonIsSetAsideBeforeAnythingIsWrittenOverIt() = runBlocking {
        store.put(PlaceStore.CONNECTIONS, "{not json")
        val places = PlaceStore(store, store)
        places.load()
        assertTrue(places.places.value.isEmpty())
        places.save(record("new"), "tok")
        assertEquals("{not json", store.get(PlaceStore.UNREADABLE))
        assertEquals(listOf("new"), PlaceStore(store, store).also { it.load() }.places.value.map { it.id })
    }

    @Test fun aFailedLoadIsNeverWrittenBack() = runBlocking {
        val old = DuskJson.encodeToString(ListSerializer(PlaceRecord.serializer()), listOf(record("old")))
        store.put(PlaceStore.CONNECTIONS, old)
        val flaky = FlakyPrefs(store)
        val places = PlaceStore(flaky, store)
        flaky.down = true
        assertTrue(runCatching { places.load() }.isFailure)
        assertTrue(runCatching { places.save(record("new"), "tok") }.isFailure)
        assertTrue(runCatching { places.touch("old") }.isFailure)
        assertEquals(old, store.get(PlaceStore.CONNECTIONS))
        // once the store reads again, a write sees the saved places first
        flaky.down = false
        places.save(record("new"), "tok")
        assertEquals(listOf("old", "new"), PlaceStore(store, store).also { it.load() }.places.value.map { it.id })
    }

    private class FlakyPrefs(val inner: KeyValueStore) : KeyValueStore {
        @Volatile var down = false
        override suspend fun get(key: String): String? { if (down) throw IOException("datastore unreadable"); return inner.get(key) }
        override suspend fun put(key: String, value: String?) { if (down) throw IOException("datastore unwritable"); inner.put(key, value) }
        override suspend fun keys(prefix: String): Set<String> = inner.keys(prefix)
    }

    // #10: a grant channel's token and key never sit in plain prefs

    @Test fun grantRelayTokenAndKeyAreNotSavedInPlainPrefs() = runBlocking {
        val grant = Transport.Relay("https://link.dusk.bot", "abcdefghij", token = "grant-token-secret", key = "grant-key-secret")
        val places = PlaceStore(store, store)
        places.save(record("p1", via = listOf(Transport.Https("https://p.example"), grant)), "tok")
        val raw = store.get(PlaceStore.CONNECTIONS)!!
        assertFalse(raw.contains("grant-token-secret"))
        assertFalse(raw.contains("grant-key-secret"))
        assertTrue(raw.contains("abcdefghij"))
        assertEquals(Transport.Relay("https://link.dusk.bot", "abcdefghij"), places.places.value.single().via.last())
        places.setRoutes("p1", listOf(grant))
        assertFalse(store.get(PlaceStore.CONNECTIONS)!!.contains("grant-token-secret"))
    }

    @Test fun grantSecretsSavedByAnOlderBuildAreScrubbedOnLoad() = runBlocking {
        val grant = Transport.Relay("https://link.dusk.bot", "abcdefghij", token = "grant-token-secret", key = "grant-key-secret")
        store.put(PlaceStore.CONNECTIONS, DuskJson.encodeToString(ListSerializer(PlaceRecord.serializer()), listOf(record("p1", via = listOf(grant)))))
        val places = PlaceStore(store, store)
        places.load()
        assertFalse(store.get(PlaceStore.CONNECTIONS)!!.contains("grant-token-secret"))
        assertEquals(Transport.Relay("https://link.dusk.bot", "abcdefghij"), places.places.value.single().via.single())
    }

    // notes: outbox prune, the stream's own dispatcher, a removed place's attachments, relay channels of a cancelled race

    @Test fun outboxEntriesPastAWeekLeaveTheOutbox() = runBlocking {
        val now = 30L * 24 * 60 * 60_000
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        val repo = ChatRepository(ApiClient(server.url("/"), { "t" }), scope, store, "place1", clock = { now })
        val ancient = OutboxEntry("s-old", "bot1", "th", "hi", at = now - ChatRepository.OUTBOX_KEEP_MS - 1)
        val stale = OutboxEntry("s-stale", "bot1", "th", "hey", at = now - ChatRepository.OUTBOX_MAX_AGE_MS - 1)
        store.put(ChatRepository.outboxKey("place1"), DuskJson.encodeToString(ListSerializer(OutboxEntry.serializer()), listOf(ancient, stale)))
        repo.flushOutbox()
        val left = DuskJson.decodeFromString(ListSerializer(OutboxEntry.serializer()), store.get(ChatRepository.outboxKey("place1"))!!)
        assertEquals(listOf("s-stale"), left.map { it.sendId })
        assertEquals(setOf("s-stale"), repo.thread("th").value.sends.keys)
        assertEquals(0, server.requestCount)
        scope.cancel()
    }

    @Test fun liveStreamsCannotStarveOtherCallsToThePlace() {
        assertNotSame(HttpClients.base.dispatcher, HttpClients.stream.dispatcher)
        val release = CountDownLatch(1)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                if (request.url.encodedPath == "/api/events") release.await(10, TimeUnit.SECONDS)
                return json(200, "{}")
            }
        }
        val streams = (1..6).map { HttpClients.stream.newCall(Request.Builder().url(server.url("/api/events")).build()) }
        try {
            streams.forEach { it.enqueue(object : okhttp3.Callback {
                override fun onFailure(call: okhttp3.Call, e: IOException) = Unit
                override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) = response.close()
            }) }
            Thread.sleep(300)
            val started = System.nanoTime()
            val answer = runBlocking { ApiClient(server.url("/"), { "t" }).send("GET", "/api/health") }
            assertEquals(200, answer.status)
            assertTrue((System.nanoTime() - started) / 1_000_000 < 3_000)
        } finally {
            release.countDown()
            streams.forEach { it.cancel() }
        }
    }

    @Test fun removingAPlaceDeletesItsOpenedAttachmentsOnly() = runBlocking {
        val cache = Files.createTempDirectory("dusk-cache").toFile()
        try {
            val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true }, cacheDir = cache)
            dusk.places.save(record("p1", url = "http://127.0.0.1:9"), "tok")
            val mine = Dusk.attachmentsDir(cache, "p1").resolve("m1/report.pdf").apply { parentFile!!.mkdirs(); writeText("x") }
            val other = Dusk.attachmentsDir(cache, "p2").resolve("m2/photo.png").apply { parentFile!!.mkdirs(); writeText("y") }
            dusk.removePlace("p1")
            assertFalse(mine.exists())
            assertFalse(Dusk.attachmentsDir(cache, "p1").exists())
            assertTrue(other.exists())
        } finally {
            cache.deleteRecursively()
        }
    }

    @Test fun aCancelledConnectClosesTheRelayChannelsItOpened() = runBlocking {
        val relay = MockWebServer()
        relay.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest) = MockResponse.Builder().code(200).body("{}").headersDelay(10, TimeUnit.SECONDS).build()
        }
        relay.start()
        val opened = CopyOnWriteArrayList<RelayChannel>()
        try {
            val base = relay.url("/").toString().trimEnd('/')
            val place = record("p1", via = listOf(Transport.Relay(base, "abcdefghij")), relay = RelayInfo(base, "abcdefghij", "pub"))
            val connector = Connector(PlaceStore(store, store), relays = {
                RelayRoute(RelayChannel(base, "abcdefghij", "tok", ByteArray(32))).also { opened += it.channel }
            })
            assertNull(withTimeoutOrNull(1_000) { connector.connect(place, "tok") })
            assertEquals(1, opened.size)
            val after = runCatching { opened.single().request("GET", "/api/health") }.exceptionOrNull()
            assertEquals("relay closed", after?.message)
        } finally {
            opened.forEach { it.close() }
            relay.close()
        }
    }
}
