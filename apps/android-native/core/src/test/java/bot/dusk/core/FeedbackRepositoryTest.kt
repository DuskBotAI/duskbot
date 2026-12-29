package bot.dusk.core

import bot.dusk.core.data.FeedbackHistory
import bot.dusk.core.data.FeedbackLimits
import bot.dusk.core.data.FeedbackRepository
import bot.dusk.core.data.FeedbackResult
import bot.dusk.core.data.SentFeedback
import bot.dusk.core.data.pictureKind
import bot.dusk.core.data.shrinkScale
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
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
import org.junit.Before
import org.junit.Test

class FeedbackRepositoryTest {
    private val server = MockWebServer()
    private lateinit var repo: FeedbackRepository

    @Before fun up() {
        server.start()
        repo = FeedbackRepository(ApiClient(server.url("/"), { "t" }))
    }

    @After fun down() = server.close()

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()
    private fun answer(code: Int, body: String) = server.enqueue(json(code, body))
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject

    @Test fun sendsTrimmedTextAndBareBase64Pictures() = runBlocking {
        answer(201, """{"id":"fb_1"}""")
        val result = repo.send("  The send key stuck  ", listOf("iVBORw0KGgo=", "/9j/4AAQ", "UklGRg==", "extra"))
        assertEquals(FeedbackResult.Sent("fb_1"), result)
        val req = take()
        assertEquals("POST", req.method)
        assertEquals("/api/feedback", req.url.encodedPath)
        assertEquals("Bearer t", req.headers["Authorization"])
        val body = req.json()
        assertEquals("The send key stuck", body["text"]!!.jsonPrimitive.content)
        assertEquals(listOf("iVBORw0KGgo=", "/9j/4AAQ", "UklGRg=="), body["images"]!!.jsonArray.map { it.jsonPrimitive.content })
        assertFalse(body.containsKey("email"))
    }

    @Test fun leavesOutImagesWhenThereAreNone() = runBlocking {
        answer(201, """{"id":"fb_2"}""")
        repo.send("Hello")
        val body = take().json()
        assertFalse(body.containsKey("images"))
        assertEquals(setOf("text"), body.keys)
    }

    @Test fun capsTheTextAtTheServersLimit() = runBlocking {
        answer(201, """{"id":"fb_3"}""")
        repo.send("a".repeat(FeedbackLimits.TEXT + 20))
        assertEquals(FeedbackLimits.TEXT, take().json()["text"]!!.jsonPrimitive.content.length)
    }

    @Test fun theAppAndPhoneAreNamedUnderTheWordsWhateverTheirLength() = runBlocking {
        answer(201, """{"id":"fb_4"}""")
        repo.send("Stuck", sentFrom = "dusk bot beta 0.2.0 (2) on Android 16, Google Pixel 9")
        assertEquals("Stuck\n\nSent from dusk bot beta 0.2.0 (2) on Android 16, Google Pixel 9", take().json()["text"]!!.jsonPrimitive.content)
        answer(201, """{"id":"fb_5"}""")
        repo.send("a".repeat(FeedbackLimits.TEXT), sentFrom = "dusk bot beta 0.2.0")
        val long = take().json()["text"]!!.jsonPrimitive.content
        assertTrue(long.length <= FeedbackLimits.TEXT && long.endsWith("Sent from dusk bot beta 0.2.0"))
    }

    @Test fun aRefusalCarriesThePlacesOwnSentence() = runBlocking {
        answer(400, """{"error":"Write what happened, and add at most three pictures."}""")
        assertEquals(FeedbackResult.Refused("Write what happened, and add at most three pictures."), repo.send("x"))
        answer(413, """{"error":"That's too much to send at once. Try fewer or smaller pictures."}""")
        assertEquals("That's too much to send at once. Try fewer or smaller pictures.", (repo.send("x") as FeedbackResult.Refused).message)
    }

    @Test fun theHourlyLimitIsARefusal() = runBlocking {
        server.enqueue(
            MockResponse.Builder().code(429).addHeader("Content-Type", "application/json").addHeader("Retry-After", "120")
                .body("""{"error":"You've sent a lot of feedback this hour. Try again later.","retryAfter":120}""").build(),
        )
        val result = repo.send("x") as FeedbackResult.Refused
        assertEquals("You've sent a lot of feedback this hour. Try again later.", result.message)
        assertEquals(120L, result.retryAfterSeconds)
    }

    @Test fun anOldServerIsTooOld() = runBlocking {
        answer(404, """{"error":"Not found"}""")
        assertEquals(FeedbackResult.TooOld, repo.send("x"))
    }

    @Test fun aServerThatCouldNotPassItOnFails() = runBlocking {
        answer(502, """{"error":"Couldn't reach dusk bot. Check your connection and try again."}""")
        val failed = repo.send("x") as FeedbackResult.Failed
        assertTrue(failed.error is DuskException.Http)
        assertTrue(failed.error.retryable)
    }

    @Test fun anAnswerWithoutAnIdFails() = runBlocking {
        answer(201, "{}")
        assertTrue((repo.send("x") as FeedbackResult.Failed).error is DuskException.Protocol)
    }

    @Test fun blankTextIsNeverSent() = runBlocking {
        assertTrue(repo.send("   ") is FeedbackResult.Refused)
        assertEquals(0, server.requestCount)
    }

    @Test fun historyKeepsTheNewestFiftyNewestFirst() {
        var list = emptyList<SentFeedback>()
        for (i in 1..55) list = FeedbackHistory.add(list, SentFeedback("id$i", "text $i", i * 1000L, i % 3))
        assertEquals(50, list.size)
        assertEquals("id55", list.first().id)
        assertEquals("id6", list.last().id)
        val again = FeedbackHistory.add(list, SentFeedback("id30", "again", 99_000L, 0))
        assertEquals(50, again.size)
        assertEquals("again", again.first().text)
        assertEquals(1, again.count { it.id == "id30" })
    }

    @Test fun historyRoundTripsAndDropsBadEntries() {
        val list = listOf(SentFeedback("b", "second", 2000L, 1), SentFeedback("a", "first", 1000L, 0))
        assertEquals(list, FeedbackHistory.decode(FeedbackHistory.encode(list)))
        val raw = """[{"id":"a","text":"old","at":1,"images":0},{"id":"b","text":"new","at":5,"images":2},{"id":3,"text":"x","at":2,"images":0},{"id":"c","text":"no at","images":0},"junk"]"""
        assertEquals(listOf("b", "a"), FeedbackHistory.decode(raw).map { it.id })
        assertTrue(FeedbackHistory.decode(null).isEmpty())
        assertTrue(FeedbackHistory.decode("{not json").isEmpty())
        assertTrue(FeedbackHistory.decode("""{"id":"a"}""").isEmpty())
    }

    @Test fun pictureKindReadsTheFirstBytes() {
        assertEquals("image/png", pictureKind(byteArrayOf(137.toByte(), 80, 78, 71, 13, 10, 26, 10, 0, 0)))
        assertEquals("image/jpeg", pictureKind(byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0xE0.toByte())))
        assertEquals("image/webp", pictureKind("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ".toByteArray(Charsets.US_ASCII)))
        assertNull(pictureKind("GIF89a".toByteArray(Charsets.US_ASCII)))
        assertNull(pictureKind(ByteArray(0)))
    }

    @Test fun shrinkScaleHoldsTheLongestSideTo1600() {
        assertEquals(1f, shrinkScale(800, 600), 0f)
        assertEquals(0.5f, shrinkScale(3200, 1200), 0.0001f)
        assertEquals(0.4f, shrinkScale(1000, 4000), 0.0001f)
        assertEquals(1f, shrinkScale(0, 0), 0f)
    }
}
