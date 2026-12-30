package bot.dusk.core.screens

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.Random
import javax.crypto.Cipher
import javax.crypto.spec.SecretKeySpec

class RfbTest {
    private class Heard : RfbEvents {
        val sent = mutableListOf<ByteArray>()
        var ready: Triple<Int, Int, String>? = null
        var updates = 0
        var resized: Pair<Int, Int>? = null
        var clipboard: String? = null
        var failure: String? = null
        override fun send(bytes: ByteArray) { sent += bytes }
        override fun onReady(width: Int, height: Int, name: String) { ready = Triple(width, height, name) }
        override fun onResize(width: Int, height: Int) { resized = width to height }
        override fun onUpdate() { updates++ }
        override fun onClipboard(text: String) { clipboard = text }
        override fun onFailure(reason: String) { failure = reason }
    }

    private fun bytes(vararg v: Int) = ByteArray(v.size) { v[it].toByte() }
    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it.toInt() and 0xff) }
    private fun unhex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
    private fun u16(v: Int) = bytes(v shr 8, v)
    private fun s32(v: Int) = bytes(v shr 24, v shr 16, v shr 8, v)
    private fun cat(vararg parts: ByteArray): ByteArray = ByteArrayOutputStream().apply { parts.forEach { write(it) } }.toByteArray()

    private val version = "RFB 003.008\n".toByteArray(Charsets.ISO_8859_1)
    /** 4x2, a 32bpp pixel format, named "bot" (the same shape the server's own handshake test sends). */
    private val serverInit = cat(bytes(0, 4, 0, 2, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0), s32(3), "bot".toByteArray())

    private fun rect(x: Int, y: Int, w: Int, h: Int, encoding: Int) = cat(u16(x), u16(y), u16(w), u16(h), s32(encoding))
    private fun update(vararg rects: ByteArray) = cat(bytes(0, 0), u16(rects.size), *rects)
    /** A little-endian 32bpp pixel: blue, green, red, unused. */
    private fun pixel(argb: Int) = bytes(argb, argb shr 8, argb shr 16, 0)

    /** The whole server side of a session with security None: handshake, a raw update, a copy and a clipboard. */
    private fun session(): ByteArray = cat(
        version, bytes(1, 1), s32(0), serverInit,
        update(cat(rect(0, 0, 2, 1, 0), pixel(0x112233), pixel(0x445566)), cat(rect(1, 1, 2, 1, 1), u16(0), u16(0))),
        bytes(2),
        cat(bytes(3, 0, 0, 0), s32(5), "hello".toByteArray()),
        update(rect(0, 0, 6, 3, -223)),
    )

    @Test fun answersVersionThenNoneThenClientInit() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        rfb.feed(version)
        assertEquals("RFB 003.008\n", String(heard.sent.single(), Charsets.ISO_8859_1))
        rfb.feed(bytes(1, 1))
        assertArrayEquals(bytes(1), heard.sent[1])
        rfb.feed(s32(0))
        assertArrayEquals(bytes(1), heard.sent[2])
        rfb.feed(serverInit)
        assertEquals(Triple(4, 2, "bot"), heard.ready)
        assertTrue(rfb.ready)
        assertArrayEquals(RfbMessages.pixelFormat(), heard.sent[3])
        assertArrayEquals(cat(bytes(2, 0), u16(3), s32(1), s32(0), s32(-223)), heard.sent[4])
        assertArrayEquals(bytes(3, 0, 0, 0, 0, 0, 0, 4, 0, 2), heard.sent[5])
        assertEquals(6, heard.sent.size)
    }

    @Test fun pixelFormatIs32BitLittleEndianTrueColour() {
        val f = RfbMessages.pixelFormat()
        assertEquals(20, f.size)
        assertEquals(0, f[0].toInt())
        assertEquals(32, f[4].toInt())
        assertEquals(24, f[5].toInt())
        assertEquals(0, f[6].toInt())
        assertEquals(1, f[7].toInt())
        assertEquals(listOf(16, 8, 0), listOf(f[14].toInt(), f[15].toInt(), f[16].toInt()))
    }

    @Test fun takesTheServersWholeOpeningInOneMessage() {
        // the place answers a VPS desktop's handshake itself and sends it all at once
        val heard = Heard()
        val rfb = RfbClient("unused", heard)
        rfb.feed(cat(version, bytes(1, 1), s32(0), serverInit))
        assertTrue(rfb.ready)
        assertArrayEquals(bytes(1), heard.sent[1])
        assertArrayEquals(bytes(1), heard.sent[2])
    }

    @Test fun vncAuthMatchesTheServersVectors() {
        val challenge = unhex("000102030405060708090a0b0c0d0e0f")
        assertEquals("3c7e3e26c21794ad9247cffccf875317", hex(VncAuth.response("fixture1", challenge)))
        assertEquals("858600d9af143c9e6541d3dd92a835d0", hex(VncAuth.response("pw", challenge)))
        assertArrayEquals(VncAuth.response("fixture1", challenge), VncAuth.response("fixture1-and-more", challenge))
    }

    @Test fun vncAuthMatchesTheJvmsDes() {
        val random = Random(7)
        for (password in listOf("password", "pw", "", "Zx9!aQ#7longer")) {
            val challenge = ByteArray(16).also(random::nextBytes)
            val key = ByteArray(8)
            password.toByteArray(Charsets.ISO_8859_1).take(8).forEachIndexed { i, b -> key[i] = (Integer.reverse(b.toInt() and 0xff) ushr 24).toByte() }
            val des = Cipher.getInstance("DES/ECB/NoPadding").apply { init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "DES")) }
            assertArrayEquals(password, des.doFinal(challenge), VncAuth.response(password, challenge))
        }
    }

    @Test fun answersTheChallengeAndFailsWithTheServersReason() {
        val heard = Heard()
        val rfb = RfbClient("fixture1", heard)
        val challenge = unhex("000102030405060708090a0b0c0d0e0f")
        rfb.feed(cat(version, bytes(2, 1, 2), challenge))
        assertArrayEquals(bytes(2), heard.sent[1])
        assertEquals("3c7e3e26c21794ad9247cffccf875317", hex(heard.sent[2]))
        rfb.feed(cat(s32(1), s32(14), "Wrong password".toByteArray()))
        assertEquals("Wrong password", heard.failure)
        assertTrue(!rfb.ready)
    }

    @Test fun noneIsPickedWithoutAPassword() {
        val heard = Heard()
        RfbClient(null, heard).feed(cat(version, bytes(2, 2, 1)))
        assertArrayEquals(bytes(1), heard.sent[1])
    }

    @Test fun refusalWithNoSecurityTypesSaysWhy() {
        val heard = Heard()
        RfbClient(null, heard).feed(cat(version, bytes(0), s32(8), "Too many".toByteArray()))
        assertEquals("Too many", heard.failure)
    }

    @Test fun version33HasNoTypeListAndNoResultForNone() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        rfb.feed(cat("RFB 003.003\n".toByteArray(), s32(1), serverInit))
        assertEquals("RFB 003.003\n", String(heard.sent[0], Charsets.ISO_8859_1))
        assertArrayEquals(bytes(1), heard.sent[1])
        assertTrue(rfb.ready)
    }

    @Test fun decodesRawCopyRectClipboardAndResize() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        rfb.feed(session())
        assertNull(heard.failure)
        val fb = rfb.framebuffer
        assertEquals(2, heard.updates)
        assertEquals(6 to 3, heard.resized)
        assertEquals(6, fb.width)
        assertEquals(3, fb.height)
        assertEquals(0xff112233.toInt(), fb.pixels[0])
        assertEquals(0xff445566.toInt(), fb.pixels[1])
        assertEquals(0xff112233.toInt(), fb.pixels[6 + 1])
        assertEquals(0xff445566.toInt(), fb.pixels[6 + 2])
        assertEquals(Framebuffer.OPAQUE, fb.pixels[6 * 2 + 5])
        assertEquals("hello", heard.clipboard)
    }

    @Test fun anySplitOfTheStreamGivesTheSameResult() {
        val stream = session()
        val whole = Heard()
        val reference = RfbClient(null, whole).also { it.feed(stream) }
        val random = Random(42)
        val splits = listOf(1, 2, 3, 5, 7, 13) + List(20) { -1 }
        for (size in splits) {
            val heard = Heard()
            val rfb = RfbClient(null, heard)
            var at = 0
            while (at < stream.size) {
                val n = (if (size > 0) size else 1 + random.nextInt(40)).coerceAtMost(stream.size - at)
                rfb.feed(stream.copyOfRange(at, at + n))
                at += n
            }
            assertNull(heard.failure)
            assertEquals(whole.updates, heard.updates)
            assertEquals(whole.clipboard, heard.clipboard)
            assertEquals(whole.sent.map(::hex), heard.sent.map(::hex))
            assertArrayEquals(reference.framebuffer.pixels, rfb.framebuffer.pixels)
        }
    }

    @Test fun joinedFramesAndALargeRawRectAcrossManyChunks() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        rfb.feed(cat(version, bytes(1, 1), s32(0), cat(bytes(0, 200, 0, 100, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0), s32(0))))
        val pixels = ByteArray(200 * 100 * 4) { (it % 251).toByte() }
        val stream = cat(update(cat(rect(0, 0, 200, 100, 0), pixels)))
        var at = 0
        while (at < stream.size) { val n = minOf(4093, stream.size - at); rfb.feed(stream, at, n); at += n }
        assertEquals(1, heard.updates)
        val last = 200 * 100 - 1
        val b = last * 4
        assertEquals(0xff000000.toInt() or ((pixels[b + 2].toInt() and 0xff) shl 16) or ((pixels[b + 1].toInt() and 0xff) shl 8) or (pixels[b].toInt() and 0xff), rfb.framebuffer.pixels[last])
    }

    @Test fun copyRectHandlesOverlap() {
        val fb = Framebuffer(4, 4)
        for (i in 0 until 16) fb.pixels[i] = i
        fb.copyRect(0, 0, 1, 1, 3, 3)
        assertEquals(listOf(0, 1, 2, 3, 4, 0, 1, 2, 8, 4, 5, 6, 12, 8, 9, 10), fb.pixels.toList())
    }

    @Test fun aRectOutsideTheScreenFails() {
        val heard = Heard()
        RfbClient(null, heard).feed(cat(version, bytes(1, 1), s32(0), serverInit, update(rect(3, 0, 2, 1, 0))))
        assertTrue(heard.failure != null)
    }

    @Test fun anOversizeScreenFailsBeforeAnythingIsAllocated() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        val huge = cat(bytes(255, 255, 255, 255, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0), s32(0))
        rfb.feed(cat(version, bytes(1, 1), s32(0), huge))
        assertEquals("The computer's screen is too big to show on this phone.", heard.failure)
        assertNull(heard.ready)
        assertTrue(!rfb.ready)
        assertEquals(0, rfb.framebuffer.width)

        // 8192 wide is allowed on its own, but not 8192 by 8192
        val square = Heard()
        RfbClient(null, square).feed(cat(version, bytes(1, 1), s32(0), cat(u16(8192), u16(8192), bytes(32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0), s32(0))))
        assertTrue(square.failure != null)

        val resized = Heard()
        RfbClient(null, resized).feed(cat(version, bytes(1, 1), s32(0), serverInit, update(rect(0, 0, 9000, 2, -223))))
        assertTrue(resized.failure != null)
        assertNull(resized.resized)
    }

    @Test fun nextUpdateOnlyWhenAsked() {
        val heard = Heard()
        val rfb = RfbClient(null, heard)
        assertEquals(false, rfb.requestUpdate())
        rfb.feed(cat(version, bytes(1, 1), s32(0), serverInit, update()))
        val before = heard.sent.size
        assertTrue(rfb.requestUpdate())
        assertArrayEquals(bytes(3, 1, 0, 0, 0, 0, 0, 4, 0, 2), heard.sent[before])
    }

    @Test fun encodesPointerKeyAndCutText() {
        assertArrayEquals(bytes(5, 1, 0x01, 0x2c, 0x00, 0xc8), RfbMessages.pointer(1, 300, 200))
        assertArrayEquals(bytes(4, 1, 0, 0, 0, 0, 0xff, 0x0d), RfbMessages.key(true, Keysyms.RETURN))
        assertArrayEquals(bytes(4, 0, 0, 0, 0, 0, 0, 0x61), RfbMessages.key(false, 'a'.code))
        assertArrayEquals(cat(bytes(6, 0, 0, 0), s32(3), "hé?".toByteArray(Charsets.ISO_8859_1)), RfbMessages.cutText("hé→"))
    }

    @Test fun pointerKeepsTheMaskBetweenPressAndRelease() {
        val p = RfbPointer()
        val down = p.encode(RemoteEvent.Mouse("mousePressed", 10f, 20f, "left", 1), 100, 100)
        assertArrayEquals(RfbMessages.pointer(1, 10, 20), down.single())
        val drag = p.encode(RemoteEvent.Mouse("mouseMoved", 500f, -3f, "left"), 100, 100)
        assertArrayEquals(RfbMessages.pointer(1, 99, 0), drag.single())
        val up = p.encode(RemoteEvent.Mouse("mouseReleased", 50f, 50f, "left", 1), 100, 100)
        assertArrayEquals(RfbMessages.pointer(0, 50, 50), up.single())
        p.encode(RemoteEvent.Mouse("mousePressed", 1f, 1f, "right", 1), 100, 100).also { assertArrayEquals(RfbMessages.pointer(4, 1, 1), it.single()) }
    }

    @Test fun wheelTurnsAreButtonPressesPerNotch() {
        val p = RfbPointer(wheelPx = 80f)
        val down = p.encode(RemoteEvent.Wheel(5f, 6f, 0f, 160f), 100, 100)
        assertEquals(listOf(16, 0, 16, 0), down.map { it[1].toInt() })
        val up = p.encode(RemoteEvent.Wheel(5f, 6f, 0f, -20f), 100, 100)
        assertEquals(listOf(8, 0), up.map { it[1].toInt() })
        val sideways = p.encode(RemoteEvent.Wheel(5f, 6f, 80f, 0f), 100, 100)
        assertEquals(listOf(64, 0), sideways.map { it[1].toInt() })
    }

    @Test fun keysymsForTextAndAndroidKeys() {
        assertEquals('a'.code, Keysyms.forChar('a'.code))
        assertEquals(0xe9, Keysyms.forChar('é'.code))
        assertEquals(0x010020ac, Keysyms.forChar('€'.code))
        assertEquals(0x0101f600, Keysyms.forChar(0x1f600))
        assertEquals(Keysyms.RETURN, Keysyms.forChar('\n'.code))
        assertEquals(Keysyms.TAB, Keysyms.forChar('\t'.code))
        assertEquals(Keysyms.BACKSPACE, Keysyms.forAndroidKey(67))
        assertEquals(Keysyms.DELETE, Keysyms.forAndroidKey(112))
        assertEquals(Keysyms.RETURN, Keysyms.forAndroidKey(66))
        assertEquals(Keysyms.LEFT, Keysyms.forAndroidKey(21))
        assertEquals(Keysyms.F1 + 11, Keysyms.forAndroidKey(142))
        assertNull(Keysyms.forAndroidKey(29))
    }
}
