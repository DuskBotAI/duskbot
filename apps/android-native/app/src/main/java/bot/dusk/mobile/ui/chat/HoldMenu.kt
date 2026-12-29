package bot.dusk.mobile.ui.chat

import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import bot.dusk.mobile.ui.theme.*
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.DropdownMenuGroup
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MenuDefaults
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.ui.layout.layout
import kotlin.coroutines.cancellation.CancellationException

@Immutable
data class HeldMessage(val row: ChatRow, val bounds: Rect)

/** The reaction row over a held message: [chosen] is the person's own, [onPick] puts one on or takes it off. */
@Immutable
data class HoldReactions(val chosen: String?, val onPick: (String) -> Unit)

@Immutable
data class HoldAction(val label: String, val icon: Int, val group: Int = 0, val run: () -> Unit)

/**
 * Press and hold a bubble (design-spec 3.2): still for 120ms, then it shrinks by 15dp of its width over 200ms; at 320ms
 * the menu fires. 8dp of movement or letting go early cancels, springing back.
 */
fun Modifier.holdToOpen(enabled: Boolean, onHold: (Rect) -> Unit): Modifier = composed {
    val scale = remember { Animatable(1f) }
    var bounds by remember { mutableStateOf(Rect.Zero) }
    val fire by rememberUpdatedState(onHold)
    // read per press: the menu opening flips [enabled], and a restarted gesture would hand the lift to a link or block under it
    val on by rememberUpdatedState(enabled)
    val scope = rememberCoroutineScope()
    val slop = with(LocalDensity.current) { 8.dp.toPx() }
    val shrinkBy = with(LocalDensity.current) { 15.dp.toPx() }
    this
        .onGloballyPositioned { bounds = it.boundsInRoot() }
        // TalkBack can't press and hold a pointer: double tap and hold opens the same menu
        .semantics { if (enabled) onLongClick(label = "Message options") { fire(bounds); true } }
        // outside the shrinking layer: inside it a still finger far from a tall bubble's middle reads as a moving one
        .pointerInput(Unit) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false)
                if (!on) return@awaitEachGesture
                var shrink: Job? = scope.launch {
                    delay(120)
                    val target = if (bounds.width > 0) ((bounds.width - shrinkBy) / bounds.width).coerceIn(0.9f, 1f) else 0.97f
                    scale.animateTo(target, tween(200, easing = ChatMotion.easeOut))
                }
                // null: the finger stayed down and still for the whole hold
                val broke: Boolean? = withTimeoutOrNull(320L) {
                    var still = true
                    while (still) {
                        val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id }
                        still = change != null && change.pressed && !change.isConsumed && (change.position - down.position).getDistance() <= slop
                    }
                    true
                }
                val cancelled = broke == true
                shrink?.cancel()
                shrink = null
                if (cancelled) {
                    scope.launch { scale.animateTo(1f, ChatMotion.release()) }
                } else {
                    scope.launch { scale.snapTo(1f) }
                    fire(bounds)
                    // the rest of this press belongs to the menu: taken before the bubble's links and blocks see the lift
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        event.changes.forEach { it.consume() }
                        if (event.changes.none { it.pressed }) break
                    }
                }
            }
        }
        .graphicsLayer { scaleX = scale.value; scaleY = scale.value }
}

/**
 * The held bubble lifted over a scrim with its actions under (or over) it, as expressive menu groups. The lift is 1.035
 * on a k460 c26 spring (1.01 when taller than 240), the menu grows from .9 and 6dp on the surface spring, rows
 * staggered 28ms after 40ms. A predictive back gesture shrinks bubble and menu toward their corner with the finger.
 */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun HoldOverlay(
    held: HeldMessage,
    actions: List<HoldAction>,
    onDismiss: () -> Unit,
    reactions: HoldReactions? = null,
    content: @Composable () -> Unit,
) {
    val c = chatColors
    val density = LocalDensity.current
    val scrim = remember { Animatable(0f) }
    val lift = remember { Animatable(1f) }
    val menu = remember { Animatable(0f) }
    val back = remember { Animatable(0f) }
    var leaving by remember { mutableStateOf(false) }
    val tall = with(density) { held.bounds.height > 240.dp.toPx() }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) {
        launch { scrim.animateTo(1f, tween(220, easing = ChatMotion.easeOut)) }
        launch { lift.animateTo(if (tall) 1.01f else 1.035f, ChatMotion.lift()) }
        launch { menu.animateTo(1f, ChatMotion.surface()) }
    }
    fun leave(then: () -> Unit = {}) {
        if (leaving) return
        leaving = true
        scope.launch {
            launch { scrim.animateTo(0f, tween(160, easing = ChatMotion.easeOut)) }
            launch { lift.animateTo(1f, ChatMotion.settle()) }
            menu.animateTo(0f, tween(130, easing = ChatMotion.easeOut))
            onDismiss()
            then()
        }
    }
    PredictiveBackHandler(enabled = !leaving) { events ->
        try {
            events.collect { e -> back.snapTo(e.progress) }
            leave()
        } catch (e: CancellationException) {
            scope.launch { back.animateTo(0f, ChatMotion.settle()) }
            throw e
        }
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val screenH = with(density) { maxHeight.toPx() }
        val screenW = with(density) { maxWidth.toPx() }
        Box(
            Modifier
                .fillMaxSize()
                .graphicsLayer { alpha = scrim.value * (1f - 0.35f * back.value) }
                .background(c.scrim)
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { leave() }
                .semantics { contentDescription = "Close message actions" },
        )
        val b = held.bounds
        val originX = if (held.row.mine) 1f else 0f
        Box(
            Modifier
                .offset { IntOffset(b.left.roundToInt(), b.top.roundToInt()) }
                .graphicsLayer {
                    val s = lift.value * (1f - 0.06f * back.value)
                    scaleX = s; scaleY = s
                    transformOrigin = TransformOrigin(originX, 0.5f)
                },
        ) { content() }

        val gap = with(density) { 10.dp.toPx() }
        val margin = with(density) { 16.dp.toPx() }
        // the reaction row sits over the bubble, or under it when the bubble is at the top; the menu makes room for it
        val barH = with(density) { REACTION_BAR.toPx() }
        val barBelow = reactions != null && b.top - gap - barH < margin * 4
        val belowExtra = if (barBelow) barH + gap else 0f
        // a menu with room on neither side covers the row's place, so the row moves under it
        var menuEnd by remember { mutableStateOf(0f) }
        if (reactions != null) {
            Row(
                Modifier
                    .layout { m, k ->
                        val p = m.measure(k.copy(minWidth = 0, minHeight = 0))
                        val y = if (barBelow) b.bottom + gap else (b.top - gap - p.height).let { if (menuEnd > it) menuEnd + gap else it }
                        val x = if (held.row.mine) (b.right - p.width).coerceAtLeast(margin) else b.left.coerceAtMost(screenW - p.width - margin).coerceAtLeast(margin)
                        layout(k.maxWidth, k.maxHeight) { p.place(x.roundToInt(), y.roundToInt()) }
                    }
                    .graphicsLayer {
                        val p = menu.value
                        alpha = p.coerceIn(0f, 1f)
                        val s = (if (leaving) 0.96f + 0.04f * p else 0.9f + 0.1f * p) * (1f - 0.1f * back.value)
                        scaleX = s; scaleY = s
                        translationY = (1f - p) * 6.dp.toPx() * if (barBelow) -1 else 1
                        transformOrigin = TransformOrigin(originX, if (barBelow) 0f else 1f)
                    }
                    .height(REACTION_BAR)
                    .clip(RoundedCornerShape(50))
                    .background(c.menu)
                    .padding(horizontal = 4.dp)
                    .semantics { contentDescription = "Reactions" },
                verticalAlignment = androidx.compose.ui.Alignment.CenterVertically,
            ) {
                REACTIONS.forEachIndexed { i, emoji ->
                    val pop = remember { Animatable(0f) }
                    LaunchedEffect(Unit) { delay(30L + 22L * i); pop.animateTo(1f, tween(200, easing = ChatMotion.easeOut)) }
                    val chosen = reactions.chosen == emoji
                    Box(
                        Modifier.size(44.dp).graphicsLayer { alpha = pop.value; val s = 0.8f + 0.2f * pop.value; scaleX = s; scaleY = s }
                            .clip(RoundedCornerShape(50))
                            .background(if (chosen) c.ink.copy(alpha = if (c.dark) 0.16f else 0.1f) else Color.Transparent)
                            .clickable(role = Role.Button, onClickLabel = if (chosen) "Remove reaction" else "React") { leave { reactions.onPick(emoji) } }
                            .semantics { contentDescription = REACTION_NAMES[i] + if (chosen) ", chosen" else "" },
                        contentAlignment = androidx.compose.ui.Alignment.Center,
                    ) { Text(emoji, style = TextStyle(fontSize = 24.sp, lineHeight = 28.sp)) }
                }
            }
        }
        var below by remember { mutableStateOf(true) }
        val groups = remember(actions) { actions.groupBy { it.group }.values.toList() }
        Column(
            Modifier
                .layout { m, k ->
                    // with large text the whole menu can be taller than the screen: it scrolls inside what there is
                    val p = m.measure(k.copy(minWidth = 0, minHeight = 0, maxHeight = (screenH - margin * 8 - belowExtra).roundToInt().coerceAtLeast(0)))
                    val fits = b.bottom + belowExtra + gap + p.height < screenH - margin * 4
                    below = fits
                    val aboveBar = if (reactions != null && !barBelow) barH + gap else 0f
                    val y = if (fits) b.bottom + belowExtra + gap else (b.top - aboveBar - gap - p.height).coerceAtLeast(margin * 4)
                    val x = if (held.row.mine) (b.right - p.width).coerceAtLeast(margin) else b.left.coerceAtMost(screenW - p.width - margin)
                    menuEnd = if (fits) 0f else y + p.height
                    layout(k.maxWidth, k.maxHeight) { p.place(x.roundToInt(), y.roundToInt()) }
                }
                .width(IntrinsicSize.Max)
                .widthIn(min = 220.dp, max = 280.dp)
                .graphicsLayer {
                    val p = menu.value
                    alpha = p.coerceIn(0f, 1f)
                    val s = (if (leaving) 0.96f + 0.04f * p else 0.9f + 0.1f * p) * (1f - 0.1f * back.value)
                    scaleX = s; scaleY = s
                    translationY = (1f - p) * 6.dp.toPx() * if (below) -1 else 1
                    transformOrigin = TransformOrigin(originX, if (below) 0f else 1f)
                }
                .semantics { contentDescription = "Message actions" }
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(MenuDefaults.GroupSpacing),
        ) {
            val colors = menuItemColors()
            var index = 0
            groups.forEachIndexed { g, items ->
                DropdownMenuGroup(shapes = MenuDefaults.groupShape(g, groups.size), containerColor = c.menu) {
                    items.forEachIndexed { i, action ->
                        val row = remember { Animatable(0f) }
                        val order = index++
                        LaunchedEffect(Unit) { delay(40L + 28L * order); row.animateTo(1f, tween(220, easing = ChatMotion.easeOut)) }
                        DropdownMenuItem(
                            text = { Text(action.label, style = ChatBase.copy(fontSize = 16.sp, lineHeight = 22.sp)) },
                            shape = when {
                                items.size == 1 -> MenuDefaults.standaloneItemShape
                                i == 0 -> MenuDefaults.leadingItemShape
                                i == items.lastIndex -> MenuDefaults.trailingItemShape
                                else -> MenuDefaults.middleItemShape
                            },
                            leadingIcon = { Icon(painterResource(action.icon), contentDescription = null, modifier = Modifier.size(20.dp)) },
                            colors = colors,
                            modifier = Modifier.graphicsLayer { alpha = row.value; translationY = (1f - row.value) * 4.dp.toPx() },
                            onClick = { leave(action.run) },
                        )
                    }
                }
            }
        }
    }
}

private val REACTION_BAR = 52.dp
private val REACTION_NAMES = listOf("Thumbs up", "Thumbs down", "Heart", "Laughing", "Party", "Eyes")
