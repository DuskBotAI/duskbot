package bot.dusk.core.account

import bot.dusk.core.account.AccountParsing.obj
import bot.dusk.core.account.AccountParsing.str
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import okhttp3.Call
import okhttp3.Callback
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okio.Buffer
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** The service answered with an error, or with something that is not its JSON (`opaque`: a captive portal, a proxy page). */
internal class AccountRequestError(val status: Int, val code: String?, val opaque: Boolean = false) : Exception("account request failed: $status ${code.orEmpty()}")

/** Account service calls: JSON both ways, bearer only when given, no redirects, no cookies, 20 s, answers capped at 64 KB. */
internal class AccountHttp(origin: String, http: OkHttpClient) {
    private val base: HttpUrl = origin.toHttpUrl()
    private val client = http.newBuilder()
        .followRedirects(false)
        .followSslRedirects(false)
        .cookieJar(CookieJar.NO_COOKIES)
        .callTimeout(20, TimeUnit.SECONDS)
        .build()

    fun url(path: String, vararg tail: String): HttpUrl {
        val b = base.newBuilder().encodedPath("/")
        path.trim('/').split('/').forEach { b.addPathSegment(it) }
        tail.forEach { b.addPathSegment(it) }
        return b.build()
    }

    /** Throws [AccountRequestError] for any answer but a 2xx with JSON, [IOException] when there was no answer. */
    suspend fun request(url: HttpUrl, method: String = "GET", body: JsonElement? = null, token: String? = null): JsonElement {
        val builder = Request.Builder().url(url)
            .header("Content-Type", "application/json")
            .header("Accept", "application/json")
            .method(method, body?.let { DuskJson.encodeToString(JsonElement.serializer(), it).toRequestBody(JSON) })
        if (token != null) builder.header("Authorization", "Bearer $token")
        val (status, text) = client.newCall(builder.build()).readCapped()
        // kotlinx reads an unquoted top-level word (an html page) as a literal; every account answer is an object or array
        val value = try {
            DuskJson.parseToJsonElement(text)
        } catch (e: IllegalArgumentException) {
            null
        }
        if (value !is JsonObject && value !is JsonArray) throw AccountRequestError(status, null, opaque = true)
        if (status !in 200..299) {
            val o = value.obj()
            throw AccountRequestError(status, o?.str("code") ?: o?.str("error"))
        }
        return value
    }

    private suspend fun Call.readCapped(): Pair<Int, String> = suspendCancellableCoroutine { cont ->
        cont.invokeOnCancellation { cancel() }
        enqueue(object : Callback {
            override fun onResponse(call: Call, response: Response) {
                val outcome: Result<Pair<Int, String>> = try {
                    response.use { Result.success(read(it)) }
                } catch (e: AccountRequestError) {
                    Result.failure(e)
                } catch (e: IOException) {
                    Result.failure(e)
                }
                if (cont.isActive) outcome.fold({ cont.resume(it) }, { cont.resumeWithException(it) })
            }

            override fun onFailure(call: Call, e: IOException) {
                if (cont.isActive) cont.resumeWithException(e)
            }
        })
    }

    private fun read(response: Response): Pair<Int, String> {
        val declared = response.header("Content-Length")?.trim()?.toLongOrNull()
        if (declared != null && declared > LIMIT) throw AccountRequestError(response.code, null, opaque = true)
        val source = response.body.source()
        val buffer = Buffer()
        while (source.read(buffer, 8192) != -1L) {
            if (buffer.size > LIMIT) throw AccountRequestError(response.code, null, opaque = true)
        }
        return response.code to buffer.readUtf8()
    }

    companion object {
        const val LIMIT = 65_536L
        private val JSON = "application/json".toMediaType()
    }
}
