package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.chat.MemberDiff
import bot.dusk.core.chat.QueuedSend
import bot.dusk.core.chat.SteerResult
import bot.dusk.core.chat.Mentions
import bot.dusk.core.chat.RoomNames
import bot.dusk.core.chat.RoomSent
import bot.dusk.core.chat.RoomsRepository
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.chat.roomMembers
import bot.dusk.core.chat.speakerStarts
import bot.dusk.core.model.QueuedFollowUp
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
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
import kotlinx.serialization.json.jsonArray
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

class RoomsRepositoryTest {
    private val server = MockWebServer()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var chats: ChatRepository
    private lateinit var home: HomeRepository
    private lateinit var rooms: RoomsRepository

    @Before fun up() {
        server.start()
        val api = ApiClient(server.url("/"), { "t" })
        chats = ChatRepository(api, scope, MemoryKeyValueStore(), "place1")
        home = HomeRepository(api)
        rooms = RoomsRepository(api, chats, home, clock = { 1_000L })
    }

    @After fun down() { scope.cancel(); server.close() }

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun answer(code: Int, body: String) = server.enqueue(json(code, body))
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject
    private val group = """{"id":"g1","threadId":"rt","name":"Launch","memberIds":["b1","b2"]}"""

    @Test fun sendCarriesSendIdModeAndMentionsAndLandsTheRow() = runBlocking {
        answer(202, """{"ok":true,"threadId":"rt","message":{"id":"m1","role":"user","text":"hi @Nova","at":5,"sendId":"x"}}""")
        val sent = rooms.send("g1", "rt", "hi @Nova", replyToId = "r0", mentions = listOf("b1", "b1"))
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/groups/g1/messages", req.url.encodedPath)
        val body = req.json()
        assertEquals("hi @Nova", body["text"]!!.jsonPrimitive.content)
        assertEquals("rt", body["threadId"]!!.jsonPrimitive.content)
        assertEquals("chat", body["mode"]!!.jsonPrimitive.content)
        assertEquals("r0", body["replyToId"]!!.jsonPrimitive.content)
        assertEquals(listOf("b1"), body["mentions"]!!.jsonArray.map { it.jsonPrimitive.content })
        assertTrue(body["sendId"]!!.jsonPrimitive.content.isNotBlank())
        assertTrue(sent is RoomSent.Landed)
        assertTrue(rooms.pending("rt").value.isEmpty())
        assertEquals(listOf("m1"), chats.thread("rt").value.branch.map { it.id })
    }

    @Test fun sendWithoutMentionsLeavesTheFieldOut() = runBlocking {
        answer(202, """{"ok":true,"threadId":"rt","message":{"id":"m1","role":"user","text":"hi","at":5}}""")
        rooms.send("g1", "rt", "hi")
        val body = take().json()
        assertFalse(body.containsKey("mentions"))
        assertFalse(body.containsKey("replyToId"))
    }

    @Test fun queuedAnswerDropsTheStandIn() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        val sent = rooms.send("g1", "rt", "later")
        assertEquals(RoomSent.Queued("q7"), sent)
        assertTrue(rooms.pending("rt").value.isEmpty())
        assertTrue(chats.thread("rt").value.branch.isEmpty())
    }

    @Test fun aQueuedLineStaysVisibleInTheThreadsQueue() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        assertEquals(listOf(QueuedSend("q7", "later")), chats.queued("rt").value.items)
    }

    @Test fun aRoomQueueOutlivesABotQueuedFrameAndLeavesWhenItsLineLands() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        // room queues are never in `bot.queued`, so a frame without this thread must not empty it
        chats.syncQueues(mapOf("other" to listOf(QueuedFollowUp("q1", "x"))))
        chats.apply(ServerFrame.BotQueued(emptyMap()))
        assertEquals(listOf("q7"), chats.queued("rt").value.items.map { it.queueId })
        chats.apply(ServerFrame.Message("rt", WireMessage(id = "u1", role = "user", text = "later", at = 9, queueId = "q7")))
        assertTrue(chats.queued("rt").value.items.isEmpty())
    }

    @Test fun sendNowSteersTheRoomQueueWithTheThread() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        answer(200, """{"ok":true,"steered":true,"threadId":"rt","messages":[{"id":"u1","role":"user","text":"later","at":9,"queueId":"q7","steered":true}],"queueIds":["q7"]}""")
        assertEquals(SteerResult.Steered, rooms.sendNow("g1", "rt", "q7"))
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/groups/g1/queue/q7/steer", req.url.encodedPath)
        assertEquals("rt", req.json()["threadId"]!!.jsonPrimitive.content)
        assertEquals(listOf("u1"), chats.thread("rt").value.branch.map { it.id })
        assertTrue(chats.queued("rt").value.items.isEmpty())
    }

    @Test fun sendNowTheRoomCantTakeKeepsTheLineQueued() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        answer(200, """{"ok":true,"queued":true,"threadId":"rt","blockedBy":"images"}""")
        assertEquals(SteerResult.StillQueued("images"), rooms.sendNow("g1", "rt", "q7"))
        take()
        assertEquals(listOf("q7"), chats.queued("rt").value.items.map { it.queueId })
    }

    @Test fun deleteQueuedDeletesWithTheThread() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        answer(200, """{"ok":true}""")
        assertTrue(rooms.deleteQueued("g1", "rt", "q7"))
        val req = take()
        assertEquals("DELETE", req.method)
        assertEquals("/api/groups/g1/queue/q7", req.url.encodedPath)
        assertEquals("rt", req.json()["threadId"]!!.jsonPrimitive.content)
        assertTrue(chats.queued("rt").value.items.isEmpty())
    }

    @Test fun deletingALineThatAlreadyWentSaysSo() = runBlocking {
        answer(202, """{"ok":true,"queued":true,"queueId":"q7","threadId":"rt"}""")
        rooms.send("g1", "rt", "later")
        take()
        answer(404, """{"error":"no such queued message"}""")
        assertFalse(rooms.deleteQueued("g1", "rt", "q7"))
        take()
        assertTrue(chats.queued("rt").value.items.isEmpty())
    }

    @Test fun refusedSendStaysFailedAndRetriesWithTheSameSendId() = runBlocking {
        answer(409, """{"error":"sendId already belongs to another message"}""")
        try {
            rooms.send("g1", "rt", "hi")
            fail("expected a conflict")
        } catch (e: DuskException.Conflict) {
            assertEquals("sendId already belongs to another message", e.code)
        }
        val first = take().json()["sendId"]!!.jsonPrimitive.content
        val held = rooms.pending("rt").value.single()
        assertEquals(SendStatus.Failed, held.status)
        assertEquals("local:$first", held.row().id)

        answer(202, """{"ok":true,"threadId":"rt","message":{"id":"m2","role":"user","text":"hi","at":5,"sendId":"$first"}}""")
        rooms.retry("rt", first)
        assertEquals(first, take().json()["sendId"]!!.jsonPrimitive.content)
        assertTrue(rooms.pending("rt").value.isEmpty())
    }

    @Test fun badRequestAndMissingRoomAreTyped() = runBlocking {
        answer(400, """{"error":"mentions must be a list of up to 20 bot ids"}""")
        try { rooms.send("g1", "rt", "hi"); fail() } catch (e: DuskException.Http) { assertEquals(400, e.status) }
        answer(404, """{"error":"no such group"}""")
        try { rooms.send("gx", "rt", "hi"); fail() } catch (_: DuskException.NotFound) {}
        assertEquals(2, rooms.pending("rt").value.count { it.status == SendStatus.Failed })
    }

    @Test fun discardForgetsAFailedLine() = runBlocking {
        answer(500, """{"error":"boom"}""")
        try { rooms.send("g1", "rt", "hi"); fail() } catch (_: DuskException) {}
        rooms.discard("rt", rooms.pending("rt").value.single().sendId)
        assertTrue(rooms.pending("rt").value.isEmpty())
    }

    @Test fun blankTextIsRefusedBeforeTheNetwork() = runBlocking {
        try { rooms.send("g1", "rt", "   "); fail() } catch (_: IllegalArgumentException) {}
        assertEquals(0, server.requestCount)
    }

    @Test fun renamePatchesOneCleanLineAndTheListTakesTheRoom() = runBlocking {
        answer(200, """{"bots":[],"groups":[$group]}""")
        answer(200, """{"prefs":{}}""")
        home.refresh()
        take(); take()
        answer(200, """{"group":{"id":"g1","threadId":"rt","name":"Ship it","memberIds":["b1","b2"]}}""")
        val g = rooms.rename("g1", "  Ship\n it ")
        val req = take()
        assertEquals("PATCH", req.method)
        assertEquals("/api/groups/g1", req.url.encodedPath)
        assertEquals("""{"name":"Ship it"}""", req.body!!.utf8())
        assertEquals("Ship it", g?.name)
        assertEquals("Ship it", home.state.value.groups.single().name)
    }

    @Test fun membersPatchSendsOnlyTheIdsAndReadsQueued() = runBlocking {
        answer(200, """{"group":{"id":"g1","threadId":"rt","name":"Launch","memberIds":["b1","b2"]},"queued":true}""")
        val a = rooms.setMembers("g1", listOf("b1", "b2", "b1"))
        val req = take()
        assertEquals("""{"memberIds":["b1","b2"]}""", req.body!!.utf8())
        assertEquals(true, a.queued)
        assertEquals(listOf("b1", "b2"), a.group?.memberIds)
    }

    @Test fun membersRefusedWithoutAdminScope() = runBlocking {
        answer(403, """{"error":"forbidden: this session may rename or mark a room, not change \"memberIds\" (needs the admin scope)"}""")
        try { rooms.setMembers("g1", listOf("b1")); fail() } catch (_: DuskException.Forbidden) {}
    }

    @Test fun emptyMembersAreRefusedBeforeTheNetwork() = runBlocking {
        try { rooms.setMembers("g1", emptyList()); fail() } catch (_: IllegalArgumentException) {}
        assertEquals(0, server.requestCount)
    }

    @Test fun createPostsMembersAndNameAndAddsTheRoom() = runBlocking {
        answer(201, """{"group":{"id":"g2","threadId":"t2","name":"Ops","memberIds":["b1"],"messages":[]}}""")
        val g = rooms.create(listOf("b1"), " Ops ")
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/groups", req.url.encodedPath)
        assertEquals("""{"memberIds":["b1"],"name":"Ops"}""", req.body!!.utf8())
        assertEquals("g2", g.id)
        assertTrue(home.state.value.groups.any { it.id == "g2" })
    }

    @Test fun createWithBlankNameLetsThePlaceNameIt() = runBlocking {
        answer(201, """{"group":{"id":"g2","threadId":"t2","name":"Nova & co.","memberIds":["b1"]}}""")
        rooms.create(listOf("b1"), "  ")
        assertEquals("""{"memberIds":["b1"]}""", take().body!!.utf8())
    }

    @Test fun createWithoutARoomIsAProtocolError() = runBlocking {
        answer(201, "{}")
        try { rooms.create(listOf("b1")); fail() } catch (_: DuskException.Protocol) {}
    }

    @Test fun interruptNamesTheThread() = runBlocking {
        answer(200, """{"ok":true}""")
        assertTrue(rooms.interrupt("g1", "rt").ok)
        val req = take()
        assertEquals("/api/groups/g1/interrupt", req.url.encodedPath)
        assertEquals("""{"threadId":"rt"}""", req.body!!.utf8())
    }

    @Test fun openLoadsTheRoomThreadWithoutAReadMark() = runBlocking {
        answer(200, """{"messages":[{"id":"a","role":"bot","text":"hey","at":1,"from":{"botId":"b1","name":"Nova","color":"blue"}}],"hasMore":false}""")
        rooms.open("g1", "rt")
        assertEquals("/api/threads/rt/messages", take().url.encodedPath)
        assertEquals("Nova", chats.thread("rt").value.rows.single().from?.name)
        assertEquals(1, server.requestCount)
    }

    @Test fun mentionQueryFollowsTheCaret() {
        assertEquals(Mentions.Query(3, "No"), Mentions.queryAt("hi @No", 6))
        assertEquals(Mentions.Query(0, ""), Mentions.queryAt("@", 1))
        assertNull(Mentions.queryAt("mail@nova", 9))
        assertNull(Mentions.queryAt("hi @a\nb", 7))
        assertNull(Mentions.queryAt("no tag", 6))
    }

    @Test fun mentionChoicesMatchAnywhereInTheName() {
        val pool = listOf("Nova", "Quill", "Juno")
        assertEquals(listOf("Nova", "Juno"), Mentions.choices(pool, "no") { it })
        assertEquals(pool, Mentions.choices(pool, "") { it })
        assertEquals(emptyList<String>(), Mentions.choices(pool, "nova ") { it })
    }

    @Test fun mentionInsertReplacesTheTypedWord() {
        val q = Mentions.queryAt("hi @no there", 6)!!
        assertEquals("hi @Nova  there" to 9, Mentions.insert("hi @no there", q, 6, "Nova"))
    }

    @Test fun mentionPicksKeepOnlyNamesStillTagged() {
        val picked = mapOf("b1" to "Nova", "b2" to "Nova Prime", "b3" to "Quill")
        assertEquals(listOf("b2", "b1"), Mentions.picks("@Nova Prime and (@nova)", picked))
        assertEquals(emptyList<String>(), Mentions.picks("email me@Nova or @Novak", picked))
        assertEquals(emptyList<String>(), Mentions.picks("@Nova", emptyMap()))
    }

    @Test fun memberDiffAndToggle() {
        assertEquals(MemberDiff(listOf("b3"), listOf("b1")), MemberDiff.of(listOf("b1", "b2"), listOf("b2", "b3")))
        assertTrue(MemberDiff.of(listOf("b1"), listOf("b1")).empty)
        assertEquals(listOf("b1", "b2", "b3"), MemberDiff.toggle(listOf("b1", "b2"), "b3", on = true))
        assertEquals(listOf("b1", "b2"), MemberDiff.toggle(listOf("b1", "b2"), "b2", on = true))
        assertEquals(listOf("b2"), MemberDiff.toggle(listOf("b1", "b2"), "b1", on = false))
    }

    @Test fun membersFollowTheRoomOrderAndSkipUnknownBots() {
        val bots = listOf(WireBot("b1", "t1", name = "Nova"), WireBot("b2", "t2", name = "Quill"))
        val g = WireGroup("g1", "rt", name = "Launch", memberIds = listOf("b2", "gone", "b1"))
        assertEquals(listOf("Quill", "Nova"), roomMembers(g, bots).map { it.name })
    }

    @Test fun roomNamesAreOneTrimmedLine() {
        assertEquals("Ship it", RoomNames.clean("  Ship\r\n  it "))
        assertEquals(100, RoomNames.clean("x".repeat(140)).length)
    }

    @Test fun speakerStartsAtEachChange() {
        assertEquals(listOf(true, false, true, true, false), speakerStarts(listOf("you", "you", "b1", "b2", "b2")))
        assertEquals(emptyList<Boolean>(), speakerStarts(emptyList()))
    }
}
