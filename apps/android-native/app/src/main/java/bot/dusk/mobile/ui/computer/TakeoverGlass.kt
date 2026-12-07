package bot.dusk.mobile.ui.computer

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.ui.glass.LocalDuskGlass
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import dev.chrisbanes.haze.HazeInput
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.blur.HazeBlurStyle
import dev.chrisbanes.haze.blur.HazeColorEffect
import dev.chrisbanes.haze.blur.hazeBlur

/** The takeover's own glass (design-spec 2.17): rgb(38 38 40) at .82 over a 20 blur of the remote picture. */
internal val TakeoverTint = Color(0xFF262628)
internal val AlertInk = Color(0xFFFF6961)

/** The haze the remote picture feeds; the viewer's controls blur it. */
internal val LocalTakeoverHaze = staticCompositionLocalOf<HazeState?> { null }

internal fun Modifier.takeoverGlass(shape: Shape): Modifier = composed {
    val haze = LocalTakeoverHaze.current
    val live = LocalDuskGlass.current?.enabled == true
    val clipped = clip(shape)
    if (haze != null && live) {
        val style = remember {
            HazeBlurStyle {
                blurRadius(20.dp)
                noiseFactor(0f)
                colorEffects(listOf(HazeColorEffect.tint(TakeoverTint.copy(alpha = 0.82f))))
                fallbackColorEffect(HazeColorEffect.tint(TakeoverTint))
            }
        }
        clipped.hazeBlur(input = HazeInput.Backdrop(haze), style = style)
    } else clipped.background(TakeoverTint.copy(alpha = 0.92f), shape)
}

/** Sinks to .94 over 150ms under the finger and springs back. */
internal fun Modifier.takeoverPress(interaction: MutableInteractionSource): Modifier = composed {
    val pressed by interaction.collectIsPressedAsState()
    val scale = remember { Animatable(1f) }
    LaunchedEffect(pressed) {
        if (pressed) scale.animateTo(0.94f, tween(150, easing = DuskMotion.easeOut)) else scale.animateTo(1f, DuskMotion.pressRelease(0.001f))
    }
    graphicsLayer { scaleX = scale.value; scaleY = scale.value }
}

/** A 44 round glass key with one glyph and its spoken label. */
@Composable
internal fun GlassKey(@DrawableRes icon: Int, label: String, iconSize: Dp = 20.dp, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val interaction = remember { MutableInteractionSource() }
    Box(
        modifier
            .takeoverPress(interaction)
            .size(DuskSize.touch)
            .takeoverGlass(CircleShape)
            .clickable(interactionSource = interaction, indication = null, role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), contentDescription = null, tint = Color.White, modifier = Modifier.size(iconSize)) }
}
