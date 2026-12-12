package bot.dusk.core.voice

import org.junit.Assert.assertEquals
import org.junit.Test

class WavTest {
    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it) }

    /** Made by running src/lib/voice-call/capture.ts wavBytes under node 26 on the same Float32Array. */
    @Test fun floatSamplesMatchTheWebCallByteForByte() {
        val samples = floatArrayOf(0f, 1f, -1f, 0.5f, -0.5f, 0.3f, -0.3f, 2f, -2f, Float.NaN, 1e-5f, -1e-5f, 0.999f, -0.999f)
        assertEquals(
            "524946464000000057415645666d74201000000001000100803e0000007d000002001000646174611c000000" +
                "0000ff7f0080ff3f00c066269ad9ff7f0080000000000000de7f2180",
            hex(Wav.encode(samples)),
        )
        assertEquals(
            "524946462800000057415645666d74201000000001000100c05d000080bb0000020010006461746104000000ff1f00a0",
            hex(Wav.encode(floatArrayOf(0.25f, -0.75f), 24_000)),
        )
    }

    @Test fun shortSamplesGoInAsTheyAre() {
        val wav = Wav.encode(shortArrayOf(0, Short.MAX_VALUE, Short.MIN_VALUE, 0x1234))
        assertEquals(44 + 8, wav.size)
        assertEquals("0000ff7f00803412", hex(wav.copyOfRange(44, wav.size)))
        assertEquals(hex(Wav.encode(floatArrayOf())).substring(0, 8), hex(wav).substring(0, 8))
    }

    @Test fun emptyIsAHeaderOnly() {
        assertEquals("524946462400000057415645666d74201000000001000100803e0000007d0000020010006461746100000000", hex(Wav.encode(floatArrayOf())))
    }
}
