package bot.dusk.core

import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.data.ProfileRepository
import bot.dusk.core.data.Routine
import bot.dusk.core.data.Skill
import bot.dusk.core.data.scheduleWords
import bot.dusk.core.model.FreshSession
import bot.dusk.core.model.LimitMode
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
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

class ProfileRepositoryTest {
    private val server = MockWebServer()
    private lateinit var home: HomeRepository
    private lateinit var repo: ProfileRepository

    @Before fun up() {
        server.start()
        val api = ApiClient(server.url("/"), { "t" })
        home = HomeRepository(api)
        repo = ProfileRepository(api, home)
    }

    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun ok(body: String) = server.enqueue(json(200, body))
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject
    private fun RecordedRequest.path() = url.encodedPath
    private fun bot(extra: String = "", tasks: String = """[{"threadId":"t1","title":"First"},{"threadId":"t2","title":"Second"}]""") =
        """{"id":"b1","threadId":"t1","name":"Nova","tasks":$tasks$extra}"""

    private fun loadHome(botJson: String = bot()) = runBlocking {
        ok("""{"bots":[$botJson]}""")
        ok("""{"prefs":{}}""")
        home.refresh()
        take(); take()
    }

    @Test fun readsTheProfileFieldsOfABot() {
        loadHome(bot(""","soul":"Be kind","memoryEnabled":false,"freshSession":{"idleHours":6},"compactAt":0.7,"cwd":"/w","fallback":[{"instanceId":"codex","model":"gpt"}],"limitMode":"ask","voice":"v1","yourAccess":"edit""""))
        val b = home.state.value.bots.single()
        assertEquals("Be kind", b.soul)
        assertEquals(false, b.memoryEnabled)
        assertEquals(6.0, b.freshSession!!.idleHours)
        assertFalse(b.freshSession.daily)
        assertEquals(0.7, b.compactAt)
        assertEquals("/w", b.cwd)
        assertEquals("codex", b.fallback!!.single().instanceId)
        assertEquals(LimitMode.ASK, b.limitMode)
        assertEquals("v1", b.voice)
        assertEquals("edit", b.yourAccess)
        assertEquals("""{"every":"day"}""", FreshSession.day().toString())
        assertEquals("""{"idleHours":24.0}""", FreshSession.idle(24.0).toString())
    }

    @Test fun patchBotSendsTheFieldsShowsThemAtOnceAndTakesTheAnswer() = runBlocking {
        loadHome()
        ok("""{"bot":${bot(""","soul":"Server soul","limitMode":"free"""")}}""")
        val answer = repo.patchBot("b1", buildJsonObject { put("soul", "Mine"); put("limitMode", "free") })
        val r = take()
        assertEquals("PATCH", r.method)
        assertEquals("/api/bots/b1", r.path())
        assertEquals("Mine", r.json()["soul"]!!.jsonPrimitive.content)
        assertEquals("Server soul", answer!!.soul)
        assertEquals("Server soul", home.state.value.bots.single().soul)
    }

    @Test fun aRefusedPatchPutsTheBotBack() = runBlocking {
        loadHome(bot(""","soul":"Old""""))
        server.enqueue(json(409, """{"error":"stop this bot's turn first","code":"bot_busy"}"""))
        try {
            repo.patchBot("b1", buildJsonObject { put("soul", "New"); put("memoryEnabled", false) })
            fail("expected a conflict")
        } catch (e: DuskException.Conflict) {
            assertEquals("bot_busy", e.code)
        }
        take()
        assertEquals("Old", home.state.value.bots.single().soul)
        assertNull(home.state.value.bots.single().memoryEnabled)
    }

    @Test fun mergedDropsNullsAndIgnoresUnknownFields() {
        loadHome(bot(""","cwd":"/a","voice":"v""""))
        val b = home.state.value.bots.single()
        val next = HomeRepository.merged(b.serializerFor(), b, buildJsonObject { put("cwd", kotlinx.serialization.json.JsonNull); put("mainThreadChoice", "t2"); put("name", "Kai") })
        assertNull(next.cwd)
        assertEquals("v", next.voice)
        assertEquals("Kai", next.name)
        assertEquals(b, HomeRepository.merged(b.serializerFor(), b, buildJsonObject { put("name", buildJsonObject { }) }))
    }

    private fun bot.dusk.core.model.WireBot.serializerFor() = bot.dusk.core.model.WireBot.serializer()

    @Test fun patchThreadRenamesAndArchivesThroughTheConversationRoute() = runBlocking {
        loadHome()
        ok("""{"task":{"threadId":"t2","title":"Renamed","archivedAt":5},"bot":${bot(tasks = """[{"threadId":"t1","title":"First"},{"threadId":"t2","title":"Renamed","archivedAt":5}]""")}}""")
        val answer = repo.patchThread("b1", "t2", buildJsonObject { put("title", "Renamed"); put("archivedAt", 5) })
        val r = take()
        assertEquals("PATCH", r.method)
        assertEquals("/api/bots/b1/tasks/t2", r.path())
        assertEquals("Renamed", r.json()["title"]!!.jsonPrimitive.content)
        assertEquals(5L, answer.task!!.archivedAt)
        assertEquals("Renamed", home.state.value.bots.single().tasks!!.first { it.threadId == "t2" }.title)
    }

    @Test fun aRefusedThreadPatchRollsBack() = runBlocking {
        loadHome()
        server.enqueue(json(403, """{"error":"not yours"}"""))
        assertTrue(runCatching { repo.patchThread("b1", "t2", buildJsonObject { put("title", "X") }) }.isFailure)
        take()
        assertEquals("Second", home.state.value.bots.single().tasks!!.first { it.threadId == "t2" }.title)
    }

    @Test fun openThreadPostsTheSwitchWithAPageSize() = runBlocking {
        loadHome()
        ok("""{"bot":{"id":"b1","threadId":"t2","name":"Nova","tasks":[{"threadId":"t1"},{"threadId":"t2"}],"messages":[{"id":"m1","role":"user","text":"hi","at":1}]}}""")
        val b = repo.openThread("b1", "t2")
        val r = take()
        assertEquals("POST", r.method)
        assertEquals("/api/bots/b1/tasks/t2", r.path())
        assertEquals("50", r.url.queryParameter("messages"))
        assertEquals("t2", b.threadId)
        assertEquals(1, b.messages!!.size)
        assertEquals("t2", home.state.value.bots.single().threadId)
        assertNull(home.state.value.bots.single().messages)
    }

    @Test fun deleteThreadSendsDeleteAndTakesTheBot() = runBlocking {
        loadHome()
        ok("""{"bot":${bot(tasks = """[{"threadId":"t1","title":"First"}]""")}}""")
        repo.deleteThread("b1", "t2")
        val r = take()
        assertEquals("DELETE", r.method)
        assertEquals("/api/bots/b1/tasks/t2", r.path())
        assertEquals(listOf("t1"), home.state.value.bots.single().tasks!!.map { it.threadId })
    }

    @Test fun aBusyThreadIsNotDeleted() = runBlocking {
        loadHome()
        server.enqueue(json(409, """{"error":"busy"}"""))
        assertTrue(runCatching { repo.deleteThread("b1", "t2") }.exceptionOrNull() is DuskException.Conflict)
        take()
        assertEquals(listOf("t1", "t2"), home.state.value.bots.single().tasks!!.map { it.threadId })
    }

    @Test fun deleteThreadsPostsTheIdsAndReportsRefusals() = runBlocking {
        loadHome()
        ok("""{"bot":${bot(tasks = """[{"threadId":"t1","title":"First"}]""")},"deleted":["t2"],"refused":[{"threadId":"t1","reason":"busy"}]}""")
        val result = repo.deleteThreads("b1", listOf("t1", "t2", "t2"))
        val r = take()
        assertEquals("POST", r.method)
        assertEquals("/api/bots/b1/tasks/delete", r.path())
        assertEquals(listOf("t1", "t2"), r.json()["threadIds"]!!.jsonArray.map { it.jsonPrimitive.content })
        assertEquals(listOf("t2"), result.deleted)
        assertEquals("busy", result.refused.single().reason)
    }

    @Test fun manyThreadsGoInBatchesOf500() = runBlocking {
        loadHome()
        ok("""{"deleted":[],"refused":[]}""")
        ok("""{"deleted":[],"refused":[]}""")
        repo.deleteThreads("b1", (1..501).map { "t$it" })
        assertEquals(500, take().json()["threadIds"]!!.jsonArray.size)
        assertEquals(1, take().json()["threadIds"]!!.jsonArray.size)
    }

    @Test fun duplicateCreatesWithRestrictionsThenPatchesTheProfile() = runBlocking {
        loadHome()
        val source = """{"id":"b1","threadId":"t1","name":"Nova","title":"Helper","description":"Does things","soul":"Be kind","color":"blue","mascotBody":"round",
            "visibility":{"people":["a@b.test"]},"toolScope":{"allow":[]},"helperModel":false,"voice":"v1","notifications":true,"avatarUrl":null,
            "modelSelection":{"instanceId":"claude","model":"opus"}}"""
        ok("""{"bots":[$source]}""")
        server.enqueue(json(201, """{"bot":{"id":"b2","threadId":"t9","name":"Nova copy"}}"""))
        ok("""{"bot":{"id":"b2","threadId":"t9","name":"Nova copy","soul":"Be kind","title":"Helper"}}""")
        val copy = repo.duplicateBot(home.state.value.bots.single())
        val read = take()
        assertEquals("/api/bots", read.path())
        assertEquals("0", read.url.queryParameter("messages"))
        val create = take().json()
        assertEquals("Nova copy", create["name"]!!.jsonPrimitive.content)
        assertEquals("blue", create["color"]!!.jsonPrimitive.content)
        assertEquals("round", create["mascotBody"]!!.jsonPrimitive.content)
        assertTrue("visibility" in create)
        assertEquals(buildJsonObject { putJsonArray("allow") { } }, create["settings"]!!.jsonObject["toolScope"])
        assertEquals(JsonPrimitive(false), create["settings"]!!.jsonObject["helperModel"])
        val patch = take()
        assertEquals("PATCH", patch.method)
        assertEquals("/api/bots/b2", patch.path())
        val p = patch.json()
        assertEquals("Be kind", p["soul"]!!.jsonPrimitive.content)
        assertEquals("v1", p["voice"]!!.jsonPrimitive.content)
        assertEquals(kotlinx.serialization.json.JsonNull, p["avatarUrl"])
        assertFalse("vpsAlias" in p)
        assertFalse("visibility" in p)
        assertEquals("b2", copy.id)
        assertEquals("Be kind", copy.soul)
        assertTrue(home.state.value.bots.any { it.id == "b2" })
    }

    @Test fun anOpenBotIsCopiedWithoutRestrictions() {
        val body = ProfileRepository.duplicateCreateRequest(DuskJson.parseToJsonElement("""{"name":"A","visibility":"everyone","helperModel":true,"color":""}""").jsonObject)
        assertEquals(buildJsonObject { put("name", "A copy") }, body)
    }

    @Test fun routinesAreFilteredToTheBot() = runBlocking {
        ok("""{"routines":[{"id":"r1","name":"Digest","botId":"b1","enabled":true,"schedule":{"type":"daily","time":"09:00","weekdays":[0,1,2,3,4,5,6]},"prompt":"p","nextRunAt":10,"target":"bot"},
            {"id":"r2","name":"Other","botId":"b2","enabled":false,"schedule":{"type":"once","at":1}}],"runs":[]}""")
        val list = repo.routines("b1")
        val r = take()
        assertEquals("GET", r.method)
        assertEquals("/api/routines", r.path())
        assertEquals(listOf("r1"), list.map { it.id })
        assertEquals(10L, list.single().nextRunAt)
    }

    @Test fun routineSwitchRunAndDelete() = runBlocking {
        ok("""{"routine":{"id":"r1","name":"Digest","botId":"b1","enabled":false,"schedule":{"type":"once","at":1}}}""")
        assertFalse(repo.setRoutineEnabled("r1", false).enabled)
        take().let {
            assertEquals("PATCH", it.method)
            assertEquals("/api/routines/r1", it.path())
            assertEquals(JsonPrimitive(false), it.json()["enabled"])
        }
        server.enqueue(json(201, """{"run":{"id":"run1"}}"""))
        repo.runRoutine("r1")
        take().let { assertEquals("POST", it.method); assertEquals("/api/routines/r1/run", it.path()) }
        ok("""{"ok":true}""")
        repo.deleteRoutine("r1")
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/routines/r1", it.path()) }
    }

    private val memoryText = "# Memory\n- Likes tea\n- 2026-01-02 · ~~Old fact~~\n* Lives in Pune\n"
    private fun memoryAnswer(index: String = memoryText, hash: String = "h1") = DuskJson.encodeToString(JsonObject.serializer(), buildJsonObject {
        put("topics", kotlinx.serialization.json.JsonArray(emptyList()))
        putJsonArray("notes") {
            add(buildJsonObject { put("path", "MEMORY.md"); put("text", index); put("hash", hash); put("exists", true) })
            add(buildJsonObject { put("path", "memory/work-notes.md"); put("text", "---\ntitle: \"Work\"\n---\nShips on Fridays\n"); put("hash", "w1"); put("exists", true) })
        }
    })
    private fun doc(text: String, hash: String) = DuskJson.encodeToString(JsonObject.serializer(), buildJsonObject {
        put("path", "MEMORY.md"); put("text", text); put("hash", hash); put("exists", true)
    })

    @Test fun memoryReadsNotesFromEveryFile() = runBlocking {
        ok(memoryAnswer())
        val notes = repo.memory("b1")
        val r = take()
        assertEquals("/api/bots/b1/memory", r.path())
        assertTrue(r.url.queryParameterNames.contains("notes"))
        assertEquals(listOf("Likes tea", "Lives in Pune", "Ships on Fridays"), notes.notes.map { it.text })
        assertEquals(listOf(1, 3, null), notes.notes.map { it.line })
        assertEquals("Work", notes.notes.last().topic)
        assertNull(notes.notes.first().topic)
        assertTrue(notes.canAdd)
    }

    @Test fun teamMemoryReadsTheOwnLayer() = runBlocking {
        ok(memoryAnswer())
        repo.memory("b1", mine = true)
        assertEquals("/api/bots/b1/memory/mine", take().path())
    }

    @Test fun forgetFindsTheNoteAgainAndWritesOverTheHashRead() = runBlocking {
        ok(memoryAnswer())
        val note = repo.memory("b1").notes.first { it.text == "Lives in Pune" }
        take()
        // the bot added a line above it since the list was read
        ok(doc("# Memory\n- New one\n- Likes tea\n- 2026-01-02 · ~~Old fact~~\n* Lives in Pune\n", "h2"))
        ok("""{"ok":true}""")
        ok(memoryAnswer("# Memory\n- New one\n- Likes tea\n", "h3"))
        val after = repo.forgetNote("b1", note)
        val read = take()
        assertEquals("/api/bots/b1/memory/file", read.path())
        assertEquals("MEMORY.md", read.url.queryParameter("path"))
        val put = take()
        assertEquals("PUT", put.method)
        assertEquals("/api/bots/b1/memory/file", put.path())
        assertEquals("h2", put.json()["expectedHash"]!!.jsonPrimitive.content)
        assertEquals("# Memory\n- New one\n- Likes tea\n- 2026-01-02 · ~~Old fact~~\n", put.json()["text"]!!.jsonPrimitive.content)
        assertEquals(listOf("New one", "Likes tea"), after.notes.filter { it.topic == null }.map { it.text })
    }

    @Test fun forgetRetriesOnAConflict() = runBlocking {
        ok(memoryAnswer())
        val note = repo.memory("b1").notes.first()
        take()
        ok(doc(memoryText, "h1"))
        server.enqueue(json(409, """{"error":"changed","code":"conflict"}"""))
        ok(doc("- Likes tea\n- Extra\n", "h9"))
        ok("""{"ok":true}""")
        ok(memoryAnswer("- Extra\n", "h10"))
        repo.forgetNote("b1", note)
        take(); take(); take()
        val second = take()
        assertEquals("h9", second.json()["expectedHash"]!!.jsonPrimitive.content)
        assertEquals("- Extra\n", second.json()["text"]!!.jsonPrimitive.content)
    }

    @Test fun forgettingAWholeTopicFileDeletesIt() = runBlocking {
        ok(memoryAnswer())
        val note = repo.memory("b1").notes.last()
        take()
        ok(DuskJson.encodeToString(JsonObject.serializer(), buildJsonObject { put("path", "memory/work-notes.md"); put("text", "---\ntitle: \"Work\"\n---\nShips on Fridays\n"); put("hash", "w1"); put("exists", true) }))
        ok("""{"ok":true}""")
        ok(memoryAnswer())
        repo.forgetNote("b1", note)
        take()
        val del = take()
        assertEquals("DELETE", del.method)
        assertEquals("memory/work-notes.md", del.url.queryParameter("path"))
    }

    @Test fun addNoteAppendsABulletWithTheHash() = runBlocking {
        ok(doc("# Memory\n- Likes tea\n\n", "h1"))
        ok("""{"ok":true}""")
        ok(memoryAnswer())
        repo.addNote("b1", "  Prefers\n mornings ")
        assertEquals("MEMORY.md", take().url.queryParameter("path"))
        val put = take().json()
        assertEquals("# Memory\n- Likes tea\n- Prefers mornings\n", put["text"]!!.jsonPrimitive.content)
        assertEquals("h1", put["expectedHash"]!!.jsonPrimitive.content)
        assertEquals("MEMORY.md", put["path"]!!.jsonPrimitive.content)
    }

    @Test fun addingTheSameNoteTwiceWritesNothing() = runBlocking {
        ok(doc("- Likes tea\n", "h1"))
        ok(memoryAnswer())
        repo.addNote("b1", "Likes tea")
        take()
        assertEquals("/api/bots/b1/memory", take().path())
    }

    @Test fun skillsListSwitchRemoveAndAdd() = runBlocking {
        ok("""{"skills":[{"name":"pdf","description":"Reads PDFs","enabled":true,"origin":"private","warnings":[]},{"name":"git","enabled":false,"origin":"native"}],"staged":[]}""")
        val skills = repo.skills("b1")
        assertEquals("/api/bots/b1/skills", take().path())
        assertEquals(listOf("pdf", "git"), skills.map { it.name })
        assertTrue(skills[0].removable)
        assertFalse(skills[1].switchable)

        ok("""{"skill":{"name":"pdf","description":"Reads PDFs","enabled":false}}""")
        assertEquals(false, repo.setSkillEnabled("b1", "pdf", false)!!.enabled)
        take().let {
            assertEquals("PATCH", it.method)
            assertEquals("/api/bots/b1/skills/pdf", it.path())
            assertEquals(JsonPrimitive(false), it.json()["enabled"])
        }

        ok("""{"ok":true}""")
        repo.removeSkill("b1", "pdf")
        take().let { assertEquals("DELETE", it.method); assertEquals("/api/bots/b1/skills/pdf", it.path()) }

        server.enqueue(json(201, """{"installed":[{"name":"docx","enabled":false}],"errors":[]}"""))
        ok("""{"skills":[{"name":"docx","enabled":false,"origin":"private"}]}""")
        val after = repo.addSkill("b1", " owner/repo ")
        take().let {
            assertEquals("POST", it.method)
            assertEquals("/api/bots/b1/skills", it.path())
            assertEquals("owner/repo", it.json()["source"]!!.jsonPrimitive.content)
        }
        take()
        assertEquals(listOf("docx"), after.map { it.name })
    }

    @Test fun aLibrarySkillIsUnassignedNotDeleted() = runBlocking {
        ok("""{"skills":[],"assignedSkills":["a","lib"]}""")
        ok("""{"assignedSkills":["a"]}""")
        repo.removeSkill("b1", Skill("lib", origin = "library"))
        take()
        val put = take()
        assertEquals("PUT", put.method)
        assertEquals("/api/bots/b1/skills-library", put.path())
        assertEquals(listOf("a"), put.json()["skills"]!!.jsonArray.map { it.jsonPrimitive.content })
    }

    @Test fun voicesReadTheLabelAndKeepTheCurrentOne() = runBlocking {
        ok("""{"voices":[{"id":"v1","label":"Ava","description":"warm"}]}""")
        val voices = repo.voices("v9")
        val r = take()
        assertEquals("/api/tts/voices", r.path())
        assertEquals("v9", r.url.queryParameter("current"))
        assertEquals("Ava", voices.single().name)
        ok("""{"voices":[],"error":"no key"}""")
        val failed = runCatching { repo.voices() }.exceptionOrNull()
        assertTrue(failed is DuskException.Http && failed.code == "voices_unavailable")
        assertNull(take().url.queryParameter("current"))
    }

    @Test fun idsThatAreNotIdsNeverReachThePath() = runBlocking {
        assertTrue(runCatching { repo.deleteThread("b1", "../x") }.exceptionOrNull() is IllegalArgumentException)
        assertTrue(runCatching { repo.removeSkill("b1", "a/b") }.exceptionOrNull() is IllegalArgumentException)
        assertEquals(0, server.requestCount)
    }

    private fun words(schedule: String, zone: String = "Asia/Kolkata") =
        scheduleWords(DuskJson.parseToJsonElement(schedule).jsonObject, ZoneId.of(zone), Locale.US, Instant.parse("2026-12-10T00:00:00Z"))
            .replace(' ', ' ')

    @Test fun schedulesInPlainWords() {
        assertEquals("Every day at 9:00 AM", words("""{"type":"daily","time":"09:00","weekdays":[0,1,2,3,4,5,6]}"""))
        assertEquals("Every weekday at 8:30 AM", words("""{"type":"daily","time":"08:30","weekdays":[1,2,3,4,5]}"""))
        assertEquals("Weekly on Monday at 6:15 PM", words("""{"type":"daily","time":"18:15","weekdays":[1]}"""))
        assertEquals("Mon, Wed at 7:00 AM", words("""{"type":"daily","time":"07:00","weekdays":[3,1]}"""))
        assertEquals("Every 2 hours", words("""{"type":"interval","everyMinutes":120,"anchorAt":0}"""))
        assertEquals("Every 15 minutes · weekdays · 9:00 AM–5:00 PM", words("""{"type":"interval","everyMinutes":15,"anchorAt":0,"weekdays":[1,2,3,4,5],"window":{"start":"09:00","end":"17:00"}}"""))
        assertEquals("Every hour", words("""{"type":"interval","everyMinutes":60,"anchorAt":0}"""))
        // 2026-12-12 04:30 UTC is 10:00 in India
        assertEquals("Once on Dec 12 at 10:00 AM", words("""{"type":"once","at":${Instant.parse("2026-12-12T04:30:00Z").toEpochMilli()}}"""))
        assertEquals("Once on Jan 3, 2027 at 10:00 AM", words("""{"type":"once","at":${Instant.parse("2027-01-03T04:30:00Z").toEpochMilli()}}"""))
        assertEquals("Every 5 minutes", words("""{"type":"cron","expression":"*/5 * * * *","timeZone":"UTC"}"""))
        assertEquals("Every hour at :15 on weekdays", words("""{"type":"cron","expression":"15 * * * 1-5","timeZone":"UTC"}"""))
        assertEquals("Every 3 hours", words("""{"type":"cron","expression":"0 */3 * * *","timeZone":"UTC"}"""))
        assertEquals("Every day at 9:00 UTC", words("""{"type":"cron","expression":"0 9 * * *","timeZone":"Etc/UTC"}"""))
        assertEquals("Weekly on Friday at 17:30 UK time", words("""{"type":"cron","expression":"30 17 * * FRI","timeZone":"Europe/London"}"""))
        assertEquals("Monthly on the last Friday at 9:00 Pacific time", words("""{"type":"cron","expression":"0 9 * * 5#L","timeZone":"America/Los_Angeles"}"""))
        assertEquals("Cron 0 9 1-7 * * UTC", words("""{"type":"cron","expression":"0 9 1-7 * *","timeZone":"UTC"}"""))
        assertEquals("When your Claude limit resets", words("""{"type":"limit_reset","engine":"claude","repeat":"once","at":null}"""))
        assertEquals("Each time your OpenCode Go limit resets", words("""{"type":"limit_reset","engine":"opencodeGo","repeat":"every_reset","at":null}"""))
        assertEquals("On a schedule", words("""{"type":"future"}"""))
        val routine = Routine("r", "R", "b", true, DuskJson.parseToJsonElement("""{"type":"interval","everyMinutes":1,"anchorAt":0}""").jsonObject)
        assertEquals("Every minute", routine.scheduleWords(ZoneId.of("UTC"), Locale.US))
    }
}
