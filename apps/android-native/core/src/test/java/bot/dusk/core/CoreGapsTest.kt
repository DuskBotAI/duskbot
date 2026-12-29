package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.data.PushRepository
import bot.dusk.core.data.SearchRepository
import bot.dusk.core.migration.CapacitorMigration
import bot.dusk.core.model.InstanceCapabilities
import bot.dusk.core.model.InstancesAnswer
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.RelayInfo
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.concurrent.TimeUnit

class CoreGapsTest {
    private val server = MockWebServer()
    private val store = MemoryKeyValueStore()

    @Before fun up() = server.start()
    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun api() = ApiClient(server.url("/"), { "dusk_sess_test" })

    @Test fun effortByModelReadsFalseNullOrAMap() {
        fun caps(effort: String) = DuskJson.decodeFromString(
            InstancesAnswer.serializer(),
            """{"instances":[{"instanceId":"claude","snapshot":{"state":"available"},"models":{"default":"opus","options":[{"id":"opus","effortLevels":["low","high"]}]},"capabilities":{"effortLevels":["low","high"],"effortByModel":$effort,"queueing":true}}]}""",
        ).instances.single().capabilities!!
        assertNull(caps("false").effortByModel)
        assertNull(caps("true").effortByModel)
        assertNull(caps("null").effortByModel)
        assertEquals(listOf("low", "high"), caps("false").effortLevels)
        assertEquals(mapOf("opus" to listOf("low", "high"), "haiku" to emptyList()), caps("""{"opus":["low","high"],"haiku":[],"odd":3}""").effortByModel)
        val round = DuskJson.encodeToString(InstanceCapabilities.serializer(), InstanceCapabilities(effortByModel = mapOf("m" to listOf("x"))))
        assertEquals(mapOf("m" to listOf("x")), DuskJson.decodeFromString(InstanceCapabilities.serializer(), round).effortByModel)
    }

    @Test fun messagesSpokenOnACallDecode() {
        val m = DuskJson.decodeFromString(WireMessage.serializer(), """{"id":"u1","role":"user","text":"hi","at":1,"via":"call","callId":"vc-abcdef123"}""")
        assertEquals("call", m.via)
        assertEquals("vc-abcdef123", m.callId)
    }

    @Test fun newThreadAppliesTheBotAndSaysWhetherItWasKept() = runBlocking {
        val home = HomeRepository(api())
        server.enqueue(json(201, """{"bot":{"id":"b1","threadId":"t2","name":"Nova","tasks":[{"threadId":"t2","title":"","createdAt":5}],"messages":[]},"task":{"threadId":"t2","createdAt":5}}"""))
        server.enqueue(json(200, """{"bot":{"id":"b1","threadId":"t2","name":"Nova"},"task":{"threadId":"t2"},"kept":true}"""))
        val made = home.newThread("b1")
        assertEquals("t2", made.task.threadId)
        assertFalse(made.kept)
        val req = server.takeRequest()
        assertEquals("POST", req.method)
        assertEquals("/api/bots/b1/tasks", req.url.encodedPath)
        assertEquals("{}", req.body!!.utf8())
        val bot = home.state.value.bots.single()
        assertEquals("t2", bot.threadId)
        assertNull(bot.messages)
        assertTrue(home.newThread("b1").kept)
    }

    @Test fun markSeenClearsTheShownThreadAtOnceAndKeepsOtherUnreadThreads() = runBlocking {
        val home = HomeRepository(api())
        home.apply(ServerFrame.parse("""{"kind":"bot","bot":{"id":"b1","threadId":"t1","name":"Basil","unread":true,"tasks":[{"threadId":"t1","unread":true},{"threadId":"t2","unread":true}]}}""")!!)
        home.apply(ServerFrame.parse("""{"kind":"group","group":{"id":"g1","threadId":"r1","name":"Team","unread":true}}""")!!)
        assertTrue(home.unread("b1", "t1").first())
        // the answer carries no bot: what the list shows comes from the local clear alone
        server.enqueue(json(200, "{}"))
        home.markSeen("b1", "t1")
        assertFalse(home.unread("b1", "t1").first())
        assertTrue(home.unread("b1", "t2").first())
        assertTrue(home.state.value.bots.single().unread)
        assertEquals("/api/bots/b1/read", server.takeRequest().url.encodedPath)
        server.enqueue(json(200, "{}"))
        home.markSeen("b1", "t2")
        assertFalse(home.state.value.bots.single().unread)
        server.takeRequest()
        server.enqueue(json(200, """{"ok":true}"""))
        home.markSeen("g1", "r1")
        assertFalse(home.state.value.groups.single().unread)
        assertEquals("/api/groups/g1/read", server.takeRequest().url.encodedPath)
    }

    @Test fun searchSendsTheQueryAndReadsHits() = runBlocking {
        val search = SearchRepository(api())
        assertEquals(emptyList<Any>(), search.search("   "))
        assertEquals(0, server.requestCount)
        server.enqueue(json(200, """{"hits":[{"threadId":"t1","messageId":"m1","at":1733500000000,"role":"user","kind":"text","snippet":"the budget plan","matchStart":4,"matchLength":6,"botId":"b1","name":"Nova","task":"Budget","onActivePath":false,"extra":1},{"threadId":"t9","messageId":"m9","at":2,"role":"bot","kind":"text","snippet":"x","matchStart":0,"matchLength":1,"groupId":"g1","name":"Room","from":"Quill","onActivePath":true}]}"""))
        val hits = search.search(" budget ", limit = 500, threadId = "t1")
        val req = server.takeRequest()
        assertEquals("/api/search", req.url.encodedPath)
        assertEquals("budget", req.url.queryParameter("q"))
        assertEquals("100", req.url.queryParameter("limit"))
        assertEquals("t1", req.url.queryParameter("threadId"))
        assertEquals(2, hits.size)
        assertEquals("Budget", hits[0].task)
        assertEquals(1733500000000, hits[0].at)
        assertFalse(hits[0].onActivePath)
        assertEquals("g1", hits[1].groupId)
        assertEquals("Quill", hits[1].from)
        server.enqueue(json(200, """{"hits":[]}"""))
        search.search("x")
        val plain = server.takeRequest()
        assertEquals("40", plain.url.queryParameter("limit"))
        assertNull(plain.url.queryParameter("threadId"))
    }

    private fun record(id: String, origin: String, via: List<Transport> = emptyList(), relay: RelayInfo? = null, deviceId: String? = "dev-1", lastUsedAt: Long = 1) =
        PlaceRecord(
            id = id, environmentId = "env-$id", label = id, transport = "companion", origin = origin, via = via, relay = relay,
            sessionRef = PlaceStore.tokenKey(id), deviceId = deviceId, addedAt = 1, lastUsedAt = lastUsedAt,
        )

    private suspend fun assertForgotten(id: String, dusk: Dusk) {
        assertTrue(dusk.places.places.value.none { it.id == id })
        for (key in listOf(
            PlaceStore.tokenKey(id), PlaceStore.relayKey(id), PlaceStore.lastRouteKey(id),
            ChatRepository.outboxKey(id), PushRepository.lastKey(id), CapacitorMigration.enrolledKey(id),
        )) assertNull(key, store.get(key))
    }

    private suspend fun seedPrefs(id: String) {
        store.put(ChatRepository.outboxKey(id), "[]")
        store.put(PushRepository.lastKey(id), "{}")
        store.put(CapacitorMigration.enrolledKey(id), "1")
        store.put(PlaceStore.lastRouteKey(id), "x")
    }

    @Test fun removePlaceRevokesTheDeviceOverTheNextRouteAndDropsTheRelayChannel() = runBlocking {
        val dead = MockWebServer().apply { start() }
        val deadUrl = dead.url("/").toString().trimEnd('/')
        dead.close()
        val live = server.url("/").toString().trimEnd('/')
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        val place = record("p1", deadUrl, via = listOf(Transport.Local(live)), relay = RelayInfo(live, "abcdefghij", "pub"))
        dusk.places.save(place, "dusk_sess_p1")
        val relaySecrets = dusk.places.relaySecretsOrCreate("p1")
        seedPrefs("p1")
        server.enqueue(json(200, """{"ok":true}"""))
        server.enqueue(json(200, """{"ok":true}"""))

        dusk.removePlace("p1")

        val revoke = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertEquals("DELETE", revoke.method)
        assertEquals("/api/mobile/devices/dev-1", revoke.url.encodedPath)
        assertEquals("Bearer dusk_sess_p1", revoke.headers["Authorization"])
        val channel = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertEquals("DELETE", channel.method)
        assertEquals("/v1/channels/abcdefghij", channel.url.encodedPath)
        assertEquals("Bearer ${relaySecrets.token}", channel.headers["Authorization"])
        assertForgotten("p1", dusk)
        assertEquals(PlaceState.NoPlace, dusk.state.value)
    }

    @Test fun removePlaceLooksUpTheDeviceWhenTheRecordHasNone() = runBlocking {
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.places.save(record("p1", server.url("/").toString().trimEnd('/'), deviceId = null), "tok")
        server.enqueue(json(200, """{"device":{"id":"dev-9"},"delivering":true}"""))
        server.enqueue(json(404, """{"error":"no such phone"}"""))
        dusk.removePlace("p1")
        assertEquals("/api/mobile/device", server.takeRequest().url.encodedPath)
        assertEquals("/api/mobile/devices/dev-9", server.takeRequest().url.encodedPath)
        assertEquals(2, server.requestCount)
        assertForgotten("p1", dusk)
    }

    @Test fun removePlaceForgetsLocallyWhenThePlaceIsDown() = runBlocking {
        val dead = MockWebServer().apply { start() }
        val deadUrl = dead.url("/").toString().trimEnd('/')
        dead.close()
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        dusk.places.save(record("p1", deadUrl, relay = RelayInfo(deadUrl, "abcdefghij", "pub")), "tok")
        dusk.places.relaySecretsOrCreate("p1")
        seedPrefs("p1")
        val started = System.nanoTime()
        dusk.removePlace("p1")
        assertTrue((System.nanoTime() - started) / 1_000_000 < 10_000)
        assertForgotten("p1", dusk)
    }

    @Test fun removingTheShownPlaceMovesToTheMostRecentOneLeft() = runBlocking {
        val dusk = Dusk(store, store, "1.0", "Pixel", aiAllowed = { true })
        val here = server.url("/").toString().trimEnd('/')
        dusk.places.save(record("old", here, deviceId = null, lastUsedAt = 1), "t-old")
        dusk.places.save(record("recent", here, deviceId = null, lastUsedAt = 50), "t-recent")
        dusk.places.save(record("shown", here, deviceId = null, lastUsedAt = 100), "t-shown")
        for (id in listOf("old", "recent", "shown")) store.put(PlaceStore.tokenKey(id), null)
        dusk.connect("shown")
        assertEquals("shown", (dusk.state.value as PlaceState.Refused).record.id)

        dusk.removePlace("shown")

        assertEquals("recent", (dusk.state.value as PlaceState.Refused).record.id)
        assertEquals("recent", dusk.places.activeId.value)
        assertEquals(0, server.requestCount)
        assertForgotten("shown", dusk)
        dusk.removePlace("recent")
        dusk.removePlace("old")
        assertEquals(PlaceState.NoPlace, dusk.state.value)
        assertNull(dusk.places.activeId.value)
    }
}
