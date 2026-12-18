package bot.dusk.core.pairing

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.net.HttpClients
import bot.dusk.core.net.fetch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.jsonObject
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * A typed 12-char pairing code: the link service holds the payload sealed under a key only the code derives
 * (protocol 1.3, src/mobile/connection/pair.ts:222-241). The service sees the lookup id, never the code or the payload.
 */
class CodeLookup(
    private val linkBase: String = "https://link.dusk.bot",
    private val http: OkHttpClient = HttpClients.base,
) {
    @Serializable private data class Sealed(val sealed: String)

    suspend fun lookup(code: String): MobileLinkPayload {
        val normalized = PairingInput.normalize(code)
        val lookupId = lookupId(normalized)
        val request = Request.Builder().url("$linkBase/v1/lookups/$lookupId").header("Accept", "application/json").build()
        val answer = try {
            http.newCall(request).fetch()
        } catch (e: IOException) {
            throw DuskException.Network(e)
        }
        if (answer.status == 404) throw PairException(PairFailure.UnknownCode, "no such code")
        if (answer.status !in 200..299) throw ApiClient.errorFor(answer)
        val sealed = runCatching { DuskJson.decodeFromString(Sealed.serializer(), answer.text).sealed }.getOrNull()
            ?: throw DuskException.Protocol("lookup answer without sealed")
        val json = open(normalized, lookupId, sealed) ?: throw PairException(PairFailure.UnknownCode, "sealed payload did not open")
        val obj = runCatching { DuskJson.parseToJsonElement(json).jsonObject }.getOrNull()
        return obj?.let(PairingInput::validatePayload) ?: throw PairException(PairFailure.Invalid, "lookup payload invalid")
    }

    companion object {
        private const val SALT = "omb-mobile-v1"

        fun lookupId(code: String): String = hkdf(code.toByteArray(), SALT.toByteArray(), "lookup".toByteArray(), 16).joinToString("") { "%02x".format(it) }

        fun open(code: String, lookupId: String, sealedB64Url: String): String? = runCatching {
            val raw = Base64.getUrlDecoder().decode(sealedB64Url)
            val key = hkdf(code.toByteArray(), SALT.toByteArray(), "seal".toByteArray(), 32)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, raw, 0, 12))
            cipher.updateAAD(lookupId.toByteArray())
            String(cipher.doFinal(raw, 12, raw.size - 12), Charsets.UTF_8)
        }.getOrNull()

        /** RFC 5869 HKDF-SHA256. */
        fun hkdf(ikm: ByteArray, salt: ByteArray, info: ByteArray, length: Int): ByteArray {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(salt.takeIf { it.isNotEmpty() } ?: ByteArray(32), "HmacSHA256"))
            val prk = mac.doFinal(ikm)
            mac.init(SecretKeySpec(prk, "HmacSHA256"))
            val out = java.io.ByteArrayOutputStream()
            var block = ByteArray(0)
            var counter = 1
            while (out.size() < length) {
                mac.update(block)
                mac.update(info)
                mac.update(counter.toByte())
                block = mac.doFinal()
                out.write(block)
                counter++
            }
            return out.toByteArray().copyOf(length)
        }
    }
}
