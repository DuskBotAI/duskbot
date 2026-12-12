package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

/**
 * The twenty pixel bodies (shared/pixel-bodies.ts) rastered to their still frame (src/pixel/core.ts stillFrame, calm,
 * every part at rest). Moving parts are drawn at rest; the face moves.
 */
object MascotBodies {
    class Eyes(val w: Double, val h: Double, val gap: Double, val y: Double)
    class Part(val shape: Char, val a: DoubleArray, val cut: Boolean = false, val mir: Boolean = false)
    class Def(val n: Int = 16, val float: Boolean = false, val eyes: Eyes, val parts: List<Part>)

    private fun p(shape: Char, vararg a: Double, cut: Boolean = false, mir: Boolean = false) = Part(shape, a, cut, mir)

    val defs: Map<String, Def> = mapOf(
        "kit" to Def(eyes = Eyes(2.0, 3.0, 4.0, 9.0), parts = listOf(p('s', 8.0, 10.8, 6.8, 5.3, 3.0), p('p', 1.8, 8.0, 2.6, 1.4, 6.8, 6.0, mir = true))),
        "pip" to Def(eyes = Eyes(2.0, 4.0, 4.0, 7.0), parts = listOf(p('e', 8.0, 10.0, 6.6, 6.0))),
        "hop" to Def(n = 20, eyes = Eyes(2.0, 4.0, 4.0, 12.4), parts = listOf(p('e', 10.0, 14.6, 7.6, 5.4), p('l', 7.2, 10.0, 6.4, 2.0, 3.0, mir = true))),
        "bruin" to Def(eyes = Eyes(2.0, 3.0, 4.0, 8.6), parts = listOf(p('c', 8.0, 10.0, 6.3), p('c', 3.0, 4.8, 2.4, mir = true))),
        "boo" to Def(float = true, eyes = Eyes(2.0, 4.0, 3.0, 5.4), parts = listOf(
            p('c', 8.0, 7.5, 6.0), p('r', 2.0, 7.5, 14.0, 15.0, 0.0),
            p('c', 4.7, 15.6, 1.6, cut = true), p('c', 8.0, 15.6, 1.6, cut = true), p('c', 11.3, 15.6, 1.6, cut = true),
        )),
        "mochi" to Def(eyes = Eyes(2.0, 3.0, 6.0, 10.0), parts = listOf(p('s', 8.0, 12.2, 7.6, 4.3, 2.4))),
        "loaf" to Def(eyes = Eyes(2.0, 3.0, 5.0, 9.0), parts = listOf(p('r', 1.5, 6.0, 14.5, 16.0, 4.5))),
        "cheep" to Def(eyes = Eyes(2.0, 3.0, 3.0, 8.0), parts = listOf(p('c', 8.0, 10.0, 6.0), p('l', 8.0, 4.6, 6.0, 1.2, 1.2), p('l', 8.0, 4.6, 10.4, 1.6, 1.2))),
        "ribbit" to Def(eyes = Eyes(2.0, 3.0, 5.0, 6.6), parts = listOf(p('s', 8.0, 12.0, 7.6, 4.0, 2.4), p('c', 4.4, 7.6, 3.4, mir = true))),
        "goo" to Def(eyes = Eyes(2.0, 3.0, 3.0, 8.8), parts = listOf(p('e', 8.0, 13.0, 7.6, 3.2), p('e', 8.0, 10.0, 5.0, 5.6))),
        "puff" to Def(float = true, eyes = Eyes(2.0, 3.0, 3.0, 9.0), parts = listOf(
            p('c', 4.8, 11.2, 3.5), p('c', 8.6, 8.6, 4.6), p('c', 12.0, 11.6, 3.2), p('r', 1.4, 11.0, 14.9, 15.0, 2.4),
        )),
        "sprout" to Def(eyes = Eyes(2.0, 3.0, 3.0, 9.4), parts = listOf(p('e', 8.0, 11.0, 6.6, 5.0), p('l', 8.0, 6.4, 8.0, 3.8, 1.2), p('e', 10.6, 3.2, 2.5, 1.4))),
        "drip" to Def(eyes = Eyes(2.0, 3.0, 2.0, 9.6), parts = listOf(p('c', 8.0, 11.2, 4.9), p('p', 8.0, 1.4, 3.6, 9.4, 12.4, 9.4))),
        "hearty" to Def(eyes = Eyes(1.0, 3.0, 3.0, 6.4), parts = listOf(p('c', 5.2, 7.0, 3.8), p('c', 10.8, 7.0, 3.8), p('p', 1.5, 8.2, 14.5, 8.2, 8.0, 15.6))),
        "starry" to Def(n = 20, eyes = Eyes(1.0, 3.0, 2.0, 9.2), parts = listOf(
            p('p', 10.0, 1.0, 12.6, 7.3, 19.4, 7.6, 14.1, 12.0, 15.9, 19.0, 10.0, 15.2, 4.1, 19.0, 5.9, 12.0, 0.6, 7.6, 7.4, 7.3), p('c', 10.0, 11.0, 4.6),
        )),
        "hoot" to Def(eyes = Eyes(2.0, 4.0, 3.0, 6.4), parts = listOf(p('s', 8.0, 9.6, 6.2, 6.4, 2.6), p('p', 2.4, 5.0, 3.2, 1.0, 6.2, 3.8, mir = true))),
        "boxo" to Def(eyes = Eyes(2.0, 3.0, 4.0, 7.6), parts = listOf(p('r', 2.0, 4.4, 14.0, 16.0, 1.2), p('l', 8.0, 4.5, 8.0, 2.4, 1.0), p('c', 8.0, 2.0, 2.0))),
        "egg" to Def(eyes = Eyes(2.0, 3.0, 2.0, 8.4), parts = listOf(p('e', 8.0, 9.6, 5.2, 6.4))),
        "wisp" to Def(float = true, eyes = Eyes(1.0, 3.0, 2.0, 9.4), parts = listOf(p('c', 8.0, 11.0, 4.8), p('p', 8.6, 1.0, 3.4, 9.4, 12.6, 9.4))),
        "tofu" to Def(eyes = Eyes(2.0, 3.0, 4.0, 9.0), parts = listOf(p('r', 2.0, 4.0, 14.0, 16.0, 2.2))),
    )

    private val migration = mapOf(
        "circle" to "pip", "squircle" to "loaf", "pill" to "mochi", "hex" to "boxo", "star" to "starry", "heart" to "hearty", "drop" to "drip",
        "moon" to "wisp", "cloud" to "puff", "pixel" to "tofu", "cursor" to "kit", "blob" to "pip", "capsule" to "mochi", "shield" to "boxo",
        "pumpkin" to "pip", "ghost" to "boo", "cat" to "kit", "skull" to "egg", "monster" to "ribbit",
    )

    fun resolve(id: String?): String = when {
        id == null -> "kit"
        id in defs -> id
        else -> migration[id] ?: "kit"
    }

    private fun mirrored(part: Part, n: Double): DoubleArray {
        val a = part.a.copyOf()
        when (part.shape) {
            'r' -> { val x0 = a[0]; a[0] = n - a[2]; a[2] = n - x0 }
            'l' -> { a[0] = n - a[0]; a[2] = n - a[2] }
            'p' -> for (i in a.indices step 2) a[i] = n - a[i]
            else -> a[0] = n - a[0]
        }
        return a
    }

    private fun test(shape: Char, a: DoubleArray, x: Double, y: Double): Boolean = when (shape) {
        'c' -> (x - a[0]).pow(2) + (y - a[1]).pow(2) < a[2] * a[2]
        'e' -> ((x - a[0]) / a[2]).pow(2) + ((y - a[1]) / a[3]).pow(2) < 1
        's' -> { val p = a.getOrElse(4) { 4.0 }; abs((x - a[0]) / a[2]).pow(p) + abs((y - a[1]) / a[3]).pow(p) < 1 }
        'r' -> {
            val r = a.getOrElse(4) { 0.0 }
            if (x < a[0] || x > a[2] || y < a[1] || y > a[3]) false
            else { val dx = max(max(a[0] + r - x, 0.0), x - a[2] + r); val dy = max(max(a[1] + r - y, 0.0), y - a[3] + r); dx * dx + dy * dy <= r * r }
        }
        'l' -> {
            val dx = a[2] - a[0]; val dy = a[3] - a[1]; val len = (dx * dx + dy * dy).takeIf { it != 0.0 } ?: 1.0
            val t = (((x - a[0]) * dx + (y - a[1]) * dy) / len).coerceIn(0.0, 1.0)
            val ex = x - a[0] - t * dx; val ey = y - a[1] - t * dy; val h = max(a.getOrElse(4) { 1.0 } / 2, 0.55)
            ex * ex + ey * ey < h * h
        }
        'p' -> {
            var inside = false
            var i = 0; var j = a.size - 2
            while (i < a.size) {
                val xi = a[i]; val yi = a[i + 1]; val xj = a[j]; val yj = a[j + 1]
                if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
                j = i; i += 2
            }
            inside
        }
        else -> false
    }

    /** A body's still frame: filled cells, eye boxes, and the fit that gives every body the same optical weight. */
    class Sprite(val w: Int, val h: Int, val body: BooleanArray, val leftEye: IntArray, val rightEye: IntArray, val g: Int, val scale: Float, val ox: Float, val oy: Float) {
        fun solid(x: Int, y: Int) = x in 0 until w && y in 0 until h && body[y * w + x]
    }

    private val cache = HashMap<String, Sprite>()

    @Synchronized
    fun sprite(id: String?): Sprite = cache.getOrPut(resolve(id)) { build(defs.getValue(resolve(id))) }

    private fun build(def: Def): Sprite {
        val n = def.n
        val nd = n.toDouble()
        val px = ceil(n * 0.35).toInt()
        val pt = ceil(n * 0.62).toInt()
        val w = n + px * 2
        val h = n + pt
        val ax = px + n / 2.0
        val ay = (pt + n).toDouble()
        val parts = def.parts.flatMap { part ->
            if (part.mir) listOf(Triple(part.shape, part.a, part.cut), Triple(part.shape, mirrored(part, nd), part.cut))
            else listOf(Triple(part.shape, part.a, part.cut))
        }
        val hov = if (def.float) (-nd * 0.1).roundToInt() else 0
        val m = BooleanArray(w * h)
        for (gy in 0 until h) for (gx in 0 until w) {
            val x = nd / 2 + (gx + 0.5 - ax)
            val y = nd + (gy - hov + 0.5 - ay)
            var v = false
            for ((shape, args, cut) in parts) if (test(shape, args, x, y)) v = !cut
            m[gy * w + gx] = v
        }
        val e = def.eyes
        val ew = max(1, e.w.roundToInt())
        val eh = max(1, e.h.roundToInt())
        val eyeY = (ay + (e.y + e.h / 2 - nd) + hov - eh / 2.0).roundToInt()
        val lx = ax + (nd / 2 - e.gap / 2 - e.w / 2 - nd / 2)
        val rx = ax + (nd / 2 + e.gap / 2 + e.w / 2 - nd / 2)
        var gap = max(1, (abs(rx - lx) - ew).roundToInt())
        var x0 = ((lx + rx) / 2 - (2 * ew + gap) / 2.0).roundToInt()
        val row = (eyeY + eh / 2).coerceIn(0, h - 1)
        var a = ax.roundToInt() - 1
        var z = a
        if (m[row * w + a]) {
            while (a > 0 && m[row * w + a - 1]) a--
            while (z < w - 1 && m[row * w + z + 1]) z++
            val bw = z - a + 1
            if ((bw - 2 * ew - gap) % 2 != 0) gap += if (gap > 1) -1 else 1
            x0 = a + (bw - 2 * ew - gap) / 2
        }
        val left = intArrayOf(x0, eyeY, ew, eh)
        val right = intArrayOf(x0 + ew + gap, eyeY, ew, eh)

        var area = 0; var sy = 0.0; var bx0 = Int.MAX_VALUE; var by0 = Int.MAX_VALUE; var bx1 = Int.MIN_VALUE; var by1 = Int.MIN_VALUE
        for (y in 0 until h) for (x in 0 until w) if (m[y * w + x]) {
            area++; sy += y + 0.5
            bx0 = min(bx0, x); bx1 = max(bx1, x); by0 = min(by0, y); by1 = max(by1, y)
        }
        if (area == 0) return Sprite(w, h, m, left, right, n, 1f, 0f, 0f)
        val bwN = (bx1 - bx0 + 1) / nd
        val bhN = (by1 - by0 + 1) / nd
        val weight = 0.7 * kotlin.math.sqrt(area / (nd * nd)) + 0.3 * kotlin.math.sqrt(bwN * bhN)
        val scale = min(0.716 / weight, 0.96 / max(bwN, bhN))
        val cx = ((bx0 + bx1 + 1) / 2.0 - px) / nd
        val cy = (((by0 + by1 + 1) / 2.0 + sy / area) / 2 - pt) / nd
        return Sprite(w, h, m, left, right, n, scale.toFloat(), ((0.5 - cx) * scale).toFloat(), ((0.5 - cy) * scale).toFloat())
    }
}

/** What the working mascot is doing (working-mood.ts, trimmed to the moods the phone line uses). */
enum class MascotMood { Thinking, Searching, Reading, Writing, Running, Replying, Waiting }

@Stable
private class FaceState {
    var lookX by mutableIntStateOf(0)
    var lookY by mutableIntStateOf(0)
    var blink by mutableStateOf(false)
    var breath by mutableFloatStateOf(0f)
    var hop by mutableFloatStateOf(0f)
}

/**
 * A bot's pixel mascot, alive: blinks every 3.2 to 6s, breathes over 3.8s, glances by mood, hops while replying.
 * [still] holds the base face (reduced motion).
 */
@Composable
fun Mascot(body: String?, ink: Color, eye: Color, mood: MascotMood, modifier: Modifier = Modifier, still: Boolean = false) {
    val sprite = remember(body) { MascotBodies.sprite(body) }
    val face = remember { FaceState() }
    LaunchedEffect(mood, still) {
        if (still) { face.lookX = 0; face.lookY = 0; face.blink = false; face.breath = 0f; face.hop = 0f; return@LaunchedEffect }
        launch {
            while (isActive) {
                delay(Random.nextLong(3200, 6000))
                face.blink = true; delay(120); face.blink = false
            }
        }
        launch {
            val (lo, hi) = when (mood) {
                MascotMood.Searching -> 500L to 850L
                MascotMood.Writing -> 420L to 420L
                MascotMood.Reading -> 700L to 900L
                MascotMood.Running, MascotMood.Waiting -> 2600L to 4000L
                else -> 1600L to 3000L
            }
            var sweep = -1
            while (isActive) {
                when (mood) {
                    MascotMood.Thinking -> { face.lookX = if (Random.nextFloat() < 0.6f) 1 else Random.nextInt(-1, 2); face.lookY = -1 }
                    MascotMood.Searching -> { face.lookX = Random.nextInt(-1, 2); face.lookY = Random.nextInt(-1, 1) }
                    MascotMood.Reading -> { sweep = -sweep; face.lookX = sweep; face.lookY = 0 }
                    MascotMood.Writing -> { face.lookX = if (face.lookX >= 1) -1 else face.lookX + 1; face.lookY = 1 }
                    MascotMood.Replying -> { face.lookX = 0; face.lookY = 0 }
                    else -> { face.lookX = 0; face.lookY = 0 }
                }
                delay(if (lo == hi) lo else Random.nextLong(lo, hi))
            }
        }
        val start = withFrameNanos { it }
        while (isActive) {
            withFrameNanos { now ->
                val t = (now - start) / 1e9
                face.breath = sin(t * 2 * PI / 3.8).toFloat()
                face.hop = if (mood == MascotMood.Replying) max(0.0, sin(t * 2 * PI / 0.9)).pow(2).toFloat() else 0f
            }
        }
    }
    val bodyPath = remember { Path() }
    val eyePath = remember { Path() }
    Canvas(modifier) {
        // whole device pixels per sprite cell keep the art crisp and seamless
        val unit = (size.minDimension / sprite.g * sprite.scale).roundToInt().toFloat().coerceAtLeast(1f)
        val originX = floor(size.width * sprite.ox + (size.width - sprite.w * unit) / 2f)
        val baseline = floor(size.height * (0.5f + sprite.oy) + sprite.g * unit / 2f)
        val originY = baseline - sprite.h * unit
        val sx = 1f - 0.019f * (face.breath + 1f) / 2f
        val sy = 1f + 0.032f * (face.breath + 1f) / 2f
        bodyPath.reset()
        for (y in 0 until sprite.h) for (x in 0 until sprite.w) {
            if (sprite.body[y * sprite.w + x]) bodyPath.addRect(Rect(originX + x * unit, originY + y * unit, originX + (x + 1) * unit, originY + (y + 1) * unit))
        }
        eyePath.reset()
        fun eyeCells(box: IntArray) {
            val ex = box[0] + face.lookX
            val ey = box[1] + face.lookY
            val rows = if (face.blink) 1 else box[3]
            val top = if (face.blink) ey + box[3] - 1 else ey
            for (j in 0 until rows) for (i in 0 until box[2]) {
                val cx = ex + i
                val cy = top + j
                if (sprite.solid(cx, cy)) eyePath.addRect(Rect(originX + cx * unit, originY + cy * unit, originX + (cx + 1) * unit, originY + (cy + 1) * unit))
            }
        }
        eyeCells(sprite.leftEye)
        eyeCells(sprite.rightEye)
        translate(0f, -face.hop * unit * 1.6f) {
            scale(sx, sy, pivot = Offset(size.width / 2, baseline)) {
                drawPath(bodyPath, ink)
                drawPath(eyePath, eye)
            }
        }
    }
}
