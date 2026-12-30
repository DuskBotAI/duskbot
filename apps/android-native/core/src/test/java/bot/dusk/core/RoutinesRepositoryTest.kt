package bot.dusk.core

import bot.dusk.core.data.Routine
import bot.dusk.core.data.RoutineRun
import bot.dusk.core.data.RoutineWords
import bot.dusk.core.data.RoutinesRepository
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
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
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.time.Instant
import java.time.ZoneId
import java.util.Locale

class RoutinesRepositoryTest {
    private val server = MockWebServer()
    private lateinit var repo: RoutinesRepository

    @Before fun up() {
        server.start()
        repo = RoutinesRepository(ApiClient(server.url("/"), { "t" }))
    }

    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun ok(body: String, code: Int = 200) = server.enqueue(json(code, body))
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject

    private val daily = """{"type":"daily","time":"09:00","weekdays":[0,1,2,3,4,5,6]}"""
    private fun routine(id: String, bot: String, extra: String = "") = """{"id":"$id","name":"R $id","botId":"$bot","enabled":true,"schedule":$daily$extra}"""

    @Test fun loadsEveryRoutineAndTheWeeksRuns() = runBlocking {
        ok("""{"routines":[${routine("r1", "b1")},${routine("r2", "b2")}],"runs":[{"id":"x1","routineId":"r1","routineName":"R r1","botId":"b1","status":"completed","scheduledFor":5,"manual":false,"createdAt":10,"threadId":"t9","extra":1}]}""")
        val now = 1_000_000_000_000L
        val snap = repo.load(now)
        val req = take()
        assertEquals("GET", req.method)
        assertEquals("/api/routines", req.url.encodedPath)
        assertEquals((now - RoutinesRepository.WEEK_MS).toString(), req.url.queryParameter("since"))
        assertEquals(listOf("r1", "r2"), snap.routines.map { it.id })
        val run = snap.runs.single()
        assertEquals("completed", run.status)
        assertEquals(10L, run.at)
        assertEquals("t9", run.threadId)
        assertNull(run.output)
    }

    @Test fun aMissingRunsListIsEmpty() = runBlocking {
        ok("""{"routines":[]}""")
        val snap = repo.load()
        assertTrue(snap.routines.isEmpty() && snap.runs.isEmpty())
    }

    @Test fun switchesRunsAndDeletes() = runBlocking {
        ok("""{"routine":${routine("r1", "b1").replace("\"enabled\":true", "\"enabled\":false")}}""")
        assertFalse(repo.setEnabled("r1", false).enabled)
        take().let {
            assertEquals("PATCH", it.method)
            assertEquals("/api/routines/r1", it.url.encodedPath)
            assertEquals(false, it.json()["enabled"]!!.jsonPrimitive.content.toBooleanStrict())
        }

        ok("""{"run":{"id":"x2","routineId":"r1","status":"queued","scheduledFor":3,"manual":true}}""", code = 201)
        val run = repo.run("r1")
        assertEquals("x2", run.id)
        assertTrue(run.manual)
        take().let { assertEquals("POST", it.method); assertEquals("/api/routines/r1/run", it.url.encodedPath) }

        ok("""{"ok":true}""")
        repo.delete("r1")
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/routines/r1", it.url.encodedPath) }
    }

    @Test fun failuresAreTyped() = runBlocking {
        ok("""{"error":"no such routine"}""", code = 404)
        try { repo.run("gone"); fail() } catch (e: DuskException.NotFound) { }
        ok("""{}""")
        try { repo.run("r1"); fail() } catch (e: DuskException.Protocol) { }
        try { repo.delete("../x"); fail() } catch (e: DuskException.Protocol) { }
    }

    @Test fun deletingARoutineAlreadyGoneIsDone() = runBlocking {
        ok("""{"error":"no such routine"}""", code = 404)
        repo.delete("gone")
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/routines/gone", it.url.encodedPath) }
        ok("""{"error":"locked"}""", code = 500)
        try { repo.delete("r1"); fail() } catch (e: DuskException.Http) { assertEquals(500, e.status) }
    }

    private fun run(status: String, at: Long, extra: Map<String, Any?> = emptyMap()) = RoutineRun(
        id = "x$at", routineId = "r1", status = status, scheduledFor = at,
        partial = extra["partial"] as Boolean?, goalStatus = extra["goal"] as String?, retried = extra["retried"] as String?,
    )

    @Test fun runsReadAsTheOldAppSaidThem() {
        assertEquals("Completed", RoutineWords.runLabel(run("completed", 1)))
        assertEquals("Missed", RoutineWords.runLabel(run("missed", 1)))
        assertEquals("Partly done", RoutineWords.runLabel(run("failed", 1, mapOf("partial" to true))))
        assertEquals("Needs your input", RoutineWords.runLabel(run("completed", 1, mapOf("goal" to "needs-input"))))
        assertEquals("Retried after a failure · Failed", RoutineWords.runLabel(run("failed", 1, mapOf("retried" to "failed"))))
        assertEquals("Queued", RoutineWords.runLabel(run("queued", 1, mapOf("retried" to "failed"))))
    }

    private fun parsed(json: String): Routine = DuskJson.decodeFromString(Routine.serializer(), json)

    @Test fun lastRunAndNextRun() {
        val utc = ZoneId.of("UTC")
        val at = Instant.parse("2026-12-12T09:00:00Z").toEpochMilli()
        val r = parsed(routine("r1", "b1", ""","nextRunAt":$at"""))
        val runs = listOf(run("failed", at - 100_000), run("completed", at - 1_000), RoutineRun("o", "other", status = "running", scheduledFor = at))
        assertEquals(listOf("completed", "failed"), RoutineWords.runsOf(r, runs).map { it.status })
        val last = RoutineWords.lastRun(r, runs, utc, Locale.US)!!
        assertTrue(last, last.startsWith("Last run Dec 12, ") && last.endsWith(" · Completed"))
        assertNull(RoutineWords.lastRun(r, emptyList(), utc, Locale.US))
        assertTrue(RoutineWords.next(r, utc, Locale.US).startsWith("Next Dec 12, "))
        assertEquals("Paused", RoutineWords.next(r.copy(enabled = false), utc, Locale.US))
        assertEquals("No next run scheduled", RoutineWords.next(r.copy(nextRunAt = null), utc, Locale.US))
        val once = parsed("""{"id":"o1","name":"Once","botId":"b1","enabled":false,"schedule":{"type":"once","at":5}}""")
        assertEquals("Finished schedule", RoutineWords.next(once, utc, Locale.US, now = 10))
    }

    @Test fun groupsByBotInHomeOrder() {
        val rs = listOf("r1" to "b2", "r2" to "b1", "r3" to "zz", "r4" to "b2").map { (id, bot) -> parsed(routine(id, bot)) }
        val groups = RoutineWords.byBot(rs, listOf("b1" to "Nova", "b2" to "Quill"))
        assertEquals(listOf("Nova", "Quill", "Other bots"), groups.map { it.first })
        assertEquals(listOf("r1", "r4"), groups[1].second.map { it.id })
        assertEquals(listOf("r3"), groups[2].second.map { it.id })
    }
}
