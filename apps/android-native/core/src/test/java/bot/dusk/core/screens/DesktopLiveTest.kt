package bot.dusk.core.screens

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.RelayRoute
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

class DesktopLiveTest {
    private lateinit var server: MockWebServer
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val requests = CopyOnWriteArrayList<RecordedRequest>()
    private val fromPhone = LinkedBlockingQueue<ByteArray>()
    private val upgraded = CountDownLatch(1)
    private val key = "a".repeat(64)
    private var localKey = "bot:$key"
    private val challenge = ByteArray(16) { it.toByte() }
    @Volatile private var takeAnswer = """{"held":true,"owned":true,"acquired":true}"""
    @Volatile private var takeDelayMs = 0L
    @Volatile private var checkAnswer = """{"held":true,"owned":true}"""
    @Volatile private var forbidden = false

    private fun json(body: String) = MockResponse.Builder().addHeader("content-type", "application/json").body(body).build()

    /** A desktop that asks for VNC authentication, then shows a 2x1 screen and sends one update. */
    private val desktop = object : WebSocketListener() {
        private var heard = 0
        override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
            upgraded.countDown()
            webSocket.send("RFB 003.008\n".toByteArray(Charsets.ISO_8859_1).toByteString())
        }
        // a real desktop answers the phone's close, so the socket ends at once
        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null) }
        override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
            fromPhone.put(bytes.toByteArray())
            when (heard++) {
                0 -> webSocket.send(byteArrayOf(1, 2).toByteString())
                1 -> webSocket.send(challenge.toByteString())
                2 -> webSocket.send(byteArrayOf(0, 0, 0, 0).toByteString())
                3 -> webSocket.send(cat(
                    byteArrayOf(0, 2, 0, 1, 32, 24, 0, 1, 0, -1, 0, -1, 0, -1, 16, 8, 0, 0, 0, 0, 0, 0, 0, 0),
                    byteArrayOf(0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0x33, 0x22, 0x11, 0),
                ).toByteString())
            }
        }
    }

    private fun cat(vararg parts: ByteArray): ByteArray = ByteArrayOutputStream().apply { parts.forEach { write(it) } }.toByteArray()

    @Before fun setUp() {
        server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                requests += request
                val path = request.url.encodedPath
                if (forbidden && path.startsWith("/api/bots/")) {
                    return MockResponse.Builder().code(403).addHeader("content-type", "application/json").body("""{"error":"forbidden"}""").build()
                }
                return when {
                    path == "/api/bots/b1/computer" -> json("""{"surface":"cloud","backend":"vps","resourceKey":"vps:b1","state":"ready"}""")
                    path == "/api/bots/b2/computer" -> json("""{"surface":"cloud","backend":"vps","state":"stopped"}""")
                    path == "/api/bots/b3/computer" -> json("""{"surface":"browser","configured":false,"backend":"vps"}""")
                    path.endsWith("/local-computer") -> json("""{"ready":true,"target_key":"$localKey","viewer_url":"http://127.0.0.1:1/#password=x"}""")
                    path.endsWith("/computer/control") -> {
                        val action = DuskJson.parseToJsonElement(request.body!!.utf8()).jsonObject["action"]!!.jsonPrimitive.content
                        when (action) {
                            "take" -> MockResponse.Builder().addHeader("content-type", "application/json").body(takeAnswer)
                                .headersDelay(takeDelayMs, TimeUnit.MILLISECONDS).build()
                            "check" -> json(checkAnswer)
                            else -> json("""{"held":false,"released":true}""")
                        }
                    }
                    path == "/api/bots/b1/computer/join" -> json("""{"ok":true,"viewer":{"password":"fixture1"}}""")
                    path.endsWith("/websockify") -> MockResponse.Builder().webSocketUpgrade(desktop).build()
                    path == "/api/desktop-viewer/local/shared" && request.url.queryParameter("botId") != null ->
                        MockResponse.Builder().code(409).addHeader("content-type", "application/json")
                            .body("""{"error":"Phone control requires a per-bot Local VM. Select per-bot mode in Settings."}""").build()
                    path.startsWith("/api/desktop-viewer/") -> json("""{"password":null}""")
                    else -> MockResponse.Builder().code(404).build()
                }
            }
        }
        server.start()
    }

    @After fun tearDown() { scope.cancel(); server.close() }

    private class Heard : DesktopLiveEvents {
        val connected = CountDownLatch(1)
        val frame = CountDownLatch(1)
        val gone = CountDownLatch(1)
        val notice = CountDownLatch(1)
        @Volatile var goneReason: String? = "unset"
        @Volatile var lastNotice: String? = null
        @Volatile var pixel = 0
        val controls = CopyOnWriteArrayList<Controller>()
        override fun onPhase(phase: DesktopPhase) {}
        override fun onConnected(connected: Boolean) { if (connected) this.connected.countDown() }
        override fun onFrame(screen: Framebuffer) { pixel = screen.pixels[1]; frame.countDown() }
        override fun onControl(controller: Controller) { controls += controller }
        override fun onClipboard(text: String) {}
        override fun onNotice(message: String) { lastNotice = message; notice.countDown() }
        override fun onGone(reason: String?) { goneReason = reason; gone.countDown() }
    }

    private fun api() = ApiClient(server.url("/"), { "dusk_sess_test" })
    private fun named(path: String) = requests.filter { it.url.encodedPath == path }
    private fun controlActions() = named("/api/bots/b1/computer/control").map { DuskJson.parseToJsonElement(it.body!!.utf8()).jsonObject }
    private fun actions(name: String) = controlActions().filter { it["action"]!!.jsonPrimitive.content == name }
    private fun waitFor(what: String, ms: Long = 5_000, done: () -> Boolean) {
        val deadline = System.currentTimeMillis() + ms
        while (!done()) {
            if (System.currentTimeMillis() > deadline) error("timed out waiting for $what")
            Thread.sleep(20)
        }
    }

    /** A VPS view whose first hold was refused (the bot has it), connected and waiting for a tap. */
    private fun watching(heard: Heard, heartbeatMs: Long = 100): DesktopLive {
        takeAnswer = """{"held":true,"owned":false}"""
        val live = DesktopLive(api(), "b1", "t1", "cloud", scope, heard, heartbeatMs = heartbeatMs)
        live.start()
        assertTrue(heard.connected.await(5, TimeUnit.SECONDS))
        assertEquals(Controller.AnotherViewer, live.controller)
        assertEquals(1, actions("take").size)
        return live
    }

    private fun next(): ByteArray = fromPhone.poll(5, TimeUnit.SECONDS) ?: error("the phone sent nothing")

    @Test fun vpsTakesTheLeaseJoinsAndSpeaksRfb() {
        val heard = Heard()
        val live = DesktopLive(api(), "b1", "t1", "cloud", scope, heard, heartbeatMs = 150)
        live.start()
        assertTrue(upgraded.await(5, TimeUnit.SECONDS))
        assertEquals("RFB 003.008\n", String(next(), Charsets.ISO_8859_1))
        assertArrayEquals(byteArrayOf(2), next())
        assertArrayEquals(VncAuth.response("fixture1", challenge), next())
        assertArrayEquals(byteArrayOf(1), next())
        assertTrue(heard.connected.await(5, TimeUnit.SECONDS))
        assertTrue(heard.frame.await(5, TimeUnit.SECONDS))
        assertEquals(0xff112233.toInt(), heard.pixel)

        val status = named("/api/bots/b1/computer").single()
        assertEquals("t1", status.url.queryParameter("threadId"))
        val take = controlActions().first()
        assertEquals("take", take["action"]!!.jsonPrimitive.content)
        val lease = take["controlLeaseId"]!!.jsonPrimitive.content
        assertTrue(lease, Regex("^[0-9a-f]{36}$").matches(lease))
        val join = named("/api/bots/b1/computer/join").single()
        assertEquals("POST", join.method)
        assertEquals("proxy", join.url.queryParameter("viewer"))
        assertEquals("t1", join.url.queryParameter("threadId"))
        assertTrue(named("/api/desktop-viewer/vps/b1").isEmpty())
        val socket = named("/api/desktop-viewer/vps/b1/websockify").single()
        assertEquals("server", socket.url.queryParameter("rfb"))
        assertEquals("t1", socket.url.queryParameter("threadId"))
        assertNull(socket.url.queryParameter("controlLeaseId"))
        assertEquals("Bearer dusk_sess_test", socket.headers["Authorization"])
        assertEquals("websocket", socket.headers["Upgrade"]?.lowercase())
        assertEquals(Controller.You, live.controller)

        // the rest of the opening: pixel format, encodings, the first full request
        repeat(3) { next() }
        live.ack()
        assertArrayEquals(byteArrayOf(3, 1, 0, 0, 0, 0, 0, 2, 0, 1), next())
        assertTrue(live.input(RemoteEvent.Mouse("mousePressed", 1f, 0f, "left", 1)))
        assertArrayEquals(RfbMessages.pointer(1, 1, 0), next())
        assertTrue(live.text("a"))
        assertArrayEquals(RfbMessages.key(true, 'a'.code), next())
        assertArrayEquals(RfbMessages.key(false, 'a'.code), next())

        val deadline = System.currentTimeMillis() + 5_000
        while (controlActions().none { it["action"]!!.jsonPrimitive.content == "check" } && System.currentTimeMillis() < deadline) Thread.sleep(25)
        val check = controlActions().first { it["action"]!!.jsonPrimitive.content == "check" }
        assertEquals(lease, check["controlLeaseId"]!!.jsonPrimitive.content)

        runBlocking { live.release() }
        val release = controlActions().last()
        assertEquals("release", release["action"]!!.jsonPrimitive.content)
        assertEquals(lease, release["controlLeaseId"]!!.jsonPrimitive.content)
        assertEquals(Controller.Unclaimed, live.controller)
        assertTrue(!live.input(RemoteEvent.Mouse("mouseMoved", 1f, 0f)))
        live.stop()
    }

    @Test fun localVmBindsPasswordAndSocketToTheHold() {
        val heard = Heard()
        val live = DesktopLive(api(), "b1", "t1", "vm", scope, heard)
        live.start()
        assertTrue(upgraded.await(5, TimeUnit.SECONDS))
        assertEquals("t1", named("/api/bots/b1/local-computer").single().url.queryParameter("threadId"))
        val lease = controlActions().single()["controlLeaseId"]!!.jsonPrimitive.content
        val target = "/api/desktop-viewer/local/bot-$key"
        for (r in listOf(named(target).single(), named("$target/websockify").single())) {
            assertEquals("b1", r.url.queryParameter("botId"))
            assertEquals("t1", r.url.queryParameter("threadId"))
            assertEquals(lease, r.url.queryParameter("controlLeaseId"))
            assertNull(r.url.queryParameter("rfb"))
            assertEquals("Bearer dusk_sess_test", r.headers["Authorization"])
        }
        assertEquals("GET", named(target).single().method)
        live.stop()
    }

    @Test fun sharedLocalVmIsWatchOnlyAndTakeSaysWhy() {
        localKey = "shared"
        val heard = Heard()
        val live = DesktopLive(api(), "b1", "t1", "vm", scope, heard)
        live.start()
        assertTrue(upgraded.await(5, TimeUnit.SECONDS))
        assertTrue(controlActions().isEmpty())
        val viewer = named("/api/desktop-viewer/local/shared").single()
        assertNull(viewer.url.queryParameter("botId"))
        assertNull(viewer.url.queryParameter("threadId"))
        assertNull(named("/api/desktop-viewer/local/shared/websockify").single().url.query)
        assertEquals(Controller.AnotherViewer, live.controller)
        assertTrue(!live.input(RemoteEvent.Mouse("mouseMoved", 1f, 0f)))
        live.take()
        assertTrue(heard.notice.await(5, TimeUnit.SECONDS))
        assertEquals(DesktopLive.SHARED, heard.lastNotice)
        assertTrue(controlActions().isEmpty())
        live.stop()
    }

    @Test fun anAsleepComputerIsGoneWithAPlainSentence() {
        val heard = Heard()
        DesktopLive(api(), "b2", "t1", "cloud", scope, heard).start()
        assertTrue(heard.gone.await(5, TimeUnit.SECONDS))
        assertEquals(DesktopLive.ASLEEP, heard.goneReason)
    }

    @Test fun aConversationWithoutAComputerSaysSo() {
        val heard = Heard()
        DesktopLive(api(), "b3", "t1", "auto", scope, heard).start()
        assertTrue(heard.gone.await(5, TimeUnit.SECONDS))
        assertEquals(DesktopLive.NOT_USED, heard.goneReason)
    }

    @Test fun aRelayedPlaceIsRefusedBeforeAnyRequest() {
        val heard = Heard()
        val live = DesktopLive(ApiClient(RelayRoute.BASE, { "dusk_sess_test" }), "b1", "t1", "cloud", scope, heard)
        assertTrue(live.relayed)
        live.start()
        assertTrue(heard.gone.await(5, TimeUnit.SECONDS))
        assertEquals(DesktopLive.RELAYED, heard.goneReason)
        assertTrue(requests.isEmpty())
    }

    @Test fun targetsAndQueries() {
        assertEquals("local/bot-$key", DesktopTargets.local("bot:$key"))
        assertEquals("local/pool-2", DesktopTargets.local("pool:2"))
        assertEquals("local/shared", DesktopTargets.local("shared"))
        assertTrue(DesktopTargets.valid("vps/b1") && DesktopTargets.valid("local/bot-$key"))
        assertTrue(!DesktopTargets.valid("local/bot-xyz") && !DesktopTargets.valid("vps/../x"))
        assertTrue(DesktopTargets.shared("local/shared") && DesktopTargets.shared("local/pool-0") && !DesktopTargets.shared("local/bot-$key"))
        assertEquals(mapOf("threadId" to "t1", "rfb" to "server"), DesktopTargets.query("vps/b1", "b1", "t1", "L", socket = true))
        assertEquals(mapOf("threadId" to "t1", "rfb" to null), DesktopTargets.query("vps/b1", "b1", "t1", null, socket = false))
        assertEquals(mapOf("botId" to "b1", "threadId" to "t1", "controlLeaseId" to "L"), DesktopTargets.query("local/bot-$key", "b1", "t1", "L", socket = true))
        assertEquals(emptyMap<String, String?>(), DesktopTargets.query("local/bot-$key", "b1", "t1", null, socket = true))
        assertEquals(emptyMap<String, String?>(), DesktopTargets.query("local/shared", "b1", "t1", "L", socket = true))
        val live = DesktopLive(api(), "b1", "t1", "cloud", scope, Heard())
        val url = live.socketUrl("vps/b1", null)
        assertEquals("/api/desktop-viewer/vps/b1/websockify", url.encodedPath)
        assertEquals("server", url.queryParameter("rfb"))
    }

    @Test fun takeThenStopBeforeTheAnswerLetsTheNewHoldGo() {
        val heard = Heard()
        val live = watching(heard)
        takeAnswer = """{"held":true,"owned":true,"acquired":true}"""
        takeDelayMs = 400
        live.take()
        waitFor("the second take") { actions("take").size == 2 }
        live.stop()
        val lease = actions("take")[1]["controlLeaseId"]!!.jsonPrimitive.content
        waitFor("the release") { actions("release").any { it["controlLeaseId"]!!.jsonPrimitive.content == lease } }
        Thread.sleep(600)
        assertTrue(actions("check").isEmpty())
        assertTrue(Controller.You !in heard.controls)
    }

    @Test fun aDoubleTapAsksForTheHoldOnce() {
        val heard = Heard()
        val live = watching(heard)
        takeAnswer = """{"held":true,"owned":true,"acquired":true}"""
        takeDelayMs = 300
        live.take()
        live.take()
        waitFor("the hold") { live.controller == Controller.You }
        live.take()
        Thread.sleep(200)
        assertEquals(2, actions("take").size)
        live.stop()
    }

    @Test fun aLapsedHoldCanBeTakenAgain() {
        val heard = Heard()
        val live = DesktopLive(api(), "b1", "t1", "cloud", scope, heard, heartbeatMs = 100)
        live.start()
        assertTrue(heard.connected.await(5, TimeUnit.SECONDS))
        assertEquals(Controller.You, live.controller)
        checkAnswer = """{"held":false,"owned":false}"""
        waitFor("the lapse") { live.controller == Controller.Unclaimed }
        assertTrue(!live.input(RemoteEvent.Mouse("mouseMoved", 1f, 0f)))
        checkAnswer = """{"held":true,"owned":true}"""
        live.take()
        waitFor("the hold again") { live.controller == Controller.You }
        assertEquals(2, actions("take").size)
        assertTrue(live.mayInput())
        live.stop()
    }

    @Test fun aPhoneWithoutOwnerRightsHearsOnePlainSentence() {
        forbidden = true
        val heard = Heard()
        DesktopLive(api(), "b1", "t1", "cloud", scope, heard).start()
        assertTrue(heard.gone.await(5, TimeUnit.SECONDS))
        assertEquals(DesktopLive.OWNER_ONLY, heard.goneReason)
        assertEquals("Only the owner's phone can use this computer.", DesktopLive.serverWords(bot.dusk.core.net.DuskException.Forbidden("403 forbidden", null)))
    }

    @Test fun serverWordsComeFromTheRefusal() {
        assertEquals("Take control of this computer first", DesktopLive.serverWords(bot.dusk.core.net.DuskException.Conflict("409 Take control of this computer first", null)))
        assertNull(DesktopLive.serverWords(bot.dusk.core.net.DuskException.Network(java.io.IOException("reset"))))
    }
}
