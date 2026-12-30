package bot.dusk.core.migration

import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * One value as @aparajita/capacitor-secure-storage 8.0.1 stores it on Android (SecureStorage.java encryptString):
 * base64(ciphertext+tag) + U+0010 + base64(iv), both base64 NO_PADDING|NO_WRAP, sealed with AES/GCM/NoPadding, a
 * 128-bit tag and no AAD.
 */
class SecureStorageValue(val ciphertext: ByteArray, val iv: ByteArray) {
    companion object {
        const val SEPARATOR = '\u0010'
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val TAG_BITS = 128

        fun parse(raw: String): SecureStorageValue? {
            val parts = raw.split(SEPARATOR)
            if (parts.size != 2 || parts.any { it.isEmpty() }) return null
            return try {
                SecureStorageValue(Base64.getDecoder().decode(parts[0]), Base64.getDecoder().decode(parts[1]))
            } catch (e: IllegalArgumentException) {
                null
            }
        }

        /** Throws [java.security.GeneralSecurityException] when [key] is not the one that sealed it. */
        fun decrypt(value: SecureStorageValue, key: SecretKey): String {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, value.iv))
            return String(cipher.doFinal(value.ciphertext), Charsets.UTF_8)
        }
    }
}
