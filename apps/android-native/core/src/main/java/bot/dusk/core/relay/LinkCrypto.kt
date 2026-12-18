package bot.dusk.core.relay

import bot.dusk.core.pairing.CodeLookup
import kotlinx.serialization.Serializable
import java.security.GeneralSecurityException
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** The phone's relay keys (src/mobile/transport/link-crypto.ts RelaySecrets): X25519 `priv` as RFC 8410 PKCS#8 and `pub`
 * raw, both base64url, and the channel `token` whose sha256 hex the place holds as the verifier. Stored as `relay.<id>`. */
@Serializable
data class RelaySecrets(val priv: String, val pub: String, val token: String) {
    override fun toString() = "RelaySecrets(pub=$pub)"
}

/** Port of src/mobile/transport/link-crypto.ts, byte for byte. */
object LinkCrypto {
    private val random = SecureRandom()

    fun b64url(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

    /** Accepts base64url with or without padding, and plain base64 the way `atob` after the swap does. */
    fun unb64(value: String): ByteArray = Base64.getUrlDecoder().decode(value.replace('+', '-').replace('/', '_').trimEnd('='))

    fun randomBytes(n: Int): ByteArray = ByteArray(n).also(random::nextBytes)

    fun randomToken(): String = b64url(randomBytes(32))

    fun sha256hex(value: String): String = hex(MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8)))

    fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it) }

    fun hkdf(ikm: ByteArray, salt: String, info: String, length: Int): ByteArray =
        CodeLookup.hkdf(ikm, salt.toByteArray(Charsets.UTF_8), info.toByteArray(Charsets.UTF_8), length)

    /** `iv(12) | ciphertext | tag(16)` under AES-256-GCM with [aad]. [iv] is random unless a test pins it. */
    fun sealRaw(key: ByteArray, aad: String, plain: ByteArray, iv: ByteArray = randomBytes(12)): ByteArray {
        require(iv.size == 12) { "iv must be 12 bytes" }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
        cipher.updateAAD(aad.toByteArray(Charsets.UTF_8))
        return iv + cipher.doFinal(plain)
    }

    fun seal(key: ByteArray, aad: String, plain: ByteArray): String = b64url(sealRaw(key, aad, plain))

    /** @throws GeneralSecurityException when the value does not open under this key and AAD. */
    fun unsealRaw(key: ByteArray, aad: String, raw: ByteArray): ByteArray {
        if (raw.size < 29) throw GeneralSecurityException("invalid sealed value")
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, raw, 0, 12))
        cipher.updateAAD(aad.toByteArray(Charsets.UTF_8))
        return cipher.doFinal(raw, 12, raw.size - 12)
    }

    fun unseal(key: ByteArray, aad: String, sealed: String): ByteArray = unsealRaw(key, aad, unb64(sealed))

    fun createRelaySecrets(): RelaySecrets {
        val priv = randomBytes(32)
        return RelaySecrets(b64url(X25519.pkcs8(priv)), b64url(X25519.publicKey(priv)), randomToken())
    }

    /** The device channel's key: HKDF-SHA256(X25519(phonePriv, agentPub), salt "omb-link-v1|<channel>", info "seal"). */
    fun deviceChannelKey(priv: String, agentPub: String, channel: String): ByteArray {
        val shared = X25519.sharedSecret(X25519.fromPkcs8(unb64(priv)), unb64(agentPub))
        return hkdf(shared, "omb-link-v1|$channel", "seal", 32)
    }
}
