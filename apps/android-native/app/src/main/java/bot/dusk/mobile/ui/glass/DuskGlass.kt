/**
 * Real blur glass for the navigation layer: bars, the composer, sheets and floating pills.
 *
 * Usage:
 * 1. The shell wraps the app once in [ProvideDuskGlass]; the content root (the list, the transcript) gets
 *    `Modifier.duskGlassSource()`. Everything drawn inside a source can show through glass above it.
 * 2. A surface over that content gets `Modifier.duskGlass(DuskGlassStyle.Bar, shape)` instead of a `background`.
 *    Styles: [DuskGlassStyle.Bar] (top and bottom bars), [DuskGlassStyle.Composer], [DuskGlassStyle.Sheet],
 *    [DuskGlassStyle.Pill] (floating discs, toolbars, jump-to-bottom, status pills).
 * 3. Scroll-driven glass (a bar that turns glass once the list moves): pass `progress = { fraction }`. It is read
 *    in the draw phase only, so scrolling never recomposes the bar. 0 draws nothing, 1 is full glass.
 * 4. Never put a glass surface inside a `duskGlassSource` it blurs (it would sample itself); keep it a sibling
 *    drawn after the source, as `Box { list.duskGlassSource(); bar.duskGlass() }`.
 * 5. Below API 31, with animations off (animator duration scale 0), power saving, or raised system contrast,
 *    the same call draws a solid tonal fill from the theme, so callers never branch. [LocalDuskGlass] tells you
 *    which one is live if a layout needs to know.
 */
package bot.dusk.mobile.ui.glass

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.database.ContentObserver
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.settings.systemReducesEffects
import androidx.compose.runtime.collectAsState
import bot.dusk.mobile.ui.theme.DuskColors
import bot.dusk.mobile.ui.theme.DuskTheme
import dev.chrisbanes.haze.HazeInput
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.blur.HazeBlurStyle
import dev.chrisbanes.haze.blur.HazeColorEffect
import dev.chrisbanes.haze.blur.hazeBlur
import dev.chrisbanes.haze.hazeSource
import dev.chrisbanes.haze.rememberHazeState

/** The glass recipes. Blur and tint alpha come from the spec's glass (app colour 80%, blur 28; takeover .82, blur 20). */
enum class DuskGlassStyle(internal val blur: Dp, internal val tintAlpha: Float, internal val rim: Boolean) {
    /** Top and bottom bars over a scrolling list. */
    Bar(28.dp, 0.80f, rim = false),
    /** The chat composer capsule. */
    Composer(28.dp, 0.80f, rim = true),
    /** Fit sheets and the grouped panes inside them: a wider blur under a denser tint, so bright art below reads as a soft wash. */
    Sheet(40.dp, 0.92f, rim = false),
    /** Floating discs, the home toolbar, jump-to-bottom and status pills. */
    Pill(20.dp, 0.82f, rim = true),
}

/** Whether real glass is live, and the shared state that sources and effects meet on. */
@Stable
class DuskGlassState internal constructor(internal val haze: HazeState) {
    /** False below API 31, with animations off, in power saving or with raised contrast: surfaces draw solid. */
    var enabled: Boolean by mutableStateOf(false)
        internal set
}

val LocalDuskGlass = staticCompositionLocalOf<DuskGlassState?> { null }

/** Provides glass for everything inside. Put it once around the app's content, under the theme. */
@Composable
fun ProvideDuskGlass(content: @Composable () -> Unit) {
    val haze = rememberHazeState()
    val state = remember(haze) { DuskGlassState(haze) }
    state.enabled = rememberGlassAllowed()
    CompositionLocalProvider(LocalDuskGlass provides state, content = content)
}

/** Marks content that glass above it may blur. */
fun Modifier.duskGlassSource(): Modifier = composed {
    val state = LocalDuskGlass.current ?: return@composed this
    if (!state.enabled) this else hazeSource(state.haze)
}

/**
 * Draws [style] glass clipped to [shape] behind this element's content. [progress] (0..1) fades the whole surface,
 * glass and fallback alike, and is only read while drawing.
 */
fun Modifier.duskGlass(
    style: DuskGlassStyle,
    shape: Shape = RectangleShape,
    progress: (() -> Float)? = null,
): Modifier = composed {
    val state = LocalDuskGlass.current
    val colors = DuskTheme.colors
    val tint = style.tintOf(colors)
    val rim = if (style.rim) rimBrush(colors) else null
    val base = if (shape == RectangleShape) this else clip(shape)
    val surface = if (state != null && state.enabled) {
        val blurStyle = remember(style, tint, progress) {
            HazeBlurStyle {
                blurRadius(style.blur)
                noiseFactor(0f)
                colorEffects(listOf(HazeColorEffect.tint(tint.copy(alpha = style.tintAlpha))))
                fallbackColorEffect(HazeColorEffect.tint(tint))
                alpha(progress?.invoke()?.coerceIn(0f, 1f) ?: 1f)
            }
        }
        // a sheet lives in its own window: a solid base keeps what isn't blurred (the composer, other glass) from showing through
        val under = if (style == DuskGlassStyle.Sheet) base.background(tint, shape) else base
        under.hazeBlur(input = HazeInput.Backdrop(state.haze), style = blurStyle)
    } else if (progress == null) {
        base.background(tint, shape)
    } else {
        base.drawBehind {
            val p = progress().coerceIn(0f, 1f)
            if (p > 0f) drawRect(tint, alpha = p)
        }
    }
    if (rim == null) surface else surface.drawWithContent {
        drawContent()
        val p = progress?.invoke()?.coerceIn(0f, 1f) ?: 1f
        if (p > 0f) {
            val outline: Outline = shape.createOutline(size, layoutDirection, this)
            drawOutline(outline, rim, alpha = p, style = Stroke(width = 1.dp.toPx()))
        }
    }
}

/** The solid colour a glass surface reads as; also its tint. */
private fun DuskGlassStyle.tintOf(c: DuskColors): Color = when (this) {
    DuskGlassStyle.Bar -> c.app
    DuskGlassStyle.Composer -> c.composer
    DuskGlassStyle.Sheet -> c.sheetPage
    DuskGlassStyle.Pill -> if (c.dark) c.menu else c.composer
}

/** A specular top edge that fades out by mid-height: light catching the lip, not a ring. */
private fun rimBrush(c: DuskColors): Brush = Brush.verticalGradient(
    0f to Color.White.copy(alpha = if (c.dark) 0.10f else 0.70f),
    0.45f to Color.White.copy(alpha = 0f),
    startY = 0f,
    endY = Float.POSITIVE_INFINITY,
)

/** Live answer to "may we blur": tracks power saving, the animator scale and system contrast while composed. */
@Composable
private fun rememberGlassAllowed(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false
    val context = LocalContext.current.applicationContext
    val choice by PhonePrefs.get(context).reduceEffects.collectAsState()
    var allowed by remember(choice) { mutableStateOf(glassAllowed(context, choice)) }
    DisposableEffect(context, choice) {
        val refresh = { allowed = glassAllowed(context, choice) }
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, i: Intent?) = refresh()
        }
        context.registerReceiver(receiver, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED))
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) = refresh()
        }
        val resolver = context.contentResolver
        resolver.registerContentObserver(Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE), false, observer)
        resolver.registerContentObserver(Settings.Secure.getUriFor(HIGH_TEXT_CONTRAST), false, observer)
        onDispose {
            context.unregisterReceiver(receiver)
            resolver.unregisterContentObserver(observer)
        }
    }
    return allowed
}

private const val HIGH_TEXT_CONTRAST = "high_text_contrast_enabled"

/** [reduce] is the person's "Reduce effects" choice; null follows battery saver and the animator scale. */
private fun glassAllowed(context: Context, reduce: Boolean?): Boolean {
    if (reduce ?: systemReducesEffects(context)) return false
    val resolver = context.contentResolver
    if (Settings.Secure.getInt(resolver, HIGH_TEXT_CONTRAST, 0) == 1) return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val ui = context.getSystemService(android.app.UiModeManager::class.java)
        if ((ui?.contrast ?: 0f) > 0f) return false
    }
    return true
}
