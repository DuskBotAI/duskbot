package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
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
import org.junit.Test

class ChatRepositoryTest {
    private val server = MockWebServer()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val prefs = MemoryKeyValueStore()
    private lateinit var repo: ChatRepository

    @Before fun up() { server.start(); repo = ChatRepository(ApiClient(server.url("/"), { "t" }), scope, prefs, "place1") }
    @After fun down() { scope.cancel(); server.close() }

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun m(id: String, role: String, parent: String?, kind: String = "text", sendId: String? = null, at: Long = 0) =
        """{"id":"$id","role":"$role","kind":"$kind","text":"$id","at":$at,"parentId":${parent?.let { "\"$it\"" } ?: "null"}${sendId?.let { ",\"sendId\":\"$it\"" } ?: ""}}"""

    @Test fun historyShowsActiveBranchWithoutDigest() = runBlocking {
        server.enqueue(json(200, """{"messages":[${m("a", "bot", null, "options", at = 1)},${m("u1", "user", "a", at = 2)},${m("alt", "bot", "u1", at = 3)},${m("b1", "bot", "u1", at = 4)},${m("d", "bot", "b1", "digest", at = 5)}],"hasMore":true,"activeLeafId":"d"}"""))
        server.enqueue(json(200, "{}"))
        repo.open("bot1", "th", limit = 50)
        val s = repo.thread("th").value
        assertEquals(listOf("a", "u1", "b1", "d"), s.branch.map { it.id })
        assertEquals(listOf("u1", "b1"), s.rows.map { it.id }.filter { it != "a" })
        assertTrue(s.hasMore)
        assertEquals("50", server.takeRequest().url.queryParameter("limit"))
    }

    @Test fun loadOlderPagesBeforeTheOldestRow() = runBlocking {
        server.enqueue(json(200, """{"messages":[${m("u2", "user", "b1", at = 3)},${m("b2", "bot", "u2", at = 4)}],"hasMore":true,"activeLeafId":"b2"}"""))
        server.enqueue(json(200, "{}"))
        repo.open("bot1", "th")
        server.takeRequest(); server.takeRequest()
        server.enqueue(json(200, """{"messages":[${m("u1", "user", null, at = 1)},${m("b1", "bot", "u1", at = 2)}],"hasMore":false,"activeLeafId":"b2"}"""))
        repo.loadOlder("th")
        assertEquals("u2", server.takeRequest().url.queryParameter("before"))
        val s = repo.thread("th").value
        assertEquals(listOf("u1", "b1", "u2", "b2"), s.rows.map { it.id })
        assertEquals(false, s.hasMore)
    }

    @Test fun sendPostsTextThreadAndClientSendId() = runBlocking {
        server.enqueue(json(202, """{"ok":true,"threadId":"th","message":${m("srv1", "user", null)}}"""))
        val sendId = repo.send("bot1", "th", "hello")
        val body = DuskJson.parseToJsonElement(server.takeRequest().body!!.utf8()).jsonObject
        assertEquals(sendId, body["sendId"]!!.jsonPrimitive.content)
        assertEquals("hello", body["text"]!!.jsonPrimitive.content)
        assertEquals("th", body["threadId"]!!.jsonPrimitive.content)
        assertTrue(sendId.matches(Regex("[A-Za-z0-9_-]{16,80}")))
        assertEquals(listOf("srv1"), repo.thread("th").value.rows.map { it.id })
    }

    @Test fun landedFrameSettlesTheOptimisticRow() = runBlocking {
        server.enqueue(json(500, """{"error":"boom"}"""))
        val sendId = repo.send("bot1", "th", "hello")
        var s = repo.thread("th").value
        assertEquals(SendStatus.Failed, s.sends[sendId])
        assertEquals(listOf("local:$sendId"), s.rows.map { it.id })
        assertNotNull(prefs.get(ChatRepository.outboxKey("place1")))

        // the outbox resends the same id; the place answers with the landed row
        server.enqueue(json(202, """{"ok":true,"threadId":"th","message":${m("srv1", "user", null, sendId = sendId)}}"""))
        repo.flushOutbox()
        s = repo.thread("th").value
        assertEquals(listOf("srv1"), s.rows.map { it.id })
        assertNull(s.sends[sendId])
        assertNull(prefs.get(ChatRepository.outboxKey("place1")))
        server.takeRequest()
        val again = DuskJson.parseToJsonElement(server.takeRequest().body!!.utf8()).jsonObject
        assertEquals(sendId, again["sendId"]!!.jsonPrimitive.content)

        repo.apply(ServerFrame.Message("th", DuskJson.decodeFromString(WireMessage.serializer(), m("b1", "bot", "srv1"))))
        repo.apply(ServerFrame.Message("th", DuskJson.decodeFromString(WireMessage.serializer(), m("dg", "bot", "b1", "digest"))))
        s = repo.thread("th").value
        assertEquals(listOf("srv1", "b1"), s.rows.map { it.id })
        assertEquals("dg", s.activeLeafId)
    }

    @Test fun refusedSendWaitsForRetry() = runBlocking {
        server.enqueue(json(400, """{"error":"bad"}"""))
        val sendId = repo.send("bot1", "th", "hello")
        assertEquals(SendStatus.Failed, repo.thread("th").value.sends[sendId])
        repo.flushOutbox()
        assertEquals(1, server.requestCount)
        server.enqueue(json(202, """{"ok":true,"threadId":"th","queued":true,"queueId":"q1"}"""))
        repo.retry("th", sendId)
        assertEquals(2, server.requestCount)
        assertTrue(repo.thread("th").value.rows.isEmpty())
    }

    @Test fun stopCutsTheStreamAndSendsWhatShowed() = runBlocking {
        repo.apply(ServerFrame.Runtime(bot.dusk.core.model.RuntimeEvent(type = "turn.started", threadId = "th", turnId = "turn9")))
        repo.apply(ServerFrame.Runtime(bot.dusk.core.model.RuntimeEvent(type = "content.delta", threadId = "th", turnId = "turn9", streamKind = "assistant_text", delta = "Half a")))
        kotlinx.coroutines.delay(50)
        server.enqueue(json(200, """{"ok":true}"""))
        assertTrue(repo.stop("bot1", "th").ok)
        val body = DuskJson.parseToJsonElement(server.takeRequest().body!!.utf8()).jsonObject
        assertEquals("th", body["threadId"]!!.jsonPrimitive.content)
        assertEquals("turn9", body["turnId"]!!.jsonPrimitive.content)
        assertEquals("Half a", body["said"]!!.jsonPrimitive.content)
        repo.apply(ServerFrame.Runtime(bot.dusk.core.model.RuntimeEvent(type = "content.delta", threadId = "th", turnId = "turn9", streamKind = "assistant_text", delta = " more")))
        kotlinx.coroutines.delay(50)
        assertEquals("Half a", repo.reply("th").value?.text)
        assertTrue(repo.reply("th").value!!.cut)
    }
}
