package bot.dusk.mobile.ui.shell

import android.util.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import bot.dusk.mobile.BuildConfig

private val counts = HashMap<String, Int>()

/**
 * Debug builds only: counts how often the calling composable recomposes and logs it under the tag `DuskRecompose`,
 * so a scroll or a drag can be checked for work it should not do (`adb logcat -s DuskRecompose`).
 */
@Composable
fun RecomposeProbe(name: String) {
    if (!BuildConfig.DEBUG) return
    SideEffect {
        val n = (counts[name] ?: 0) + 1
        counts[name] = n
        Log.d("DuskRecompose", "$name $n")
    }
}
