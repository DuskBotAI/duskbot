package bot.dusk.core.relay

import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.HttpClients
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import okhttp3.Call
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okio.Buffer
import okio.Source
import okio.Timeout
import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.security.GeneralSecurityException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/** The relay no longer has this channel (the phone was removed, or the place left the relay): only pairing again helps. */
class RelayGoneException : IOException("relay channel gone")

/** Timers of a relay channel (src/mobile/transport/relay.ts). */
data class RelayTimings(
    val headTimeoutMs: Long = 15_000,
    val postTimeoutMs: Long = 15_000,
    val readTimeoutMs: Long = 40_000,
    val idleMs: Long = 60_000,
    val locateEveryMs: Long = 10_000,
    val waitSeconds: Int = 25,
)

/** A relayed response. Read [body] to its end or close it; closing early cancels the request at the place. */
class RelayResponse(val status: Int, val headers: Map<String, String>, val body: RelayBody)

/**
 * One end-to-end sealed request tunnel to a place through the link service (protocol 3.2). Requests become `req`/`body`
 * frames posted to `to-vps`; answers come back as `head`/`data`/`bytes`/`end` frames on the `to-app` stream. The link
 * service sees only ciphertext; the place still checks the bearer inside each request.
 */
class RelayChannel(
    base: String,
    val channel: String,
    private val token: String,
    private val key: ByteArray,
    private val http: OkHttpClient = HttpClients.base,
    private val guard: FrameGuard = FrameGuard(),
    private val timings: RelayTimings = RelayTimings(),
) {
    private val root: String = originOf(base)?.takeIf { base.trimEnd('/') == it } ?: throw IllegalArgumentException("invalid relay base")
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val pending = ConcurrentHashMap<String, Pending>()
    private val lock = Any()
    private val locating = Mutex()

    @Volatile private var node = root
    @Volatile private var known: List<String> = emptyList()
    @Volatile private var lastLocate = 0L
    @Volatile private var link: Link? = null
    @Volatile private var idle: Job? = null
    @Volatile private var agentSince: Double? = null
    @Volatile var gone = false
        private set
    @Volatile private var closed = false

    init {
        require(CHANNEL.matches(channel)) { "invalid relay channel" }
        require(key.size == 32) { "relay key must be 32 bytes" }
        scope.launch { relocate() }
    }

    private val route get() = "$node/v1/channels/$channel"

    private inner class Link {
        val epoch = RelayFrames.randomId()
        var seq = 0
        val job = SupervisorJob(scope.coroutineContext[Job])
        val outbox = Channel<Post>(Channel.UNLIMITED)
        @Volatile var polling = false
    }

    private class Post(val frames: List<JsonObject>, val size: Int, val done: CompletableDeferred<Unit> = CompletableDeferred())

    private inner class Pending(val r: String, val link: Link, val at: Long, val empty: Boolean) {
        val head = CompletableDeferred<RelayFrame>()
        val body = RelayBody(MAX_BUFFERED)

        fun onHead(frame: RelayFrame) {
            if (head.isCompleted) return
            head.complete(frame)
            if (empty) body.finish()
        }

        fun onData(bytes: ByteArray) {
            if (!head.isCompleted) return fail(IOException("relay body before headers"))
            if (empty) return
            if (!body.write(bytes)) cancel(this, IOException("relay response too large"))
        }

        fun onEnd() {
            if (!head.isCompleted) return fail(IOException("relay ended before headers"))
            body.finish()
            done()
        }

        fun fail(error: IOException) {
            head.completeExceptionally(error)
            body.fail(error)
            done()
        }

        fun done() {
            pending.remove(r, this)
            settled()
        }
    }

    /**
     * Sends one HTTP request through the tunnel and returns once the place's head arrives.
     * @throws RelayGoneException when the channel no longer exists; other [IOException]s when the run failed.
     */
    suspend fun request(method: String, path: String, headers: Map<String, String> = emptyMap(), body: ByteArray? = null): RelayResponse {
        if (gone) throw RelayGoneException()
        if (closed) throw IOException("relay closed")
        if (!path.startsWith("/") || path.startsWith("//")) throw IOException("invalid relay path")
        val r = RelayFrames.randomId()
        val on = currentLink()
        val empty = method.equals("HEAD", true)
        val waiting = Pending(r, on, RelayClock.now(), empty)
        pending[r] = waiting
        idle?.cancel()
        waiting.body.onClose = { if (pending.remove(r) != null) { settled(); postQuietly(on, RelayFrames.cancel(r)) } }
        startPoll(on)
        try {
            val lower = headers.mapKeys { it.key.lowercase() }
            post(on, listOf(RelayFrames.req(r, method.uppercase(), path, lower, body == null || body.isEmpty())))
            if (body != null && body.isNotEmpty()) {
                var at = 0
                while (at < body.size && pending.containsKey(r)) {
                    val next = minOf(body.size, at + CHUNK)
                    post(on, listOf(RelayFrames.body(r, LinkCrypto.b64url(body.copyOfRange(at, next)), next >= body.size)))
                    at = next
                }
            }
            val head = withTimeoutOrNull(timings.headTimeoutMs) { waiting.head.await() }
                ?: run { scope.launch { relocate() }; throw SocketTimeoutException("relay request timed out") }
            val status = head.status ?: throw IOException("relay head without status")
            if (status == 204 || status == 205 || status == 304) waiting.body.finish()
            return RelayResponse(status, head.headers, waiting.body)
        } catch (e: Throwable) {
            if (pending.remove(r) != null) {
                settled()
                postQuietly(on, RelayFrames.cancel(r))
            }
            waiting.body.fail(e as? IOException ?: IOException("relay request cancelled", e))
            throw e
        }
    }

    /** Forgets the channel's in-flight work and stops polling. The channel at the link service stays. */
    fun close() {
        closed = true
        idle?.cancel()
        link?.let { drop(it, IOException("relay closed")) }
        scope.cancel()
    }

    private fun currentLink(): Link = synchronized(lock) {
        link ?: Link().also { fresh ->
            link = fresh
            CoroutineScope(fresh.job + Dispatchers.IO).launch { postLoop(fresh) }
        }
    }

    private fun settled() {
        val on = link ?: return
        if (pending.isNotEmpty()) return
        idle?.cancel()
        idle = scope.launch {
            delay(timings.idleMs)
            if (pending.isEmpty() && link === on) drop(on, IOException("relay idle"))
        }
    }

    private fun drop(broken: Link, error: IOException) {
        synchronized(lock) { if (link === broken) link = null }
        broken.job.cancel()
        broken.outbox.close()
        while (true) {
            val queued = broken.outbox.tryReceive().getOrNull() ?: break
            queued.done.completeExceptionally(error)
        }
        for (request in pending.values.toList()) if (request.link === broken) request.fail(error)
    }

    private suspend fun post(on: Link, frames: List<JsonObject>) {
        val size = frames.sumOf { ((it["d"] as? JsonPrimitive)?.contentOrNull?.length ?: 0) }
        val sending = Post(frames, size)
        if (on.outbox.trySend(sending).isFailure) throw IOException("relay closed")
        sending.done.await()
    }

    private fun postQuietly(on: Link, frame: JsonObject) {
        on.outbox.trySend(Post(listOf(frame), 0))
    }

    private suspend fun postLoop(on: Link) {
        var carry: Post? = null
        var batch: List<Post> = emptyList()
        try {
            while (true) {
                val first = carry ?: on.outbox.receive()
                carry = null
                val gathered = mutableListOf(first)
                var frames = first.frames.size
                var size = first.size
                while (true) {
                    val next = on.outbox.tryReceive().getOrNull() ?: break
                    if (frames + next.frames.size > MAX_POST_FRAMES || size + next.size > MAX_POST_SIZE) { carry = next; break }
                    gathered += next; frames += next.frames.size; size += next.size
                }
                batch = gathered
                try {
                    send(on, batch.flatMap { it.frames })
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    val error = e as? IOException ?: IOException("relay post failed", e)
                    batch.forEach { it.done.completeExceptionally(error) }
                    carry?.done?.completeExceptionally(error)
                    batch = emptyList()
                    if (e !is RelayGoneException) scope.launch { relocate() }
                    drop(on, error)
                    return
                }
                batch.forEach { it.done.complete(Unit) }
                batch = emptyList()
            }
        } catch (e: CancellationException) {
            val error = IOException("relay closed")
            batch.forEach { it.done.completeExceptionally(error) }
            carry?.done?.completeExceptionally(error)
            throw e
        } catch (_: kotlinx.coroutines.channels.ClosedReceiveChannelException) {
            carry?.done?.completeExceptionally(IOException("relay closed"))
        }
    }

    private suspend fun send(on: Link, frames: List<JsonObject>) {
        val body = buildJsonObject {
            putJsonArray("frames") { frames.forEach { add(JsonPrimitive(RelayFrames.seal(key, channel, RelayFrames.TO_VPS, it))) } }
            put("epoch", on.epoch)
            put("seq", on.seq++)
        }.toString()
        suspend fun attempt(): Triple<Int, String, String> {
            val used = route
            val request = Request.Builder().url("$used/to-vps")
                .header("Authorization", "Bearer $token")
                .post(body.toRequestBody(JSON))
                .build()
            val call = http.newBuilder().callTimeout(timings.postTimeoutMs, TimeUnit.MILLISECONDS).build().newCall(request)
            return blocking(call) { response ->
                RelayClock.note(response.header("date"))
                Triple(response.code, response.body.string(), used)
            }
        }
        var sent = attempt()
        if (sent.first == 409 && follow(sent.second, sent.third)) sent = attempt()
        if (sent.first !in 200..299) throw refused(sent.first)
    }

    private fun startPoll(on: Link) {
        synchronized(lock) {
            if (on.polling) return
            on.polling = true
        }
        CoroutineScope(on.job + Dispatchers.IO).launch {
            try {
                poll(on)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val error = e as? IOException ?: IOException("relay read failed", e)
                if (e !is RelayGoneException) scope.launch { relocate() }
                drop(on, error)
            }
        }
    }

    private suspend fun poll(on: Link) {
        while (scope.isActive && on.job.isActive) {
            val used = route
            val request = Request.Builder().url("$used/to-app?wait=${timings.waitSeconds}&stream=1")
                .header("Authorization", "Bearer $token")
                .build()
            val call = http.newBuilder().callTimeout(timings.readTimeoutMs, TimeUnit.MILLISECONDS).readTimeout(0, TimeUnit.MILLISECONDS).build().newCall(request)
            val moved = coroutineScope {
                var heardAt = System.currentTimeMillis()
                var beatMs = 0L
                val watch = launch {
                    while (isActive) {
                        delay(1_000)
                        if (beatMs > 0 && System.currentTimeMillis() - heardAt > beatMs * 2 + 3_000) { call.cancel(); break }
                    }
                }
                try {
                    blocking(call) { response ->
                        if (response.code == 409) return@blocking response.body.string()
                        if (response.code !in 200..299) throw refused(response.code)
                        RelayClock.note(response.header("date"))
                        beatMs = (response.header("x-link-beat")?.toDoubleOrNull() ?: 0.0).times(1000).toLong()
                        heardAt = System.currentTimeMillis()
                        val source = response.body.source()
                        while (true) {
                            val line = source.readUtf8Line() ?: break
                            heardAt = System.currentTimeMillis()
                            if (line.isBlank()) continue
                            if (line.length > MAX_LINE) throw IOException("relay batch too large")
                            receive(line)
                        }
                        null
                    }
                } finally {
                    watch.cancel()
                }
            }
            if (moved != null && !follow(moved, used)) throw refused(409)
        }
    }

    private fun receive(line: String) {
        val batch = runCatching { DuskJson.parseToJsonElement(line).jsonObject["frames"] as? JsonArray }.getOrNull()
            ?: throw IOException("invalid relay batch")
        for (item in batch) {
            val sealed = (item as? JsonPrimitive)?.takeIf { it.isString }?.content ?: throw IOException("invalid relay batch")
            val frame = try {
                RelayFrames.open(key, channel, RelayFrames.TO_APP, sealed, guard)
            } catch (_: GeneralSecurityException) {
                null
            } catch (_: IllegalArgumentException) {
                null
            } ?: continue
            if (frame.t == "head" && frame.since != null) {
                val before = agentSince
                if (before != null && frame.since > before) {
                    for ((id, one) in pending) if (id != frame.r && one.at < frame.since - 1_000) one.fail(IOException("relay restarted"))
                }
                agentSince = maxOf(before ?: 0.0, frame.since)
            }
            val request = pending[frame.r] ?: continue
            when (frame.t) {
                "head" -> request.onHead(frame)
                "data" -> request.onData(frame.d?.let { runCatching { LinkCrypto.unb64(it) }.getOrNull() } ?: ByteArray(0))
                "bytes" -> frame.bytes?.let(request::onData)
                "end" -> request.onEnd()
                "err" -> request.fail(IOException("relay request failed"))
            }
        }
    }

    private fun cancel(request: Pending, error: IOException) {
        request.fail(error)
        postQuietly(request.link, RelayFrames.cancel(request.r))
    }

    /** A node that is not the channel's home answers 409 `{code:"moved", url, nodes}`; only the node given or one it listed is followed. */
    private fun follow(text: String, used: String): Boolean = synchronized(lock) {
        if (route != used) return@synchronized true
        val body = runCatching { DuskJson.parseToJsonElement(text).jsonObject }.getOrNull() ?: return@synchronized false
        if ((body["code"] as? JsonPrimitive)?.contentOrNull != "moved") return@synchronized false
        val listed = (body["nodes"] as? JsonArray).orEmpty().mapNotNull { (it as? JsonObject)?.get("url")?.let { u -> originOf((u as? JsonPrimitive)?.contentOrNull) } }.take(16)
        val url = originOf((body["url"] as? JsonPrimitive)?.contentOrNull) ?: return@synchronized false
        if (url == node || (url != root && url !in listed && url !in known)) return@synchronized false
        if (listed.isNotEmpty()) known = listed
        node = url
        true
    }

    private fun refused(status: Int): IOException {
        scope.launch { relocate() }
        if (status != 404) return IOException("relay $status")
        if (node != root) return IOException("relay moved")
        gone = true
        return RelayGoneException()
    }

    /** Asks the node it was given, then the nodes it heard of, where the channel lives; a 404 at the first means gone. */
    private suspend fun relocate() {
        if (closed || System.currentTimeMillis() - lastLocate < timings.locateEveryMs) return
        if (!locating.tryLock()) return
        try {
            lastLocate = System.currentTimeMillis()
            for (at in (listOf(root) + known).distinct()) {
                try {
                    val request = Request.Builder().url("$at/v1/channels/$channel/node").header("Authorization", "Bearer $token").build()
                    val call = http.newBuilder().callTimeout(8, TimeUnit.SECONDS).build().newCall(request)
                    val (code, text) = blocking(call) { it.code to it.body.string() }
                    if (code == 404 && at == root) { gone = true; return }
                    if (code !in 200..299) continue
                    val body = runCatching { DuskJson.parseToJsonElement(text).jsonObject }.getOrNull() ?: continue
                    val nodes = (body["nodes"] as? JsonArray).orEmpty()
                    if (nodes.size < 2) return
                    known = nodes.mapNotNull { (it as? JsonObject)?.get("url")?.let { u -> originOf((u as? JsonPrimitive)?.contentOrNull) } }.take(16)
                    val url = originOf((body["url"] as? JsonPrimitive)?.contentOrNull)
                    if (url != null && (url == root || url in known) && url != node) {
                        node = url
                        link?.let { drop(it, IOException("relay moved")) }
                    }
                    return
                } catch (e: CancellationException) {
                    throw e
                } catch (_: IOException) {
                    // the next node
                }
            }
        } finally {
            locating.unlock()
        }
    }

    companion object {
        private val CHANNEL = Regex("^[a-z2-7]{10}$")
        private val JSON = "application/json".toMediaType()
        private const val MAX_POST_FRAMES = 64
        private const val MAX_POST_SIZE = 1024 * 1024
        private const val CHUNK = 128 * 1024
        private const val MAX_LINE = 24 * 1024 * 1024
        private const val MAX_BUFFERED = 8L * 1024 * 1024

        fun originOf(value: String?): String? {
            val url = value?.toHttpUrlOrNull() ?: return null
            if (url.username.isNotEmpty() || url.password.isNotEmpty()) return null
            val port = if (url.port == okhttp3.HttpUrl.defaultPort(url.scheme)) "" else ":${url.port}"
            val host = if (url.host.contains(':')) "[${url.host}]" else url.host
            return "${url.scheme}://$host$port"
        }

        /** Runs [call] on an IO thread; cancelling the coroutine cancels the call, which ends a blocked read. */
        internal suspend fun <T> blocking(call: Call, read: (Response) -> T): T = coroutineScope {
            val canceller = launch(start = CoroutineStart.UNDISPATCHED) {
                try { awaitCancellation() } finally { call.cancel() }
            }
            try {
                runInterruptible(Dispatchers.IO) { call.execute().use(read) }
            } finally {
                canceller.cancel()
            }
        }
    }
}

/**
 * A relayed response body fed by frames. Reads block until bytes, the end or a failure arrive; [canceled] lets an
 * OkHttp call's cancel end a blocked read.
 */
class RelayBody internal constructor(private val maxBuffered: Long) : Source {
    private val lock = Object()
    private val buffer = Buffer()
    private var finished = false
    private var failure: IOException? = null
    private var closed = false
    @Volatile internal var onClose: (() -> Unit)? = null
    @Volatile var canceled: () -> Boolean = { false }

    internal fun write(bytes: ByteArray): Boolean = synchronized(lock) {
        if (closed || finished) return true
        if (buffer.size + bytes.size > maxBuffered) return false
        buffer.write(bytes)
        lock.notifyAll()
        true
    }

    internal fun finish() {
        synchronized(lock) {
            finished = true
            lock.notifyAll()
        }
    }

    internal fun fail(error: IOException) {
        synchronized(lock) {
            if (finished) return
            if (failure == null) failure = error
            lock.notifyAll()
        }
    }

    override fun read(sink: Buffer, byteCount: Long): Long = synchronized(lock) {
        while (true) {
            if (closed) throw IOException("closed")
            if (buffer.size > 0) return buffer.read(sink, minOf(byteCount, buffer.size))
            failure?.let { throw it }
            if (finished) return -1
            if (canceled()) throw IOException("Canceled")
            try {
                lock.wait(200)
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
                throw InterruptedIOException("relay read interrupted")
            }
        }
        @Suppress("UNREACHABLE_CODE")
        -1L
    }

    /** Reads everything left. */
    fun bytes(): ByteArray = Buffer().also { sink -> while (read(sink, 64 * 1024) != -1L) Unit }.readByteArray()

    override fun timeout(): Timeout = Timeout.NONE

    override fun close() {
        val early = synchronized(lock) {
            val early = !closed && !finished && failure == null
            closed = true
            buffer.clear()
            lock.notifyAll()
            early
        }
        if (early) onClose?.invoke()
    }
}
