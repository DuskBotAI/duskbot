package bot.dusk.core.screens

import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max

/** Desktop input in remote (page css) pixels, as the browser view's `input_mouse` takes it. */
sealed interface RemoteEvent {
    data class Mouse(val type: String, val x: Float, val y: Float, val button: String = "none", val clickCount: Int = 0) : RemoteEvent
    data class Wheel(val x: Float, val y: Float, val deltaX: Float, val deltaY: Float) : RemoteEvent
}

enum class PadFeedback { Light, Medium }

/** What one touch event asks of the viewer: input for the remote, and a haptic to play. */
data class PadOutput(val events: List<RemoteEvent> = emptyList(), val feedback: PadFeedback? = null) {
    companion object { val NONE = PadOutput() }
}

enum class PadMode { Direct, Trackpad }

/** Touch thresholds, in screen px: build with [PadTuning.forDensity]. Times in ms. */
data class PadTuning(
    val tapSlop: Float,
    val scrollSlop: Float,
    val wheelStep: Float,
    val followMargin: Float,
    val holdMs: Long = 420,
    val doubleTapMs: Long = 320,
    val twoTapMs: Long = 300,
    val pinchRatio: Float = 0.08f,
    val doubleClickMs: Long = 400,
    val doubleClickSlop: Float = 16f,
    val wheelPx: Float = 80f,
) {
    companion object {
        fun forDensity(density: Float) = PadTuning(tapSlop = 10f * density, scrollSlop = 10f * density, wheelStep = 18f * density, followMargin = 36f * density)
    }
}

/**
 * The phone's hand on a remote screen. Direct: a tap clicks where touched, one finger drags from where it went down,
 * a still hold or a two-finger tap right-clicks, two fingers scroll (or pan once zoomed) and pinch zooms. Trackpad: a
 * drawn cursor moves exactly with the finger, taps click at the cursor, a hold presses and drags. Pure: feed it touches
 * with their times (one clock), call [hold] at [holdDueAt], send what comes back.
 */
class ScreenPad(private val tuning: PadTuning) {
    var mode: PadMode = PadMode.Direct
        private set
    var view: ScreenView = ScreenView.FIT
        private set
    /** The trackpad cursor in remote px; null until there is a remote size. */
    var cursor: Point? = null
        private set
    var remote: Extent = Extent(0f, 0f)
        private set
    var frame: Extent = Extent(0f, 0f)
        private set
    val fit: Fit get() = ScreenGeometry.fit(remote, frame)

    private class Touch(var x: Float, var y: Float, val startX: Float, val startY: Float)
    private enum class Phase { Idle, One, Move, Hold, Two, Scroll, Pinch, Done }

    private val touches = LinkedHashMap<Int, Touch>()
    private var phase = Phase.Idle
    private var startAt = 0L
    private var twoAt = 0L
    private var twoMoved = false
    private var center = Point(0f, 0f)
    private var startCenter = Point(0f, 0f)
    private var spread = 1f
    private var startSpread = 1f
    private var holdId: Int? = null
    private var lastTap: Pair<Long, Int>? = null
    private var lastClick: Triple<Long, Point, Int>? = null
    private var buttonDown = false
    private var dragAt: Point? = null
    private var wheelRest = Point(0f, 0f)

    fun setRemote(size: Extent) {
        if (size == remote || size.empty) return
        remote = size
        cursor = cursor?.let { Point(it.x.coerceIn(0f, size.width - 1f), it.y.coerceIn(0f, size.height - 1f)) } ?: Point(size.width / 2f, size.height / 2f)
        view = ScreenGeometry.clampView(view, fit, frame)
    }

    fun setFrame(size: Extent) {
        if (size == frame || size.empty) return
        val from = frame
        frame = size
        view = ScreenGeometry.resize(view, from, size, fit)
    }

    /** Switching modes lets go of anything held, so no button stays down on the remote. */
    fun setMode(next: PadMode): PadOutput {
        if (next == mode) return PadOutput.NONE
        val out = cancel()
        mode = next
        return out
    }

    fun recenter() {
        view = ScreenView.FIT
        if (!remote.empty) cursor = Point(remote.width / 2f, remote.height / 2f)
    }

    /** A still finger is due to become a hold at this time; null when none is waiting. */
    fun holdDueAt(): Long? = if (phase == Phase.One) startAt + tuning.holdMs else null

    fun down(id: Int, x: Float, y: Float, at: Long): PadOutput {
        touches[id] = Touch(x, y, x, y)
        when (touches.size) {
            1 -> { phase = Phase.One; startAt = at }
            2 -> if (phase == Phase.One || phase == Phase.Move) {
                // a second finger ends a direct drag: the button lets go where the first finger is
                val out = if (mode == PadMode.Direct && phase == Phase.Move) endDrag() else emptyList()
                phase = Phase.Two
                twoAt = at
                twoMoved = false
                lastTap = null
                val (a, b) = touches.values.toList()
                center = mid(a, b)
                startCenter = center
                spread = max(1f, dist(a, b)); startSpread = spread
                return PadOutput(out)
            } else if (phase != Phase.Hold) phase = Phase.Done
            else -> if (phase != Phase.Hold) {
                val out = if (mode == PadMode.Direct && phase == Phase.Move) endDrag() else emptyList()
                phase = Phase.Done
                return PadOutput(out)
            }
        }
        return PadOutput.NONE
    }

    fun move(id: Int, x: Float, y: Float, at: Long): PadOutput {
        val t = touches[id] ?: return PadOutput.NONE
        val px = t.x
        val py = t.y
        t.x = x; t.y = y
        return when (phase) {
            Phase.One -> {
                if (hypot(x - t.startX, y - t.startY) <= tuning.tapSlop) return PadOutput.NONE
                phase = Phase.Move
                lastTap = null
                if (mode == PadMode.Direct) startDrag(t) else moveCursor(x - t.startX, y - t.startY)
            }
            Phase.Move, Phase.Hold -> {
                if (phase == Phase.Hold && id != holdId) return PadOutput.NONE
                if (x == px && y == py) return PadOutput.NONE
                if (mode == PadMode.Direct) {
                    if (phase == Phase.Hold) return PadOutput.NONE
                    val pt = ScreenGeometry.toRemote(x, y, fit, view, remote) ?: return PadOutput.NONE
                    dragAt = pt
                    PadOutput(listOf(RemoteEvent.Mouse("mouseMoved", pt.x, pt.y, "left")))
                } else moveCursor(x - px, y - py)
            }
            Phase.Two, Phase.Scroll, Phase.Pinch -> twoFingers()
            else -> PadOutput.NONE
        }
    }

    fun up(id: Int, at: Long): PadOutput {
        val t = touches.remove(id) ?: return PadOutput.NONE
        val left = touches.size
        var out = PadOutput.NONE
        when (phase) {
            Phase.One -> out = if (mode == PadMode.Direct) {
                val pt = ScreenGeometry.toRemote(t.x, t.y, fit, view, remote, clamp = false)
                if (pt == null) PadOutput.NONE else PadOutput(click(pt, "left", directCount(pt, at)), PadFeedback.Light)
            } else {
                val count = lastTap?.let { (when_, n) -> if (n == 1 && at - when_ <= tuning.doubleTapMs) 2 else 1 } ?: 1
                lastTap = at to count
                val c = cursor
                if (c == null) PadOutput.NONE else PadOutput(click(c, "left", count), PadFeedback.Light)
            }
            Phase.Move -> if (mode == PadMode.Direct) out = PadOutput(endDrag())
            Phase.Hold -> if (id == holdId || left == 0) {
                if (mode == PadMode.Trackpad) cursor?.let { c ->
                    buttonDown = false
                    out = PadOutput(listOf(RemoteEvent.Mouse("mouseReleased", c.x, c.y, "left", 1)))
                }
                phase = if (left > 0) Phase.Done else Phase.Idle
            }
            Phase.Two -> if (left == 0 && !twoMoved && at - twoAt <= tuning.twoTapMs) {
                val pt = if (mode == PadMode.Trackpad) cursor else ScreenGeometry.toRemote(center.x, center.y, fit, view, remote, clamp = false)
                if (pt != null) out = PadOutput(click(pt, "right", 1), PadFeedback.Light)
            } else if (left == 1) twoMoved = twoMoved || at - twoAt > tuning.twoTapMs
            Phase.Scroll, Phase.Pinch -> phase = Phase.Done
            else -> {}
        }
        if (left == 0) phase = Phase.Idle
        return out
    }

    /** Call at [holdDueAt]: direct mode right-clicks where the finger rests; trackpad mode presses for a drag. */
    fun hold(at: Long): PadOutput {
        if (phase != Phase.One || at < startAt + tuning.holdMs) return PadOutput.NONE
        phase = Phase.Hold
        holdId = touches.keys.firstOrNull()
        lastTap = null
        if (mode == PadMode.Direct) {
            val t = touches.values.firstOrNull() ?: return PadOutput.NONE
            val pt = ScreenGeometry.toRemote(t.startX, t.startY, fit, view, remote, clamp = false) ?: return PadOutput.NONE
            return PadOutput(click(pt, "right", 1), PadFeedback.Medium)
        }
        val c = cursor ?: return PadOutput.NONE
        buttonDown = true
        return PadOutput(listOf(RemoteEvent.Mouse("mouseMoved", c.x, c.y), RemoteEvent.Mouse("mousePressed", c.x, c.y, "left", 1)), PadFeedback.Medium)
    }

    /** The system took the touches: a held button lets go. */
    fun cancel(): PadOutput {
        val out = mutableListOf<RemoteEvent>()
        if (buttonDown) {
            val at = if (mode == PadMode.Trackpad) cursor else dragAt
            if (at != null) out += RemoteEvent.Mouse("mouseReleased", at.x, at.y, "left", 1)
        }
        buttonDown = false
        dragAt = null
        touches.clear()
        phase = Phase.Idle
        lastTap = null
        return PadOutput(out)
    }

    private fun click(pt: Point, button: String, count: Int) = listOf(
        RemoteEvent.Mouse("mouseMoved", pt.x, pt.y),
        RemoteEvent.Mouse("mousePressed", pt.x, pt.y, button, count),
        RemoteEvent.Mouse("mouseReleased", pt.x, pt.y, button, count),
    )

    private fun directCount(pt: Point, at: Long): Int {
        val last = lastClick
        val count = if (last != null && at - last.first <= tuning.doubleClickMs && hypot(pt.x - last.second.x, pt.y - last.second.y) <= tuning.doubleClickSlop) minOf(3, last.third + 1) else 1
        lastClick = Triple(at, pt, count)
        return count
    }

    private fun startDrag(t: Touch): PadOutput {
        val start = ScreenGeometry.toRemote(t.startX, t.startY, fit, view, remote, clamp = false)
        if (start == null) { phase = Phase.Done; return PadOutput.NONE }
        val now = ScreenGeometry.toRemote(t.x, t.y, fit, view, remote) ?: start
        buttonDown = true
        dragAt = now
        lastClick = null
        return PadOutput(listOf(
            RemoteEvent.Mouse("mouseMoved", start.x, start.y),
            RemoteEvent.Mouse("mousePressed", start.x, start.y, "left", 1),
            RemoteEvent.Mouse("mouseMoved", now.x, now.y, "left"),
        ))
    }

    private fun endDrag(): List<RemoteEvent> {
        val at = dragAt
        val wasDown = buttonDown
        buttonDown = false
        dragAt = null
        return if (wasDown && at != null) listOf(RemoteEvent.Mouse("mouseReleased", at.x, at.y, "left", 1)) else emptyList()
    }

    private fun moveCursor(dx: Float, dy: Float): PadOutput {
        val c = cursor ?: return PadOutput.NONE
        val next = ScreenGeometry.moveCursor(c, dx, dy, fit, view, remote)
        cursor = next
        view = ScreenGeometry.follow(view, next, fit, frame, tuning.followMargin)
        return PadOutput(listOf(RemoteEvent.Mouse("mouseMoved", next.x, next.y, if (buttonDown) "left" else "none")))
    }

    private fun twoFingers(): PadOutput {
        if (touches.size != 2) return PadOutput.NONE
        val (a, b) = touches.values.toList()
        val now = mid(a, b)
        val nowSpread = max(1f, dist(a, b))
        val previous = center
        val previousSpread = spread
        center = now
        spread = nowSpread
        when (phase) {
            Phase.Two -> {
                if (abs(nowSpread / startSpread - 1f) > tuning.pinchRatio) {
                    phase = Phase.Pinch
                    twoMoved = true
                    view = ScreenGeometry.zoom(view, nowSpread / startSpread, now.x, now.y, now.x - startCenter.x, now.y - startCenter.y, fit, frame)
                    return PadOutput.NONE
                }
                if (hypot(now.x - startCenter.x, now.y - startCenter.y) <= tuning.scrollSlop) return PadOutput.NONE
                phase = Phase.Scroll
                twoMoved = true
                return scroll(now.x - startCenter.x, now.y - startCenter.y, now)
            }
            Phase.Scroll -> return scroll(now.x - previous.x, now.y - previous.y, now)
            else -> {
                view = ScreenGeometry.zoom(view, nowSpread / previousSpread, now.x, now.y, now.x - previous.x, now.y - previous.y, fit, frame)
                return PadOutput.NONE
            }
        }
    }

    /** Zoomed in, two fingers pan; otherwise they turn the wheel, natural direction, at the cursor or under the fingers. */
    private fun scroll(dx: Float, dy: Float, at: Point): PadOutput {
        if (view.scale > 1.01f) {
            view = ScreenGeometry.pan(view, dx, dy, fit, frame)
            return PadOutput.NONE
        }
        val pt = (if (mode == PadMode.Trackpad) cursor else ScreenGeometry.toRemote(at.x, at.y, fit, view, remote)) ?: return PadOutput.NONE
        val v = wheelSteps(wheelRest.y, dy, tuning.wheelStep)
        val h = wheelSteps(wheelRest.x, dx, tuning.wheelStep)
        wheelRest = Point(h.second, v.second)
        if (v.first == 0 && h.first == 0) return PadOutput.NONE
        return PadOutput(listOf(RemoteEvent.Wheel(pt.x, pt.y, h.first * tuning.wheelPx, v.first * tuning.wheelPx)))
    }

    companion object {
        /** Wheel notches from finger travel, natural scrolling: fingers moving up turn the wheel down. The remainder carries. */
        fun wheelSteps(rest: Float, fingerDelta: Float, step: Float): Pair<Int, Float> {
            val total = rest - fingerDelta
            val steps = (total / step).toInt()
            return steps to (total - steps * step)
        }

        private fun mid(a: Touch, b: Touch) = Point((a.x + b.x) / 2f, (a.y + b.y) / 2f)
        private fun dist(a: Touch, b: Touch) = hypot(a.x - b.x, a.y - b.y)
    }
}
