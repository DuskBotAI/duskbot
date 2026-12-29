package bot.dusk.core.relay

import kotlinx.serialization.Serializable
import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPublicKeySpec
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** A place's key for typed secrets, signed by its long-term identity (shared/saved-secrets.ts CardSealKey). */
@Serializable
data class SealKey(val keyId: String, val x: String, val y: String, val identity: String? = null, val signature: String? = null)

@Serializable
data class Sealed(val keyId: String, val encapsulatedKey: String, val ciphertext: String)

/** The place's key wasn't signed by the identity it names; nothing was sealed. */
class UntrustedPlace : Exception("seal key not signed by its place")

/**
 * Seals what the person types into a secret card for the place that keeps it, as src/lib/card-seal.ts does (HPKE base
 * mode, P-256, HKDF-SHA256, AES-256-GCM), so nothing that carries the request ever reads it. Security: a key is sealed
 * for only once the place's identity signed it.
 */
class SecretSeal(val key: SealKey) {
    private val recipient: ECPublicKey = try { trusted(key) } catch (_: GeneralSecurityException) { null } catch (_: IllegalArgumentException) { null } ?: throw UntrustedPlace()

    /** One card's value, bound to the bot, conversation, card and choice. */
    fun card(value: String, botId: String, threadId: String, messageId: String, requestKey: String, remember: Boolean): Sealed =
        seal(value, "dusk bot card secret v1", listOf("openmausbot-card-secret-v1", key.keyId, botId, threadId, messageId, requestKey, if (remember) "save" else "once").joinToString("\n"))

    /** Named values for one purpose and target; [plain] is the `{"values": {…}}` they are sent as and [bound] their JSON context. */
    fun values(plain: String, bound: String): Sealed = seal(plain, "dusk bot sealed value v1", bound)

    private fun seal(plain: String, info: String, bound: String): Sealed {
        val (enc, text) = hpke(recipient, freshPair(), info.toByteArray(), bound.toByteArray(), plain.toByteArray())
        return Sealed(key.keyId, LinkCrypto.b64url(enc), LinkCrypto.b64url(text))
    }

    internal companion object {
        private val curve: ECParameterSpec = AlgorithmParameters.getInstance("EC").run { init(ECGenParameterSpec("secp256r1")); getParameterSpec(ECParameterSpec::class.java) }

        private fun freshPair(): KeyPair = KeyPairGenerator.getInstance("EC").run { initialize(ECGenParameterSpec("secp256r1")); generateKeyPair() }

        private fun point(x: String, y: String): ECPublicKey? {
            val (a, b) = LinkCrypto.unb64(x) to LinkCrypto.unb64(y)
            if (a.size != 32 || b.size != 32) return null
            val at = ECPoint(BigInteger(1, a), BigInteger(1, b))
            if (!onCurve(at)) return null
            return KeyFactory.getInstance("EC").generatePublic(ECPublicKeySpec(at, curve)) as ECPublicKey
        }

        private fun onCurve(at: ECPoint): Boolean {
            val p = (curve.curve.field as java.security.spec.ECFieldFp).p
            if (at.affineX >= p || at.affineY >= p) return false
            val right = at.affineX.pow(3).add(curve.curve.a.multiply(at.affineX)).add(curve.curve.b).mod(p)
            return at.affineY.modPow(BigInteger.valueOf(2), p) == right
        }

        private fun trusted(key: SealKey): ECPublicKey? {
            val identity = key.identity ?: return null
            val signed = key.signature?.let(LinkCrypto::unb64)?.takeIf { it.size == 64 } ?: return null
            val parts = identity.split('.')
            if (parts.size != 2) return null
            val signer = point(parts[0], parts[1]) ?: return null
            val ok = Signature.getInstance("SHA256withECDSA").run {
                initVerify(signer)
                update(listOf("openmausbot-seal-key-v1", identity, key.keyId, key.x, key.y).joinToString("\n").toByteArray())
                verify(der(signed))
            }
            return if (ok) point(key.x, key.y) else null
        }

        /** `r | s` as the DER sequence Java verifies. */
        private fun der(raw: ByteArray): ByteArray {
            fun int(part: ByteArray) = BigInteger(1, part).toByteArray().let { byteArrayOf(2, it.size.toByte()) + it }
            val body = int(raw.copyOfRange(0, 32)) + int(raw.copyOfRange(32, 64))
            return byteArrayOf(0x30, body.size.toByte()) + body
        }

        private fun raw(key: ECPublicKey): ByteArray {
            fun fixed(n: BigInteger) = n.toByteArray().let { b -> ByteArray(32).also { out -> val from = maxOf(0, b.size - 32); b.copyInto(out, 32 - (b.size - from), from) } }
            return byteArrayOf(4) + fixed(key.w.affineX) + fixed(key.w.affineY)
        }

        private val KEM = "KEM".toByteArray() + byteArrayOf(0, 0x10)
        private val SUITE = "HPKE".toByteArray() + byteArrayOf(0, 0x10, 0, 1, 0, 2)

        private fun hmac(key: ByteArray, data: ByteArray): ByteArray =
            Mac.getInstance("HmacSHA256").run { init(SecretKeySpec(if (key.isEmpty()) ByteArray(32) else key, "HmacSHA256")); doFinal(data) }

        private fun extract(suite: ByteArray, salt: ByteArray, label: String, ikm: ByteArray) =
            hmac(salt, "HPKE-v1".toByteArray() + suite + label.toByteArray() + ikm)

        private fun expand(suite: ByteArray, prk: ByteArray, label: String, info: ByteArray, length: Int): ByteArray {
            require(length <= 32)
            val labeled = byteArrayOf(0, length.toByte()) + "HPKE-v1".toByteArray() + suite + label.toByteArray() + info
            return hmac(prk, labeled + 1).copyOf(length)
        }

        /** RFC 9180 `SealBase` for one message; [ephemeral] is fresh for each, except in a test. */
        fun hpke(recipient: ECPublicKey, ephemeral: KeyPair, info: ByteArray, bound: ByteArray, plain: ByteArray): Pair<ByteArray, ByteArray> {
            val enc = raw(ephemeral.public as ECPublicKey)
            val dh = KeyAgreement.getInstance("ECDH").run { init(ephemeral.private); doPhase(recipient, true); generateSecret() }
            val shared = expand(KEM, extract(KEM, ByteArray(0), "eae_prk", dh), "shared_secret", enc + raw(recipient), 32)
            val context = byteArrayOf(0) + extract(SUITE, ByteArray(0), "psk_id_hash", ByteArray(0)) + extract(SUITE, ByteArray(0), "info_hash", info)
            val secret = extract(SUITE, shared, "secret", ByteArray(0))
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(expand(SUITE, secret, "key", context, 32), "AES"), GCMParameterSpec(128, expand(SUITE, secret, "base_nonce", context, 12)))
            cipher.updateAAD(bound)
            return enc to cipher.doFinal(plain)
        }
    }
}
