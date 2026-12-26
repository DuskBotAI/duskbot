package bot.dusk.mobile.ui.chat

import android.util.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.NonRestartableComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import bot.dusk.mobile.BuildConfig

private const val TAG = "DuskRecompose"

/**
 * Debug builds only, and only after `adb shell setprop log.tag.DuskRecompose VERBOSE`: logs "<name> #<count>" each
 * time the calling scope recomposes, so a streamed reply can be checked to recompose its own bubble and nothing else.
 */
// not restartable, so it runs whenever the scope that calls it recomposes instead of skipping on an unchanged name
@NonRestartableComposable
@Composable
fun RecomposeProbe(name: String) {
    if (!BuildConfig.DEBUG) return
    val count = remember { IntArray(1) }
    SideEffect {
        count[0]++
        if (Log.isLoggable(TAG, Log.VERBOSE)) Log.v(TAG, "$name #${count[0]}")
    }
}
