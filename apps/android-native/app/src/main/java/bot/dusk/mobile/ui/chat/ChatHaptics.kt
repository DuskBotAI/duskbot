package bot.dusk.mobile.ui.chat

import android.os.Build
import android.os.SystemClock
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalView

/** The haptic kinds of design-spec 3.3, mapped to the Android constants it names. */
enum class Haptic { Light, Soft, Medium, Selection, Success, Error }

class ChatHaptics(private val view: View) {
    private val last = LongArray(Haptic.entries.size)

    fun play(kind: Haptic) {
        val now = SystemClock.uptimeMillis()
        // repeats of one kind within 40ms collapse into one
        if (now - last[kind.ordinal] < 40) return
        last[kind.ordinal] = now
        val constant = when (kind) {
            Haptic.Light, Haptic.Soft -> HapticFeedbackConstants.KEYBOARD_TAP
            Haptic.Medium -> HapticFeedbackConstants.LONG_PRESS
            Haptic.Selection -> HapticFeedbackConstants.TEXT_HANDLE_MOVE
            Haptic.Success -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.KEYBOARD_TAP
            Haptic.Error -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS
        }
        view.performHapticFeedback(constant)
    }
}

@Composable
fun rememberChatHaptics(): ChatHaptics {
    val view = LocalView.current
    return remember(view) { ChatHaptics(view) }
}
