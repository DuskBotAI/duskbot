package bot.dusk.mobile.ui.settings

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ImageDecoder
import android.net.Uri
import android.util.Base64
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import bot.dusk.core.data.FeedbackLimits
import bot.dusk.core.data.SHRINK_QUALITIES
import bot.dusk.core.data.pictureKind
import bot.dusk.core.data.shrinkScale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlin.math.roundToInt

/** Why a picture can't be sent: not a PNG, JPEG or WebP; one that can't be read; or one still too big. */
internal enum class PictureProblem(val sentence: String) {
    Format("Use a PNG, JPEG or WebP picture."),
    Read("That picture couldn't be read. Try another one."),
    Size("That picture is too large. Try a smaller one."),
}

/** A picture ready to send: JPEG [bytes] as bare base64, and a small [preview] for the form. */
internal class ShrunkPicture(val base64: String, val preview: ImageBitmap, val bytes: Int)

internal sealed interface Shrink {
    data class Ready(val picture: ShrunkPicture) : Shrink
    data class Problem(val problem: PictureProblem) : Shrink
}

/**
 * A chosen picture drawn afresh as a JPEG at most 1600 across and 400 KB, so nothing it carried besides its pixels
 * (camera, place) is sent. A see-through picture is laid on white. Runs off the main thread.
 */
internal suspend fun shrinkPicture(context: Context, uri: Uri): Shrink = withContext(Dispatchers.IO) {
    val resolver = context.contentResolver
    val head = try {
        resolver.openInputStream(uri)?.use { input -> ByteArray(16).let { buf -> buf.copyOf(readUpTo(input, buf)) } } ?: return@withContext Shrink.Problem(PictureProblem.Read)
    } catch (e: IOException) {
        return@withContext Shrink.Problem(PictureProblem.Read)
    } catch (e: SecurityException) {
        return@withContext Shrink.Problem(PictureProblem.Read)
    }
    if (pictureKind(head) == null) return@withContext Shrink.Problem(PictureProblem.Format)
    val picture = try {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val scale = shrinkScale(info.size.width, info.size.height)
            if (scale < 1f) decoder.setTargetSize((info.size.width * scale).roundToInt().coerceAtLeast(1), (info.size.height * scale).roundToInt().coerceAtLeast(1))
        }
    } catch (e: IOException) {
        return@withContext Shrink.Problem(PictureProblem.Read)
    } catch (e: OutOfMemoryError) {
        return@withContext Shrink.Problem(PictureProblem.Size)
    }
    try {
        var width = picture.width
        var height = picture.height
        repeat(4) {
            val flat = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            try {
                val scaled = Bitmap.createScaledBitmap(picture, width, height, true)
                Canvas(flat).apply {
                    drawColor(android.graphics.Color.WHITE)
                    drawBitmap(scaled, 0f, 0f, null)
                }
                if (scaled !== picture) scaled.recycle()
                for (quality in SHRINK_QUALITIES) {
                    val out = ByteArrayOutputStream()
                    flat.compress(Bitmap.CompressFormat.JPEG, quality, out)
                    if (out.size() <= FeedbackLimits.IMAGE_BYTES) {
                        val bytes = out.toByteArray()
                        return@withContext Shrink.Ready(ShrunkPicture(Base64.encodeToString(bytes, Base64.NO_WRAP), preview(flat), bytes.size))
                    }
                }
            } finally {
                flat.recycle()
            }
            width = (width * 0.75f).roundToInt().coerceAtLeast(1)
            height = (height * 0.75f).roundToInt().coerceAtLeast(1)
        }
        Shrink.Problem(PictureProblem.Size)
    } finally {
        picture.recycle()
    }
}

/** A 168-across copy for the 56 tile, so three pictures never hold full bitmaps on screen. */
private fun preview(from: Bitmap): ImageBitmap {
    val scale = minOf(1f, PREVIEW_SIDE.toFloat() / maxOf(from.width, from.height))
    val w = (from.width * scale).roundToInt().coerceAtLeast(1)
    val h = (from.height * scale).roundToInt().coerceAtLeast(1)
    val small = if (w == from.width && h == from.height) from.copy(Bitmap.Config.ARGB_8888, false) else Bitmap.createScaledBitmap(from, w, h, true)
    return small.asImageBitmap()
}

/** Reads into [buf] until it is full or the stream ends; how many bytes came. */
private fun readUpTo(input: java.io.InputStream, buf: ByteArray): Int {
    var at = 0
    while (at < buf.size) {
        val n = input.read(buf, at, buf.size - at)
        if (n < 0) break
        at += n
    }
    return at
}

private const val PREVIEW_SIDE = 168
