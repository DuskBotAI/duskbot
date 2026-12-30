package bot.dusk.mobile.ui.composer

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.ChatDims
import bot.dusk.mobile.ui.theme.ChatMotion
import bot.dusk.mobile.ui.theme.DuskHaptics
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.chatColors
import kotlinx.coroutines.launch

/**
 * The plus. Tap opens Add (or, while dictating, discards it: the plus turns a quarter of a half turn into an ×).
 * Press and hold opens the system photo picker straight away; the app holds no photo permission (Play policy).
 */
@Composable
internal fun PlusKey(
    dictating: Boolean,
    haptics: DuskHaptics,
    onTap: () -> Unit,
    onDiscard: () -> Unit,
    onPicker: () -> Unit,
) {
    val c = chatColors
    val scope = rememberCoroutineScope()
    val turn = remember { Animatable(0f) }
    val spin = MaterialTheme.motionScheme.fastSpatialSpec<Float>()
    LaunchedEffect(dictating) { turn.animateTo(if (dictating) 45f else 0f, spin) }
    val press = remember { Animatable(1f) }
    val latestDictating by rememberUpdatedState(dictating)
    val longPress = LocalViewConfiguration.current.longPressTimeoutMillis
    fun hold() { haptics.play(Haptic.Medium); onPicker() }

    Box(
        Modifier
            .size(ChatDims.touch)
            .semantics {
                role = Role.Button
                contentDescription = if (dictating) "Discard dictation" else "Add"
                onClick { if (dictating) onDiscard() else onTap(); true }
                if (!dictating) onLongClick("Choose photos") { hold(); true }
            }
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown()
                    scope.launch { press.animateTo(0.92f, tween(110, easing = ChatMotion.easeOut)) }
                    if (latestDictating) {
                        val up = waitForUpOrCancellation()
                        scope.launch { press.animateTo(1f, ChatMotion.release()) }
                        if (up != null) onDiscard()
                        return@awaitEachGesture
                    }
                    val held = withTimeoutOrNull(longPress) {
                        while (true) {
                            val e = awaitPointerEvent()
                            if (e.changes.none { it.pressed }) break
                        }
                    } == null
                    scope.launch { press.animateTo(1f, ChatMotion.release()) }
                    if (held) hold() else onTap()
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painterResource(R.drawable.composer_add), contentDescription = null, tint = c.inkSecondary,
            modifier = Modifier.size(22.dp).graphicsLayer { rotationZ = turn.value; scaleX = press.value; scaleY = press.value },
        )
    }
}
