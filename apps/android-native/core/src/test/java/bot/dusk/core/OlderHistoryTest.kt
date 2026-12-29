package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.ChatRows
import bot.dusk.core.model.HistoryPage
import bot.dusk.core.model.ToolInfo
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.AiGate
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import mockwebserver3.Dispatcher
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

/** A working bot's history: a few words between dozens of steps the phone never draws. */
class OlderHistoryTest {
    private val server = MockWebServer()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var chats: ChatRepository
    private lateinit var api: ApiClient
    @Volatile private var down = false
    private val limits = java.util.Collections.synchronizedList(mutableListOf<Int>())

    // 20 turns, each a question, 60 steps with a notice among them, and an answer
    private val all: List<WireMessage> = buildList {
        repeat(20) { t ->
            fun put(id: String, role: String, kind: String = "text", text: String? = null, tool: ToolInfo? = null) =
                add(WireMessage(id = id, role = role, kind = kind, text = text, tool = tool, at = size + 1L, parentId = lastOrNull()?.id))
            put("u$t", "user", text = "go $t")
            repeat(60) { s ->
                if (s == 30) put("n$t", "bot", "activity", tool = ToolInfo("Same call repeated 5× (tool: Builder: zoom and HiDPI: read), it may be stuck", ok = false))
                else put("s$t-$s", "bot", "activity", tool = ToolInfo("Read", ok = true))
            }
            put("a$t", "bot", text = "answer $t")
        }
    }

    @Before fun up() {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                if (down) return MockResponse.Builder().code(500).body("{}").build()
                val limit = request.url.queryParameter("limit")!!.toInt().also(limits::add)
                val end = request.url.queryParameter("before")?.let { b -> all.indexOfFirst { it.id == b } } ?: all.size
                val from = (end - limit).coerceAtLeast(0)
                return MockResponse.Builder().code(200).addHeader("Content-Type", "application/json")
                    .body(DuskJson.encodeToString(HistoryPage.serializer(), HistoryPage(all.subList(from, end), from > 0, all.last().id))).build()
            }
        }
        server.start()
        api = ApiClient(server.url("/"), { "t" })
        chats = ChatRepository(api, scope, MemoryKeyValueStore(), "p")
    }

    @After fun down() { scope.cancel(); server.close() }

    private fun drawn() = chats.thread("th").value.rows.filter { ChatRows.draws(it, "b") }.map { it.id }

    @Test fun olderPagesGoOnUntilThereIsSomethingToRead() = runBlocking {
        chats.open("b", "th", markRead = false)
        assertEquals("the newest page holds one answer and its steps", listOf("a19"), drawn())
        chats.loadOlder("th")
        assertTrue("at least a screen of rows, not a page of steps: ${drawn()}", drawn().size >= 1 + ChatRepository.OLDER_ROWS)
        val state = chats.thread("th").value
        assertFalse(state.loadingOlder)
        assertTrue(state.hasMore)
        assertEquals(200, limits.last())
        while (chats.thread("th").value.hasMore) chats.loadOlder("th")
        assertEquals(all.size, chats.thread("th").value.branch.size)
        assertEquals((0 until 20).flatMap { listOf("u$it", "a$it") }, drawn())
    }

    @Test fun aNoticeOrAStepIsNeverARow() = runBlocking {
        chats.open("b", "th", markRead = false)
        while (chats.thread("th").value.hasMore) chats.loadOlder("th")
        assertTrue(drawn().none { it.startsWith("n") || it.startsWith("s") })
    }

    @Test fun readingTheNewestPageAgainKeepsWhatWasScrolledBackTo() = runBlocking {
        chats.open("b", "th", markRead = false)
        chats.loadOlder("th")
        val before = chats.thread("th").value
        chats.open("b", "th", markRead = false)
        val after = chats.thread("th").value
        assertEquals(before.branch.map { it.id }, after.branch.map { it.id })
        assertEquals(before.hasMore, after.hasMore)
        chats.loadOlder("th")
        assertTrue(chats.thread("th").value.branch.size > after.branch.size)
    }

    @Test fun aPageThatDidNotComeIsOfferedAgainAndNotAskedForWithoutEnd() = runBlocking {
        chats.open("b", "th", markRead = false)
        down = true
        try { chats.loadOlder("th"); fail("expected a failure") } catch (_: DuskException) {}
        assertTrue(chats.thread("th").value.olderFailed)
        assertFalse(chats.thread("th").value.loadingOlder)
        down = false
        chats.loadOlder("th")
        assertFalse(chats.thread("th").value.olderFailed)
        assertTrue(drawn().size > 1)
    }

    @Test fun aTurnThatEndedWithNoReplySaysSoUntilSomeoneWrites() {
        fun row(id: String, role: String, kind: String = "text", text: String? = null, tool: String? = null) = WireMessage(id = id, role = role, kind = kind, text = text, tool = tool?.let { ToolInfo(it, ok = false) })
        val asked = row("u", "user", text = "hi")
        val failed = row("e", "bot", "activity", tool = "error: overloaded")
        val digest = row("d", "bot", "digest", text = "[digest]")
        assertEquals("e", ChatRows.unanswered(listOf(asked, failed, digest))?.id)
        assertNull(ChatRows.unanswered(listOf(asked, failed, digest, row("u2", "user", text = "again"))))
        assertNull(ChatRows.unanswered(listOf(asked, failed, row("a", "bot", text = "ok"))))
        assertNull("a stop is not a failure", ChatRows.unanswered(listOf(asked, row("x", "bot", "activity", tool = "error: context canceled"))))
    }

    @Test fun aStepThisAppCannotDrawIsNamedWhileItWaits() {
        fun row(json: String) = DuskJson.decodeFromString(WireMessage.serializer(), """{"id":"m","role":"bot","at":1,$json}""")
        fun named(json: String) = ChatRows.waitingElsewhere(row(json))
        assertEquals("Future key", named(""""kind":"secret","secret":{"label":"Future key","target":"futureKey"}"""))
        assertNull(named(""""kind":"secret","secret":{"label":"Future key","target":"futureKey","provided":true}"""))
        // the ones it draws are cards of their own
        val drawn = listOf(
            """"kind":"secret","secret":{"label":"Stripe key","target":"customSecret"}""", """"kind":"signin","signIn":{"site":"github.com"}""",
            """"kind":"connector","connector":{"label":"Gmail","status":"required"}""",
        )
        drawn.forEach { assertNull(named(it)); assertTrue(it, ChatRows.draws(row(it), "b1")) }
    }

    @Test fun nothingOfThePersonsGoesOutBeforeTheyAllowIt() = runBlocking {
        api.aiAllowed = { false }
        assertTrue(AiGate.guards("POST", "/api/bots/b1/messages"))
        assertTrue(AiGate.guards("post", "/api/bots/b1/messages/m1/edit"))
        assertTrue(AiGate.guards("POST", "/api/groups/g/messages"))
        assertTrue(AiGate.guards("POST", "/api/attachments"))
        assertFalse(AiGate.guards("POST", "/api/bots/b1/read"))
        assertFalse(AiGate.guards("GET", "/api/threads/t/messages"))
        chats.send("b", "th", "secret words")
        assertEquals(0, server.requestCount)
        assertEquals(1, chats.thread("th").value.sends.size)
    }
}
