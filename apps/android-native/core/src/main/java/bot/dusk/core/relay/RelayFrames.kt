package bot.dusk.core.relay

import bot.dusk.core.net.DuskJson
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import java.nio.ByteBuffer
import java.security.SecureRandom
import kotlin.math.abs

/** One relay frame (src/mobile/transport/relay.ts RelayFrame). `bytes` is set on the binary to-app form. */
class RelayFrame(
    val t: String,
    val r: String,
    val ts: Double? = null,
    val status: Int? = null,
    val headers: Map<String, String> = emptyMap(),
    val d: String? = null,
    val bytes: ByteArray? = null,
    val end: Boolean? = null,
    val message: String? = null,
    val since: Double? = null,
    val op: String? = null,
    val data: JsonElement? = null,
    val ok: Boolean? = null,
    val error: String? = null,
    val n: Long? = null,
)

object RelayFrames {
    const val TO_VPS = "to-vps"
    const val TO_APP = "to-app"
    private const val ALPHABET = "abcdefghijklmnopqrstuvwxyz234567"
    private val random = SecureRandom()

    /** A random 12-char `[a-z2-7]` id, as the TS `randomId`. */
    fun randomId(): String {
        val bytes = ByteArray(12).also(random::nextBytes)
        return String(CharArray(12) { ALPHABET[bytes[it].toInt() and 31] })
    }

    fun req(r: String, method: String, path: String, headers: Map<String, String>, end: Boolean): JsonObject = buildJsonObject {
        put("t", "req"); put("r", r); put("method", method); put("path", path)
        put("headers", buildJsonObject { headers.forEach { (k, v) -> put(k, v) } })
        put("end", end)
    }

    fun body(r: String, d: String, end: Boolean): JsonObject = buildJsonObject { put("t", "body"); put("r", r); put("d", d); put("end", end) }

    fun cancel(r: String): JsonObject = buildJsonObject { put("t", "cancel"); put("r", r) }

    fun ctl(r: String, op: String, data: JsonElement): JsonObject = buildJsonObject { put("t", "ctl"); put("r", r); put("op", op); put("data", data) }

    /** `JSON.stringify({ ...frame, ts })`: the frame's own keys in order, then `ts`. */
    fun plaintext(frame: JsonObject, ts: Long): ByteArray {
        val stamped = JsonObject(frame.filterKeys { it != "ts" } + ("ts" to JsonPrimitive(ts)))
        return DuskJson.encodeToString(JsonObject.serializer(), stamped).toByteArray(Charsets.UTF_8)
    }

    fun seal(key: ByteArray, channel: String, direction: String, frame: JsonObject, ts: Long = RelayClock.now()): String =
        LinkCrypto.seal(key, "$channel|$direction", plaintext(frame, ts))

    /**
     * Opens one sealed frame and runs it past [guard]; null for a replay or a stale stamp.
     * @throws java.security.GeneralSecurityException when it does not open under this key.
     */
    fun open(key: ByteArray, channel: String, direction: String, sealed: String, guard: FrameGuard): RelayFrame? {
        val plain = LinkCrypto.unseal(key, "$channel|$direction", sealed)
        val frame = decode(plain) ?: return null
        return if (guard.accept(sealed.take(16), frame.ts)) frame else null
    }

    fun decode(plain: ByteArray): RelayFrame? {
        if (plain.isNotEmpty() && plain[0] == 1.toByte() && plain.size >= 21) {
            val r = String(plain, 1, 12, Charsets.ISO_8859_1)
            val ts = ByteBuffer.wrap(plain, 13, 8).double
            return RelayFrame(t = "bytes", r = r, ts = ts, bytes = plain.copyOfRange(21, plain.size))
        }
        val obj = runCatching { DuskJson.parseToJsonElement(plain.toString(Charsets.UTF_8)).jsonObject }.getOrNull() ?: return null
        fun str(k: String) = (obj[k] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
        fun num(k: String) = (obj[k] as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull
        val t = str("t") ?: return null
        val headers = (obj["headers"] as? JsonObject)?.mapNotNull { (k, v) -> (v as? JsonPrimitive)?.contentOrNull?.let { k to it } }?.toMap().orEmpty()
        return RelayFrame(
            t = t,
            r = str("r") ?: "",
            ts = num("ts"),
            status = num("status")?.toInt(),
            headers = headers,
            d = str("d"),
            end = (obj["end"] as? JsonPrimitive)?.booleanOrNull,
            message = str("message"),
            since = num("since"),
            op = str("op"),
            data = obj["data"],
            ok = (obj["ok"] as? JsonPrimitive)?.booleanOrNull,
            error = str("error"),
            n = (obj["n"] as? JsonPrimitive)?.longOrNull,
        )
    }
}

/** Drops a frame whose stamp is more than 5 minutes off, or whose IV was seen in the last 10 minutes (relay.ts:42-51). */
class FrameGuard(private val now: () -> Long = RelayClock::now) {
    private val seen = LinkedHashMap<String, Long>()

    @Synchronized
    fun accept(iv: String, ts: Double?): Boolean {
        val time = now()
        if (ts == null || !ts.isFinite() || abs(time - ts) > SKEW_MS || iv in seen) return false
        seen[iv] = time
        val old = seen.entries.iterator()
        while (old.hasNext()) {
            if (time - old.next().value <= 2 * SKEW_MS) break
            old.remove()
        }
        return true
    }

    companion object { const val SKEW_MS = 5 * 60_000L }
}

/** Frames are stamped and checked in the link service's time (its Date header); under 3 s off the phone keeps its own. */
object RelayClock {
    private const val SLACK_MS = 3_000L
    @Volatile private var offsetMs = 0L

    fun note(date: String?, now: Long = System.currentTimeMillis()) {
        val at = date?.let { runCatching { java.time.ZonedDateTime.parse(it, java.time.format.DateTimeFormatter.RFC_1123_DATE_TIME).toInstant().toEpochMilli() }.getOrNull() } ?: return
        val offset = at + 500 - now
        offsetMs = if (abs(offset) < SLACK_MS) 0 else offset
    }

    fun now(): Long = System.currentTimeMillis() + offsetMs
}
