package bot.dusk.core.migration

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.GeneralSecurityException
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class SecureStorageValueTest {
    private val key = SecretKeySpec(ByteArray(32) { it.toByte() }, "AES")
    private val iv = ByteArray(12) { (0xA0 + it).toByte() }

    /** The stored string as SecureStorage.java builds it, from a fixed key and IV. */
    private fun stored(plain: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv))
        val sealed = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
        val b64 = Base64.getEncoder().withoutPadding()
        return b64.encodeToString(sealed) + "\u0010" + b64.encodeToString(iv)
    }

    @Test fun opensWhatThePluginStored() {
        for (plain in listOf("dusk_sess_0123456789abcdef", "x", "dusk_sess_ab", """{"priv":"MC4CAQAwBQYDK2VuBCIEI","pub":"p","token":"t"}""", "ünïcødé ✓")) {
            val raw = stored(plain)
            assertTrue(!raw.contains('='))
            val value = SecureStorageValue.parse(raw)!!
            assertArrayEquals(iv, value.iv)
            assertEquals(plain, SecureStorageValue.decrypt(value, key))
        }
    }

    @Test fun roundTripsTheTestHelpersSeal() {
        val fresh = aesKey()
        assertEquals("omb_sess_x", SecureStorageValue.decrypt(SecureStorageValue.parse(pluginSeal("omb_sess_x", fresh))!!, fresh))
    }

    @Test fun anotherKeyDoesNotOpenIt() {
        val value = SecureStorageValue.parse(stored("dusk_sess_secret"))!!
        val wrong = SecretKeySpec(ByteArray(32) { 7 }, "AES")
        assertTrue(runCatching { SecureStorageValue.decrypt(value, wrong) }.exceptionOrNull() is GeneralSecurityException)
    }

    @Test fun refusesWhatIsNotThePluginsFormat() {
        val good = stored("dusk_sess_secret")
        val (data, ivText) = good.split('\u0010')
        for (raw in listOf("", data, "$data\u0010", "\u0010$ivText", "$data\u0010$ivText\u0010$ivText", "@@@@\u0010$ivText", "$data\u0010%%")) {
            assertNull(raw, SecureStorageValue.parse(raw))
        }
    }
}
