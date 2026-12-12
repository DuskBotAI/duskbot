package bot.dusk.mobile.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.SpringSpec
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Immutable
import kotlin.math.max
import kotlin.math.sqrt

/**
 * The phone's motion tokens, shipped at the owner's global speed B ("softer, no overshoot"): paced durations ×1.4,
 * paced springs slowed by 1.4 at the same ratio, then damped ×1.08. No spring here is ever below critical, so nothing
 * overshoots its target. Values marked unpaced are literal. Everything goes through [paced] / [pacedSpring] so the speed
 * can change in one place.
 */
@Immutable
object DuskMotion {
    const val SPEED = 1.4f

    fun paced(ms: Int): Int = (ms * SPEED).toInt()

    /** A web-style spring (stiffness k, damping c, mass m) as a Compose spec, held at critical or above: no overshoot. */
    fun <T> springOf(k: Float, c: Float, m: Float = 1f, visibilityThreshold: T? = null): SpringSpec<T> =
        spring(dampingRatio = (c / (2f * sqrt(k * m))).coerceAtLeast(1f), stiffness = k / m, visibilityThreshold = visibilityThreshold)

    fun <T> pacedSpring(k: Float, c: Float, m: Float = 1f, visibilityThreshold: T? = null): SpringSpec<T> {
        val slowed = k / (SPEED * SPEED)
        val damping = max(2f * sqrt(slowed * m), c / SPEED * 1.08f)
        return springOf(slowed, damping, m, visibilityThreshold)
    }

    // curves
    val easeOut: Easing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
    /** The B curve that replaces ease-out on every paced duration. */
    val easeOutB: Easing = CubicBezierEasing(0.25f, 0.85f, 0.3f, 1f)
    val easeInOutB: Easing = CubicBezierEasing(0.45f, 0.05f, 0.25f, 1f)
    val contentMoveEasing: Easing = CubicBezierEasing(0.1992f, 0.0106f, 0.2792f, 0.9103f)

    // durations, paced
    val fast = paced(160)
    val base = paced(220)
    val slow = paced(420)
    val long = paced(600)

    fun <T> fadeFast(): FiniteAnimationSpec<T> = tween(fast, easing = easeOutB)
    fun <T> fadeBase(): FiniteAnimationSpec<T> = tween(base, easing = easeOutB)

    /** List rows moving to a new slot: 250ms, unpaced. */
    fun <T> contentMove(): FiniteAnimationSpec<T> = tween(250, easing = contentMoveEasing)

    /** A new list row: y 8 to 0 with opacity, 260ms ease-out. */
    const val ROW_ENTER_MS = 260
    const val ROW_EXIT_MS = 130

    /** The list arriving once data lands: 6px, 280ms. */
    const val LIST_ARRIVE_MS = 280

    // springs
    fun <T> settle(threshold: T? = null) = pacedSpring(380f, 34f, visibilityThreshold = threshold)
    fun <T> lively(threshold: T? = null) = pacedSpring(500f, 18f, visibilityThreshold = threshold)
    fun <T> modal(threshold: T? = null) = pacedSpring(340f, 30f, 0.8f, threshold)
    fun <T> panel(threshold: T? = null) = pacedSpring(320f, 32f, 0.7f, threshold)
    fun <T> soft(threshold: T? = null) = pacedSpring(400f, 28f, visibilityThreshold = threshold)
    fun <T> surface(threshold: T? = null) = pacedSpring(380f, 30f, 0.9f, threshold)
    fun <T> lift(threshold: T? = null) = pacedSpring(460f, 26f, visibilityThreshold = threshold)
    /** Push, pop and sheets: k600 c54 paced to k306.1 c41.7. */
    fun <T> system(threshold: T? = null) = pacedSpring(600f, 54f, visibilityThreshold = threshold)
    /**
     * Screen to screen (push, pop, the chat zoom) at the phone's own pace, unpaced: Material's standard spatial spring,
     * stiffness 700, held at critical damping so nothing overshoots. It settles in about 0.3s (system takes about 0.55s)
     * and, being a spring, picks up from wherever an interrupted move is.
     */
    fun <T> nav(threshold: T? = null) = spring(dampingRatio = 1f, stiffness = NAV_STIFFNESS, visibilityThreshold = threshold)
    const val NAV_STIFFNESS = 700f
    /** Inside a sheet, unpaced. */
    fun <T> sheetNav(threshold: T? = null) = springOf(600f, 54f, visibilityThreshold = threshold)

    // press
    const val PRESS_SCALE = 0.96f
    const val PRESS_SCALE_WIDE = 0.985f
    fun <T> pressIn(): FiniteAnimationSpec<T> = tween(110, easing = easeOut)
    fun <T> pressRelease(threshold: T? = null) = springOf(620f, 30f, visibilityThreshold = threshold)

    // gestures
    const val FOLDER_HOLD_MS = 250L
    const val FOLDER_LIFT = 1.02f
    const val FOLDER_SLIDE_MS = 180
    const val REFRESH_THRESHOLD_DP = 72f
    const val REFRESH_HOLD_DP = 60f
}
