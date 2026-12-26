package bot.dusk.mobile.ui.shell

import android.os.SystemClock
import android.util.Log
import androidx.compose.animation.EnterExitState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.navigation3.ui.LocalNavAnimatedContentScope

/**
 * Timing marks for the speed harness, off unless `adb shell setprop log.tag.DuskPerf DEBUG` was set before the app
 * started. Each line is `<what> <uptimeMillis>` under the tag `DuskPerf`, in debug and release builds alike.
 */
object PerfMark {
    private const val TAG = "DuskPerf"
    val on: Boolean by lazy { Log.isLoggable(TAG, Log.DEBUG) }

    fun mark(what: String) {
        if (on) Log.d(TAG, "$what ${SystemClock.uptimeMillis()}")
    }
}

private class Once { var done = false }

/** Marks [what] the first time this node draws while [ready] holds. */
@Composable
fun Modifier.markFirstDraw(what: String, ready: Boolean = true): Modifier {
    if (!PerfMark.on) return this
    val once = remember(what) { Once() }
    return drawWithContent {
        drawContent()
        if (ready && !once.done) { once.done = true; PerfMark.mark(what) }
    }
}

/** Marks `<what>-settled` each time the nav entry this runs in finishes arriving (push, pop or back gesture). */
@Composable
fun MarkSettled(what: String) {
    if (!PerfMark.on) return
    val scope = LocalNavAnimatedContentScope.current
    LaunchedEffect(scope) {
        var moving = false
        snapshotFlow { scope.transition.currentState to scope.transition.targetState }.collect { (now, target) ->
            if (target == EnterExitState.Visible && now != EnterExitState.Visible) moving = true
            else if (moving && now == EnterExitState.Visible && target == EnterExitState.Visible) { moving = false; PerfMark.mark("$what-settled") }
        }
    }
}
