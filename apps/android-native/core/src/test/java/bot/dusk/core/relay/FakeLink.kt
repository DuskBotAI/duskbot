package bot.dusk.core.relay

import bot.dusk.core.net.DuskJson
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.RecordedRequest
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.util.Collections
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/** One request as the place received it through the fake relay. */
data class Relayed(val method: String, val path: String, val headers: Map<String, String>, val body: ByteArray)

/** A place's answer: status, headers and body chunks; `binary` sends chunks as the 0x01 bytes form. */
data class Answer(val status: Int, val headers: Map<String, String> = emptyMap(), val chunks: List<ByteArray> = emptyList(), val binary: Boolean = false, val hold: Boolean = false, val silent: Boolean = false)

/**
 * The link service and the place's link agent in one MockWebServer dispatcher: opens `to-vps` frames with the channel key,
 * hands each finished request to [place], and seals its answer onto the `to-app` stream.
 */
class FakeLink(
    private val channel: String,
    private val key: ByteArray,
    private val token: String,
    private val place: (Relayed) -> Answer,
) : Dispatcher() {
    private val outbound = LinkedBlockingQueue<String>()
    private val open = HashMap<String, Pair<JsonObject, ByteArrayOutputStream>>()
    val received: MutableList<Relayed> = Collections.synchronizedList(mutableListOf())
    val frames: MutableList<JsonObject> = Collections.synchronizedList(mutableListOf())
    @Volatile var toVps: (RecordedRequest) -> MockResponse? = { null }
    @Volatile var toApp: (RecordedRequest) -> MockResponse? = { null }
    @Volatile var since = 1_000.0

    override fun dispatch(request: RecordedRequest): MockResponse {
        val path = request.url.encodedPath
        if (!path.startsWith("/v1/channels/$channel/")) return MockResponse.Builder().code(404).body("{}").build()
        if (request.headers["Authorization"] != "Bearer $token") return MockResponse.Builder().code(404).body("{}").build()
        return when {
            path.endsWith("/to-vps") -> toVps(request) ?: post(request)
            path.endsWith("/to-app") -> toApp(request) ?: poll()
            path.endsWith("/node") -> MockResponse.Builder().code(200).body("""{"url":"${request.url.scheme}://${request.url.host}:${request.url.port}","nodes":[]}""").build()
            else -> MockResponse.Builder().code(404).body("{}").build()
        }
    }

    private fun post(request: RecordedRequest): MockResponse {
        val batch = DuskJson.parseToJsonElement(request.body!!.utf8()).jsonObject
        for (item in batch["frames"] as JsonArray) {
            val plain = LinkCrypto.unseal(key, "$channel|to-vps", (item as JsonPrimitive).content)
            val frame = DuskJson.parseToJsonElement(plain.toString(Charsets.UTF_8)).jsonObject
            frames += frame
            val r = (frame["r"] as JsonPrimitive).content
            when ((frame["t"] as JsonPrimitive).content) {
                "req" -> {
                    open[r] = frame to ByteArrayOutputStream()
                    if ((frame["end"] as JsonPrimitive).content == "true") finish(r)
                }
                "body" -> {
                    open[r]?.second?.write(LinkCrypto.unb64((frame["d"] as JsonPrimitive).content))
                    if ((frame["end"] as JsonPrimitive).content == "true") finish(r)
                }
            }
        }
        return MockResponse.Builder().code(200).addHeader("content-type", "application/json").body("{}").build()
    }

    private fun finish(r: String) {
        val (req, body) = open.remove(r) ?: return
        val headers = (req["headers"] as JsonObject).mapValues { (it.value as JsonPrimitive).content }
        val relayed = Relayed((req["method"] as JsonPrimitive).content, (req["path"] as JsonPrimitive).content, headers, body.toByteArray())
        received += relayed
        val answer = place(relayed)
        if (answer.silent) return
        send(buildJsonObject {
            put("t", "head"); put("r", r); put("status", answer.status)
            put("headers", buildJsonObject { answer.headers.forEach { (k, v) -> put(k, v) } })
            put("since", since)
        })
        for (chunk in answer.chunks) {
            if (answer.binary) sendBytes(r, chunk)
            else send(buildJsonObject { put("t", "data"); put("r", r); put("d", LinkCrypto.b64url(chunk)) })
        }
        if (!answer.hold) send(buildJsonObject { put("t", "end"); put("r", r) })
    }

    fun send(frame: JsonObject) {
        outbound += LinkCrypto.seal(key, "$channel|to-app", RelayFrames.plaintext(frame, System.currentTimeMillis()))
    }

    private fun sendBytes(r: String, bytes: ByteArray) {
        val head = ByteBuffer.allocate(21).put(1).put(r.toByteArray(Charsets.ISO_8859_1)).putDouble(System.currentTimeMillis().toDouble()).array()
        outbound += LinkCrypto.b64url(LinkCrypto.sealRaw(key, "$channel|to-app", head + bytes))
    }

    private fun poll(): MockResponse {
        val first = outbound.poll(300, TimeUnit.MILLISECONDS)
        val sealed = listOfNotNull(first) + generateSequence { outbound.poll() }.toList()
        val body = if (sealed.isEmpty()) "\n" else "{\"frames\":[${sealed.joinToString(",") { "\"$it\"" }}]}\n"
        return MockResponse.Builder().code(200).addHeader("x-link-beat", "5").body(body).build()
    }

    fun framesOf(t: String): List<JsonObject> = synchronized(frames) { frames.filter { (it["t"] as JsonPrimitive).contentOrNull == t } }
}
