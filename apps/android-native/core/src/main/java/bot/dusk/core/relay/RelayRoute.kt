package bot.dusk.core.relay

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.HttpClients
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import okhttp3.Dispatcher
import okhttp3.Headers
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.asResponseBody
import okio.Buffer
import okio.buffer
import java.io.IOException
import java.security.GeneralSecurityException

/**
 * Serves every request of an OkHttp client through a [RelayChannel] instead of a socket, so [ApiClient], the live
 * stream and uploads work over the relay unchanged. The request's path and query go to the place; its host is ignored.
 */
class RelayInterceptor(private val channel: RelayChannel) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val call = chain.call()
        val body = request.body?.let { Buffer().also(it::writeTo).readByteArray() }
        val headers = LinkedHashMap<String, String>()
        for ((name, value) in request.headers) headers[name.lowercase()] = value
        request.body?.contentType()?.let { headers.putIfAbsent("content-type", it.toString()) }
        val path = request.url.encodedPath + (request.url.encodedQuery?.let { "?$it" } ?: "")
        val answer = try {
            runBlocking {
                coroutineScope {
                    val work = async { channel.request(request.method, path, headers, body) }
                    val watch = launch {
                        while (!call.isCanceled()) delay(100)
                        work.cancel()
                    }
                    try { work.await() } finally { watch.cancel() }
                }
            }
        } catch (e: CancellationException) {
            throw IOException("Canceled", e)
        }
        answer.body.canceled = { call.isCanceled() }
        val responseHeaders = Headers.Builder().apply { answer.headers.forEach { (k, v) -> runCatching { addUnsafeNonAscii(k, v) } } }.build()
        return Response.Builder()
            .request(request)
            .protocol(Protocol.HTTP_1_1)
            .code(answer.status)
            .message("relay")
            .headers(responseHeaders)
            .body(answer.body.buffer().asResponseBody(answer.headers.entries.firstOrNull { it.key.equals("content-type", true) }?.value?.toMediaTypeOrNull(), -1))
            .build()
    }
}

/** A place reached over its relay channel: an OkHttp client whose calls ride the tunnel, and [api] on top of it. */
class RelayRoute(val channel: RelayChannel) {
    val http: OkHttpClient = HttpClients.base.newBuilder()
        .dispatcher(Dispatcher().apply { maxRequests = 64; maxRequestsPerHost = 64 })
        .addInterceptor(RelayInterceptor(channel))
        .build()

    fun api(token: () -> String?): ApiClient = ApiClient(BASE, token, http, streamHttp = http, onClose = ::close)

    fun close() = channel.close()

    companion object {
        /** Stands in for the place's address on relayed calls; never resolved. */
        val BASE: HttpUrl = "https://mobile-relay.invalid/".toHttpUrl()

        /** The place's own device channel, keyed from this phone's saved relay keys; null when the phone has none. */
        suspend fun forPlace(record: PlaceRecord, places: PlaceStore): RelayRoute? {
            val relay = record.relay ?: return null
            val agentPub = relay.agentPub ?: return null
            val secrets = places.relaySecrets(record.id) ?: return null
            return try {
                val key = LinkCrypto.deviceChannelKey(secrets.priv, agentPub, relay.channel)
                RelayRoute(RelayChannel(relay.base, relay.channel, secrets.token, key))
            } catch (_: GeneralSecurityException) {
                null
            } catch (_: IllegalArgumentException) {
                null
            }
        }

        /** The one-time channel a pairing QR names, which reaches nothing but redeem. */
        fun forGrant(base: String, channel: String, token: String, key: String): RelayRoute =
            RelayRoute(RelayChannel(base, channel, token, LinkCrypto.unb64(key)))
    }
}
