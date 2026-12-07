package bot.dusk.mobile.ui.onboarding.parts

import android.provider.Settings
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.State
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.sin

/**
 * Drop movement and scale, keep fades (design-spec 3.1): the person's "Reduce effects" choice, else the phone's
 * (animations removed, battery saver). The one answer every screen reads, so the setting holds everywhere.
 */
@Composable
fun rememberReduceMotion(): Boolean = bot.dusk.mobile.ui.settings.rememberReduceEffects()

/** Solid controls press in to .96 over 110ms and come back on the release spring (design-spec 3.1 feel.press). */
@Composable
fun Modifier.pressScale(source: InteractionSource, scale: Float = DuskMotion.PRESS_SCALE): Modifier {
    val pressed by source.collectIsPressedAsState()
    val s by animateFloatAsState(
        if (pressed) scale else 1f,
        if (pressed) DuskMotion.pressIn() else DuskMotion.pressRelease(),
        label = "press",
    )
    return graphicsLayer { scaleX = s; scaleY = s }
}

// buttons (design-spec 2.0)

private enum class Kind { Primary, Tonal }

@Composable
private fun FilledButton(
    kind: Kind,
    text: String,
    onClick: () -> Unit,
    modifier: Modifier,
    enabled: Boolean,
    busy: Boolean,
    @DrawableRes icon: Int?,
    iconTint: Boolean,
) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val live = enabled && !busy
    val fill by animateColorAsState(
        when {
            kind == Kind.Primary && !enabled -> c.tonalStrong
            kind == Kind.Primary -> c.ink
            else -> c.tonal
        },
        tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "fill",
    )
    val ink = when {
        !enabled -> c.inkTertiary
        kind == Kind.Primary -> c.app
        else -> c.ink
    }
    val corner = pressedCorner(source, rest = DuskSize.button / 2)
    val labelAlpha by animateFloatAsState(if (busy) 0f else 1f, DuskMotion.fadeFast(), label = "label")
    Box(
        modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.button)
            .pressScale(source)
            .graphicsLayer { shape = RoundedCornerShape(corner.value); clip = true }
            .background(fill)
            .clickable(source, ripple(color = ink), enabled = live, role = Role.Button, onClick = onClick)
            .padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            Modifier.graphicsLayer { alpha = labelAlpha },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (icon != null) {
                if (iconTint) Icon(painterResource(icon), null, Modifier.size(20.dp), tint = ink)
                else Image(painterResource(icon), null, Modifier.size(20.dp))
            }
            Text(text, style = DuskType.buttonLabel, color = ink, maxLines = 1)
        }
        BusyIndicator(busy, ink)
    }
}

/**
 * The corner a filled control rests at and squares off to while held, the way Material's expressive buttons do: [rest]
 * to 16 on the fast spatial spring, back on release. Read it in a layer block so the morph never recomposes.
 */
@Composable
fun pressedCorner(source: InteractionSource, rest: Dp, pressed: Dp = 16.dp): State<Dp> {
    val down by source.collectIsPressedAsState()
    return animateDpAsState(if (down) pressed else rest, MaterialTheme.motionScheme.fastSpatialSpec(), label = "corner")
}

/** The expressive loading shape in place of a busy control's label; it fades in and out with the label. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun BusyIndicator(busy: Boolean, color: Color, size: Dp = 30.dp) {
    AnimatedVisibility(busy, enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeFast())) {
        LoadingIndicator(Modifier.size(size).semantics { contentDescription = "Working" }, color = color)
    }
}

/** PRIMARY: 52 capsule, ink fill, app-coloured label. One per screen. */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busy: Boolean = false,
    @DrawableRes icon: Int? = null,
) = FilledButton(Kind.Primary, text, onClick, modifier, enabled, busy, icon, iconTint = true)

/** TONAL: 52 capsule, ink 5% fill, ink label. [brandMark] keeps a provider mark's own colours. */
@Composable
fun TonalButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busy: Boolean = false,
    @DrawableRes icon: Int? = null,
    brandMark: Boolean = false,
) = FilledButton(Kind.Tonal, text, onClick, modifier, enabled, busy, icon, iconTint = !brandMark)

/** QUIET: 44 tall, no fill, 15 semibold secondary (danger when it removes something). */
@Composable
fun QuietButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    danger: Boolean = false,
    @DrawableRes icon: Int? = null,
) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val alpha by animateFloatAsState(if (pressed) 0.55f else 1f, tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "quiet")
    val ink = when {
        danger -> c.danger
        enabled -> c.inkSecondary
        else -> c.inkTertiary
    }
    Row(
        modifier
            .heightIn(min = DuskSize.touch)
            .clip(DuskTheme.shapes.capsule)
            .clickable(source, null, enabled = enabled, role = Role.Button, onClick = onClick)
            .graphicsLayer { this.alpha = alpha * if (enabled) 1f else 0.5f }
            .padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
    ) {
        if (icon != null) Icon(painterResource(icon), null, Modifier.size(18.dp), tint = ink)
        Text(text, style = DuskType.quietButton, color = ink)
    }
}

/** A 44 round key for the top bar (back, close). */
@Composable
fun RoundIconButton(@DrawableRes icon: Int, label: String, onClick: () -> Unit, modifier: Modifier = Modifier, tint: Color = DuskTheme.colors.ink, fill: Color = DuskTheme.colors.tonal) {
    val source = remember { MutableInteractionSource() }
    Box(
        modifier
            .size(DuskSize.roundButton)
            .pressScale(source)
            .clip(DuskTheme.shapes.capsule)
            .background(fill)
            .clickable(source, ripple(color = tint), role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Icon(painterResource(icon), null, Modifier.size(22.dp), tint = tint) }
}

/** WorkingDots: three 4dp dots, gap 4, a two-step pulse over 1.6s, staggered 0 / 200 / 400ms (design-spec 2.0). */
@Composable
fun WorkingDots(color: Color, modifier: Modifier = Modifier) {
    val reduce = rememberReduceMotion()
    var now by remember { mutableLongStateOf(0L) }
    LaunchedEffect(reduce) {
        if (reduce) return@LaunchedEffect
        val start = withFrameMillis { it }
        while (true) withFrameMillis { now = it - start }
    }
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        repeat(3) { i ->
            Box(
                Modifier.size(4.dp).graphicsLayer {
                    val t = ((now - i * 200L).mod(1600L)) / 1600f
                    alpha = if (reduce || t < 0.5f) 1f else 0.35f
                }.background(color, DuskTheme.shapes.capsule),
            )
        }
    }
}

// field (design-spec 2.0 FIELD)

/**
 * FIELD: 52 tall, radius 16, ink 5% fill; ink 8% on focus; danger 8% when invalid. No border, no ring. The label sits
 * 8 above it.
 */
@Composable
fun DuskField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    invalid: Boolean = false,
    enabled: Boolean = true,
    textStyle: TextStyle = DuskType.field,
    centered: Boolean = false,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    autoFocus: Boolean = false,
    trailing: (@Composable () -> Unit)? = null,
) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val focus = remember { androidx.compose.ui.focus.FocusRequester() }
    if (autoFocus) LaunchedEffect(Unit) { try { focus.requestFocus() } catch (_: IllegalStateException) {} }
    val focused by source.collectIsFocusedAsState()
    val fill by animateColorAsState(
        when {
            invalid -> c.danger.copy(alpha = 0.08f)
            focused -> c.tonalStrong
            else -> c.tonal
        },
        tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "field",
    )
    val align = if (centered) TextAlign.Center else TextAlign.Start
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, style = DuskType.quietButton.copy(fontWeight = FontWeight(500)), color = c.inkSecondary)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                modifier = Modifier.weight(1f).heightIn(min = DuskSize.field).focusRequester(focus).semantics { contentDescription = label },
                enabled = enabled,
                singleLine = true,
                textStyle = textStyle.copy(color = c.ink, textAlign = align),
                cursorBrush = SolidColor(c.ink),
                keyboardOptions = keyboardOptions,
                keyboardActions = keyboardActions,
                visualTransformation = visualTransformation,
                interactionSource = source,
                decorationBox = { inner ->
                    Box(
                        Modifier.fillMaxWidth().heightIn(min = DuskSize.field).background(fill, DuskTheme.shapes.field).padding(horizontal = 16.dp),
                        contentAlignment = if (centered) Alignment.Center else Alignment.CenterStart,
                    ) {
                        // a centred field's cursor would sit in the middle of its placeholder
                        if (value.isEmpty() && placeholder.isNotEmpty() && !(centered && focused)) {
                            Text(placeholder, style = textStyle.copy(textAlign = align), color = c.inkTertiary, modifier = Modifier.fillMaxWidth(), maxLines = 1)
                        }
                        inner()
                    }
                },
            )
            trailing?.invoke()
        }
    }
}

/** The plain keyboard options for an email field. */
val EmailKeyboard = KeyboardOptions(keyboardType = KeyboardType.Email, autoCorrectEnabled = false)

// failure (design-spec 2.0 ErrorLine; dusk-no-errors rule)

/** A failure the person can act on: a title, one plain sentence and at most one fix. */
data class Problem(val title: String?, val body: String, val action: String? = null)

/** An 18 alert glyph, bold title, secondary sentence, left aligned and announced; the fix sits under it. */
@Composable
fun ProblemLine(problem: Problem?, modifier: Modifier = Modifier, onAction: () -> Unit = {}) {
    val c = DuskTheme.colors
    AnimatedVisibility(
        problem != null,
        modifier,
        enter = fadeIn(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)),
        exit = fadeOut(tween(DuskMotion.paced(140), easing = DuskMotion.easeOutB)),
    ) {
        val p = remember { mutableStateOf(problem) }.apply { if (problem != null) value = problem }.value ?: return@AnimatedVisibility
        Row(
            Modifier.fillMaxWidth().semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Assertive },
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(painterResource(R.drawable.onb_ic_error), null, Modifier.padding(top = 1.dp).size(18.dp), tint = c.danger)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                if (p.title != null) Text(p.title, style = DuskType.error.copy(fontWeight = FontWeight(600)), color = c.ink)
                Text(p.body, style = DuskType.error, color = if (p.title == null) c.danger else c.inkSecondary)
                if (p.action != null) {
                    Text(
                        p.action,
                        style = DuskType.error.copy(fontWeight = FontWeight(600), textDecoration = TextDecoration.Underline),
                        color = c.ink,
                        modifier = Modifier
                            .defaultMinSize(minHeight = DuskSize.touch)
                            .clickable(role = Role.Button, onClick = onAction)
                            .padding(top = 12.dp),
                    )
                }
            }
        }
    }
}

// art (design-spec 5)

enum class PixelArt(@DrawableRes val res: Int) {
    Key(R.drawable.onb_key), Mailbox(R.drawable.onb_mailbox), Computer(R.drawable.onb_computer), Signpost(R.drawable.onb_signpost), Cloud(R.drawable.onb_cloud)
}

/** A bundled pixel-art picture, drawn square, nearest-neighbour so the pixels stay hard. */
@Composable
fun PixelArtImage(art: PixelArt, size: Dp, modifier: Modifier = Modifier) {
    Image(ImageBitmap.imageResource(art.res), null, modifier.size(size), filterQuality = FilterQuality.None)
}

/** One still mascot drawn cell by cell from its body grid; the eyes are white. */
@Composable
fun StillMascot(color: Color, size: Dp, modifier: Modifier = Modifier, shape: String? = "kit", happy: Boolean = false) {
    val key = shape?.let { StillMascotFrames.migration[it] ?: it }
    val frame = StillMascotFrames.frames[key] ?: StillMascotFrames.frames.getValue("kit")
    val grid = if (happy) frame.happy else frame.idle
    Canvas(modifier.size(size)) {
        // cells snap to whole pixels so neighbours share an edge and no seam shows between them
        val cell = this.size.width / grid.size
        fun at(i: Int) = kotlin.math.round(i * cell)
        grid.forEachIndexed { y, row ->
            row.forEachIndexed { x, ch ->
                if (ch != '.') drawRect(if (ch == 'o') Color.White else color, Offset(at(x), at(y)), Size(at(x + 1) - at(x), at(y + 1) - at(y)))
            }
        }
    }
}

/**
 * Welcome art (`MascotTrio`): orange, a raised blue and green, each floating on its own 6.4s loop, staggered. A tap pokes
 * one: a lively pop to 1.1 and the happy face, then back.
 */
@Composable
fun MascotTrio(modifier: Modifier = Modifier, scale: Float = 1.4f, inks: List<Color>) {
    val reduce = rememberReduceMotion()
    val arrive = remember { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(Unit) { arrive.animateTo(1f, DuskMotion.settle()) }
    val clock = remember { mutableLongStateOf(0L) }
    LaunchedEffect(reduce) {
        if (reduce) return@LaunchedEffect
        while (true) withFrameMillis { clock.longValue = it }
    }
    Row(
        modifier.graphicsLayer { alpha = arrive.value; translationY = (1f - arrive.value) * 6.dp.toPx() },
        verticalAlignment = Alignment.Bottom,
        horizontalArrangement = Arrangement.spacedBy((4 * scale).dp),
    ) {
        TrioMascot(inks[0], (36 * scale).dp, 0L, clock, reduce)
        TrioMascot(inks[1], (48 * scale).dp, -2100L, clock, reduce, Modifier.padding(bottom = (12 * scale).dp))
        TrioMascot(inks[2], (36 * scale).dp, -4200L, clock, reduce)
    }
}

@Composable
private fun TrioMascot(color: Color, size: Dp, delayMs: Long, clock: State<Long>, reduce: Boolean, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val poke = remember { Animatable(1f) }
    var happy by remember { mutableStateOf(false) }
    Box(
        modifier
            .graphicsLayer {
                val phase = ((clock.value - delayMs).mod(6400L)) / 6400.0
                val lift = if (reduce) 0f else (-4.5 * sin(phase * 2 * PI) - 0.5).toFloat()
                translationY = lift.dp.toPx()
                scaleX = poke.value; scaleY = poke.value
            }
            .clickable(remember { MutableInteractionSource() }, null) {
                happy = true
                scope.launch {
                    poke.animateTo(1.1f, DuskMotion.lively())
                    delay(420)
                    happy = false
                    poke.animateTo(1f, DuskMotion.settle())
                }
            },
    ) { StillMascot(color, size, happy = happy) }
}

// screen (design-spec 2.0)

/**
 * The first-run screen: a 60 top bar with back or close, a centred column 28 in from each side, the art 28 above the
 * headline, the actions pinned to the bottom and rising with the keyboard.
 */
@Composable
fun FirstRunScreen(
    title: String,
    modifier: Modifier = Modifier,
    message: String? = null,
    leading: TopButton? = null,
    art: (@Composable () -> Unit)? = null,
    hideArtWithKeyboard: Boolean = false,
    content: @Composable ColumnScope.() -> Unit = {},
    actions: @Composable ColumnScope.() -> Unit,
) {
    val c = DuskTheme.colors
    val density = LocalDensity.current
    val keyboardUp = WindowInsets.ime.getBottom(density) > 0
    Column(modifier.fillMaxSize().background(c.app).statusBarsPadding()) {
        Box(Modifier.fillMaxWidth().height(60.dp).padding(horizontal = 16.dp), contentAlignment = Alignment.CenterStart) {
            if (leading != null) RoundIconButton(leading.icon, leading.label, leading.onClick)
        }
        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            val min = maxHeight
            Column(
                Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = min).padding(horizontal = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                if (art != null) {
                    AnimatedVisibility(!(hideArtWithKeyboard && keyboardUp), enter = fadeIn(DuskMotion.fadeBase()), exit = fadeOut(DuskMotion.fadeFast())) {
                        Box(Modifier.padding(bottom = 28.dp)) { art() }
                    }
                }
                Text(title, style = DuskType.headline, color = c.ink, textAlign = TextAlign.Center, modifier = Modifier.semantics { heading() })
                if (message != null) {
                    Text(
                        message,
                        style = DuskType.body,
                        color = c.inkSecondary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 10.dp).widthIn(max = 310.dp),
                    )
                }
                content()
            }
        }
        Column(
            Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime)).padding(start = 24.dp, end = 24.dp, top = 12.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            content = actions,
        )
    }
}

class TopButton(@DrawableRes val icon: Int, val label: String, val onClick: () -> Unit)

/** A row of two quiet buttons side by side ("Change email", "Resend code"). */
@Composable
fun QuietPair(content: @Composable () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally), modifier = Modifier.fillMaxWidth()) { content() }
}

/** Status and navigation bar icons that read on the app's own ground, whatever the phone's setting is. */
@Composable
fun SystemBarsFor(dark: Boolean) {
    val view = androidx.compose.ui.platform.LocalView.current
    if (view.isInEditMode) return
    androidx.compose.runtime.SideEffect {
        val window = (view.context as? android.app.Activity)?.window ?: return@SideEffect
        androidx.core.view.WindowCompat.getInsetsController(window, view).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }
}

/** Space that is exactly the gap the spec gives between blocks inside a column. */
@Composable
fun Gap(height: Dp) = Spacer(Modifier.height(height))

/** Small secondary text with a bold underlined link at its end (Welcome footer), wrapping as one sentence. */
@Composable
fun LinkLine(lead: String, link: String, onLink: () -> Unit, modifier: Modifier = Modifier, size: Int = 14, line: Int = 20) {
    val c = DuskTheme.colors
    val style = androidx.compose.ui.text.TextLinkStyles(androidx.compose.ui.text.SpanStyle(color = c.ink, fontWeight = FontWeight(600), textDecoration = TextDecoration.Underline))
    Text(
        androidx.compose.ui.text.buildAnnotatedString {
            if (lead.isNotEmpty()) append("$lead ")
            withLink(androidx.compose.ui.text.LinkAnnotation.Clickable("link", style) { onLink() }) { append(link.replace(" ", "\u00A0")) }
        },
        style = DuskType.body.copy(fontSize = size.sp, lineHeight = line.sp, textAlign = TextAlign.Center),
        color = c.inkSecondary,
        modifier = modifier.fillMaxWidth().heightIn(min = DuskSize.touch).wrapContentHeight(Alignment.CenterVertically),
    )
}

/** Keeps a timer-driven loop honest: runs [tick] every frame only while [running]. */
@Composable
fun FrameClock(running: Boolean, tick: (Long) -> Unit) {
    LaunchedEffect(running) {
        if (!running) return@LaunchedEffect
        val start = withFrameMillis { it }
        while (true) withFrameMillis { tick(it - start) }
    }
}
