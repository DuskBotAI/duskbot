package bot.dusk.core

import bot.dusk.core.data.LATEST_APK_URL
import bot.dusk.core.data.LatestFeed
import bot.dusk.core.data.AndroidBuild
import bot.dusk.core.data.NoteGroup
import bot.dusk.core.data.PhoneCheck
import bot.dusk.core.data.ReleaseItem
import bot.dusk.core.data.ServerCheck
import bot.dusk.core.data.ServerUpdateCheck
import bot.dusk.core.data.UpdateAct
import bot.dusk.core.data.UpdatesRepository
import bot.dusk.core.data.ComposeStatus
import bot.dusk.core.data.ApplyOutcome
import bot.dusk.core.data.apkBehind
import bot.dusk.core.data.compareRelease
import bot.dusk.core.data.groupChanges
import bot.dusk.core.data.parseChangelog
import bot.dusk.core.data.phoneRow
import bot.dusk.core.data.releasesFor
import bot.dusk.core.data.serverRow
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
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

class UpdatesRepositoryTest {
    private val server = MockWebServer()
    private lateinit var place: ApiClient
    private lateinit var repo: UpdatesRepository

    @Before fun up() {
        server.start()
        place = ApiClient(server.url("/"), { "t" })
        repo = UpdatesRepository(base = server.url("/releases/"))
    }

    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun answer(code: Int, body: String) = server.enqueue(json(code, body))
    private fun take(): RecordedRequest = server.takeRequest()

    private val changelog = """
        {"v":1,"releases":[
          {"version":"0.2.40","date":"2026-12-01","title":"Faster","items":[
            {"text":"Desktop only","area":"desktop"},
            {"text":"Phone  thing","area":"phone","kind":"new","icon":"phone","pr":12},
            {"text":"Server thing","area":"server","kind":"fixed","issue":-3}
          ]},
          {"version":"0.2.41","items":[{"text":"Everywhere","area":"all","kind":"odd"}]},
          {"version":"bad","items":[{"text":"x","area":"phone"}]},
          {"version":"0.2.39","items":[]}
        ]}
    """.trimIndent()

    @Test fun latestReadsTheFeedWithoutAToken() = runBlocking {
        answer(200, """{"version":"0.2.41","android":{"version":"0.2.41","code":241,"url":"https://github.com/DuskBotAI/duskbot-releases/releases/download/v0.2.41/DuskBot.apk"}}""")
        val feed = repo.latest()!!
        val req = take()
        assertEquals("GET", req.method)
        assertEquals("/releases/latest.json", req.url.encodedPath)
        assertNull(req.headers["Authorization"])
        assertEquals("0.2.41", feed.version)
        assertEquals(AndroidBuild("0.2.41", 241, "https://github.com/DuskBotAI/duskbot-releases/releases/download/v0.2.41/DuskBot.apk"), feed.android)
    }

    @Test fun latestKeepsApkLinksOnTheReleaseHostsOnly() = runBlocking {
        answer(200, """{"android":{"version":"0.2.41","url":"https://evil.example/DuskBot.apk"}}""")
        val feed = repo.latest()!!
        assertNull(feed.version)
        assertEquals(LATEST_APK_URL, feed.android!!.url)
        assertNull(feed.android!!.code)
    }

    @Test fun latestIsNullWhenMissingOrBroken() = runBlocking {
        answer(404, "{}")
        assertNull(repo.latest())
        answer(500, """{"error":"down"}""")
        assertNull(repo.latest())
        answer(200, "not json")
        assertNull(repo.latest())
    }

    @Test fun latestWithoutAnAndroidPartSaysNothing() = runBlocking {
        answer(200, """{"version":"0.2.41","android":{"version":"nope"}}""")
        assertNull(repo.latest()!!.android)
    }

    @Test fun apkBehindUsesTheBuildNumberWhenBothSayOne() {
        val feed = LatestFeed("0.2.41", AndroidBuild("0.2.41", 241, LATEST_APK_URL))
        assertTrue(apkBehind(feed, "0.2.41", 240))
        assertFalse(apkBehind(feed, "0.1.0", 241))
        assertTrue(apkBehind(feed, "0.2.40", null))
        assertFalse(apkBehind(feed, "0.2.41", null))
        assertFalse(apkBehind(feed, "dev", null))
        assertFalse(apkBehind(LatestFeed(null, null), "0.0.1", 1))
        assertTrue(apkBehind(LatestFeed(null, AndroidBuild("0.2.41", null, LATEST_APK_URL)), "0.2.9", 999))
    }

    @Test fun compareReleaseIsNumeric() {
        assertTrue(compareRelease("0.2.10", "0.2.9") > 0)
        assertEquals(0, compareRelease("1.0.0", "1.0.0"))
        assertTrue(compareRelease("x", "0.0.0") < 0)
    }

    @Test fun changelogReadsDuskBotFirstNewestFirst() = runBlocking {
        answer(200, changelog)
        val releases = repo.changelog(place)
        assertEquals("/releases/changelog.json", take().url.encodedPath)
        assertEquals(listOf("0.2.41", "0.2.40"), releases.map { it.version })
        val older = releases[1]
        assertEquals("2026-12-01", older.date)
        assertEquals("Faster", older.title)
        assertEquals(ReleaseItem("Phone thing", "phone", "new", "phone", null, 12), older.items[1])
        assertNull(older.items[2].issue)
        assertEquals("all", releases[0].items[0].area)
        assertNull(releases[0].items[0].kind)
    }

    @Test fun changelogFallsBackToThePlace() = runBlocking {
        answer(404, "{}")
        answer(200, changelog)
        val releases = repo.changelog(place)
        assertEquals("/releases/changelog.json", take().url.encodedPath)
        val viaPlace = take()
        assertEquals("GET", viaPlace.method)
        assertEquals("/api/updates/changelog", viaPlace.url.encodedPath)
        assertEquals("Bearer t", viaPlace.headers["Authorization"])
        assertEquals(2, releases.size)
    }

    @Test fun changelogFailsWhenNeitherCanBeRead() = runBlocking {
        answer(500, "{}")
        answer(502, """{"error":"no"}""")
        try { repo.changelog(place); fail() } catch (e: DuskException.Http) { assertEquals(502, e.status) }
        answer(500, "{}")
        try { repo.changelog(null); fail() } catch (e: DuskException.Http) { assertEquals(500, e.status) }
    }

    @Test fun changelogIsEmptyOnlyWhenOneWasReadWithNone() = runBlocking {
        answer(404, "{}")
        answer(200, """{"v":1,"releases":[]}""")
        assertTrue(repo.changelog(place).isEmpty())
        answer(200, """{"v":1,"releases":[]}""")
        answer(502, """{"error":"no"}""")
        assertTrue(repo.changelog(place).isEmpty())
        answer(404, "{}")
        assertTrue(repo.changelog(null).isEmpty())
        answer(404, "{}")
        answer(503, """{"error":"no"}""")
        try { repo.changelog(place); fail() } catch (e: DuskException.Http) { assertEquals(503, e.status) }
    }

    @Test fun phoneAreasKeepPhoneServerAndAll() {
        val releases = releasesFor(parseChangelog(DuskJson.parseToJsonElement(changelog)))
        assertEquals(listOf("Everywhere"), releases[0].items.map { it.text })
        assertEquals(listOf("Phone thing", "Server thing"), releases[1].items.map { it.text })
        assertTrue(releasesFor(parseChangelog(DuskJson.parseToJsonElement("""{"releases":[{"version":"1.0.0","items":[{"text":"d","area":"desktop"}]}]}"""))).isEmpty())
    }

    @Test fun groupChangesUnderNewBetterFixed() {
        val plain = listOf(ReleaseItem("a", "phone"), ReleaseItem("b", "server"))
        assertEquals(listOf(NoteGroup(null, plain)), groupChanges(plain))
        val mixed = listOf(ReleaseItem("f", "phone", "fixed"), ReleaseItem("u", "phone"), ReleaseItem("n", "phone", "new"))
        assertEquals(listOf("new", "better", "fixed"), groupChanges(mixed).map { it.kind })
        assertEquals(listOf("u"), groupChanges(mixed)[1].items.map { it.text })
        assertTrue(groupChanges(emptyList()).isEmpty())
    }

    @Test fun checkParsesTheServerAnswer() = runBlocking {
        answer(200, """{"current":"0.2.40","install":"docker","latest":"0.2.41","available":true,"command":"docker compose pull","compose":{"supported":true,"automatic":false,"phase":"idle"},"extra":1}""")
        val check = repo.check(place)
        val req = take()
        assertEquals("GET", req.method)
        assertEquals("/api/updates/check", req.url.encodedPath)
        assertEquals("0.2.41", check.latest)
        assertTrue(check.available)
        assertEquals(ComposeStatus(supported = true, automatic = false, phase = "idle"), check.compose)

        answer(200, """{"current":"0.2.40","install":"npm","available":false}""")
        val bare = repo.check(place)
        assertNull(bare.latest)
        assertNull(bare.compose)
        assertNull(bare.command)
    }

    @Test fun checkFailureIsTyped() = runBlocking {
        answer(502, """{"error":"Could not check for updates: offline"}""")
        try {
            repo.check(place)
            fail()
        } catch (e: DuskException.Http) {
            assertEquals(502, e.status)
        }
    }

    @Test fun applyPostsAnEmptyObject() = runBlocking {
        answer(202, """{"supported":true,"automatic":false,"phase":"updating"}""")
        assertEquals("updating", repo.apply(place).phase)
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/updates/apply", req.url.encodedPath)
        assertEquals("{}", req.body!!.utf8())

        answer(409, """{"error":"This installation is updated by its operator."}""")
        try {
            repo.apply(place)
            fail()
        } catch (e: DuskException.Conflict) {
            assertTrue(e.detail.contains("operator"))
        }
    }

    @Test fun applyThenPollUntilTheUpdaterIsDone() = runBlocking {
        val before = ServerUpdateCheck(current = "0.2.40", install = "docker", latest = "0.2.41", available = true, compose = ComposeStatus(supported = true))
        answer(202, """{"supported":true,"phase":"updating"}""")
        repo.apply(place)
        take()
        answer(200, """{"current":"0.2.40","compose":{"supported":true,"phase":"updating"}}""")
        answer(502, """{"error":"restarting"}""")
        answer(200, """{"current":"0.2.41","compose":{"supported":true,"phase":"updated"}}""")
        val outcome = repo.waitForUpdate(place, before, everyMs = 1)
        repeat(3) { take().let { assertEquals("GET", it.method); assertEquals("/api/updates/compose", it.url.encodedPath) } }
        val done = outcome as ApplyOutcome.Done
        assertEquals("0.2.41", done.check.current)
        assertFalse(done.check.available)
        assertEquals("You're up to date", serverRow(ServerCheck.Done(done.check)).detail)
    }

    @Test fun aFailedUpdateKeepsTheUpdatersWords() = runBlocking {
        val before = ServerUpdateCheck(current = "0.2.40", latest = "0.2.41", available = true)
        answer(200, """{"current":"0.2.40","compose":{"supported":true,"phase":"failed","message":"The new image did not start."}}""")
        val outcome = repo.waitForUpdate(place, before, everyMs = 1)
        assertEquals(ApplyOutcome.Failed("The new image did not start."), outcome)
        val row = serverRow(ServerCheck.ApplyFailed("The new image did not start."))
        assertEquals("The new image did not start.", row.detail)
        assertEquals(UpdateAct.Check, row.act)
    }

    @Test fun aServerThatStaysSilentIsLost() = runBlocking {
        var clock = 0L
        repeat(3) { answer(502, """{"error":"gone"}""") }
        val outcome = repo.waitForUpdate(place, ServerUpdateCheck(current = "0.2.40"), everyMs = 1, lostMs = 100, now = { clock.also { clock += 60 } })
        assertEquals(ApplyOutcome.Lost, outcome)
    }

    @Test fun anUpdateStillGoingShowsAsUpdatingAndOnlyTheOwnerGetsUpdateNow() {
        val out = ServerUpdateCheck(current = "0.2.40", install = "docker", latest = "0.2.41", available = true, compose = ComposeStatus(supported = true, phase = "updating"))
        assertEquals("Updating server…", serverRow(ServerCheck.Done(out)).detail)
        val idle = out.copy(compose = ComposeStatus(supported = true), releaseUrl = "https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.41")
        assertEquals(UpdateAct.Apply, serverRow(ServerCheck.Done(idle)).act)
        assertEquals(UpdateAct.Release, serverRow(ServerCheck.Done(idle), canApply = false).act)
    }

    @Test fun phoneRowSaysWhatToDo() {
        assertEquals("Checking…", phoneRow(PhoneCheck.Checking, "0.2.40", 240).value)
        val failed = phoneRow(PhoneCheck.Done(null), "0.2.40", 240)
        assertEquals(UpdateAct.Check, failed.act)
        assertEquals("dusk bot 0.2.40", failed.label)
        val behind = phoneRow(PhoneCheck.Done(LatestFeed("0.2.41", AndroidBuild("0.2.41", 241, LATEST_APK_URL))), "0.2.40", 240)
        assertEquals(UpdateAct.Download, behind.act)
        assertEquals("0.2.41 is out", behind.detail)
        assertEquals(LATEST_APK_URL, behind.url)
        val current = phoneRow(PhoneCheck.Done(LatestFeed("0.2.41", AndroidBuild("0.2.41", 241, LATEST_APK_URL))), "0.2.41", 241)
        assertEquals("You're up to date", current.detail)
        assertNull(current.act)
        assertNull(phoneRow(PhoneCheck.Done(LatestFeed("0.2.41", null)), "0.2.41", 241).detail)
    }

    @Test fun serverRowPicksTheOneFix() {
        val out = ServerUpdateCheck(current = "0.2.40", install = "docker", latest = "0.2.41", available = true)
        assertEquals(UpdateAct.Check, serverRow(ServerCheck.Failed).act)
        assertEquals("Updating server…", serverRow(ServerCheck.Updating).detail)
        assertEquals("Kept up to date for you", serverRow(ServerCheck.Done(out.copy(install = "managed"))).detail)
        assertEquals("0.2.41 is out.", serverRow(ServerCheck.Done(out.copy(install = "desktop"))).detail)
        assertEquals("Updates with the dusk bot app on that computer", serverRow(ServerCheck.Done(out.copy(install = "desktop", available = false))).detail)
        assertEquals("You're up to date", serverRow(ServerCheck.Done(out.copy(available = false))).detail)
        val apply = serverRow(ServerCheck.Done(out.copy(compose = ComposeStatus(supported = true))))
        assertEquals(UpdateAct.Apply, apply.act)
        assertEquals("Update now", apply.value)
        assertEquals("Server 0.2.40", apply.label)
        assertNull(serverRow(ServerCheck.Done(out.copy(pinned = "ghcr.io/x:0.2.40"))).act)
        val copy = serverRow(ServerCheck.Done(out.copy(command = "npm i -g duskbot")))
        assertEquals(UpdateAct.Copy, copy.act)
        assertEquals("0.2.41 is out. Update with: npm i -g duskbot", copy.detail)
        val release = serverRow(ServerCheck.Done(out.copy(releaseUrl = "https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.41")))
        assertEquals(UpdateAct.Release, release.act)
        assertEquals("https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.41", release.url)
        assertNull(serverRow(ServerCheck.Done(out)).act)
    }
}
