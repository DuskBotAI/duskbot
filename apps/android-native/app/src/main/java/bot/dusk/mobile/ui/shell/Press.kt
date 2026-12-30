package bot.dusk.mobile.ui.shell

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import bot.dusk.mobile.ui.theme.DuskMotion

/**
 * Solid controls sink to [scale] over 110ms and come back on the release spring (k620 c30), retargeting from wherever
 * they are if pressed again mid-flight.
 */
@Composable
fun Modifier.pressScale(interaction: InteractionSource, scale: Float = DuskMotion.PRESS_SCALE, enabled: Boolean = true): Modifier {
    val pressed by interaction.collectIsPressedAsState()
    val value = remember { Animatable(1f) }
    LaunchedEffect(pressed, enabled) {
        if (pressed && enabled) value.animateTo(scale, DuskMotion.pressIn()) else value.animateTo(1f, DuskMotion.pressRelease(0.001f))
    }
    return graphicsLayer { scaleX = value.value; scaleY = value.value }
}
