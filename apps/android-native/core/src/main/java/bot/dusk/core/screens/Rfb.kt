package bot.dusk.core.screens

import kotlin.math.abs
import kotlin.math.roundToInt

class RfbException(message: String) : Exception(message)

/** The remote screen as opaque ARGB pixels, row by row. Reallocated only when the desktop changes size. */
class Framebuffer(width: Int, height: Int) {
    var width: Int = width
        private set
    var height: Int = height
        private set
    var pixels: IntArray = IntArray(width * height) { OPAQUE }
        private set

    fun resize(w: Int, h: Int) {
        if (w == width && h == height) return
        val next = IntArray(w * h) { OPAQUE }
        val cw = minOf(w, width)
        for (row in 0 until minOf(h, height)) System.arraycopy(pixels, row * width, next, row * w, cw)
        width = w
        height = h
        pixels = next
    }

    /** CopyRect: overlapping areas copy as if through a temporary, as RFB requires. */
    fun copyRect(sx: Int, sy: Int, dx: Int, dy: Int, w: Int, h: Int) {
        if (sy < dy) for (row in h - 1 downTo 0) System.arraycopy(pixels, (sy + row) * width + sx, pixels, (dy + row) * width + dx, w)
        else for (row in 0 until h) System.arraycopy(pixels, (sy + row) * width + sx, pixels, (dy + row) * width + dx, w)
    }

    companion object {
        const val OPAQUE = 0xff000000.toInt()
        const val MAX_SIDE = 8192
        const val MAX_PIXELS = 40_000_000

        /** Refuses a screen too big to hold in memory before anything is allocated for it. */
        fun checkSize(w: Int, h: Int) {
            if (w > MAX_SIDE || h > MAX_SIDE || w.toLong() * h > MAX_PIXELS) throw RfbException("The computer's screen is too big to show on this phone.")
        }
    }
}

/** What the RFB client says and hears; all on the thread that calls [RfbClient.feed], except [send] after [RfbClient.requestUpdate]. */
interface RfbEvents {
    fun send(bytes: ByteArray)
    fun onReady(width: Int, height: Int, name: String)
    fun onResize(width: Int, height: Int)
    /** A whole FramebufferUpdate is applied to [RfbClient.framebuffer]. */
    fun onUpdate()
    fun onClipboard(text: String)
    /** The session is over: the server's reason, or what was wrong with what it sent. */
    fun onFailure(reason: String)
}

/** Client-to-server messages (RFC 6143 7.5), big-endian. */
object RfbMessages {
    const val RAW = 0
    const val COPY_RECT = 1
    const val DESKTOP_SIZE = -223
    val ENCODINGS = intArrayOf(COPY_RECT, RAW, DESKTOP_SIZE)

    /** 32 bits per pixel, depth 24, little-endian true colour: bytes arrive blue, green, red, unused. */
    fun pixelFormat(): ByteArray = byteArrayOf(0, 0, 0, 0, 32, 24, 0, 1, 0, 255.toByte(), 0, 255.toByte(), 0, 255.toByte(), 16, 8, 0, 0, 0, 0)

    fun encodings(list: IntArray = ENCODINGS): ByteArray {
        val out = ByteArray(4 + 4 * list.size)
        out[0] = 2
        u16(out, 2, list.size)
        list.forEachIndexed { i, e -> u32(out, 4 + 4 * i, e) }
        return out
    }

    fun updateRequest(incremental: Boolean, x: Int, y: Int, w: Int, h: Int): ByteArray {
        val out = ByteArray(10)
        out[0] = 3
        out[1] = if (incremental) 1 else 0
        u16(out, 2, x); u16(out, 4, y); u16(out, 6, w); u16(out, 8, h)
        return out
    }

    fun key(down: Boolean, keysym: Int): ByteArray {
        val out = ByteArray(8)
        out[0] = 4
        out[1] = if (down) 1 else 0
        u32(out, 4, keysym)
        return out
    }

    fun pointer(mask: Int, x: Int, y: Int): ByteArray {
        val out = ByteArray(6)
        out[0] = 5
        out[1] = mask.toByte()
        u16(out, 2, x); u16(out, 4, y)
        return out
    }

    /** ClientCutText is Latin-1 only; other characters go as `?`. */
    fun cutText(text: String): ByteArray {
        val bytes = text.toByteArray(Charsets.ISO_8859_1)
        val out = ByteArray(8 + bytes.size)
        out[0] = 6
        u32(out, 4, bytes.size)
        bytes.copyInto(out, 8)
        return out
    }

    private fun u16(b: ByteArray, at: Int, v: Int) { b[at] = (v shr 8).toByte(); b[at + 1] = v.toByte() }
    private fun u32(b: ByteArray, at: Int, v: Int) { b[at] = (v shr 24).toByte(); b[at + 1] = (v shr 16).toByte(); b[at + 2] = (v shr 8).toByte(); b[at + 3] = v.toByte() }
}

/**
 * The phone's pointer as RFB PointerEvents: the button mask lives here, so a press and its release bracket every move
 * between them. Wheel turns are buttons 4 to 7, pressed and let go once per notch.
 */
class RfbPointer(private val wheelPx: Float = 80f) {
    var mask = 0
        private set

    fun reset() { mask = 0 }

    fun encode(event: RemoteEvent, width: Int, height: Int): List<ByteArray> {
        if (width <= 0 || height <= 0) return emptyList()
        fun x(v: Float) = v.toInt().coerceIn(0, width - 1)
        fun y(v: Float) = v.toInt().coerceIn(0, height - 1)
        return when (event) {
            is RemoteEvent.Mouse -> {
                when (event.type) {
                    "mousePressed" -> mask = mask or bit(event.button)
                    "mouseReleased" -> mask = mask and bit(event.button).inv()
                }
                listOf(RfbMessages.pointer(mask, x(event.x), y(event.y)))
            }
            is RemoteEvent.Wheel -> {
                val px = x(event.x)
                val py = y(event.y)
                buildList {
                    fun turn(delta: Float, less: Int, more: Int) {
                        if (delta == 0f) return
                        val notches = (abs(delta) / wheelPx).roundToInt().coerceIn(1, MAX_NOTCHES)
                        val b = if (delta < 0) less else more
                        repeat(notches) {
                            add(RfbMessages.pointer(mask or b, px, py))
                            add(RfbMessages.pointer(mask, px, py))
                        }
                    }
                    turn(event.deltaY, WHEEL_UP, WHEEL_DOWN)
                    turn(event.deltaX, WHEEL_LEFT, WHEEL_RIGHT)
                }
            }
        }
    }

    companion object {
        const val LEFT = 1
        const val MIDDLE = 2
        const val RIGHT = 4
        const val WHEEL_UP = 8
        const val WHEEL_DOWN = 16
        const val WHEEL_LEFT = 32
        const val WHEEL_RIGHT = 64
        private const val MAX_NOTCHES = 20

        fun bit(button: String) = when (button) { "left" -> LEFT; "middle" -> MIDDLE; "right" -> RIGHT; else -> 0 }
    }
}

/**
 * A minimal RFB 3.8 client (also 3.7 and 3.3) as a byte-stream state machine: [feed] takes whatever bytes the socket
 * delivers, split or joined at any point, and answers through [RfbEvents.send]. Security None or VNC authentication,
 * Raw and CopyRect rectangles and the DesktopSize pseudo-encoding. After the first full update, the next one is asked
 * for only through [requestUpdate], so a slow screen sets the pace.
 */
class RfbClient(private val password: String?, private val events: RfbEvents) {
    var framebuffer: Framebuffer = Framebuffer(0, 0)
        private set
    @Volatile var ready: Boolean = false
        private set
    var name: String = ""
        private set
    private var failed = false

    private enum class State { Version, Security33, SecurityTypes, Challenge, SecurityResult, Reason, ServerInit, Message, UpdateHeader, RectHeader, Raw, CopyRect, ColourMap, CutText }

    private var state = State.Version
    private var minor = 8
    private var buf = ByteArray(8192)
    private var start = 0
    private var end = 0
    private var rects = 0
    private var rx = 0
    private var ry = 0
    private var rw = 0
    private var rh = 0
    private var done = 0

    fun feed(bytes: ByteArray, offset: Int = 0, length: Int = bytes.size - offset) {
        if (failed) return
        append(bytes, offset, length)
        try {
            while (!failed && step()) { }
        } catch (e: RfbException) {
            fail(e.message ?: "The computer sent something this phone can't read.")
        }
        if (start == end) { start = 0; end = 0 }
    }

    /** Asks for the next change on the whole screen; false before the session is up. */
    fun requestUpdate(incremental: Boolean = true): Boolean {
        if (!ready || failed) return false
        val fb = framebuffer
        events.send(RfbMessages.updateRequest(incremental, 0, 0, fb.width, fb.height))
        return true
    }

    private fun fail(reason: String) {
        if (failed) return
        failed = true
        ready = false
        events.onFailure(reason)
    }

    private fun append(bytes: ByteArray, offset: Int, length: Int) {
        if (end + length > buf.size) {
            val live = end - start
            if (live + length <= buf.size) {
                System.arraycopy(buf, start, buf, 0, live)
            } else {
                var size = buf.size
                while (size < live + length) size *= 2
                val next = ByteArray(size)
                System.arraycopy(buf, start, next, 0, live)
                buf = next
            }
            start = 0
            end = live
        }
        System.arraycopy(bytes, offset, buf, end, length)
        end += length
    }

    private val available get() = end - start
    private fun u8(at: Int) = buf[start + at].toInt() and 0xff
    private fun u16(at: Int) = (u8(at) shl 8) or u8(at + 1)
    private fun s32(at: Int) = (u8(at) shl 24) or (u8(at + 1) shl 16) or (u8(at + 2) shl 8) or u8(at + 3)
    private fun u32(at: Int): Long = s32(at).toLong() and 0xffffffffL
    private fun take(n: Int) { start += n }
    private fun text(at: Int, n: Int, charset: java.nio.charset.Charset = Charsets.ISO_8859_1) = String(buf, start + at, n, charset)

    private fun length(at: Int, limit: Long): Int {
        val n = u32(at)
        if (n > limit) throw RfbException("The computer sent a message too large to read.")
        return n.toInt()
    }

    /** One state's worth of work; false when it needs more bytes. */
    private fun step(): Boolean = when (state) {
        State.Version -> {
            if (available < 12) false
            else {
                val line = text(0, 12)
                val m = VERSION.matchEntire(line) ?: throw RfbException("This isn't a VNC desktop.")
                val (major, theirs) = m.destructured
                if (major.toInt() != 3) throw RfbException("This VNC desktop speaks a version this phone doesn't.")
                minor = when { theirs.toInt() >= 8 -> 8; theirs.toInt() == 7 -> 7; else -> 3 }
                take(12)
                events.send("RFB 003.00$minor\n".toByteArray(Charsets.ISO_8859_1))
                state = if (minor == 3) State.Security33 else State.SecurityTypes
                true
            }
        }
        State.Security33 -> {
            if (available < 4) false
            else {
                val type = s32(0)
                take(4)
                when (type) {
                    0 -> state = State.Reason
                    NONE -> clientInit()
                    VNC_AUTH -> state = State.Challenge
                    else -> throw RfbException("This VNC desktop asks for a sign-in this phone doesn't support.")
                }
                true
            }
        }
        State.SecurityTypes -> {
            if (available < 1) false
            else {
                val n = u8(0)
                if (n == 0) { take(1); state = State.Reason; true }
                else if (available < 1 + n) false
                else {
                    val types = (0 until n).map { u8(1 + it) }
                    take(1 + n)
                    val chosen = when {
                        !password.isNullOrEmpty() && VNC_AUTH in types -> VNC_AUTH
                        NONE in types -> NONE
                        VNC_AUTH in types -> VNC_AUTH
                        else -> throw RfbException("This VNC desktop asks for a sign-in this phone doesn't support.")
                    }
                    events.send(byteArrayOf(chosen.toByte()))
                    when {
                        chosen == VNC_AUTH -> state = State.Challenge
                        minor >= 8 -> state = State.SecurityResult
                        else -> clientInit()
                    }
                    true
                }
            }
        }
        State.Challenge -> {
            if (available < 16) false
            else {
                val challenge = buf.copyOfRange(start, start + 16)
                take(16)
                events.send(VncAuth.response(password.orEmpty(), challenge))
                state = State.SecurityResult
                true
            }
        }
        State.SecurityResult -> {
            if (available < 4) false
            else {
                val result = s32(0)
                take(4)
                when {
                    result == 0 -> clientInit()
                    minor >= 8 -> state = State.Reason
                    else -> throw RfbException("The computer turned down its password.")
                }
                true
            }
        }
        State.Reason -> {
            if (available < 4) false
            else {
                val n = length(0, MAX_TEXT)
                if (available < 4 + n) false
                else {
                    val reason = text(4, n, Charsets.UTF_8).trim()
                    take(4 + n)
                    throw RfbException(reason.ifEmpty { "The computer refused the connection." })
                }
            }
        }
        State.ServerInit -> {
            if (available < 24) false
            else {
                val n = length(20, MAX_TEXT)
                if (available < 24 + n) false
                else {
                    val w = u16(0)
                    val h = u16(2)
                    Framebuffer.checkSize(w, h)
                    name = text(24, n, Charsets.UTF_8)
                    take(24 + n)
                    framebuffer = Framebuffer(w, h)
                    events.send(RfbMessages.pixelFormat())
                    events.send(RfbMessages.encodings())
                    ready = true
                    state = State.Message
                    events.onReady(w, h, name)
                    events.send(RfbMessages.updateRequest(false, 0, 0, w, h))
                    true
                }
            }
        }
        State.Message -> {
            if (available < 1) false
            else {
                when (val type = u8(0)) {
                    0 -> state = State.UpdateHeader
                    1 -> state = State.ColourMap
                    2 -> take(1)
                    3 -> state = State.CutText
                    else -> throw RfbException("The computer sent message $type, which this phone can't read.")
                }
                true
            }
        }
        State.UpdateHeader -> {
            if (available < 4) false
            else {
                rects = u16(2)
                take(4)
                if (rects == 0) finishUpdate() else state = State.RectHeader
                true
            }
        }
        State.RectHeader -> {
            if (available < 12) false
            else {
                rx = u16(0); ry = u16(2); rw = u16(4); rh = u16(6)
                val encoding = s32(8)
                take(12)
                when (encoding) {
                    RfbMessages.RAW -> {
                        inBounds()
                        done = 0
                        if (rw * rh == 0) nextRect() else state = State.Raw
                    }
                    RfbMessages.COPY_RECT -> { inBounds(); state = State.CopyRect }
                    RfbMessages.DESKTOP_SIZE -> {
                        Framebuffer.checkSize(rw, rh)
                        framebuffer.resize(rw, rh)
                        events.onResize(rw, rh)
                        nextRect()
                    }
                    else -> throw RfbException("The computer sent a picture in a format this phone can't read.")
                }
                true
            }
        }
        State.Raw -> {
            val total = rw * rh
            val n = minOf(available / 4, total - done)
            if (n <= 0) false
            else {
                val fb = framebuffer
                val px = fb.pixels
                var at = start
                var i = done
                val stop = done + n
                while (i < stop) {
                    val col = i % rw
                    val row = i / rw
                    px[(ry + row) * fb.width + rx + col] = Framebuffer.OPAQUE or
                        ((buf[at + 2].toInt() and 0xff) shl 16) or ((buf[at + 1].toInt() and 0xff) shl 8) or (buf[at].toInt() and 0xff)
                    at += 4
                    i++
                }
                take(n * 4)
                done = stop
                if (done == total) nextRect()
                true
            }
        }
        State.CopyRect -> {
            if (available < 4) false
            else {
                val sx = u16(0)
                val sy = u16(2)
                take(4)
                if (sx + rw > framebuffer.width || sy + rh > framebuffer.height) throw RfbException("The computer sent a picture outside its screen.")
                framebuffer.copyRect(sx, sy, rx, ry, rw, rh)
                nextRect()
                true
            }
        }
        State.ColourMap -> {
            if (available < 6) false
            else {
                val n = u16(4)
                if (available < 6 + n * 6) false else { take(6 + n * 6); state = State.Message; true }
            }
        }
        State.CutText -> {
            if (available < 8) false
            else {
                val n = length(4, MAX_TEXT)
                if (available < 8 + n) false
                else {
                    val clip = text(8, n)
                    take(8 + n)
                    state = State.Message
                    events.onClipboard(clip)
                    true
                }
            }
        }
    }

    private fun clientInit() {
        events.send(byteArrayOf(1))
        state = State.ServerInit
    }

    private fun inBounds() {
        if (rx + rw > framebuffer.width || ry + rh > framebuffer.height) throw RfbException("The computer sent a picture outside its screen.")
    }

    private fun nextRect() {
        rects--
        if (rects <= 0) finishUpdate() else state = State.RectHeader
    }

    private fun finishUpdate() {
        state = State.Message
        events.onUpdate()
    }

    companion object {
        private val VERSION = Regex("RFB (\\d{3})\\.(\\d{3})\n")
        private const val NONE = 1
        private const val VNC_AUTH = 2
        private const val MAX_TEXT = 1L shl 22
    }
}

/**
 * VNC authentication's answer to its 16-byte challenge: single DES in ECB with the password's first eight Latin-1
 * bytes as the key, each byte's bits reversed (the RFB quirk). In plain Kotlin, as Android's providers may not offer DES.
 * Only for this challenge: never a general-purpose cipher.
 */
object VncAuth {
    fun response(password: String, challenge: ByteArray): ByteArray {
        val raw = password.toByteArray(Charsets.ISO_8859_1)
        val key = IntArray(8) { if (it < raw.size) reversed(raw[it].toInt() and 0xff) else 0 }
        val keys = subkeys(key)
        val out = ByteArray(challenge.size)
        var at = 0
        while (at + 8 <= challenge.size) {
            val block = block(keys, IntArray(8) { challenge[at + it].toInt() and 0xff })
            for (i in 0 until 8) out[at + i] = block[i].toByte()
            at += 8
        }
        return out
    }

    private fun reversed(byte: Int): Int {
        var out = 0
        for (i in 0 until 8) out = out or (((byte shr i) and 1) shl (7 - i))
        return out
    }

    private fun bits(bytes: IntArray, count: Int) = IntArray(count) { (bytes[it shr 3] shr (7 - (it and 7))) and 1 }
    private fun permute(bits: IntArray, table: IntArray) = IntArray(table.size) { bits[table[it] - 1] }
    private fun rotate(bits: IntArray, by: Int) = IntArray(bits.size) { bits[(it + by) % bits.size] }

    private fun subkeys(key: IntArray): List<IntArray> {
        val cd = permute(bits(key, 64), PC1)
        var c = cd.copyOfRange(0, 28)
        var d = cd.copyOfRange(28, 56)
        return SHIFTS.map { shift ->
            c = rotate(c, shift)
            d = rotate(d, shift)
            permute(c + d, PC2)
        }
    }

    private fun block(keys: List<IntArray>, input: IntArray): IntArray {
        val start = permute(bits(input, 64), IP)
        var left = start.copyOfRange(0, 32)
        var right = start.copyOfRange(32, 64)
        for (key in keys) {
            val mixed = permute(right, E)
            for (i in mixed.indices) mixed[i] = mixed[i] xor key[i]
            val out = IntArray(32)
            for (box in 0 until 8) {
                val s = box * 6
                val value = S[box][(mixed[s] shl 5) or (mixed[s + 5] shl 4) or (mixed[s + 1] shl 3) or (mixed[s + 2] shl 2) or (mixed[s + 3] shl 1) or mixed[s + 4]]
                for (bit in 0 until 4) out[box * 4 + bit] = (value shr (3 - bit)) and 1
            }
            val next = permute(out, P)
            for (i in next.indices) next[i] = next[i] xor left[i]
            left = right
            right = next
        }
        val result = permute(right + left, FP)
        return IntArray(8) { byte -> (0 until 8).fold(0) { acc, bit -> (acc shl 1) or result[byte * 8 + bit] } }
    }

    private val PC1 = intArrayOf(57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
        63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4)
    private val PC2 = intArrayOf(14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
        41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32)
    private val SHIFTS = intArrayOf(1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1)
    private val IP = intArrayOf(58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
        57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7)
    private val FP = intArrayOf(40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31, 38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
        36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27, 34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25)
    private val E = intArrayOf(32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17,
        16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1)
    private val P = intArrayOf(16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25)
    private val S = arrayOf(
        intArrayOf(14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7, 0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8,
            4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0, 15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13),
        intArrayOf(15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10, 3, 13, 4, 7, 15, 2, 8, 14, 12, 0, 1, 10, 6, 9, 11, 5,
            0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15, 13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9),
        intArrayOf(10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8, 13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1,
            13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7, 1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12),
        intArrayOf(7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15, 13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9,
            10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4, 3, 15, 0, 6, 10, 1, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14),
        intArrayOf(2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9, 14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6,
            4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14, 11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3),
        intArrayOf(12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11, 10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8,
            9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6, 4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13),
        intArrayOf(4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1, 13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6,
            1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2, 6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12),
        intArrayOf(13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7, 1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2,
            7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8, 2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11),
    )
}
