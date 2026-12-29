package bot.dusk.core.data

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.intOrNull

/** Limits of `POST /api/feedback` (server/routes/feedback.ts FEEDBACK_LIMITS) and of the pictures it takes. */
object FeedbackLimits {
    const val TEXT = 5_000
    /** What a person may write: the rest of [TEXT] is for the line that names the app. */
    const val WORDS = TEXT - 200
    const val IMAGES = 3
    /** Pictures are shrunk to at most this many pixels across either way, and this many bytes (server/workspace-banner.ts). */
    const val IMAGE_SIDE = 1600
    const val IMAGE_BYTES = 400 * 1024
    const val HISTORY = 50
}

/** `POST /api/feedback`: [images] are bare base64 (no `data:` prefix); [email] only counts on the computer's own page. */
@Serializable
data class FeedbackBody(val text: String, val images: List<String>? = null, val email: String? = null)

@Serializable
private data class FeedbackAnswer(val id: String = "")

/** How a send ended. */
sealed interface FeedbackResult {
    data class Sent(val id: String) : FeedbackResult
    /** The server read it and said no (too long, a bad picture, its hourly limit); [message] is its own plain sentence. */
    data class Refused(val message: String, val retryAfterSeconds: Long? = null) : FeedbackResult
    /** 404: a server from before Give feedback. */
    data object TooOld : FeedbackResult
    /** No answer, or the server couldn't pass it on (502): worth trying again. */
    data class Failed(val error: DuskException) : FeedbackResult
}

/**
 * Give feedback through the connected place's route, which passes it on to the dusk bot team. There is no fallback to
 * the team's own endpoint here: a failed send asks the person to try again.
 */
class FeedbackRepository(private val api: ApiClient) {
    /** [sentFrom] names the app and phone, in a line under the words. */
    suspend fun send(text: String, images: List<String> = emptyList(), email: String? = null, sentFrom: String? = null): FeedbackResult {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return FeedbackResult.Refused("Write what happened first.")
        val body = FeedbackBody((if (sentFrom == null) trimmed else trimmed.take(FeedbackLimits.WORDS) + "\n\nSent from $sentFrom").take(FeedbackLimits.TEXT), images.take(FeedbackLimits.IMAGES).ifEmpty { null }, email?.ifBlank { null })
        val answer = try {
            api.send("POST", "/api/feedback", body = api.jsonBody(FeedbackBody.serializer(), body), timeoutMs = 30_000)
        } catch (e: DuskException) {
            return refusal(e)
        }
        val id = runCatching { DuskJson.decodeFromString(FeedbackAnswer.serializer(), answer.text) }.getOrNull()?.id
        return if (id.isNullOrEmpty()) FeedbackResult.Failed(DuskException.Protocol("feedback answered without an id")) else FeedbackResult.Sent(id)
    }

    private fun refusal(e: DuskException): FeedbackResult = when {
        e is DuskException.NotFound -> FeedbackResult.TooOld
        e is DuskException.RateLimited -> FeedbackResult.Refused(serverWords(e.detail) ?: "You've sent a lot of feedback this hour. Try again later.", e.retryAfterSeconds)
        e is DuskException.Http && (e.status == 400 || e.status == 413) -> FeedbackResult.Refused(serverWords(e.detail) ?: "That didn't send. Try again.")
        else -> FeedbackResult.Failed(e)
    }

    /** The place's own sentence from an error's detail (`"400 Write what happened…"`). */
    private fun serverWords(detail: String): String? {
        val words = detail.substringAfter(' ', "").trim()
        return words.takeIf { it.isNotEmpty() && !it.startsWith("{") && !it.startsWith("<") }
    }
}

/** One message this phone sent through Give feedback. Kept on the phone only. */
@Serializable
data class SentFeedback(val id: String, val text: String, val at: Long, val images: Int)

/** The phone's list of sent feedback, newest first, at most [FeedbackLimits.HISTORY]; stored as one JSON array. */
object FeedbackHistory {
    private val listSerializer: KSerializer<List<SentFeedback>> = ListSerializer(SentFeedback.serializer())

    /** What [raw] holds, newest first; anything unreadable is dropped. */
    fun decode(raw: String?): List<SentFeedback> {
        if (raw.isNullOrBlank()) return emptyList()
        val array = try {
            DuskJson.parseToJsonElement(raw) as? JsonArray
        } catch (e: SerializationException) {
            null
        } catch (e: IllegalArgumentException) {
            null
        } ?: return emptyList()
        return array.mapNotNull(::entry).sortedByDescending { it.at }
    }

    fun encode(list: List<SentFeedback>): String = DuskJson.encodeToString(listSerializer, list)

    /** [list] with [sent] at the top (replacing one with its id), cut to the newest [FeedbackLimits.HISTORY]. */
    fun add(list: List<SentFeedback>, sent: SentFeedback): List<SentFeedback> =
        (listOf(sent) + list.filterNot { it.id == sent.id }).take(FeedbackLimits.HISTORY)

    private fun entry(element: JsonElement): SentFeedback? {
        val o = element as? JsonObject ?: return null
        val id = (o["id"] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull ?: return null
        val text = (o["text"] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull ?: return null
        val at = (o["at"] as? JsonPrimitive)?.takeIf { !it.isString }?.longOrNull ?: return null
        val images = (o["images"] as? JsonPrimitive)?.takeIf { !it.isString }?.intOrNull ?: return null
        return SentFeedback(id, text, at, images)
    }
}

/** A picture's own kind from its first bytes (a file's name or claimed type is never trusted): PNG, JPEG, WebP or null. */
fun pictureKind(head: ByteArray): String? {
    val png = byteArrayOf(137.toByte(), 80, 78, 71, 13, 10, 26, 10)
    if (head.size >= 8 && (0 until 8).all { head[it] == png[it] }) return "image/png"
    if (head.size >= 3 && head[0] == 0xFF.toByte() && head[1] == 0xD8.toByte() && head[2] == 0xFF.toByte()) return "image/jpeg"
    if (head.size >= 12 && String(head, 0, 4, Charsets.US_ASCII) == "RIFF" && String(head, 8, 4, Charsets.US_ASCII) == "WEBP") return "image/webp"
    return null
}

/** How far to shrink a [width] by [height] picture so neither side is over [FeedbackLimits.IMAGE_SIDE] (never larger). */
fun shrinkScale(width: Int, height: Int, side: Int = FeedbackLimits.IMAGE_SIDE): Float =
    minOf(1f, side.toFloat() / maxOf(1, width), side.toFloat() / maxOf(1, height))

/** The JPEG qualities tried, best first, at each size before the picture is shrunk again. */
val SHRINK_QUALITIES = listOf(86, 78, 70, 60, 50)
