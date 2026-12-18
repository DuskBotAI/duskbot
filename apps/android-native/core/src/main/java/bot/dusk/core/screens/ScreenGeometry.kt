package bot.dusk.core.screens

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** A width and height, in whatever unit the caller works in (frame px on the phone, css px on the remote page). */
data class Extent(val width: Float, val height: Float) {
    val empty: Boolean get() = width <= 0f || height <= 0f
}

data class Point(val x: Float, val y: Float)

/**
 * Where the remote picture sits in the unzoomed frame: aspect-fit, centred, so the bars of the letterbox are [left] and
 * [top]. [scale] is frame px per remote px, the same on both axes.
 */
data class Fit(val left: Float, val top: Float, val scale: Float, val width: Float, val height: Float)

/** The zoom over the frame: a frame point q is drawn at `(x, y) + q * scale`. */
data class ScreenView(val scale: Float = 1f, val x: Float = 0f, val y: Float = 0f) {
    companion object { val FIT = ScreenView() }
}

const val MAX_ZOOM = 4f

/**
 * One geometry for drawing and for touch: the picture, the cursor and every touch go through the same [fit] and
 * [ScreenView], so a tap lands on the remote pixel drawn under the finger, letterbox and zoom included.
 */
object ScreenGeometry {
    fun fit(remote: Extent, frame: Extent): Fit {
        if (remote.empty || frame.empty) return Fit(0f, 0f, 1f, 0f, 0f)
        val k = min(frame.width / remote.width, frame.height / remote.height)
        val w = remote.width * k
        val h = remote.height * k
        return Fit((frame.width - w) / 2f, (frame.height - h) / 2f, k, w, h)
    }

    /** A screen (zoomed frame) point as a remote pixel; null when it falls outside the picture and [clamp] is off. */
    fun toRemote(x: Float, y: Float, fit: Fit, view: ScreenView, remote: Extent, clamp: Boolean = true): Point? {
        if (fit.scale <= 0f || remote.empty) return null
        val rx = ((x - view.x) / view.scale - fit.left) / fit.scale
        val ry = ((y - view.y) / view.scale - fit.top) / fit.scale
        if (!clamp && (rx < 0f || ry < 0f || rx > remote.width || ry > remote.height)) return null
        return Point(rx.coerceIn(0f, max(0f, remote.width - 1f)), ry.coerceIn(0f, max(0f, remote.height - 1f)))
    }

    /** Where a remote pixel is drawn on the screen: the inverse of [toRemote]. */
    fun toScreen(rx: Float, ry: Float, fit: Fit, view: ScreenView): Point =
        Point(view.x + (fit.left + rx * fit.scale) * view.scale, view.y + (fit.top + ry * fit.scale) * view.scale)

    /**
     * Keeps the zoom in 1..[MAX_ZOOM] and the picture over the frame: an axis the zoomed picture overfills never shows
     * past the picture's edge; an axis it does not fill stays centred.
     */
    fun clampView(view: ScreenView, fit: Fit, frame: Extent): ScreenView {
        val s = view.scale.coerceIn(1f, MAX_ZOOM)
        fun axis(offset: Float, start: Float, size: Float, extent: Float): Float {
            val shown = size * s
            return if (shown <= extent) (extent - shown) / 2f - start * s
            else offset.coerceIn(extent - (start + size) * s, -start * s)
        }
        return ScreenView(s, axis(view.x, fit.left, fit.width, frame.width), axis(view.y, fit.top, fit.height, frame.height))
    }

    /** A pinch step: what was under the fingers' midpoint (before it moved by dx, dy) stays under it. */
    fun zoom(view: ScreenView, factor: Float, cx: Float, cy: Float, dx: Float, dy: Float, fit: Fit, frame: Extent): ScreenView {
        val s = (view.scale * factor).coerceIn(1f, MAX_ZOOM)
        val ratio = s / view.scale
        val fromX = cx - dx
        val fromY = cy - dy
        return clampView(ScreenView(s, cx - (fromX - view.x) * ratio, cy - (fromY - view.y) * ratio), fit, frame)
    }

    fun pan(view: ScreenView, dx: Float, dy: Float, fit: Fit, frame: Extent): ScreenView =
        clampView(view.copy(x = view.x + dx, y = view.y + dy), fit, frame)

    /** Zoomed in, the view slides so the remote cursor stays [margin] inside the frame. */
    fun follow(view: ScreenView, cursor: Point, fit: Fit, frame: Extent, margin: Float): ScreenView {
        if (view.scale <= 1f) return view
        val q = Point(fit.left + cursor.x * fit.scale, fit.top + cursor.y * fit.scale)
        val onX = view.x + q.x * view.scale
        val onY = view.y + q.y * view.scale
        val x = when { onX < margin -> margin - q.x * view.scale; onX > frame.width - margin -> frame.width - margin - q.x * view.scale; else -> view.x }
        val y = when { onY < margin -> margin - q.y * view.scale; onY > frame.height - margin -> frame.height - margin - q.y * view.scale; else -> view.y }
        return if (x == view.x && y == view.y) view else clampView(view.copy(x = x, y = y), fit, frame)
    }

    /** The same view in a frame that changed size (the phone turned): the same share of the frame stays in view. */
    fun resize(view: ScreenView, from: Extent, to: Extent, fit: Fit): ScreenView =
        if (from.empty) clampView(view, fit, to)
        else clampView(view.copy(x = view.x * (to.width / from.width), y = view.y * (to.height / from.height)), fit, to)

    /** Trackpad travel: the cursor moves exactly as far as the finger did on the glass, no acceleration. */
    fun moveCursor(cursor: Point, dx: Float, dy: Float, fit: Fit, view: ScreenView, remote: Extent): Point {
        val k = fit.scale * view.scale
        if (k <= 0f) return cursor
        return Point(
            (cursor.x + dx / k).coerceIn(0f, max(0f, remote.width - 1f)),
            (cursor.y + dy / k).coerceIn(0f, max(0f, remote.height - 1f)),
        )
    }

    /** Frame metadata can describe the window, not the page: headless Chrome reports 1280x720 for a 1280x577 page. */
    fun browserFrameSize(imageWidth: Int, imageHeight: Int, width: Int, height: Int): Extent {
        if (imageWidth <= 0) return Extent(width.toFloat(), height.toFloat())
        val depicted = imageHeight.toFloat() * width / imageWidth
        return if (abs(depicted - height) <= max(1f, width.toFloat() / imageWidth)) Extent(width.toFloat(), height.toFloat())
        else Extent(width.toFloat(), depicted.roundToInt().toFloat())
    }

    /** Width and height from a JPEG's start-of-frame segment. */
    fun jpegSize(bytes: ByteArray): Pair<Int, Int>? {
        var at = 2
        while (at + 9 < bytes.size) {
            if (bytes[at].toInt() and 0xff != 0xff) return null
            val marker = bytes[at + 1].toInt() and 0xff
            fun u16(i: Int) = ((bytes[i].toInt() and 0xff) shl 8) or (bytes[i + 1].toInt() and 0xff)
            if (marker in 0xc0..0xc2) return u16(at + 7) to u16(at + 5)
            at += 2 + u16(at + 2)
        }
        return null
    }
}
