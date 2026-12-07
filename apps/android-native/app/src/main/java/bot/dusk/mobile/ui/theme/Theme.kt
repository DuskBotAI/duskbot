package bot.dusk.mobile.ui.theme

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialExpressiveTheme
import androidx.compose.material3.MotionScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp

internal val LocalDuskColors = staticCompositionLocalOf { LightDuskColors }

/**
 * The expressive scheme's stiffness with its spatial springs at critical damping (the owner's "no overshoot"), so sheets,
 * first-run slides, the folder morph and every Material component settle without passing their target.
 */
private object DuskMotionScheme : MotionScheme {
    private val expressive = MotionScheme.expressive()
    override fun <T> defaultSpatialSpec(): FiniteAnimationSpec<T> = spring(Spring.DampingRatioNoBouncy, 380f)
    override fun <T> fastSpatialSpec(): FiniteAnimationSpec<T> = spring(Spring.DampingRatioNoBouncy, 800f)
    override fun <T> slowSpatialSpec(): FiniteAnimationSpec<T> = spring(Spring.DampingRatioNoBouncy, 200f)
    override fun <T> defaultEffectsSpec(): FiniteAnimationSpec<T> = expressive.defaultEffectsSpec()
    override fun <T> fastEffectsSpec(): FiniteAnimationSpec<T> = expressive.fastEffectsSpec()
    override fun <T> slowEffectsSpec(): FiniteAnimationSpec<T> = expressive.slowEffectsSpec()
}

/** The in-app text size choices; [System] follows the phone. */
enum class TextSize(val factor: Float) { System(1f), Small(0.88f), Default(1f), Large(1.12f), Larger(1.25f) }

/**
 * dusk's own colours, Geist type, radii and the expressive motion scheme over Material 3. The brand reads the same on
 * every phone, so there is no wallpaper colour.
 */
@Composable
fun DuskTheme(
    dark: Boolean = isSystemInDarkTheme(),
    textSize: TextSize = TextSize.System,
    haptics: Boolean = true,
    content: @Composable () -> Unit,
) {
    val colors = if (dark) DarkDuskColors else LightDuskColors
    val hapticsOn by rememberUpdatedState(haptics)
    val density = LocalDensity.current
    // the system size keeps the phone's own density, so Android 14's nonlinear scaling (big text grows less) still applies
    val scaled = if (textSize == TextSize.System) density else Density(density.density, textSize.factor)
    MaterialExpressiveTheme(
        colorScheme = colors.toColorScheme(),
        typography = DuskTypography,
        shapes = DuskMaterialShapes,
        motionScheme = DuskMotionScheme,
    ) {
        CompositionLocalProvider(
            LocalDuskColors provides colors,
            LocalDuskHaptics provides rememberDuskHaptics { hapticsOn },
            LocalDensity provides scaled,
            content = content,
        )
    }
}

/** `DuskTheme.colors.ink`, `DuskTheme.haptics.play(Haptic.Light)` and so on, next to `MaterialTheme`. */
object DuskTheme {
    val colors: DuskColors
        @Composable @ReadOnlyComposable get() = LocalDuskColors.current
    val type: DuskType get() = DuskType
    val shapes: DuskShapes get() = DuskShapes
    val motion: DuskMotion get() = DuskMotion
    val haptics: DuskHaptics
        @Composable get() = LocalDuskHaptics.current ?: rememberDuskHaptics { true }
}

/** Touch targets and fixed sizes. */
object DuskSize {
    val touch = 44.dp
    val roundButton = 44.dp
    val composerDisc = 32.dp
    val button = 52.dp
    val field = 52.dp
    val rowMinHeight = 80.dp
    val rowAvatar = 48.dp
    val tileAvatar = 64.dp
    val tileWidth = 76.dp
    val sectionInset = 20.dp
    val transcriptInset = 16.dp
    val groupedRow = 52.dp
    val sheetHeader = 52.dp
}

/** The only shadows the house allows. */
object DuskElevation {
    /** Discs, pills and cards floating over content. */
    @Composable
    fun Modifier.floatShadow(shape: Shape): Modifier {
        val c = DuskTheme.colors
        return if (c.dark) {
            dropShadow(shape, Shadow(radius = 14.dp, spread = (-2).dp, color = c.floatShadow, alpha = 0.5f, offset = DpOffset(0.dp, 4.dp)))
        } else {
            dropShadow(shape, Shadow(radius = 3.dp, color = c.floatShadow, alpha = 0.06f, offset = DpOffset(0.dp, 1.dp)))
                .dropShadow(shape, Shadow(radius = 14.dp, spread = (-2).dp, color = c.floatShadow, alpha = 0.10f, offset = DpOffset(0.dp, 4.dp)))
        }
    }

    /** A held item lifted off the list. */
    @Composable
    fun Modifier.liftShadow(shape: Shape): Modifier =
        dropShadow(shape, Shadow(radius = 40.dp, spread = (-10).dp, color = DuskTheme.colors.floatShadow, alpha = 0.30f, offset = DpOffset(0.dp, 14.dp)))
}
