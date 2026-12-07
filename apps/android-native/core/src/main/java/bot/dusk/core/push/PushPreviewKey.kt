package bot.dusk.core.push

import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.X25519
import java.io.File
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.X509EncodedKeySpec
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * The phone's X25519 key that push previews are sealed to (protocol 2.12, 3.4). Kept in the same file and format as the
 * Capacitor app (noBackupFilesDir/push-preview.key: base64 of raw public key then PKCS#8 private key), so the key a place
 * already holds keeps opening previews after the move to the native app.
 */
class PushPreviewKey(private val file: File) {
    private class Pair(val pub: ByteArray, val pkcs8: ByteArray)

    /** The public key to register (`previewKey`), made and saved on first use; null when it cannot be saved. */
    @Synchronized
    fun publicKey(): String? = (load() ?: create())?.let { LinkCrypto.b64url(it.pub) }

    /** The preview line, or null when it is absent or does not open (then the notification says "New message"). */
    @Synchronized
    fun open(sealed: String?): String? {
        if (sealed.isNullOrEmpty()) return null
        return try {
            val pair = load() ?: return null
            val box = LinkCrypto.unb64(sealed)
            if (box.size < 32 + 12 + 16) return null
            val shared = agree(pair, box.copyOfRange(0, 32))
            val key = LinkCrypto.hkdf(shared, SALT, "seal", 32)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, box, 32, 12))
            cipher.doFinal(box, 44, box.size - 44).toString(Charsets.UTF_8).trim().takeIf { it.isNotEmpty() }?.take(240)
        } catch (_: GeneralSecurityException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    private fun agree(pair: Pair, ephemeral: ByteArray): ByteArray {
        val raw = runCatching { X25519.fromPkcs8(pair.pkcs8) }.getOrNull()
        if (raw != null) return X25519.sharedSecret(raw, ephemeral)
        // a key Conscrypt encoded with extra attributes: only the platform reads it
        val factory = KeyFactory.getInstance("XDH")
        val agreement = KeyAgreement.getInstance("XDH")
        agreement.init(factory.generatePrivate(PKCS8EncodedKeySpec(pair.pkcs8)))
        agreement.doPhase(factory.generatePublic(X509EncodedKeySpec(X509_PREFIX + ephemeral)), true)
        return agreement.generateSecret()
    }

    private fun load(): Pair? {
        if (!file.isFile) return null
        return try {
            val stored = Base64.getDecoder().decode(file.readText().trim())
            if (stored.size <= 32) null else Pair(stored.copyOfRange(0, 32), stored.copyOfRange(32, stored.size))
        } catch (_: IOException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    private fun create(): Pair? = try {
        val priv = LinkCrypto.randomBytes(32)
        val pair = Pair(X25519.publicKey(priv), X25519.pkcs8(priv))
        file.parentFile?.mkdirs()
        val temp = File(file.path + ".tmp")
        temp.writeText(Base64.getEncoder().encodeToString(pair.pub + pair.pkcs8))
        if (temp.renameTo(file)) pair else null
    } catch (_: IOException) {
        null
    }

    companion object {
        const val FILE_NAME = "push-preview.key"
        private const val SALT = "dusk-push-preview-v1"
        private val X509_PREFIX = byteArrayOf(0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x03, 0x21, 0x00)
    }
}
