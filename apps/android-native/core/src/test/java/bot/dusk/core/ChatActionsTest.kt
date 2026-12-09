package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.data.NotificationsRepository
import bot.dusk.core.model.WireTask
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
import kotlinx.serialization.json.booleanOrNull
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

class ChatActionsTest {
    private val server = MockWebServer()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var api: ApiClient
    private lateinit var chats: ChatRepository

    @Before fun up() {
        server.start()
        api = ApiClient(server.url("/"), { "t" })
        chats = ChatRepository(api, scope, MemoryKeyValueStore(), "place1")
    }

    @After fun down() { scope.cancel(); server.close() }

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun ok(body: String) = server.enqueue(json(200, body))
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject
    private fun m(id: String, role: String, parent: String?, at: Long, extra: String = "") =
        """{"id":"$id","role":"$role","kind":"text","text":"$id","at":$at,"parentId":${parent?.let { "\"$it\"" } ?: "null"}$extra}"""

    private fun open(messages: String, leaf: String, hasMore: Boolean = false) = runBlocking {
        ok("""{"messages":[$messages],"hasMore":$hasMore,"activeLeafId":"$leaf"}""")
        chats.open("b1", "th", markRead = false)
        take()
    }

    @Test fun editForksAtTheMessageAndTheLandedRowReplacesTheLocalOne() = runBlocking {
        open("${m("u1", "user", null, 1)},${m("r1", "bot", "u1", 2)},${m("u2", "user", "r1", 3)},${m("r2", "bot", "u2", 4)}", "r2")
        server.enqueue(json(202, """{"ok":true,"message":${m("u3", "user", "r1", 5, ",\"sendId\":\"SEND\"")}}"""))
        chats.edit("b1", "th", "u2", "  try again  ")
        val req = take()
        assertEquals("/api/bots/b1/messages/u2/edit", req.url.encodedPath)
        val body = req.json()
        assertEquals("try again", body["text"]!!.jsonPrimitive.content)
        assertEquals("th", body["threadId"]!!.jsonPrimitive.content)
        assertTrue(body["sendId"]!!.jsonPrimitive.content.isNotBlank())
        val rows = chats.thread("th").value.rows.map { it.id }
        assertEquals(listOf("u1", "r1", "u3"), rows)
    }

    @Test fun anEditTheLocalRowShowsBeforeTheAnswerAndARefusalPutsTheBranchBack() = runBlocking {
        open("${m("u1", "user", null, 1)},${m("r1", "bot", "u1", 2)}", "r1")
        server.enqueue(json(409, """{"error":"the thread is working: stop it before editing"}"""))
        try {
            chats.edit("b1", "th", "u1", "again")
            fail("expected a refusal")
        } catch (e: DuskException.Conflict) {
            take()
        }
        val s = chats.thread("th").value
        assertEquals(listOf("u1", "r1"), s.rows.map { it.id })
        assertEquals("r1", s.activeLeafId)
    }

    @Test fun reactShowsAtOnceKeepsThePlacesAnswerAndLearnsTheReactorKey() = runBlocking {
        open(m("r1", "bot", null, 1), "r1")
        ok("""{"message":${m("r1", "bot", null, 1, ",\"reactions\":[{\"emoji\":\"👍\",\"by\":\"person:ana\",\"at\":9}]")},"delivery":"noted"}""")
        chats.react("th", "r1", "👍", on = true)
        val req = take()
        assertEquals("/api/threads/th/messages/r1/reactions", req.url.encodedPath)
        assertEquals("👍", req.json()["emoji"]!!.jsonPrimitive.content)
        assertEquals(true, req.json()["on"]!!.jsonPrimitive.booleanOrNull)
        assertEquals("person:ana", chats.reactor)
        assertEquals("person:ana", chats.thread("th").value.rows.single().reactions!!.single().by)
    }

    @Test fun aRefusedReactionPutsTheChipsBack() = runBlocking {
        open(m("r1", "bot", null, 1, ",\"reactions\":[{\"emoji\":\"❤️\",\"by\":\"user\"}]"), "r1")
        server.enqueue(json(500, """{"error":"boom"}"""))
        try { chats.react("th", "r1", "👍", on = true); fail() } catch (_: DuskException) { take() }
        assertEquals("❤️", chats.thread("th").value.rows.single().reactions!!.single().emoji)
    }

    @Test fun ownReactionReplacesOnlyThePersonsEntry() {
        val bots = listOf(bot.dusk.core.model.Reaction("🎉", "bot:b1"), bot.dusk.core.model.Reaction("❤️", "user"))
        assertEquals(listOf("bot:b1"), ChatRepository.ownReaction(bots, "user", null)!!.map { it.by })
        assertNull(ChatRepository.ownReaction(listOf(bot.dusk.core.model.Reaction("❤️", "user")), "user", null))
    }

    @Test fun loadThroughMergesTheAroundWindowWhenItMeetsTheLoadedRows() = runBlocking {
        open("${m("u3", "user", "r2", 5)},${m("r3", "bot", "u3", 6)}", "r3", hasMore = true)
        ok("""{"messages":[${m("u2", "user", "r1", 3)},${m("r2", "bot", "u2", 4)},${m("u3", "user", "r2", 5)}],"hasMore":true}""")
        assertTrue(chats.loadThrough("th", "u2"))
        val req = take()
        assertEquals("u2", req.url.queryParameter("around"))
        assertEquals(listOf("u2", "r2", "u3", "r3"), chats.thread("th").value.rows.map { it.id })
    }

    @Test fun loadThroughPagesBackWhenTheWindowIsApart() = runBlocking {
        open("${m("u3", "user", "r2", 5)},${m("r3", "bot", "u3", 6)}", "r3", hasMore = true)
        ok("""{"messages":[${m("u1", "user", null, 1)},${m("r1", "bot", "u1", 2)}],"hasMore":false}""")
        ok("""{"messages":[${m("u1", "user", null, 1)},${m("r1", "bot", "u1", 2)},${m("u2", "user", "r1", 3)},${m("r2", "bot", "u2", 4)}],"hasMore":false}""")
        assertTrue(chats.loadThrough("th", "u1"))
        take()
        assertEquals("u3", take().url.queryParameter("before"))
        assertEquals(listOf("u1", "r1", "u2", "r2", "u3", "r3"), chats.thread("th").value.rows.map { it.id })
    }

    @Test fun loadThroughAGoneMessageIsFalse() = runBlocking {
        open(m("r1", "bot", null, 1), "r1")
        server.enqueue(json(404, """{"error":"no such message"}"""))
        assertFalse(chats.loadThrough("th", "gone"))
    }

    @Test fun switchBranchShowsTheBranchThePlaceNames() = runBlocking {
        open("${m("u1", "user", null, 1)},${m("a", "bot", "u1", 2)},${m("b", "bot", "u1", 3)}", "b")
        ok("""{"activeLeafId":"a"}""")
        chats.switchBranch("b1", "th", "a")
        val req = take()
        assertEquals("/api/bots/b1/active-branch", req.url.encodedPath)
        assertEquals("a", req.json()["messageId"]!!.jsonPrimitive.content)
        assertEquals(listOf("u1", "a"), chats.thread("th").value.rows.map { it.id })
    }

    @Test fun createBotPostsTheLookAndListsTheBot() = runBlocking {
        val home = HomeRepository(api)
        server.enqueue(json(201, """{"bot":{"id":"nb","threadId":"nt","name":"Juno","color":"teal","mascotBody":"hoot"}}"""))
        val bot = home.createBot(" Juno ", "teal", "hoot")
        val body = take().json()
        assertEquals("Juno", body["name"]!!.jsonPrimitive.content)
        val look = body["settings"]!!.jsonObject
        assertEquals("teal", look["color"]!!.jsonPrimitive.content)
        assertEquals("hoot", look["mascotBody"]!!.jsonPrimitive.content)
        assertEquals("nt", bot.threadId)
        assertEquals("nb", home.state.value.bots.single().id)
    }

    @Test fun createBotOverThePlanLimitIsAConflictWithItsCode() = runBlocking {
        val home = HomeRepository(api)
        server.enqueue(json(409, """{"error":"You've reached the 12 bots Starter includes. To create more, upgrade this Cloud.","code":"bot_limit"}"""))
        try {
            home.createBot("One more", "blue", "kit")
            fail()
        } catch (e: DuskException.Conflict) {
            assertEquals("bot_limit", e.code)
        }
    }

    @Test fun inboxLoadsNewestFirstAndReadAllRollsBackOnRefusal() = runBlocking {
        val inbox = NotificationsRepository(api)
        ok("""{"notifications":[{"id":"n1","kind":"done","botId":"b1","botName":"Nova","threadId":"t1","title":"Nova finished","body":"All set","at":1,"read":false},{"id":"n2","kind":"question","botId":"b1","botName":"Nova","threadId":"t1","title":"Nova asks","body":"Which?","at":5,"read":true}]}""")
        assertEquals(listOf("n2", "n1"), inbox.load().map { it.id })
        take()
        server.enqueue(json(500, """{"error":"boom"}"""))
        try { inbox.readAll(); fail() } catch (_: DuskException) {}
        assertEquals("/api/notifications/read-all", take().url.encodedPath)
        assertFalse(inbox.entries.value!!.first { it.id == "n1" }.read)
        ok("""{"ok":true}""")
        inbox.read("n1")
        assertEquals("/api/notifications/n1/read", take().url.encodedPath)
        assertTrue(inbox.entries.value!!.all { it.read })
    }

    @Test fun aTaskCarriesItsPinnedMessage() {
        val t = DuskJson.decodeFromString(WireTask.serializer(), """{"threadId":"t1","pinnedMessageId":"m9"}""")
        assertEquals("m9", t.pinnedMessageId)
    }
}
