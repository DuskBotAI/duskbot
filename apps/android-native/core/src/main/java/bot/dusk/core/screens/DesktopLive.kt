package bot.dusk.core.screens

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.Cleartext
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.RelayRoute
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import java.io.IOException
import java.security.SecureRandom
import java.util.concurrent.TimeUnit

enum class DesktopPhase { Finding, Starting, Connecting, Live }

/** What the whole-computer view hears; called on OkHttp's or the scope's threads, never the main thread. */
interface DesktopLiveEvents {
    fun onPhase(phase: DesktopPhase)
    fun onConnected(connected: Boolean)
    /** A whole update is in [screen]: read its pixels on this thread, then call [DesktopLive.ack] once it is on screen. */
    fun onFrame(screen: Framebuffer)
    fun onControl(controller: Controller)
    fun onClipboard(text: String)
    fun onNotice(message: String)
    /** The view is gone for good (retries ran out or it was refused); [reason] is the server's words when it gave any. */
    fun onGone(reason: String?)
}

@Serializable
internal data class ComputerAnswer(val surface: String? = null, val state: String? = null, val problem: String? = null)

@Serializable
internal data class LocalComputerAnswer(
    val ready: Boolean = false,
    @SerialName("target_key") val targetKey: String? = null,
    val problem: String? = null,
)

@Serializable
internal data class ControlBody(val action: String, val controlLeaseId: String)

@Serializable
data class ControlAnswer(val held: Boolean = false, val owned: Boolean? = null)

@Serializable
internal data class ViewerPassword(val password: String? = null)

@Serializable
internal data class JoinAnswer(val viewer: ViewerPassword? = null)

/** Names and paths of the desktop proxy (`shared/desktop-viewer.ts`). */
object DesktopTargets {
    private val TARGET = Regex("^(local/(?:shared|bot-[a-f0-9]{64}|pool-\\d+)|vps/[\\w-]+)$")

    fun vps(botId: String) = "vps/$botId"

    /** A Local VM's proxy name from its target key (`shared`, `bot:<sha256>` or `pool:<seat>`). */
    fun local(targetKey: String) = "local/" + targetKey.replaceFirst(":", "-")

    fun valid(target: String) = TARGET.matches(target)

    /** Shared and pool desktops have other users a bot's hold cannot keep out: the phone may only watch them. */
    fun shared(target: String) = target == "local/shared" || target.startsWith("local/pool-")

    /**
     * The proxy's query for [target]: a VPS asks the server to answer the desktop's handshake; a Local VM held through
     * [leaseId] is bound to that hold (and only then may name the conversation).
     */
    fun query(target: String, botId: String, threadId: String?, leaseId: String?, socket: Boolean): Map<String, String?> = when {
        target.startsWith("vps/") -> mapOf("threadId" to threadId, "rfb" to if (socket) "server" else null)
        leaseId != null && !shared(target) -> mapOf("botId" to botId, "threadId" to threadId, "controlLeaseId" to leaseId)
        else -> emptyMap()
    }

    fun viewerPath(target: String) = "/api/desktop-viewer/$target"
    fun socketPath(target: String) = "/api/desktop-viewer/$target/websockify"
}

/**
 * A bot's whole desktop (its VPS or its Local VM) through the place's desktop proxy: finds the screen, holds the
 * computer with a control lease that is checked every 20 s, fetches the VNC password and streams RFB over a WebSocket.
 * Input goes only while this view holds the computer. A dropped socket reconnects after 1, 2, 4, 8 and 15 s with the
 * same hold. A relayed place has no WebSocket, so it is refused up front.
 */
class DesktopLive(
    private val api: ApiClient,
    private val botId: String,
    private val threadId: String?,
    private val computer: String?,
    private val scope: CoroutineScope,
    private val events: DesktopLiveEvents,
    private val heartbeatMs: Long = HEARTBEAT_MS,
    private val startingPollMs: Long = 2_000,
) {
    @Volatile var controller: Controller = Controller.Unclaimed
        private set
    @Volatile var target: String? = null
        private set
    /** The last text the desktop put on its clipboard; null until it does. */
    @Volatile var clipboard: String? = null
        private set
    @Volatile private var leaseId: String? = null
    @Volatile private var socket: WebSocket? = null
    @Volatile private var rfb: RfbClient? = null
    private var opening: Job? = null
    private var taking: Job? = null
    private var heartbeat: Job? = null
    /** Bumped by [stop]: a hold granted to an earlier run is let go instead of kept. */
    private var epoch = 0
    private var retry: Job? = null
    private var attempts = 0
    @Volatile private var stopped = false
    private val lock = Any()
    private val pointer = RfbPointer()
    private val random = SecureRandom()
    private val socketHttp by lazy { api.streamHttp.newBuilder().pingInterval(20, TimeUnit.SECONDS).build() }

    val relayed: Boolean get() = api.baseUrl.host == RelayRoute.BASE.host

    fun start() {
        synchronized(lock) { stopped = false; attempts = 0 }
        opening = scope.launch { open() }
    }

    /** Closes the stream and lets go of a hold this view took, without waiting for the answer. */
    fun stop() {
        val lease: String?
        synchronized(lock) {
            stopped = true
            epoch++
            opening?.cancel()
            taking?.cancel()
            retry?.cancel()
            heartbeat?.cancel()
            socket?.close(1000, null)
            socket = null
            rfb = null
            lease = leaseId
            leaseId = null
        }
        if (lease != null) enqueueRelease(lease)
    }

    /** A fresh try after the view was given up: the retries start over and the hold is asked for again. */
    fun reconnect() {
        stop()
        start()
    }

    private suspend fun open() {
        if (relayed) { gone(RELAYED); return }
        try {
            events.onPhase(DesktopPhase.Finding)
            val found = find() ?: return
            target = found
            if (DesktopTargets.shared(found)) setController(Controller.AnotherViewer)
            else if (leaseId == null) {
                // a hold that is not given still leaves the picture to watch
                try { takeLease() } catch (e: CancellationException) { throw e } catch (e: DuskException) { events.onNotice(serverWords(e) ?: TAKE_FAILED) }
            }
            connect()
        } catch (e: CancellationException) {
            throw e
        } catch (e: DuskException) {
            gone(serverWords(e))
        }
    }

    private val threadQuery: Map<String, String?> get() = mapOf("threadId" to threadId)

    /** The desktop's proxy name, or null once [DesktopLiveEvents.onGone] has said why there is none. */
    private suspend fun find(): String? {
        if (computer == "vm") return local()
        repeat(STARTING_POLLS) {
            val c = api.get<ComputerAnswer>("/api/bots/$botId/computer", threadQuery)
            when {
                c.surface == "vm" -> return local()
                c.surface != null && c.surface != "cloud" -> { gone(NOT_USED); return null }
                c.state == "ready" -> return DesktopTargets.vps(botId)
                c.state == "starting" -> { events.onPhase(DesktopPhase.Starting); delay(startingPollMs) }
                else -> { gone(c.problem ?: ASLEEP); return null }
            }
        }
        gone(ASLEEP)
        return null
    }

    private suspend fun local(): String? {
        val vm = api.get<LocalComputerAnswer>("/api/bots/$botId/local-computer", threadQuery)
        val key = vm.targetKey
        val found = key?.let(DesktopTargets::local)
        if (!vm.ready || found == null || !DesktopTargets.valid(found)) { gone(vm.problem ?: ASLEEP); return null }
        return found
    }

    private suspend fun control(action: String, lease: String): ControlAnswer =
        api.json<ControlBody, ControlAnswer>("POST", "/api/bots/$botId/computer/control", ControlBody(action, lease))

    private suspend fun takeLease(): Boolean {
        val id = newLeaseId()
        val asked = synchronized(lock) { epoch }
        val answer = try {
            control("take", id)
        } catch (e: CancellationException) {
            // the server may have granted it before the view closed
            enqueueRelease(id)
            throw e
        }
        if (answer.owned == true) {
            val kept = synchronized(lock) {
                (!stopped && epoch == asked && leaseId == null).also { if (it) { leaseId = id; startHeartbeat() } }
            }
            if (!kept) { enqueueRelease(id); return false }
            setController(Controller.You)
            return true
        }
        setController(if (answer.held) Controller.AnotherViewer else Controller.Unclaimed)
        return false
    }

    /** Called under [lock]. */
    private fun startHeartbeat() {
        heartbeat?.cancel()
        heartbeat = scope.launch {
            while (isActive) {
                delay(heartbeatMs)
                val id = leaseId ?: return@launch
                val answer = try { control("check", id) } catch (e: CancellationException) { throw e } catch (_: DuskException) { continue }
                if (answer.owned != true) {
                    synchronized(lock) { if (leaseId == id) leaseId = null }
                    setController(if (answer.held) Controller.AnotherViewer else Controller.Unclaimed)
                    return@launch
                }
            }
        }
    }

    private fun setController(next: Controller) {
        controller = next
        events.onControl(next)
    }

    /** Takes control: on a shared desktop the server's refusal comes back as a notice instead. */
    fun take() {
        val at = target ?: return
        synchronized(lock) {
            // the first hold is asked for while opening; one more tap at a time after that
            if (stopped || opening?.isActive == true || taking?.isActive == true) return
            taking = scope.launch { take(at) }
        }
    }

    private suspend fun take(at: String) {
        try {
            if (DesktopTargets.shared(at)) {
                // the proxy refuses a hold on a shared desktop, so none is asked for
                events.onNotice(SHARED)
                return
            }
            if (leaseId != null) return
            if (!takeLease()) {
                if (!stopped && leaseId == null) events.onNotice(if (controller == Controller.AnotherViewer) SOMEONE_ELSE else TAKE_FAILED)
                return
            }
            // a Local VM's picture is bound to the hold: the socket opens again under it
            if (!at.startsWith("vps/")) reopenSocket()
        } catch (e: CancellationException) {
            throw e
        } catch (e: DuskException) {
            events.onNotice(serverWords(e) ?: TAKE_FAILED)
        }
    }

    /** Hands the computer back to the bot; the picture stays. */
    suspend fun release() {
        heartbeat?.cancel()
        val id = synchronized(lock) { leaseId.also { leaseId = null } } ?: return
        try { control("release", id) } catch (e: CancellationException) { throw e } catch (_: DuskException) { }
        setController(Controller.Unclaimed)
    }

    private fun enqueueRelease(id: String) {
        val url = api.url("/api/bots/$botId/computer/control")
        runCatching { Cleartext.check(url) }.onFailure { return }
        val body = DuskJson.encodeToString(ControlBody.serializer(), ControlBody("release", id)).toRequestBody(ApiClient.JSON)
        api.streamHttp.newCall(api.request(url).post(body).build()).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {}
            override fun onResponse(call: Call, response: Response) { response.close() }
        })
    }

    private fun reopenSocket() {
        synchronized(lock) {
            socket?.close(1000, null)
            socket = null
            rfb = null
            attempts = 0
        }
        events.onConnected(false)
        scope.launch { try { connect() } catch (e: CancellationException) { throw e } catch (e: DuskException) { dropped(serverWords(e), e.retryable) } }
    }

    private suspend fun password(at: String): String? {
        if (at.startsWith("vps/")) {
            val joined = api.json<JsonObject, JoinAnswer>("POST", "/api/bots/$botId/computer/join", JsonObject(emptyMap()), mapOf("viewer" to "proxy", "threadId" to threadId))
            if (joined.viewer != null) return joined.viewer.password
        }
        return api.get<ViewerPassword>(DesktopTargets.viewerPath(at), DesktopTargets.query(at, botId, threadId, leaseId, socket = false)).password
    }

    fun socketUrl(at: String, lease: String?): HttpUrl = api.url(DesktopTargets.socketPath(at), DesktopTargets.query(at, botId, threadId, lease, socket = true))

    private suspend fun connect() {
        val at = target ?: return
        events.onPhase(DesktopPhase.Connecting)
        val secret = password(at)
        val url = socketUrl(at, leaseId)
        Cleartext.check(url)
        var self: RfbClient? = null
        val client = RfbClient(secret, object : RfbEvents {
            override fun send(bytes: ByteArray) { socket?.send(bytes.toByteString()) }
            override fun onReady(width: Int, height: Int, name: String) {
                synchronized(lock) { attempts = 0 }
                pointer.reset()
                events.onConnected(true)
                events.onPhase(DesktopPhase.Live)
            }
            override fun onResize(width: Int, height: Int) {}
            override fun onUpdate() { self?.takeIf { rfb === it }?.let { events.onFrame(it.framebuffer) } }
            override fun onClipboard(text: String) { clipboard = text; events.onClipboard(text) }
            override fun onFailure(reason: String) { failed(reason) }
        })
        self = client
        val listener = object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                if (!current(webSocket)) return
                client.feed(bytes.toByteArray())
            }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                if (current(webSocket)) dropped(null, true)
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (!current(webSocket)) return
                if (response != null && response.code != 101) {
                    val words = if (response.code == 403) OWNER_ONLY else runCatching { response.body.string() }.getOrNull()?.let(::errorText)
                    dropped(words, response.code >= 500)
                } else dropped(null, true)
            }
        }
        synchronized(lock) {
            if (stopped) return
            rfb = client
            socket = socketHttp.newWebSocket(api.request(url).build(), listener)
        }
    }

    private fun current(webSocket: WebSocket) = synchronized(lock) { socket === webSocket }

    private fun failed(reason: String) {
        synchronized(lock) {
            socket?.close(1000, null)
            socket = null
            rfb = null
            if (stopped) return
            stopped = true
        }
        events.onConnected(false)
        gone(reason)
    }

    private fun dropped(reason: String?, retryable: Boolean) {
        val wasLive: Boolean
        val delayMs: Long?
        synchronized(lock) {
            wasLive = rfb?.ready == true
            socket?.cancel()
            socket = null
            rfb = null
            if (stopped) return
            delayMs = if (retryable) RECONNECT_MS.getOrNull(attempts++) else null
            if (delayMs == null) stopped = true
        }
        if (wasLive) events.onConnected(false)
        if (delayMs == null) { gone(reason); return }
        retry = scope.launch {
            delay(delayMs)
            if (stopped) return@launch
            try { connect() } catch (e: CancellationException) { throw e } catch (e: DuskException) { dropped(serverWords(e), e.retryable) }
        }
    }

    private fun gone(reason: String?) {
        heartbeat?.cancel()
        events.onGone(reason)
    }

    /** The frame is on screen: the desktop may send the next change. */
    fun ack() { rfb?.requestUpdate(true) }

    fun mayInput(): Boolean = socket != null && rfb?.ready == true && controller == Controller.You

    /** Sends pointer input; false when this view does not hold the computer. */
    fun input(event: RemoteEvent): Boolean {
        if (!mayInput()) return false
        val fb = rfb?.framebuffer ?: return false
        val out = socket ?: return false
        pointer.encode(event, fb.width, fb.height).forEach { out.send(it.toByteString()) }
        return true
    }

    /** Types [text] key by key: each character pressed and let go. */
    fun text(text: String): Boolean {
        if (!mayInput()) return false
        val out = socket ?: return false
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            i += Character.charCount(cp)
            val keysym = Keysyms.forChar(cp)
            out.send(RfbMessages.key(true, keysym).toByteString())
            out.send(RfbMessages.key(false, keysym).toByteString())
        }
        return true
    }

    /** One key that is not text (a [Keysyms] constant), pressed and let go. */
    fun key(keysym: Int): Boolean {
        if (!mayInput()) return false
        val out = socket ?: return false
        out.send(RfbMessages.key(true, keysym).toByteString())
        out.send(RfbMessages.key(false, keysym).toByteString())
        return true
    }

    private fun newLeaseId(): String {
        val bytes = ByteArray(18).also(random::nextBytes)
        return bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }

    companion object {
        val RECONNECT_MS = listOf(1_000L, 2_000L, 4_000L, 8_000L, 15_000L)
        const val HEARTBEAT_MS = 20_000L
        private const val STARTING_POLLS = 40
        const val RELAYED = "The whole computer needs a direct connection to your computer. Connect on the same network, then try again."
        const val ASLEEP = "This computer is asleep. Wake it from the chat, then try again."
        const val NOT_USED = "This conversation isn't using a computer right now."
        const val SHARED = "This computer is shared, so you can only watch it from your phone."
        const val SOMEONE_ELSE = "Someone else is using this computer right now."
        const val TAKE_FAILED = "Couldn't take control."
        const val OWNER_ONLY = "Only the owner's phone can use this computer."

        /** The server's own sentence from a refusal (`409 Take control of this computer first`); a 403 is a phone without owner rights. */
        fun serverWords(e: DuskException): String? = when (e) {
            is DuskException.Forbidden -> OWNER_ONLY
            is DuskException.Conflict, is DuskException.NotFound, is DuskException.Gone, is DuskException.Http ->
                Regex("^\\d{3} (.+)$").matchEntire(e.detail)?.groupValues?.get(1)?.trim()?.takeIf { it.isNotEmpty() && !it.startsWith("{") && !it.startsWith("<") }
            else -> null
        }

        fun errorText(body: String): String? = runCatching {
            DuskJson.parseToJsonElement(body).jsonObject["error"]?.jsonPrimitive?.contentOrNull
        }.getOrNull()
    }
}
