package bot.dusk.core.voice

import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Mono PCM16 little-endian WAV, byte for byte what the web call sends (src/lib/voice-call/capture.ts wavBytes). */
object Wav {
    const val CAPTURE_RATE = 16_000
    private const val HEADER = 44

    /** Each sample is clamped to [-1, 1], scaled by 0x8000 below zero and 0x7fff above, then truncated toward zero. */
    fun encode(samples: FloatArray, rate: Int = CAPTURE_RATE): ByteArray {
        val out = header(samples.size, rate)
        for (sample in samples) out.putShort(pcm(sample))
        return out.array()
    }

    fun encode(samples: ShortArray, rate: Int = CAPTURE_RATE): ByteArray {
        val out = header(samples.size, rate)
        for (sample in samples) out.putShort(sample)
        return out.array()
    }

    private fun pcm(sample: Float): Short {
        val s = maxOf(-1.0, minOf(1.0, sample.toDouble()))
        if (s.isNaN()) return 0
        return (if (s < 0) s * 0x8000 else s * 0x7fff).toInt().toShort()
    }

    private fun header(count: Int, rate: Int): ByteBuffer {
        val data = count * 2
        return ByteBuffer.allocate(HEADER + data).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII))
            putInt(36 + data)
            put("WAVEfmt ".toByteArray(Charsets.US_ASCII))
            putInt(16)
            putShort(1)
            putShort(1)
            putInt(rate)
            putInt(rate * 2)
            putShort(2)
            putShort(16)
            put("data".toByteArray(Charsets.US_ASCII))
            putInt(data)
        }
    }
}
