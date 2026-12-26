package bot.dusk.core.relay

import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.X509EncodedKeySpec
import javax.crypto.KeyAgreement

/**
 * X25519 (RFC 7748) with the platform's XDH where it has one, and a constant-time TweetNaCl port where it does not
 * (Android below API 33 ships no XDH). Both give the same bytes; keys use the encodings the TS app stores.
 */
object X25519 {
    private val PKCS8_PREFIX = byteArrayOf(0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20)
    private val X509_PREFIX = byteArrayOf(0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x03, 0x21, 0x00)
    private val BASE = ByteArray(32).also { it[0] = 9 }

    fun pkcs8(priv: ByteArray): ByteArray {
        require(priv.size == 32) { "x25519 private key must be 32 bytes" }
        return PKCS8_PREFIX + priv
    }

    fun fromPkcs8(pkcs8: ByteArray): ByteArray {
        if (pkcs8.size != PKCS8_PREFIX.size + 32 || !pkcs8.copyOfRange(0, PKCS8_PREFIX.size).contentEquals(PKCS8_PREFIX)) {
            throw GeneralSecurityException("not an x25519 pkcs8 key")
        }
        return pkcs8.copyOfRange(PKCS8_PREFIX.size, pkcs8.size)
    }

    fun publicKey(priv: ByteArray): ByteArray = scalarMult(priv, BASE)

    fun sharedSecret(priv: ByteArray, pub: ByteArray, platform: Boolean = true): ByteArray {
        if (priv.size != 32 || pub.size != 32) throw GeneralSecurityException("x25519 keys must be 32 bytes")
        val shared = (if (platform) platformShared(priv, pub) else null) ?: scalarMult(priv, pub)
        if (shared.all { it == 0.toByte() }) throw GeneralSecurityException("x25519 shared secret is zero")
        return shared
    }

    private fun platformShared(priv: ByteArray, pub: ByteArray): ByteArray? = try {
        val factory = KeyFactory.getInstance("XDH")
        val agreement = KeyAgreement.getInstance("XDH")
        agreement.init(factory.generatePrivate(PKCS8EncodedKeySpec(PKCS8_PREFIX + priv)))
        agreement.doPhase(factory.generatePublic(X509EncodedKeySpec(X509_PREFIX + pub)), true)
        agreement.generateSecret()
    } catch (_: GeneralSecurityException) {
        null
    } catch (_: LinkageError) {
        null
    } catch (_: RuntimeException) {
        null
    }

    fun scalarMult(n: ByteArray, p: ByteArray): ByteArray {
        val z = n.copyOf()
        z[31] = ((n[31].toInt() and 127) or 64).toByte()
        z[0] = (z[0].toInt() and 248).toByte()
        val x = unpack(p)
        val a = gf(); val b = x.copyOf(); val c = gf(); val d = gf(); val e = gf(); val f = gf()
        a[0] = 1; d[0] = 1
        for (i in 254 downTo 0) {
            val r = (z[i ushr 3].toInt() ushr (i and 7)) and 1
            sel(a, b, r); sel(c, d, r)
            add(e, a, c); sub(a, a, c); add(c, b, d); sub(b, b, d)
            mul(d, e, e); mul(f, a, a); mul(a, c, a); mul(c, b, e)
            add(e, a, c); sub(a, a, c); mul(b, a, a); sub(c, d, f)
            mul(a, c, K121665); add(a, a, d); mul(c, c, a); mul(a, d, f); mul(d, b, x); mul(b, e, e)
            sel(a, b, r); sel(c, d, r)
        }
        val inv = invert(c)
        mul(a, a, inv)
        return pack(a)
    }

    private val K121665 = gf().also { it[0] = 0xdb41; it[1] = 1 }

    private fun gf() = LongArray(16)

    private fun carry(o: LongArray) {
        var c = 1L
        for (i in 0 until 16) {
            val v = o[i] + c + 65535
            c = v shr 16
            o[i] = v - (c shl 16)
        }
        o[0] += c - 1 + 37 * (c - 1)
    }

    private fun sel(p: LongArray, q: LongArray, b: Int) {
        val c = (b - 1).toLong().inv()
        for (i in 0 until 16) {
            val t = c and (p[i] xor q[i])
            p[i] = p[i] xor t
            q[i] = q[i] xor t
        }
    }

    private fun add(o: LongArray, a: LongArray, b: LongArray) { for (i in 0 until 16) o[i] = a[i] + b[i] }

    private fun sub(o: LongArray, a: LongArray, b: LongArray) { for (i in 0 until 16) o[i] = a[i] - b[i] }

    private fun mul(o: LongArray, a: LongArray, b: LongArray) {
        val t = LongArray(31)
        for (i in 0 until 16) for (j in 0 until 16) t[i + j] += a[i] * b[j]
        for (i in 0 until 15) t[i] += 38 * t[i + 16]
        for (i in 0 until 16) o[i] = t[i]
        carry(o); carry(o)
    }

    private fun invert(i: LongArray): LongArray {
        val c = i.copyOf()
        for (a in 253 downTo 0) {
            mul(c, c, c)
            if (a != 2 && a != 4) mul(c, c, i)
        }
        return c
    }

    private fun unpack(n: ByteArray): LongArray {
        val o = gf()
        for (i in 0 until 16) o[i] = (n[2 * i].toLong() and 0xff) + ((n[2 * i + 1].toLong() and 0xff) shl 8)
        o[15] = o[15] and 0x7fff
        return o
    }

    private fun pack(n: LongArray): ByteArray {
        val m = gf()
        val t = n.copyOf()
        carry(t); carry(t); carry(t)
        for (j in 0 until 2) {
            m[0] = t[0] - 0xffed
            for (i in 1 until 15) {
                m[i] = t[i] - 0xffff - ((m[i - 1] shr 16) and 1)
                m[i - 1] = m[i - 1] and 0xffff
            }
            m[15] = t[15] - 0x7fff - ((m[14] shr 16) and 1)
            val b = ((m[15] shr 16) and 1).toInt()
            m[14] = m[14] and 0xffff
            sel(t, m, 1 - b)
        }
        val o = ByteArray(32)
        for (i in 0 until 16) {
            o[2 * i] = (t[i] and 0xff).toByte()
            o[2 * i + 1] = (t[i] shr 8).toByte()
        }
        return o
    }
}
