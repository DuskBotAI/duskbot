package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.QueueState
import bot.dusk.core.chat.QueuedSend
import bot.dusk.core.chat.SteerResult
import bot.dusk.core.model.QueuedFollowUp
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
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
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

class ChatPortsTest {
    private val server = MockWebServer()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var chats: ChatRepository

    @Before fun up() {
        server.start()
        chats = ChatRepository(ApiClient(server.url("/"), { "t" }), scope, MemoryKeyValueStore(), "place1")
    }

    @After fun down() { scope.cancel(); server.close() }

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject
    private fun queuedIds(thread: String = "th") = chats.queued(thread).value.items.map { it.queueId }

    private fun queueOne(id: String = "q1", text: String = "and then this") = runBlocking {
        server.enqueue(json(202, """{"ok":true,"threadId":"th","queued":true,"queueId":"$id"}"""))
        chats.send("b1", "th", text)
        take()
    }

    @Test fun aQueuedSendLeavesTheRowsAndWaitsInTheQueue() {
        queueOne()
        assertEquals(listOf(QueuedSend("q1", "and then this")), chats.queued("th").value.items)
        assertTrue(chats.thread("th").value.rows.isEmpty())
    }

    @Test fun steerPostsTheThreadAndTheSteeredRowsLandWhileTheQueueEmpties() = runBlocking {
        queueOne()
        server.enqueue(json(200, """{"ok":true,"steered":true,"threadId":"th","messages":[{"id":"u9","role":"user","text":"and then this","at":5,"queueId":"q1","steered":true}],"queueIds":["q1"]}"""))
        assertEquals(SteerResult.Steered, chats.steer("b1", "th", "q1"))
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/bots/b1/queue/q1/steer", req.url.encodedPath)
        assertEquals("th", req.json()["threadId"]!!.jsonPrimitive.content)
        assertEquals(listOf("u9"), chats.thread("th").value.rows.map { it.id })
        assertTrue(queuedIds().isEmpty())
    }

    @Test fun aSteerThePlaceHoldsKeepsTheSendQueuedAndSaysWhy() = runBlocking {
        queueOne()
        server.enqueue(json(200, """{"ok":true,"queued":true,"threadId":"th","blockedBy":"images"}"""))
        assertEquals(SteerResult.StillQueued("images"), chats.steer("b1", "th", "q1"))
        take()
        server.enqueue(json(200, """{"ok":true,"queued":true,"threadId":"th"}"""))
        assertEquals(SteerResult.StillQueued(null), chats.steer("b1", "th", "q1"))
        take()
        assertEquals(listOf("q1"), queuedIds())
    }

    @Test fun aSteerOfAQueueThatDrainedIsANotFound() = runBlocking {
        queueOne()
        server.enqueue(json(404, """{"error":"no such queued message"}"""))
        try {
            chats.steer("b1", "th", "q1")
            fail("expected not found")
        } catch (_: DuskException.NotFound) {
            take()
        }
        assertEquals(listOf("q1"), queuedIds())
    }

    @Test fun cancelDeletesWithTheThreadAndEmptiesTheQueue() = runBlocking {
        queueOne()
        server.enqueue(json(200, """{"ok":true}"""))
        assertTrue(chats.cancelQueued("b1", "th", "q1"))
        val req = take()
        assertEquals("DELETE", req.method)
        assertEquals("/api/bots/b1/queue/q1", req.url.encodedPath)
        assertEquals("th", req.json()["threadId"]!!.jsonPrimitive.content)
        assertTrue(queuedIds().isEmpty())
    }

    @Test fun cancellingASendThatAlreadyWentIntoATurnSaysSoAndDropsIt() = runBlocking {
        queueOne()
        server.enqueue(json(404, """{"error":"no such queued message"}"""))
        assertFalse(chats.cancelQueued("b1", "th", "q1"))
        take()
        assertTrue(queuedIds().isEmpty())
    }

    @Test fun aCancelThePlaceRefusesThrowsAndKeepsTheSend() = runBlocking {
        queueOne()
        server.enqueue(json(409, """{"error":"busy"}"""))
        try {
            chats.cancelQueued("b1", "th", "q1")
            fail("expected a refusal")
        } catch (_: DuskException.Conflict) {
            take()
        }
        assertEquals(listOf("q1"), queuedIds())
    }

    @Test fun theUserLineAQueuedSendBecomesTakesItOffTheQueue() = runBlocking {
        queueOne()
        chats.apply(ServerFrame.Message("th", WireMessage(id = "u2", role = "user", text = "and then this", at = 4, queueId = "q1")))
        assertTrue(queuedIds().isEmpty())
    }

    @Test fun aBotQueuedFrameLeavesRoomQueuesAlone() = runBlocking {
        queueOne()
        chats.queueRoom("room", QueuedSend("r1", "in the room"))
        chats.apply(ServerFrame.BotQueued(mapOf("room" to listOf(QueuedFollowUp("q9", "not a room line")))))
        assertEquals(listOf("r1"), queuedIds("room"))
        assertTrue(queuedIds().isEmpty())
    }

    @Test fun roomSteerAndCancelUseTheGroupRoutes() = runBlocking {
        chats.queueRoom("rt", QueuedSend("r1", "hi"))
        chats.queueRoom("rt", QueuedSend("r2", "and this"))
        server.enqueue(json(200, """{"ok":true,"steered":true,"threadId":"rt","messages":[{"id":"u1","role":"user","text":"hi","at":3,"queueId":"r1"}],"queueIds":["r1"]}"""))
        assertEquals(SteerResult.Steered, chats.steerRoom("g1", "rt", "r1"))
        assertEquals("/api/groups/g1/queue/r1/steer", take().url.encodedPath)
        server.enqueue(json(200, """{"ok":true}"""))
        assertTrue(chats.cancelRoomQueued("g1", "rt", "r2"))
        val req = take()
        assertEquals("DELETE", req.method)
        assertEquals("/api/groups/g1/queue/r2", req.url.encodedPath)
        assertTrue(queuedIds("rt").isEmpty())
    }

    @Test fun aBotQueuedFrameIsTheTruthForEveryThread() = runBlocking {
        queueOne()
        chats.apply(ServerFrame.BotQueued(mapOf("other" to listOf(QueuedFollowUp("q7", "later")))))
        assertTrue(queuedIds().isEmpty())
        assertEquals(listOf("q7"), queuedIds("other"))
    }

    @Test fun aSeedOnlyFillsAThreadNotHeardFromYet() {
        chats.seedQueue("fresh", listOf(QueuedFollowUp("q2", "x")))
        assertEquals(listOf("q2"), queuedIds("fresh"))
        queueOne()
        chats.seedQueue("th", emptyList())
        assertEquals(listOf("q1"), queuedIds())
    }

    @Test fun aLineThatLandsBeforeItsReceiptNeverShowsAsQueued() {
        val s = QueueState().consumed(listOf("q1")).queued(QueuedSend("q1", "x"))
        assertTrue(s.items.isEmpty())
        assertFalse("q1" in s.gone)
        assertEquals(listOf("q2"), s.queued(QueuedSend("q2", "y")).items.map { it.queueId })
    }

    @Test fun theQueueKeepsOrderAndIgnoresARepeatedReceipt() {
        val s = QueueState().queued(QueuedSend("a", "1")).queued(QueuedSend("b", "2")).queued(QueuedSend("a", "again"))
        assertEquals(listOf("a", "b"), s.items.map { it.queueId })
        assertEquals("1", s.items.first().text)
    }

    @Test fun theServerListRemembersWhatItDroppedSoALateReceiptStaysGone() {
        val s = QueueState().queued(QueuedSend("a", "1")).server(listOf(QueuedFollowUp("b", "2", reason = "capacity")))
        assertEquals(listOf(QueuedSend("b", "2", "capacity")), s.items)
        assertTrue(s.queued(QueuedSend("a", "1")).items.none { it.queueId == "a" })
    }

    @Test fun goneIdsStayBounded() {
        var s = QueueState()
        repeat(200) { s = s.consumed(listOf("g$it")) }
        assertEquals(64, s.gone.size)
        assertTrue("g199" in s.gone)
        assertFalse("g0" in s.gone)
    }
}
