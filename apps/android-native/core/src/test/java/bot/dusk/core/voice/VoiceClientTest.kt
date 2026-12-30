package bot.dusk.core.voice

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class VoiceClientTest {
    private val server = MockWebServer()
    private var now = 0L
    private lateinit var voice: VoiceClient

    @Before fun up() {
        server.start()
        voice = VoiceClient(ApiClient(server.url("/"), { "dusk_sess_test" }), clock = { now })
    }

    @After fun down() = server.close()

    private fun json(code: Int, body: String) = server.enqueue(MockResponse.Builder().code(code).addHeader("content-type", "application/json").body(body).build())
    private fun status(model: String, available: Boolean = true) = json(200, """{"available":$available,"model":$model}""")
    private fun take(): RecordedRequest = server.takeRequest()
    private fun RecordedRequest.json(): JsonObject = DuskJson.parseToJsonElement(body!!.utf8()).jsonObject
    private fun RecordedRequest.route() = "$method ${url.encodedPath}${url.encodedQuery?.let { "?$it" } ?: ""}"

    @Test fun readsTheStatusTheServerSends() = runBlocking {
        json(200, """{"available":true,"model":{"phase":"downloading","received":10,"total":100,"hear":true,"speak":false,"background":true},
            "voices":[{"id":"af_heart","label":"Heart","accent":"us"}],"defaultVoice":"af_heart","extra":1}""")
        val s = voice.status()
        assertTrue(s.available)
        assertEquals(VoicePhase.Downloading, s.model.phase)
        assertTrue(s.model.ready(VoiceHalf.Hear))
        assertFalse(s.model.ready(VoiceHalf.Speak))
        assertEquals(100L, s.model.total)
        assertEquals("af_heart", s.voices.single().id)
        assertEquals("af_heart", s.defaultVoice)
        val req = take()
        assertEquals("GET /api/voice/local", req.route())
        assertEquals("Bearer dusk_sess_test", req.headers["Authorization"])

        json(200, """{"available":false,"model":{"phase":"something-new"}}""")
        assertEquals(VoicePhase.Missing, voice.status().model.phase)
    }

    @Test fun preparesWithAnEmptyBodyOrWait() = runBlocking {
        json(202, """{"model":{"phase":"downloading","hear":false,"speak":false}}""")
        json(202, """{"model":{"phase":"ready","hear":true,"speak":true}}""")
        json(409, """{"error":"The built-in voice can't run on this computer."}""")
        assertEquals(VoicePhase.Downloading, voice.prepare().phase)
        assertEquals(VoicePhase.Ready, voice.prepare(wait = true).phase)
        assertTrue(runCatching { voice.prepare() }.exceptionOrNull() is VoiceException.Unavailable)
        val first = take()
        assertEquals("POST /api/voice/local/prepare", first.route())
        assertEquals("{}", first.body!!.utf8())
        assertEquals("""{"wait":true}""", take().body!!.utf8())
    }

    @Test fun transcribesWavBytes() = runBlocking {
        val wav = Wav.encode(floatArrayOf(0.1f, -0.2f, 0.3f))
        json(200, """{"text":"  hello there "}""")
        json(200, """{"text":"hel"}""")
        json(200, """{}""")
        assertEquals("hello there", voice.transcribe(wav))
        assertEquals("hel", voice.transcribe(wav, partial = true))
        assertEquals("", voice.transcribeServer(wav, "fr"))
        val full = take()
        assertEquals("POST /api/voice/local/transcribe", full.route())
        assertEquals("audio/wav", full.headers["Content-Type"])
        assertArrayEquals(wav, full.body!!.toByteArray())
        assertEquals("POST /api/voice/local/transcribe?partial=1", take().route())
        val server = take()
        assertEquals("POST /api/tts/transcribe?language=fr", server.route())
        assertArrayEquals(wav, server.body!!.toByteArray())
    }

    @Test fun mapsVoiceRefusals() = runBlocking {
        val wav = Wav.encode(floatArrayOf(0f))
        json(409, """{"error":"The built-in voice is still getting ready."}""")
        json(413, """{"error":"audio exceeds 2097152 bytes"}""")
        json(409, """{"error":"Add a key that can hear you"}""")
        json(500, """{"error":"boom"}""")
        assertTrue(runCatching { voice.transcribe(wav) }.exceptionOrNull() is VoiceException.NotReady)
        val tooLong = runCatching { voice.transcribe(wav) }.exceptionOrNull() as VoiceException.TooLong
        assertNull(tooLong.limit)
        assertTrue(runCatching { voice.transcribeServer(wav, null) }.exceptionOrNull() is VoiceException.NotConfigured)
        assertEquals(500, (runCatching { voice.transcribe(wav) }.exceptionOrNull() as DuskException.Http).status)
        assertEquals(4, server.requestCount)
    }

    @Test fun refusesOversizedInputBeforeSendingIt() = runBlocking {
        val big = ByteArray(VoiceClient.LOCAL_TRANSCRIBE_MAX_BYTES + 1)
        assertEquals(VoiceClient.LOCAL_TRANSCRIBE_MAX_BYTES, (runCatching { voice.transcribe(big) }.exceptionOrNull() as VoiceException.TooLong).limit)
        assertTrue(runCatching { voice.speak("a".repeat(601)) }.exceptionOrNull() is VoiceException.TooLong)
        assertTrue(runCatching { voice.speakAccount("a".repeat(501), null) }.exceptionOrNull() is VoiceException.TooLong)
        assertTrue(runCatching { voice.speak("   ") }.exceptionOrNull() is IllegalArgumentException)
        assertEquals(0, server.requestCount)
    }

    @Test fun speakAnswersRawAudioBytes() = runBlocking {
        val audio = byteArrayOf(0x52, 0x49, 0x46, 0x46, 0xff.toByte(), 0xfe.toByte(), 0x00, 0x80.toByte(), 0xc3.toByte(), 0x28)
        server.enqueue(MockResponse.Builder().code(200).addHeader("content-type", "audio/wav").body(Buffer().write(audio)).build())
        server.enqueue(MockResponse.Builder().code(200).addHeader("content-type", "audio/mpeg").body(Buffer().write(audio)).build())
        json(409, """{"error":"The built-in voice is still getting ready."}""")
        json(409, """{"error":"No voice is set up"}""")

        val local = voice.speak("  Hi there. ", voice = "af_bella", speed = 1.1)
        assertArrayEquals(audio, local.bytes)
        assertEquals("audio/wav", local.mime)
        val account = voice.speakAccount("Hi.", "voice-123")
        assertArrayEquals(audio, account.bytes)
        assertEquals("audio/mpeg", account.mime)
        assertTrue(runCatching { voice.speak("Hi.", speed = Double.NaN) }.exceptionOrNull() is VoiceException.NotReady)
        assertTrue(runCatching { voice.speakAccount("Hi.", null) }.exceptionOrNull() is VoiceException.NotConfigured)

        val first = take()
        assertEquals("POST /api/voice/local/speak", first.route())
        assertEquals(DuskJson.parseToJsonElement("""{"text":"Hi there.","voice":"af_bella","speed":1.1}"""), first.json())
        val second = take()
        assertEquals("POST /api/tts/speak", second.route())
        assertEquals(DuskJson.parseToJsonElement("""{"text":"Hi.","voiceId":"voice-123"}"""), second.json())
        assertEquals(DuskJson.parseToJsonElement("""{"text":"Hi."}"""), take().json())
        assertEquals(DuskJson.parseToJsonElement("""{"text":"Hi."}"""), take().json())
    }

    @Test fun preparesTextIntoUtterancesOrFallsBack() = runBlocking {
        json(200, """{"ready":true,"utterances":["Hi.","How are you today?"]}""")
        json(404, """{"error":"not found"}""")
        json(200, """{"ready":false}""")
        assertEquals(listOf("Hi.", "How are you today?"), voice.prepareText("Hi. How are you today?"))
        assertEquals(listOf("one"), voice.prepareText("one"))
        assertEquals(listOf("two"), voice.prepareText("two"))
        val req = take()
        assertEquals("POST /api/tts/prepare", req.route())
        assertEquals(DuskJson.parseToJsonElement("""{"text":"Hi. How are you today?"}"""), req.json())
    }

    @Test fun sendsASpokenLineWithItsCall() = runBlocking {
        json(202, """{"ok":true,"threadId":"t-1"}""")
        val callId = VoiceClient.newCallId()
        assertTrue(VoiceClient.CALL_ID.matches(callId))
        assertTrue(callId.startsWith("vc-"))
        val answer = voice.sendSpoken("bot 1", "t-1", "what's on my calendar", callId, sendId = "send-1")
        assertEquals("t-1", answer.threadId)
        val req = take()
        assertEquals("POST /api/bots/bot%201/messages", req.route())
        assertEquals(
            DuskJson.parseToJsonElement("""{"text":"what's on my calendar","threadId":"t-1","sendId":"send-1","voiceCall":{"callId":"$callId"}}"""),
            req.json(),
        )
        assertTrue(runCatching { voice.sendSpoken("b", "t", "hi", "short") }.exceptionOrNull() is IllegalArgumentException)
        assertTrue(runCatching { voice.sendSpoken("b", "t", "hi", "has space 123") }.exceptionOrNull() is IllegalArgumentException)
        assertEquals(1, server.requestCount)
    }

    @Test fun awaitReadyPollsUntilItsHalfIsReady() = runBlocking {
        status("""{"phase":"missing","hear":false,"speak":false}""")
        json(202, """{"model":{"phase":"downloading"}}""")
        status("""{"phase":"downloading","hear":false,"speak":false}""")
        json(500, """{"error":"blip"}""")
        status("""{"phase":"downloading","hear":true,"speak":false}""")
        assertTrue(voice.awaitReady(VoiceHalf.Hear, pollMs = 5, timeoutMs = 5_000))
        assertEquals(
            listOf("GET /api/voice/local", "POST /api/voice/local/prepare", "GET /api/voice/local", "GET /api/voice/local", "GET /api/voice/local"),
            List(server.requestCount) { take().route() },
        )
    }

    @Test fun awaitReadyIsDoneAtOnceWhenAlreadyReady() = runBlocking {
        status("""{"phase":"ready","hear":true,"speak":true}""")
        assertTrue(voice.awaitReady(VoiceHalf.Speak))
        assertEquals(1, server.requestCount)
    }

    @Test fun awaitReadyAsksAgainAMinuteAfterAFailedDownload() = runBlocking {
        val failed = """{"phase":"failed","error":"net","received":0,"total":9,"hear":false,"speak":false}"""
        status(failed)
        json(202, """{"model":{"phase":"downloading"}}""")
        status(failed)
        status(failed)
        json(202, """{"model":{"phase":"downloading"}}""")
        status("""{"phase":"ready","hear":true,"speak":true}""")
        val clockSteps = ArrayDeque(listOf(0L, 30_000L, 61_000L, 61_000L))
        voice = VoiceClient(ApiClient(server.url("/"), { "dusk_sess_test" }), clock = { clockSteps.removeFirstOrNull() ?: 61_000L })
        assertTrue(voice.awaitReady(VoiceHalf.Speak, pollMs = 5, timeoutMs = 5_000))
        assertEquals(
            listOf("GET /api/voice/local", "POST /api/voice/local/prepare", "GET /api/voice/local", "GET /api/voice/local", "POST /api/voice/local/prepare", "GET /api/voice/local"),
            List(server.requestCount) { take().route() },
        )
    }

    @Test fun awaitReadyGivesUpAfterItsTimeout() = runBlocking {
        status("""{"phase":"downloading","hear":false,"speak":false}""")
        json(202, """{"model":{"phase":"downloading"}}""")
        repeat(200) { status("""{"phase":"downloading","hear":false,"speak":false}""") }
        assertFalse(voice.awaitReady(VoiceHalf.Hear, pollMs = 10, timeoutMs = 150))
    }

    @Test fun awaitReadyStopsWhenTheComputerCannotRunIt() = runBlocking {
        status("""{"phase":"missing","hear":false,"speak":false}""", available = false)
        assertTrue(runCatching { voice.awaitReady(VoiceHalf.Hear) }.exceptionOrNull() is VoiceException.Unavailable)
        assertEquals(1, server.requestCount)
    }

    @Test fun awaitReadyStopsOnAnEndedSession() = runBlocking {
        status("""{"phase":"missing","hear":false,"speak":false}""")
        json(401, """{"error":"unauthorized"}""")
        assertTrue(runCatching { voice.awaitReady(VoiceHalf.Hear) }.exceptionOrNull() is DuskException.Unauthorized)
    }
}
