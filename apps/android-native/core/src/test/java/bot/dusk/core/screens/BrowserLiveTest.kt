package bot.dusk.core.screens

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class BrowserLiveTest {
    private lateinit var server: MockWebServer
    private val actions = CopyOnWriteArrayList<JsonObject>()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val jpeg = byteArrayOf(
        0xff.toByte(), 0xd8.toByte(), 0xff.toByte(), 0xc0.toByte(), 0, 17, 8, 0x03, 0x20, 0x05, 0x00, 3, 0, 0, 0, 0, 0,
    )

    @Before fun setUp() {
        server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when {
                request.url.encodedPath == "/api/bots/b1/browser/live" -> MockResponse.Builder()
                    .addHeader("content-type", "text/event-stream")
                    // the stream stays open for the test: a few seconds of keep-alive comments after the events
                    .body(
                        "event: ready\ndata: {\"viewerId\":\"v1\",\"inputBatch\":8}\n\n" +
                            "event: control\ndata: {\"held\":true,\"owned\":true,\"controlling\":true}\n\n" +
                            "event: frame\ndata: {\"seq\":7,\"data\":\"${Base64.getEncoder().encodeToString(jpeg)}\",\"metadata\":{\"deviceWidth\":1280,\"deviceHeight\":800}}\n\n" +
                            "event: tabs\ndata: {\"tabs\":[{\"tabId\":\"t1\",\"title\":\"Sign up\",\"url\":\"https://x.example\",\"active\":true}]}\n\n" +
                            ":\n".repeat(3000),
                    )
                    .throttleBody(256, 100, TimeUnit.MILLISECONDS)
                    .build()
                request.url.encodedPath == "/api/bots/b1/browser/action" -> {
                    actions += DuskJson.parseToJsonElement(request.body!!.utf8()).jsonObject
                    MockResponse.Builder().body("{\"ok\":true}").build()
                }
                else -> MockResponse.Builder().code(404).build()
            }
        }
        server.start()
    }

    @After fun tearDown() { scope.cancel(); server.close() }

    @Test fun takesAcksAndBatchesInput() {
        val frames = CountDownLatch(1)
        val tabsSeen = CountDownLatch(1)
        var seen: Extent? = null
        lateinit var live: BrowserLive
        val events = object : BrowserLiveEvents {
            override fun onConnected(connected: Boolean) {}
            override fun onFrame(seq: Long, jpeg: ByteArray, viewport: Extent) { seen = viewport; live.ack(seq); frames.countDown() }
            override fun onViewport(viewport: Extent) {}
            override fun onControl(controller: Controller) {}
            override fun onTabs(tabs: List<BrowserTab>) { if (tabs.single().title == "Sign up") tabsSeen.countDown() }
            override fun onUrl(url: String) {}
            override fun onClipboard(text: String) {}
            override fun onNotice(message: String) {}
            override fun onGone(reason: String?) {}
        }
        live = BrowserLive(ApiClient(server.url("/"), { "dusk_sess_test" }), "b1", scope, events)
        live.start()
        assertTrue(frames.await(5, TimeUnit.SECONDS))
        assertTrue(tabsSeen.await(5, TimeUnit.SECONDS))
        assertEquals(Extent(1280f, 800f), seen)
        waitFor { actions.any { it.type() == "take" } && actions.any { it.type() == "ack" } }
        assertEquals("v1", actions.first { it.type() == "take" }["viewerId"]!!.jsonPrimitive.content)
        assertEquals(7L, actions.first { it.type() == "ack" }["seq"]!!.jsonPrimitive.content.toLong())

        for (i in 0 until 5) live.input(RemoteEvent.Mouse("mouseMoved", i * 10f, 5f))
        live.input(RemoteEvent.Mouse("mousePressed", 40f, 5f, "left", 1))
        live.input(RemoteEvent.Mouse("mouseReleased", 40f, 5f, "left", 1))
        live.text("hello")
        waitFor { actions.flatMap(::flatten).any { it["text"]?.jsonPrimitive?.content == "hello" } }
        val sent = actions.flatMap(::flatten).filter { it.type() == "input_mouse" || it.type() == "input_keyboard" }
        val order = sent.map { it["eventType"]!!.jsonPrimitive.content }
        assertEquals(listOf("mousePressed", "mouseReleased", "char"), order.filter { it != "mouseMoved" })
        assertTrue("moves merge", order.count { it == "mouseMoved" } < 5)
        assertEquals(40.0, sent.last { it["eventType"]!!.jsonPrimitive.content == "mouseMoved" }["x"]!!.jsonPrimitive.content.toDouble(), 0.01)
        live.stop()
    }

    @Test fun queueMergesMovesAndKeepsPresses() {
        val q = ArrayDeque<JsonObject>()
        InputQueue.push(q, BrowserLive.inputBody(RemoteEvent.Mouse("mouseMoved", 1f, 1f)))
        InputQueue.push(q, BrowserLive.inputBody(RemoteEvent.Mouse("mouseMoved", 2f, 2f)))
        InputQueue.push(q, BrowserLive.inputBody(RemoteEvent.Wheel(2f, 2f, 0f, 80f)))
        InputQueue.push(q, BrowserLive.inputBody(RemoteEvent.Wheel(2f, 2f, 0f, 80f)))
        InputQueue.push(q, BrowserLive.inputBody(RemoteEvent.Mouse("mousePressed", 2f, 2f, "left", 1)))
        assertEquals(3, q.size)
        assertEquals(160.0, q[1]["deltaY"]!!.jsonPrimitive.content.toDouble(), 0.01)
        assertEquals(2, InputQueue.take(q, 2).size)
    }

    private fun JsonObject.type() = (this["type"] as? JsonPrimitive)?.content
    private fun flatten(b: JsonObject): List<JsonObject> = if (b.type() == "input_batch") b["events"]!!.jsonArray.map { it.jsonObject } else listOf(b)
    private fun waitFor(check: () -> Boolean) {
        val until = System.currentTimeMillis() + 5_000
        while (!check()) { if (System.currentTimeMillis() > until) throw AssertionError("timed out; actions=$actions"); Thread.sleep(20) }
    }
}
