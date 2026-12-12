package bot.dusk.core

import bot.dusk.core.pairing.CodeLookup
import bot.dusk.core.net.Cleartext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class CryptoAndCleartextTest {
    private fun hex(s: String) = s.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    @Test fun hkdfMatchesRfc5869Case1() {
        val okm = CodeLookup.hkdf(hex("0b".repeat(22)), hex("000102030405060708090a0b0c"), hex("f0f1f2f3f4f5f6f7f8f9"), 42)
        assertEquals("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865", okm.joinToString("") { "%02x".format(it) })
    }

    @Test fun sealedLookupOpensWithTheCodeOnly() {
        val code = "ABCD1234EFGH"
        val id = CodeLookup.lookupId(code)
        assertEquals(32, id.length)
        val key = CodeLookup.hkdf(code.toByteArray(), "omb-mobile-v1".toByteArray(), "seal".toByteArray(), 32)
        val iv = ByteArray(12) { it.toByte() }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv)); updateAAD(id.toByteArray()) }
        val sealed = Base64.getUrlEncoder().withoutPadding().encodeToString(iv + c.doFinal("{\"v\":2}".toByteArray()))
        assertEquals("{\"v\":2}", CodeLookup.open(code, id, sealed))
        assertNull(CodeLookup.open("ZZZZ1234EFGH", id, sealed))
    }

    @Test fun cleartextOnlyToLocalHosts() {
        listOf("10.0.2.2", "192.168.1.20", "localhost", "mac.local", "box.tail9.ts.net", "::1", "fe80::1").forEach { assertTrue(it, Cleartext.allowed(it)) }
        listOf("example.com", "dusk.bot", "local", "ts.net", "evil.ts.net.example.com", "a..local", "999.1.1.1").forEach { assertFalse(it, Cleartext.allowed(it)) }
    }
}
