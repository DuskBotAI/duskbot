package bot.dusk.core.net

import bot.dusk.core.model.ErrorBody
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.serializer
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class RawAnswer(val status: Int, val headers: okhttp3.Headers, val body: ByteArray) {
    val text: String get() = body.toString(Charsets.UTF_8)
}

/**
 * HTTP to one place over one route. Bearer on every call, never an Origin header, never a redirect, typed errors.
 */
class ApiClient(
    val baseUrl: HttpUrl,
    private val token: () -> String?,
    private val http: OkHttpClient = HttpClients.base,
    /** The client for the live stream: no read timeout. A relayed place passes its tunnel's client. */
    val streamHttp: OkHttpClient = HttpClients.stream,
    private val onClose: (() -> Unit)? = null,
) {
    /** Asked before anything of the person's goes to an AI ([AiGate]); a place's session sets it. */
    @Volatile var aiAllowed: () -> Boolean = { true }

    fun requireAiAllowed() { if (!aiAllowed()) throw DuskException.ConsentNeeded() }

    /** Lets go of what the route holds (a relay channel); a plain https route holds nothing. */
    fun close() { onClose?.invoke() }

    fun url(path: String, query: Map<String, String?> = emptyMap()): HttpUrl {
        val b = baseUrl.newBuilder()
        b.encodedPath("/")
        path.trimStart('/').split('/').forEach { b.addPathSegment(it) }
        query.forEach { (k, v) -> if (v != null) b.addQueryParameter(k, v) }
        return b.build()
    }

    fun request(url: HttpUrl, background: Boolean = false): Request.Builder {
        val b = Request.Builder().url(url).header("Accept", "application/json")
        token()?.let { b.header("Authorization", "Bearer $it") }
        if (background) b.header("x-dusk-background", "1")
        return b
    }

    suspend fun send(
        method: String,
        path: String,
        query: Map<String, String?> = emptyMap(),
        body: RequestBody? = null,
        background: Boolean = false,
        timeoutMs: Long? = null,
    ): RawAnswer {
        if (AiGate.guards(method, path)) requireAiAllowed()
        val url = url(path, query)
        Cleartext.check(url)
        val request = request(url, background).method(method, body ?: if (method == "GET" || method == "HEAD") null else EMPTY_JSON).build()
        val client = if (timeoutMs != null) http.newBuilder().callTimeout(timeoutMs, TimeUnit.MILLISECONDS).build() else http
        val answer = try {
            client.newCall(request).fetch()
        } catch (e: IOException) {
            throw DuskException.Network(e)
        }
        if (answer.status in 200..299) return answer
        throw errorFor(answer)
    }

    /**
     * Streams a file's raw bytes into [to] (never through a String), reporting bytes read and the total when the place
     * names one. Written to a temp file first, so a cut download never leaves a half file at [to]. Cancelling the
     * coroutine cancels the call (a blocked read ends at once), closes the response and deletes the temp file.
     */
    suspend fun download(
        method: String,
        path: String,
        to: java.io.File,
        body: RequestBody? = null,
        onProgress: (read: Long, total: Long?) -> Unit = { _, _ -> },
    ) {
        val url = url(path)
        Cleartext.check(url)
        val request = request(url).header("Accept", "*/*").method(method, body ?: if (method == "GET") null else EMPTY_JSON).build()
        val call = http.newCall(request)
        val response = try {
            call.await()
        } catch (e: IOException) {
            throw DuskException.Network(e)
        }
        // a blocking read does not see coroutine cancellation: cancelling the call ends it
        val cancelling = currentCoroutineContext()[Job]?.invokeOnCompletion { if (it != null) call.cancel() }
        val part = java.io.File(to.path + ".part")
        try {
            withContext(Dispatchers.IO) {
                val r = response
                if (r.code !in 200..299) throw errorFor(RawAnswer(r.code, r.headers, r.body.bytes()))
                val total = r.body.contentLength().takeIf { it > 0 }
                to.parentFile?.mkdirs()
                try {
                    r.body.byteStream().use { input ->
                        part.outputStream().use { out ->
                            val buf = ByteArray(64 * 1024)
                            var read = 0L
                            onProgress(0, total)
                            while (true) {
                                currentCoroutineContext().ensureActive()
                                val n = input.read(buf)
                                if (n < 0) break
                                out.write(buf, 0, n)
                                read += n
                                onProgress(read, total)
                            }
                        }
                    }
                    if (!part.renameTo(to)) throw DuskException.Network(IOException("could not save the file"))
                } catch (e: IOException) {
                    // a read cut by cancellation is the cancellation, not a network failure
                    currentCoroutineContext().ensureActive()
                    throw DuskException.Network(e)
                }
            }
        } finally {
            cancelling?.dispose()
            response.close()
            // renamed on success; anything left is half a file
            part.delete()
        }
    }

    suspend inline fun <reified T> get(path: String, query: Map<String, String?> = emptyMap(), background: Boolean = false): T =
        decode(serializer<T>(), send("GET", path, query, background = background))

    suspend inline fun <reified B, reified T> json(method: String, path: String, body: B, query: Map<String, String?> = emptyMap(), background: Boolean = false): T =
        decode(serializer<T>(), send(method, path, query, jsonBody(serializer<B>(), body), background))

    fun <B> jsonBody(s: KSerializer<B>, body: B): RequestBody = DuskJson.encodeToString(s, body).toRequestBody(JSON)

    fun <T> decode(s: KSerializer<T>, answer: RawAnswer): T = try {
        DuskJson.decodeFromString(s, answer.text.ifBlank { "{}" })
    } catch (e: SerializationException) {
        throw DuskException.Protocol("bad ${s.descriptor.serialName} answer", e)
    } catch (e: IllegalArgumentException) {
        throw DuskException.Protocol("bad ${s.descriptor.serialName} answer", e)
    }

    companion object {
        val JSON = "application/json".toMediaType()
        private val EMPTY_JSON = "{}".toRequestBody(JSON)

        fun errorFor(answer: RawAnswer): DuskException {
            val body = runCatching { DuskJson.decodeFromString(ErrorBody.serializer(), answer.text) }.getOrNull()
            val detail = "${answer.status} ${body?.error ?: answer.text.take(200)}"
            val code = body?.code ?: body?.error
            val power = answer.headers["x-dusk-cloud-power"]
            val retryAfter = answer.headers["retry-after"]?.trim()?.toLongOrNull()
            return when {
                answer.status in 300..399 -> DuskException.Redirect(answer.status)
                answer.status == 401 -> DuskException.Unauthorized(detail)
                answer.status == 403 -> DuskException.Forbidden(detail, code)
                answer.status == 404 -> DuskException.NotFound(detail, code)
                answer.status == 409 -> DuskException.Conflict(detail, code)
                answer.status == 410 -> DuskException.Gone(detail, code)
                answer.status == 429 -> DuskException.RateLimited(detail, retryAfter)
                answer.status == 503 && (power == "asleep" || power == "waking") -> DuskException.Asleep(power, retryAfter)
                answer.status == 503 && (body?.error == "asleep" || body?.error == "waking") -> DuskException.Asleep(body.error, retryAfter)
                else -> DuskException.Http(answer.status, detail, code)
            }
        }
    }
}

/** Runs the call and reads the whole body on OkHttp's own thread, so no caller (the main thread included) blocks on I/O. */
suspend fun Call.fetch(): RawAnswer = suspendCancellableCoroutine { cont ->
    cont.invokeOnCancellation { cancel() }
    enqueue(object : Callback {
        override fun onResponse(call: Call, response: Response) {
            val answer = try {
                response.use { RawAnswer(it.code, it.headers, it.body.bytes()) }
            } catch (e: IOException) {
                if (cont.isActive) cont.resumeWithException(e)
                return
            }
            cont.resume(answer)
        }
        override fun onFailure(call: Call, e: IOException) { if (cont.isActive) cont.resumeWithException(e) }
    })
}

/** Waits for the response headers only; the caller reads (and closes) the body. Cancelling closes a late response. */
suspend fun Call.await(): Response = suspendCancellableCoroutine { cont ->
    cont.invokeOnCancellation { cancel() }
    enqueue(object : Callback {
        override fun onResponse(call: Call, response: Response) {
            // a response that lands as (or after) the caller is cancelled is closed, never left holding a connection
            cont.resume(response) { _, value, _ -> value.close() }
        }
        override fun onFailure(call: Call, e: IOException) { if (cont.isActive) cont.resumeWithException(e) }
    })
}
