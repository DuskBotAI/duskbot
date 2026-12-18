package bot.dusk.core.screens

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.Cleartext
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.RawAnswer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.Base64

/** Who drives the bot's browser right now, from this view's side (`liveControl` in the web client). */
enum class Controller { You, Agent, AnotherViewer, Unclaimed }

data class BrowserTab(val tabId: String, val title: String, val url: String, val active: Boolean)

/** What the live view hears; called on OkHttp's or the client's threads, never the main thread. */
interface BrowserLiveEvents {
    fun onConnected(connected: Boolean)
    /** A whole JPEG, and the page size it shows in css px. Call [BrowserLive.ack] once it is on screen. */
    fun onFrame(seq: Long, jpeg: ByteArray, viewport: Extent)
    fun onViewport(viewport: Extent)
    fun onControl(controller: Controller)
    fun onTabs(tabs: List<BrowserTab>)
    fun onUrl(url: String)
    fun onClipboard(text: String)
    fun onNotice(message: String)
    /** The view is gone for good (retries ran out or it was refused); [reason] is the server's words when it gave any. */
    fun onGone(reason: String?)
}

/**
 * A bot's built-in browser as the v1 live view serves it: `GET /api/bots/:id/browser/live` (named server-sent events,
 * base64 JPEG frames that each wait for an ack) and one `POST /api/bots/:id/browser/action` per action. Rides the
 * place's own client, so a relayed place works the same. Input goes one request at a time in order, consecutive moves
 * and wheel turns merge, and what queues behind a request goes in the next one as a batch. A dropped view reconnects
 * after 1, 2, 4, 8 and 15 s, never replaying input, and asks for the hold its last view had.
 */
class BrowserLive(
    private val api: ApiClient,
    private val botId: String,
    private val scope: CoroutineScope,
    private val events: BrowserLiveEvents,
    private val size: Extent = Extent(1280f, 800f),
) {
    @Volatile var viewerId: String = ""
        private set
    @Volatile var controller: Controller = Controller.Unclaimed
        private set
    private var resume = ""
    private var source: EventSource? = null
    private var retry: Job? = null
    private var attempts = 0
    private var stopped = false
    private var dropReason: String? = null
    private var viewport: Extent? = null
    private var inputBatch = 1
    /** The take this view asked for came back: input may go before the control event says so. */
    @Volatile private var granted = false
    private val lock = Any()
    private val queue = ArrayDeque<JsonObject>()
    private var draining = false
    private val sendLock = Mutex()

    fun start() {
        synchronized(lock) { stopped = false; attempts = 0 }
        connect()
    }

    fun stop() {
        synchronized(lock) {
            stopped = true
            retry?.cancel()
            source?.cancel()
            source = null
            if (viewerId.isNotEmpty()) resume = viewerId
            viewerId = ""
            queue.clear()
        }
    }

    /** A fresh try after the view was given up: the retries start over. */
    fun reconnect() {
        stop()
        start()
    }

    private fun connect() {
        val url = api.url("/api/bots/$botId/browser/live", buildMap {
            if (resume.isNotEmpty()) put("resume", resume)
            put("width", this@BrowserLive.size.width.toInt().toString())
            put("height", this@BrowserLive.size.height.toInt().toString())
        })
        try { Cleartext.check(url) } catch (e: DuskException) { events.onGone(e.message); return }
        val request = api.request(url).header("Accept", "text/event-stream").build()
        val listener = object : EventSourceListener() {
            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                if (source !== eventSource) return
                val json = runCatching { DuskJson.parseToJsonElement(data).jsonObject }.getOrNull() ?: return
                handle(eventSource, type ?: "message", json)
            }
            override fun onClosed(eventSource: EventSource) { if (source === eventSource) dropped(eventSource, true) }
            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                if (source !== eventSource) return
                if (response != null && response.code !in 200..299) {
                    val body = runCatching { response.body.bytes() }.getOrDefault(ByteArray(0))
                    dropReason = errorText(body) ?: ApiClient.errorFor(RawAnswer(response.code, response.headers, body)).message
                    dropped(eventSource, response.code >= 500)
                } else dropped(eventSource, true)
            }
        }
        val created = EventSources.createFactory(api.streamHttp).newEventSource(request, listener)
        synchronized(lock) {
            if (stopped) { created.cancel(); return }
            source = created
        }
    }

    private fun errorText(body: ByteArray): String? = runCatching {
        DuskJson.parseToJsonElement(body.toString(Charsets.UTF_8)).jsonObject["error"]?.jsonPrimitive?.contentOrNull
    }.getOrNull()

    private fun handle(from: EventSource, type: String, data: JsonObject) {
        when (type) {
            "ready" -> {
                val id = data.string("viewerId") ?: return
                viewerId = id
                resume = ""
                dropReason = null
                granted = false
                inputBatch = (data["inputBatch"]?.jsonPrimitive?.intOrNull ?: 1).coerceIn(1, 64)
                events.onConnected(true)
                take()
            }
            "heartbeat" -> attempts = 0
            "frame" -> {
                if (viewerId.isEmpty()) return
                val seq = data["seq"]?.jsonPrimitive?.contentOrNull?.toLongOrNull() ?: return
                val b64 = data.string("data") ?: return
                val bytes = runCatching { Base64.getDecoder().decode(b64) }.getOrNull() ?: return
                val meta = data["metadata"] as? JsonObject
                val dw = meta?.get("deviceWidth")?.jsonPrimitive?.intOrNull
                val dh = meta?.get("deviceHeight")?.jsonPrimitive?.intOrNull
                val image = ScreenGeometry.jpegSize(bytes)
                val shown = if (image != null && dw != null && dh != null) ScreenGeometry.browserFrameSize(image.first, image.second, dw, dh)
                else viewport ?: image?.let { Extent(it.first.toFloat(), it.second.toFloat()) } ?: size
                if (shown != viewport) { viewport = shown; events.onViewport(shown) }
                events.onFrame(seq, bytes, shown)
            }
            "status" -> {
                val w = data["viewportWidth"]?.jsonPrimitive?.intOrNull ?: 0
                val h = data["viewportHeight"]?.jsonPrimitive?.intOrNull ?: 0
                if (viewport == null && w > 0 && h > 0) { viewport = Extent(w.toFloat(), h.toFloat()); events.onViewport(viewport!!) }
            }
            "control" -> {
                val owned = data.bool("owned")
                val next = if (owned) (if (data.bool("controlling")) Controller.You else Controller.Agent) else if (data.bool("held")) Controller.AnotherViewer else Controller.Unclaimed
                if (next != Controller.You) granted = false
                controller = next
                events.onControl(next)
            }
            "tabs" -> (data["tabs"] as? JsonArray)?.let { list ->
                events.onTabs(list.mapNotNull { (it as? JsonObject)?.let { t ->
                    val tid = t.string("tabId") ?: return@let null
                    BrowserTab(tid, t.string("title") ?: "", t.string("url") ?: "", t.bool("active"))
                } })
            }
            "url" -> data.string("url")?.let(events::onUrl)
            "clipboard" -> data.string("text")?.let(events::onClipboard)
            "error" -> {
                if (data.bool("asleep")) events.onNotice("asleep")
                data.string("message")?.let { dropReason = it; events.onNotice(it) }
                dropped(from, data.bool("retryable"))
            }
        }
    }

    private fun dropped(from: EventSource, retryable: Boolean) {
        val wasConnected: Boolean
        val delayMs: Long?
        synchronized(lock) {
            if (source !== from) return
            from.cancel()
            source = null
            wasConnected = viewerId.isNotEmpty()
            if (wasConnected) resume = viewerId
            viewerId = ""
            granted = false
            queue.clear()
            if (stopped) return
            delayMs = if (retryable) RECONNECT_MS.getOrNull(attempts++) else null
            if (delayMs == null) stopped = true
        }
        if (wasConnected) events.onConnected(false)
        if (delayMs == null) { events.onGone(dropReason); return }
        retry = scope.launch { delay(delayMs); if (!stopped) connect() }
    }

    /** The frame is on screen: the server may send the next one. */
    fun ack(seq: Long) {
        val to = viewerId
        if (to.isEmpty()) return
        scope.launch { runCatching { post(buildJsonObject { put("type", "ack"); put("seq", seq) }, to) } }
    }

    fun take() {
        val to = viewerId
        if (to.isEmpty()) return
        scope.launch {
            runCatching { post(buildJsonObject { put("type", "take") }, to) }
                .onSuccess { granted = true; drain() }
                .onFailure { events.onNotice(it.message ?: "Couldn't take control.") }
        }
    }

    /** Hands the browser back to the bot; waits for what was typed to go first. */
    suspend fun release() {
        val to = viewerId
        if (to.isEmpty()) return
        sendLock.withLock { }
        runCatching { post(buildJsonObject { put("type", "release") }, to) }
    }

    /** A toolbar action (navigate, reload, back, forward, tab-new, tab-select, copy); false with no open view. */
    fun command(body: JsonObject): Boolean {
        val to = viewerId
        if (to.isEmpty()) return false
        scope.launch { runCatching { post(body, to) }.onFailure { events.onNotice(it.message ?: "That didn't go through.") } }
        return true
    }

    fun mayInput(): Boolean = viewerId.isNotEmpty() && (granted || controller == Controller.You)

    /** Queues remote input; false when this view does not hold the browser. */
    fun input(event: RemoteEvent): Boolean = enqueue(inputBody(event))

    fun text(text: String): Boolean {
        var ok = true
        text.chunked(CHAR_LIMIT).forEach { ok = enqueue(buildJsonObject { put("type", "input_keyboard"); put("eventType", "char"); put("text", it) }) && ok }
        return ok
    }

    /** A key that is not text: Backspace (8), Enter (13), Tab (9), Escape (27) and the arrows. */
    fun key(key: String, code: String, keyCode: Int, text: String? = null): Boolean {
        val down = enqueue(buildJsonObject {
            put("type", "input_keyboard"); put("eventType", "keyDown"); put("key", key); put("code", code)
            put("windowsVirtualKeyCode", keyCode); put("modifiers", 0); text?.let { put("text", it) }
        })
        enqueue(buildJsonObject {
            put("type", "input_keyboard"); put("eventType", "keyUp"); put("key", key); put("code", code)
            put("windowsVirtualKeyCode", keyCode); put("modifiers", 0)
        })
        return down
    }

    private fun enqueue(body: JsonObject): Boolean {
        if (!mayInput()) return false
        synchronized(lock) { InputQueue.push(queue, body) }
        scope.launch { drain() }
        return true
    }

    private suspend fun drain() {
        synchronized(lock) { if (draining) return; draining = true }
        try {
            sendLock.withLock {
                while (true) {
                    val to = viewerId
                    val taken = synchronized(lock) { if (to.isEmpty() || queue.isEmpty()) null else InputQueue.take(queue, inputBatch) } ?: break
                    val body = if (taken.size == 1) taken[0] else buildJsonObject { put("type", "input_batch"); put("events", JsonArray(taken)) }
                    runCatching { post(body, to) }.onFailure { e ->
                        synchronized(lock) { queue.removeAll { !InputQueue.releases(it) } }
                        events.onNotice(e.message ?: "That didn't go through.")
                    }
                }
            }
        } finally {
            synchronized(lock) { draining = false }
        }
        if (synchronized(lock) { queue.isNotEmpty() && viewerId.isNotEmpty() }) drain()
    }

    private suspend fun post(body: JsonObject, to: String): RawAnswer {
        val full = JsonObject(body + ("viewerId" to JsonPrimitive(to)))
        return api.send("POST", "/api/bots/$botId/browser/action", body = full.toString().toRequestBody(ApiClient.JSON), timeoutMs = 120_000)
    }

    companion object {
        val RECONNECT_MS = listOf(1_000L, 2_000L, 4_000L, 8_000L, 15_000L)
        private const val CHAR_LIMIT = 4_096

        fun inputBody(event: RemoteEvent): JsonObject = when (event) {
            is RemoteEvent.Mouse -> buildJsonObject {
                put("type", "input_mouse"); put("eventType", event.type)
                put("x", event.x.coerceIn(0f, 8192f).toDouble()); put("y", event.y.coerceIn(0f, 8192f).toDouble())
                put("button", event.button); put("clickCount", event.clickCount.coerceIn(0, 3)); put("modifiers", 0)
            }
            is RemoteEvent.Wheel -> buildJsonObject {
                put("type", "input_mouse"); put("eventType", "mouseWheel")
                put("x", event.x.coerceIn(0f, 8192f).toDouble()); put("y", event.y.coerceIn(0f, 8192f).toDouble())
                put("button", "none"); put("deltaX", event.deltaX.coerceIn(-10_000f, 10_000f).toDouble())
                put("deltaY", event.deltaY.coerceIn(-10_000f, 10_000f).toDouble()); put("modifiers", 0)
            }
        }
    }
}

/** The order-keeping, move-merging input queue behind one request at a time. */
object InputQueue {
    private const val LIMIT = 32
    private const val BATCH_BYTES = 24_000

    private fun JsonObject.s(key: String) = (this[key] as? JsonPrimitive)?.contentOrNull
    fun movement(b: JsonObject) = b.s("type") == "input_mouse" && (b.s("eventType") == "mouseMoved" || b.s("eventType") == "mouseWheel")
    fun releases(b: JsonObject) = (b.s("type") == "input_mouse" && b.s("eventType") == "mouseReleased") || (b.s("type") == "input_keyboard" && b.s("eventType") == "keyUp")

    fun push(queue: ArrayDeque<JsonObject>, body: JsonObject) {
        val last = queue.lastOrNull()
        if (last != null && movement(body) && last.s("eventType") == body.s("eventType") && last.s("button") == body.s("button")) {
            queue[queue.size - 1] = if (body.s("eventType") == "mouseWheel") JsonObject(body + mapOf(
                "deltaX" to JsonPrimitive(num(last, "deltaX") + num(body, "deltaX")),
                "deltaY" to JsonPrimitive(num(last, "deltaY") + num(body, "deltaY")),
            )) else body
            return
        }
        if (queue.size >= LIMIT) {
            if (movement(body)) return
            val at = queue.indexOfFirst(::movement)
            if (at >= 0) queue.removeAt(at)
        }
        queue.addLast(body)
    }

    fun take(queue: ArrayDeque<JsonObject>, limit: Int): List<JsonObject> {
        val taken = mutableListOf(queue.removeFirst())
        var bytes = taken[0].toString().length
        while (taken.size < limit && queue.isNotEmpty()) {
            val size = queue.first().toString().length
            if (bytes + size > BATCH_BYTES) break
            bytes += size
            taken += queue.removeFirst()
        }
        return taken
    }

    private fun num(b: JsonObject, key: String) = (b[key] as? JsonPrimitive)?.contentOrNull?.toDoubleOrNull() ?: 0.0
}

private fun JsonObject.string(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content
private fun JsonObject.bool(key: String): Boolean = (this[key] as? JsonPrimitive)?.booleanOrNull == true
