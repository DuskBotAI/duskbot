package bot.dusk.mobile.ui.theme

import android.os.SystemClock
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback

/** Haptic kinds. Only commit moments play: never scroll, typing or a passing tap. */
enum class Haptic { Light, Soft, Medium, Selection, Success, Error }

@Stable
class DuskHaptics internal constructor(private val feedback: HapticFeedback, private val enabled: () -> Boolean) {
    private var lastKind: Haptic? = null
    private var lastAt = 0L

    fun play(kind: Haptic) {
        // a plain tap already answers with the press itself; the phone only buzzes for holds, choices, success and errors
        if (!enabled() || kind == Haptic.Light || kind == Haptic.Soft) return
        val now = SystemClock.uptimeMillis()
        if (kind == lastKind && now - lastAt < 40) return
        lastKind = kind
        lastAt = now
        feedback.performHapticFeedback(
            when (kind) {
                Haptic.Light, Haptic.Soft -> return
                Haptic.Medium -> HapticFeedbackType.LongPress
                Haptic.Selection -> HapticFeedbackType.TextHandleMove
                Haptic.Success -> HapticFeedbackType.Confirm
                Haptic.Error -> HapticFeedbackType.Reject
            },
        )
    }
}

internal val LocalDuskHaptics = staticCompositionLocalOf<DuskHaptics?> { null }

@Composable
internal fun rememberDuskHaptics(enabled: () -> Boolean): DuskHaptics {
    val feedback = LocalHapticFeedback.current
    return remember(feedback) { DuskHaptics(feedback, enabled) }
}
