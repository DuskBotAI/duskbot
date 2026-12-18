package bot.dusk.core

import bot.dusk.core.account.AccountPlan
import bot.dusk.core.data.PlanExtra
import bot.dusk.core.data.PlanProvider
import bot.dusk.core.data.PlanSpend
import bot.dusk.core.data.PlanUsageReport
import bot.dusk.core.data.PlanUsageRepository
import bot.dusk.core.data.PlanUsageWords
import bot.dusk.core.data.PlanWindow
import bot.dusk.core.data.UsageTone
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.time.Instant
import java.time.ZoneOffset
import java.util.Locale

class PlanUsageTest {
    private val server = MockWebServer()
    private lateinit var repo: PlanUsageRepository
    private val now = Instant.parse("2026-12-11T10:00:00Z").toEpochMilli()

    @Before fun up() {
        server.start()
        repo = PlanUsageRepository(ApiClient(server.url("/"), { "t" }))
    }

    @After fun down() = server.close()

    private fun ok(body: String) = server.enqueue(MockResponse.Builder().code(200).addHeader("Content-Type", "application/json").body(body).build())

    private val claude = """{"id":"claude","name":"Claude","driver":"claude","plan":"Max 20x","ok":true,"error":null,
        "fiveHour":{"available":true,"remainingPercent":68,"usedPercent":32.4,"resetsAt":"2026-12-11T13:20:00.000Z"},
        "weekly":{"available":true,"remainingPercent":8,"usedPercent":92,"resetsAt":"2026-12-13T14:00:00Z"},
        "extra":[{"label":"Monthly spend","remainingPercent":90,"usedPercent":9.26,"resetsAt":null,"spend":{"usedMinor":4631,"limitMinor":50000,"currency":"USD","exponent":2}}],
        "models":[{"name":"Opus","windows":[{"label":"Weekly","remainingPercent":25,"usedPercent":75,"resetsAt":"2026-12-12T10:00:00Z"}]}]}"""

    @Test fun readsTheReportAndKeepsIt() = runBlocking {
        ok("""{"fetchedAt":"2026-12-11T10:00:00Z","providers":[$claude,{"id":"codex","name":"Codex","driver":"codex","ok":false,"error":"Sign in again in chatgpt plan"}]}""")
        val report = repo.load()
        val r = server.takeRequest()
        assertEquals("GET", r.method)
        assertEquals("/api/plan-usage", r.url.encodedPath)
        assertNull(r.url.queryParameter("refresh"))
        assertEquals("Bearer t", r.headers["Authorization"])
        assertEquals(2, report.providers.size)
        val p = report.providers[0]
        assertEquals("Max 20x", p.plan)
        assertEquals(32.4, p.fiveHour.usedPercent!!, 0.0)
        assertEquals(4631L, p.extra.single().spend!!.usedMinor)
        assertEquals("Opus", p.models.single().name)
        val failed = report.providers[1]
        assertFalse(failed.ok)
        assertFalse("a missing window reads closed", failed.fiveHour.available)
        assertEquals(emptyList<PlanExtra>(), failed.extra)
        assertEquals(report, repo.last.value)
    }

    @Test fun refreshAsksForANewReading() = runBlocking {
        ok("""{"fetchedAt":"x","providers":[]}""")
        assertTrue(repo.load(refresh = true).providers.isEmpty())
        assertEquals("1", server.takeRequest().url.queryParameter("refresh"))
    }

    @Test fun refusalsAndBadAnswersThrow() = runBlocking {
        server.enqueue(MockResponse.Builder().code(403).addHeader("Content-Type", "application/json").body("""{"error":"forbidden"}""").build())
        try {
            repo.load()
            fail("403 should throw")
        } catch (e: DuskException.Forbidden) {
        }
        ok("""{"providers":"nope"}""")
        try {
            repo.load()
            fail("a bad answer should throw")
        } catch (e: DuskException.Protocol) {
        }
        assertNull(repo.last.value)
    }

    @Test fun resetWordsMatchTheDesktop() {
        assertEquals("3h 20m", PlanUsageWords.resetDistance("2026-12-11T13:20:00.000Z", now))
        assertEquals("3h", PlanUsageWords.resetDistance("2026-12-11T13:00:00Z", now))
        assertEquals("2d 4h", PlanUsageWords.resetDistance("2026-12-13T14:00:00Z", now))
        assertEquals("1d", PlanUsageWords.resetDistance("2026-12-12T10:00:00Z", now))
        assertEquals("45m", PlanUsageWords.resetDistance("2026-12-11T10:45:00Z", now))
        assertEquals("less than a minute", PlanUsageWords.resetDistance("2026-12-11T10:00:30Z", now))
        assertNull("past", PlanUsageWords.resetDistance("2026-12-11T09:00:00Z", now))
        assertNull(PlanUsageWords.resetDistance(null, now))
        assertNull(PlanUsageWords.resetDistance("soon", now))
        assertEquals("Resets in 3h 20m", PlanUsageWords.resetWords("2026-12-11T15:20:00+02:00", now))
    }

    @Test fun providerWords() {
        assertEquals("ChatGPT plan", PlanUsageWords.providerLabel(" chatgpt plan "))
        assertEquals("Claude (API key)", PlanUsageWords.providerLabel("Claude (api key)"))
        assertEquals("Grok", PlanUsageWords.providerLabel("Grok"))
        assertEquals("Claude · Max 20x", PlanUsageWords.providerTitle(PlanProvider("c", "Claude", plan = "Max 20x")))
        assertEquals("Claude", PlanUsageWords.providerTitle(PlanProvider("c", "Claude", plan = " ")))
        assertEquals("Sign in again in ChatGPT plan", PlanUsageWords.providerError("Sign in again in chatgpt plan"))
        assertEquals("Couldn't reach Cursor", PlanUsageWords.providerError(" Couldn't reach Cursor "))
        assertNull(PlanUsageWords.providerError("  "))
    }

    @Test fun sharesTonesAndSpend() {
        assertEquals("32% used", PlanUsageWords.shareLine(32.4))
        assertEquals("100% used", PlanUsageWords.shareLine(140.0))
        assertEquals("0% used", PlanUsageWords.shareLine(-3.0))
        assertEquals(UsageTone.Calm, PlanUsageWords.tone(69.9))
        assertEquals(UsageTone.High, PlanUsageWords.tone(70.0))
        assertEquals(UsageTone.Full, PlanUsageWords.tone(90.0))
        assertEquals("$46.31 of $500.00 spent", PlanUsageWords.spendLine(PlanSpend(4631, 50000, "USD", 2), Locale.US))
        assertEquals("46.31 ZZ1 of 500.00 ZZ1 spent", PlanUsageWords.spendLine(PlanSpend(4631, 50000, "ZZ1", 2), Locale.US))
    }

    @Test fun linesFollowTheDesktopOrder() {
        val provider = PlanProvider(
            "c", "Claude", ok = true,
            fiveHour = PlanWindow(true, 68.0, 32.4, "2026-12-11T13:20:00Z"),
            weekly = PlanWindow(false),
            extra = listOf(PlanExtra("Monthly spend", 90.0, 9.26, null, PlanSpend(4631, 50000, "USD", 2))),
            models = listOf(bot.dusk.core.data.PlanModelUsage("Opus", listOf(PlanExtra("Weekly", 25.0, 75.0, "2026-12-12T10:00:00Z")))),
        )
        val lines = PlanUsageWords.lines(provider, now, Locale.US)
        assertEquals(listOf("5-hour", "Weekly", "Monthly spend", "Opus"), lines.map { it.label })
        assertEquals("32% used", lines[0].share)
        assertEquals("Resets in 3h 20m", lines[0].resets)
        assertEquals(0.32f, lines[0].fill, 0.0001f)
        assertNull("a closed window has no meter", lines[1].share)
        assertEquals("$46.31 of $500.00 spent", lines[2].detail)
        assertNull(lines[2].resets)
        assertEquals("Weekly", lines[3].detail)
        assertEquals(UsageTone.High, lines[3].tone)
    }

    @Test fun windowsThatResetAreReadAgainOnce() {
        val report = PlanUsageReport(
            "x",
            listOf(
                PlanProvider("a", ok = true, fiveHour = PlanWindow(true, 0.0, 100.0, "2026-12-11T09:59:00Z"), weekly = PlanWindow(false, resetsAt = "2026-12-11T09:00:00Z")),
                PlanProvider("b", ok = false, fiveHour = PlanWindow(true, 0.0, 100.0, "2026-12-11T09:58:00Z")),
            ),
        )
        assertEquals(listOf("2026-12-11T09:59:00Z"), PlanUsageWords.dueResets(report, now, emptySet()))
        assertEquals(emptyList<String>(), PlanUsageWords.dueResets(report, now, setOf("2026-12-11T09:59:00Z")))
    }

    @Test fun planLabelsAndDates() {
        val zone = ZoneOffset.UTC
        assertEquals("Free", AccountPlan(false, null, null).label)
        assertEquals("Plus", AccountPlan(true, "starter", null).label)
        assertEquals("Personal", AccountPlan(true, "personal", null).label)
        assertEquals("Max", AccountPlan(true, "max", null).label)
        assertEquals("Pro", AccountPlan(true, null, null).label)
        assertEquals("Cloud", AccountPlan(true, "custom", null).label)
        val jan = Instant.parse("2027-01-14T08:00:00Z").toEpochMilli()
        val dec = Instant.parse("2026-12-24T08:00:00Z").toEpochMilli()
        assertEquals("No plan yet", PlanUsageWords.planDetail(AccountPlan(false, null, null), now, zone, Locale.US))
        assertEquals("Paid through 24 Dec", PlanUsageWords.planDetail(AccountPlan(true, "pro", dec), now, zone, Locale.US))
        assertEquals("Paid through 14 Jan 2027", PlanUsageWords.planDetail(AccountPlan(true, "pro", jan), now, zone, Locale.US))
        assertEquals("Free trial until 24 Dec", PlanUsageWords.planDetail(AccountPlan(true, "pro", jan, trialEndsAt = dec), now, zone, Locale.US))
        assertNull(PlanUsageWords.planDetail(AccountPlan(true, "pro", null), now, zone, Locale.US))
    }
}

class PlaceStoreRenameTest {
    private val store = MemoryKeyValueStore()

    private fun record(id: String, label: String = "Studio Mac") =
        PlaceRecord(id = id, environmentId = "env_$id", label = label, transport = "https", sessionRef = "s_$id", addedAt = 1, lastUsedAt = 1)

    @Test fun renamesOnThisPhoneAndKeepsIt() = runBlocking {
        val places = PlaceStore(store, store)
        places.save(record("a"), "tok")
        assertTrue(places.rename("a", "  Kitchen laptop  "))
        assertEquals("Kitchen laptop", places.places.value.single().label)
        assertEquals("Kitchen laptop", PlaceStore(store, store).also { it.load() }.places.value.single().label)
        assertEquals("tok", places.token("a"))
    }

    @Test fun refusesEmptyControlAndUnknown() = runBlocking {
        val places = PlaceStore(store, store)
        places.save(record("a"), "tok")
        assertFalse(places.rename("a", "   "))
        assertFalse(places.rename("a", "bad\u0007name"))
        assertFalse(places.rename("a", "tab\tname"))
        assertFalse(places.rename("nope", "Fine"))
        assertEquals("Studio Mac", places.places.value.single().label)
        assertTrue(places.rename("a", "x".repeat(80)))
        assertEquals(60, places.places.value.single().label.length)
        assertNull(PlaceStore.cleanLabel("\u007f"))
        assertEquals("Mac mini", PlaceStore.cleanLabel(" Mac mini "))
    }
}
