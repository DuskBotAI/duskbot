package bot.dusk.core

import bot.dusk.core.model.AuthSession
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.EventStream
import bot.dusk.core.net.StreamState
import bot.dusk.core.net.StreamTimings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Collections
import java.util.concurrent.TimeUnit

class NetworkTest {
    private val server = MockWebServer()
    private lateinit var api: ApiClient

    @Before fun up() { server.start(); api = ApiClient(server.url("/"), { "dusk_sess_test" }) }
    @After fun down() = server.close()

    @Test fun sendsBearerNoOriginNoCookie() = runBlocking {
        server.enqueue(MockResponse.Builder().code(200).body("""{"kind":"session","scopes":["admin"],"environmentId":"e1","extra":1}""").build())
        val s = api.get<AuthSession>("/api/auth/session", background = true)
        assertEquals("e1", s.environmentId)
        val req = server.takeRequest()
        assertEquals("Bearer dusk_sess_test", req.headers["Authorization"])
        assertEquals("1", req.headers["x-dusk-background"])
        assertNull(req.headers["Origin"])
        assertNull(req.headers["Cookie"])
    }

    @Test fun mapsErrors() = runBlocking {
        server.enqueue(MockResponse.Builder().code(401).body("""{"error":"unauthorized"}""").build())
        server.enqueue(MockResponse.Builder().code(503).addHeader("x-dusk-cloud-power", "asleep").addHeader("retry-after", "5").body("""{"error":"asleep"}""").build())
        server.enqueue(MockResponse.Builder().code(409).body("""{"error":"busy","code":"thread_busy"}""").build())
        server.enqueue(MockResponse.Builder().code(302).addHeader("Location", "https://elsewhere.example.com/").build())
        server.enqueue(MockResponse.Builder().code(200).body("not json").build())
        assertTrue(runCatching { api.get<AuthSession>("/a") }.exceptionOrNull() is DuskException.Unauthorized)
        val asleep = runCatching { api.get<AuthSession>("/a") }.exceptionOrNull() as DuskException.Asleep
        assertEquals("asleep", asleep.state); assertEquals(5L, asleep.retryAfterSeconds)
        assertEquals("thread_busy", (runCatching { api.get<AuthSession>("/a") }.exceptionOrNull() as DuskException.Conflict).code)
        assertTrue(runCatching { api.get<AuthSession>("/a") }.exceptionOrNull() is DuskException.Redirect)
        assertTrue(runCatching { api.get<AuthSession>("/a") }.exceptionOrNull() is DuskException.Protocol)
        assertEquals(5, server.requestCount)
    }

    @Test fun refusesCleartextToPublicHost() = runBlocking {
        val public = ApiClient("http://example.com/".toHttpUrl(), { "t" })
        assertTrue(runCatching { public.get<AuthSession>("/api/auth/session") }.exceptionOrNull() is DuskException.CleartextRefused)
    }

    @Test fun streamDeliversFramesAndResumesWithCursor() = runBlocking {
        val sse = { body: String -> MockResponse.Builder().code(200).addHeader("Content-Type", "text/event-stream").body(body).build() }
        server.enqueue(sse("data: {\"kind\":\"hello\",\"cursor\":\"s:2\",\"resumed\":false}\n\n" +
            "id: s:3\ndata: {\"kind\":\"runtime\",\"event\":{\"type\":\"content.delta\",\"threadId\":\"th\",\"streamKind\":\"assistant_text\",\"delta\":\"Hi\"}}\n\n" +
            "id: s:4\ndata: {\"kind\":\"sections\",\"sections\":[\"Work\"]}\n\n" +
            "id: s:5\ndata: {\"kind\":\"mystery\",\"x\":1}\n\n"))
        server.enqueue(sse("data: {\"kind\":\"hello\",\"cursor\":\"s:5\",\"resumed\":true}\n\n"))
        val frames = Collections.synchronizedList(mutableListOf<ServerFrame>())
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val stream = EventStream(api, scope, { frames += it }, StreamTimings(backoffStartMs = 50, backoffMaxMs = 50))
        stream.start("s:1")
        withTimeout(10_000) { stream.state.first { it == StreamState.Live(resumed = true) } }
        scope.cancel()
        val first = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertEquals("s:1", first.headers["Last-Event-ID"])
        assertEquals("off", first.url.queryParameter("screens"))
        assertEquals("text/event-stream", first.headers["Accept"])
        val second = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertEquals("s:5", second.headers["Last-Event-ID"])
        assertEquals(listOf("Hello", "Runtime", "Sections", "Other", "Hello"), frames.map { it::class.simpleName })
        assertEquals("Hi", (frames[1] as ServerFrame.Runtime).event.delta)
    }

    @Test fun streamStopsOn401() = runBlocking {
        server.enqueue(MockResponse.Builder().code(401).body("""{"error":"unauthorized"}""").build())
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val stream = EventStream(api, scope, {})
        stream.start()
        withTimeout(5_000) { stream.state.first { it == StreamState.Refused } }
        scope.cancel()
        assertEquals(1, server.requestCount)
    }
}
