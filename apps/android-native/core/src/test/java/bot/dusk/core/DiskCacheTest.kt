package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.storage.DiskCache
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.nio.file.Files

class DiskCacheTest {
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val server = MockWebServer()
    private lateinit var dir: File

    @Before fun up() { dir = Files.createTempDirectory("dusk-cache").toFile(); server.start() }
    @After fun down() { io.cancel(); scope.cancel(); server.close(); dir.deleteRecursively() }

    private fun msg(id: String, role: String = "bot", at: Long = 0, parent: String? = null) = WireMessage(id = id, role = role, text = id, at = at, parentId = parent)
    private fun json(body: String) = MockResponse.Builder().code(200).addHeader("Content-Type", "application/json").body(body).build()

    private suspend fun settle(file: File) { repeat(60) { if (file.exists()) return; delay(50) } }

    @Test fun threadKeepsTheNewestRowsAndSaysThereIsMore() = runBlocking {
        val cache = DiskCache(dir, io)
        val rows = (1..60).map { msg("m$it", at = it.toLong()) }
        cache.saveThread("th/1", rows, hasMore = false, activeLeafId = "m60")
        settle(File(dir, "thread-th_1.json"))
        val fresh = DiskCache(dir, io)
        assertNull(fresh.peekThread("th/1"))
        val read = fresh.loadThread("th/1")
        assertNotNull(read)
        assertEquals(DiskCache.SHOWN, read!!.messages.size)
        assertEquals("m21", read.messages.first().id)
        assertTrue(read.hasMore)
        assertEquals("m60", read.activeLeafId)
        assertNotNull(fresh.peekThread("th/1"))
    }

    @Test fun aThreadFullOfStepsKeepsEnoughToRead() = runBlocking {
        val cache = DiskCache(dir, io)
        val rows = (1..600).map { i -> if (i % 15 == 0) msg("m$i", at = i.toLong()) else WireMessage(id = "s$i", role = "bot", kind = "activity", at = i.toLong(), tool = bot.dusk.core.model.ToolInfo("Read")) }
        cache.saveThread("steps", rows, hasMore = false, activeLeafId = "m600")
        val kept = cache.peekThread("steps")!!.messages
        assertTrue(kept.size <= DiskCache.ROWS)
        assertTrue(kept.count { it.kind == "text" } > 20)
    }

    @Test fun homeRoundTripsWithPreviews() = runBlocking {
        val cache = DiskCache(dir, io)
        val bot = WireBot(id = "b1", name = "Nova", threadId = "t1", section = "Work")
        cache.saveHome(DiskCache.Home(bots = listOf(bot), sections = listOf("Work"), last = mapOf("b1" to msg("last"))))
        settle(File(dir, "home.json"))
        val home = DiskCache(dir, io).loadHome()!!
        val state = HomeRepository.cachedState(home)
        assertTrue(state.loaded)
        assertTrue(state.cached)
        assertEquals("Nova", state.folders.single().entries.single().name)
        assertEquals("last", state.folders.single().entries.single().last?.id)
    }

    @Test fun aCachedThreadShowsAtOnceAndThePlacesPageReplacesIt() = runBlocking {
        val cache = DiskCache(dir, io)
        cache.saveThread("th", listOf(msg("u1", "user", 1), msg("b1", at = 2, parent = "u1")), hasMore = false, activeLeafId = "b1")
        val repo = ChatRepository(ApiClient(server.url("/"), { "t" }), scope, MemoryKeyValueStore(), "place1", cache = cache)
        val first = repo.thread("th").value
        assertTrue(first.loaded)
        assertTrue(first.cached)
        assertEquals(listOf("u1", "b1"), first.rows.map { it.id })
        server.enqueue(json("""{"messages":[{"id":"u1","role":"user","text":"u1","at":1},{"id":"b1","role":"bot","text":"b1","at":2,"parentId":"u1"},{"id":"u2","role":"user","text":"u2","at":3,"parentId":"b1"}],"activeLeafId":"u2"}"""))
        repo.open("bot1", "th", markRead = false)
        val after = repo.thread("th").value
        assertFalse(after.cached)
        assertEquals(listOf("u1", "b1", "u2"), after.rows.map { it.id })
    }

    @Test fun aPrefetchAndTheScreensOpenShareOneRequest() = runBlocking {
        val repo = ChatRepository(ApiClient(server.url("/"), { "t" }), scope, MemoryKeyValueStore(), "place1", cache = DiskCache(dir, io))
        server.enqueue(MockResponse.Builder().code(200).addHeader("Content-Type", "application/json").body("""{"messages":[{"id":"b1","role":"bot","text":"hi","at":1}]}""").headersDelay(300, java.util.concurrent.TimeUnit.MILLISECONDS).build())
        repo.prefetch("bot1", "th")
        delay(50)
        repo.open("bot1", "th", markRead = false)
        assertEquals(listOf("b1"), repo.thread("th").value.rows.map { it.id })
        assertEquals(1, server.requestCount)
    }

    @Test fun clearForgetsThePlace() = runBlocking {
        val cache = DiskCache(dir, io)
        cache.saveThread("th", listOf(msg("a")), hasMore = false, activeLeafId = null)
        settle(File(dir, "thread-th.json"))
        cache.clear()
        repeat(40) { if (!dir.exists()) return@repeat; delay(50) }
        assertFalse(dir.exists())
        assertNull(cache.peekThread("th"))
    }
}
