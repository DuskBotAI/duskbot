package bot.dusk.mobile.ui.home

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.account.AccountPlaces
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.Transport
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.settings.rememberReduceEffects
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.settings.blendTonal
import bot.dusk.mobile.ui.settings.readableWorkspace
import bot.dusk.mobile.ui.shell.pressScale
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** What kind of machine a place is, by what the account says about it, then by how the phone reaches it. */
enum class PlaceKind(@DrawableRes val icon: Int, val noun: String) {
    Cloud(R.drawable.home_cloud, "dusk cloud"),
    Server(R.drawable.place_ic_server, "Server"),
    Mac(R.drawable.home_laptop_mac, "Mac"),
    Desktop(R.drawable.place_ic_desktop, "Computer"),
    Laptop(R.drawable.home_laptop_mac, "Computer"),
}

/** The place's lamp: steady when it answers, breathing while it comes up, dim asleep, hollow when it can't be reached. */
enum class PlaceLamp { Online, Waking, Asleep, Offline, Connecting, Unknown }

@Immutable
data class PlaceView(
    val id: String,
    val name: String,
    val kind: PlaceKind,
    val lamp: PlaceLamp,
    val current: Boolean,
    /** A wake this phone asked for ran out without the place answering. */
    val wakeFailed: Boolean = false,
)

/** Every place on this phone, the current one first. */
@Immutable
data class PlaceBoard(val current: PlaceView?, val others: List<PlaceView>) {
    val all: List<PlaceView> get() = listOfNotNull(current) + others
}

/** The three looks of the top-right place control, picked in a debug lab; [Readout] ships. */
enum class PlaceStyle { Pill, Lamp, Readout }

/**
 * The live board: the place state for the current place, the account's presence for the others (fetched once when this
 * is first shown on a signed-in phone), and any wake this phone started.
 */
@Composable
fun rememberPlaceBoard(dusk: Dusk): PlaceBoard {
    val context = LocalContext.current
    val account = remember { AccountStore.get(context) }
    val state by dusk.state.collectAsStateWithLifecycle()
    val records by dusk.places.places.collectAsStateWithLifecycle()
    val activeId by dusk.places.activeId.collectAsStateWithLifecycle()
    val grant by account.grant.collectAsStateWithLifecycle()
    val accountPlaces by account.places.collectAsStateWithLifecycle()
    val waking by PlaceWake.waking.collectAsStateWithLifecycle()
    val failed by PlaceWake.failed.collectAsStateWithLifecycle()
    LaunchedEffect(grant != null) { if (grant != null && account.places.value == null) account.loadPlaces() }
    return remember(state, records, activeId, accountPlaces, waking, failed) {
        placeBoard(state, records, activeId, accountPlaces, waking, failed)
    }
}

internal fun placeBoard(
    state: PlaceState,
    records: List<PlaceRecord>,
    activeId: String?,
    account: AccountPlaces?,
    waking: Set<String>,
    failed: Set<String>,
): PlaceBoard {
    val views = records.map { r ->
        val current = r.id == activeId
        val lamp = when {
            r.id in waking -> PlaceLamp.Waking
            current -> lampOf(state)
            else -> accountLamp(r, account)
        }
        PlaceView(r.id, placeName(r), kindOf(r, account), lamp, current, wakeFailed = r.id in failed)
    }
    return PlaceBoard(views.firstOrNull { it.current }, views.filterNot { it.current }.sortedBy { it.name.lowercase() })
}

private fun lampOf(state: PlaceState): PlaceLamp = when (state) {
    is PlaceState.Ready -> PlaceLamp.Online
    is PlaceState.Asleep -> if (state.state == "waking") PlaceLamp.Waking else PlaceLamp.Asleep
    is PlaceState.Connecting -> PlaceLamp.Connecting
    is PlaceState.Unreachable, is PlaceState.Refused, is PlaceState.Gone -> PlaceLamp.Offline
    PlaceState.NoPlace -> PlaceLamp.Unknown
}

private fun accountLamp(r: PlaceRecord, account: AccountPlaces?): PlaceLamp {
    account ?: return PlaceLamp.Unknown
    account.computers.firstOrNull { it.environmentId != null && it.environmentId == r.environmentId }?.let {
        return when (it.presence) { "online" -> PlaceLamp.Online; "asleep" -> PlaceLamp.Asleep; else -> PlaceLamp.Offline }
    }
    val origin = r.origin?.trimEnd('/') ?: return PlaceLamp.Unknown
    account.clouds.firstOrNull { it.origin?.trimEnd('/') == origin }?.let { return if (it.asleep) PlaceLamp.Asleep else PlaceLamp.Online }
    account.teams.firstOrNull { it.origin?.trimEnd('/') == origin }?.let { return if (it.asleep) PlaceLamp.Asleep else PlaceLamp.Online }
    return PlaceLamp.Unknown
}

internal fun kindOf(r: PlaceRecord, account: AccountPlaces?): PlaceKind {
    account?.computers?.firstOrNull { it.environmentId != null && it.environmentId == r.environmentId }?.let {
        return when (it.kind) {
            "vps", "linux" -> PlaceKind.Server
            "mac" -> PlaceKind.Mac
            "windows" -> PlaceKind.Desktop
            else -> PlaceKind.Laptop
        }
    }
    val routes = r.routes
    val locals = routes.filterIsInstance<Transport.Local>()
    if (locals.isNotEmpty()) return if (locals.any { it.net == "hosted" }) PlaceKind.Server else PlaceKind.Laptop
    val hosts = routes.filterIsInstance<Transport.Https>().map { it.url } + listOfNotNull(r.origin)
    if (hosts.isEmpty()) return PlaceKind.Laptop
    return if (hosts.any { duskHosted(it) }) PlaceKind.Cloud else PlaceKind.Server
}

private fun duskHosted(url: String): Boolean {
    val host = url.substringAfter("://").substringBefore('/').substringBefore(':').lowercase()
    return host == "dusk.bot" || host.endsWith(".dusk.bot")
}

internal fun placeName(r: PlaceRecord): String =
    readableWorkspace(r.label) ?: if (r.isComputer) "Your computer" else "Your dusk cloud"

/** The word under or beside a place's name. */
fun PlaceView.statusWord(): String = when (lamp) {
    // the current place answered this phone just now; any other is only known to check in with the account
    PlaceLamp.Online -> if (current) "Connected" else "Online"
    PlaceLamp.Waking -> "Waking up"
    PlaceLamp.Asleep -> "Asleep"
    PlaceLamp.Offline -> if (kind == PlaceKind.Cloud) "Not running" else "Not connected"
    PlaceLamp.Connecting -> "Connecting"
    PlaceLamp.Unknown -> "On this phone"
}

/**
 * Wakes a sleeping dusk cloud from this phone: asks the cloud itself, then the account, and checks every 3s for up to
 * two minutes; once it answers, the place reconnects. Runs on the app's scope, so closing the sheet doesn't stop it.
 */
object PlaceWake {
    private val _waking = MutableStateFlow<Set<String>>(emptySet())
    val waking: StateFlow<Set<String>> = _waking.asStateFlow()
    private val _failed = MutableStateFlow<Set<String>>(emptySet())
    val failed: StateFlow<Set<String>> = _failed.asStateFlow()

    fun wake(app: DuskApplication, dusk: Dusk, placeId: String) {
        if (placeId in _waking.value) return
        val asleep = dusk.state.value as? PlaceState.Asleep ?: return
        if (asleep.record.id != placeId) return
        _failed.update { it - placeId }
        _waking.update { it + placeId }
        app.appScope.launch {
            var woke = false
            try {
                val api = asleep.session.api
                val asked = runCatching { api.send("POST", "/api/cloud/wake", timeoutMs = WAKE_ASK_MS) }.isSuccess
                if (!asked) runCatching { AccountStore.get(app).accountClient().wakeCloud() }
                repeat(WAKE_CHECKS) {
                    delay(WAKE_CHECK_MS)
                    if (dusk.places.activeId.value != placeId) return@launch
                    if (runCatching { api.send("GET", "/api/auth/session", background = true, timeoutMs = WAKE_ASK_MS) }.isSuccess) {
                        woke = true
                        dusk.connect(placeId)
                        return@launch
                    }
                }
            } finally {
                _waking.update { it - placeId }
                if (!woke && dusk.places.activeId.value == placeId && dusk.state.value is PlaceState.Asleep) _failed.update { it + placeId }
            }
        }
    }

    private const val WAKE_ASK_MS = 10_000L
    private const val WAKE_CHECK_MS = 3_000L
    private const val WAKE_CHECKS = 40
}

/**
 * The place's own glyph with its lamp set into the lower right corner, cut out of [ground] so it reads as part of the
 * machine. While waking or connecting the lamp breathes; everything else holds still.
 */
@Composable
fun PlaceGlyph(kind: PlaceKind, lamp: PlaceLamp, size: Dp, ground: Color, modifier: Modifier = Modifier, tint: Color = DuskTheme.colors.ink) {
    val c = DuskTheme.colors
    val reduce = rememberReduceEffects()
    val lampSize = (size.value * 0.36f).coerceAtLeast(7f).dp
    val cut = (lampSize.value * 0.28f).coerceAtLeast(2f).dp
    val color by animateColorAsState(
        when (lamp) {
            PlaceLamp.Online, PlaceLamp.Waking -> c.success
            PlaceLamp.Asleep, PlaceLamp.Connecting -> c.ink.copy(alpha = 0.34f)
            PlaceLamp.Offline, PlaceLamp.Unknown -> Color.Transparent
        },
        DuskMotion.fadeBase(),
        label = "lamp",
    )
    val breathing = !reduce && (lamp == PlaceLamp.Waking || lamp == PlaceLamp.Connecting)
    val breath = if (breathing) {
        val t = rememberInfiniteTransition(label = "breath")
        t.animateFloat(1f, 0.3f, infiniteRepeatable(tween(BREATH_MS, easing = DuskMotion.easeInOutB), RepeatMode.Reverse), label = "breath").value
    } else 1f
    Box(modifier.size(size + cut)) {
        Icon(painterResource(kind.icon), null, Modifier.size(size).align(Alignment.TopStart), tint = tint)
        if (lamp != PlaceLamp.Unknown) {
            Box(
                Modifier.align(Alignment.BottomEnd).offset(x = cut / 2, y = cut / 2).size(lampSize + cut * 2).background(ground, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    Modifier.size(lampSize).graphicsLayer { alpha = breath }
                        .then(if (lamp == PlaceLamp.Offline) Modifier.border(1.5.dp, c.ink.copy(alpha = 0.34f), CircleShape) else Modifier)
                        .background(color, CircleShape),
                )
            }
        }
    }
}

private const val BREATH_MS = 900

/** The ground the place pill and card are drawn on, also the lamp's cutout colour: white in light, #1F1F1F in dark. */
@Composable
internal fun pillGround(): Color = DuskTheme.colors.let { if (it.dark) PILL_DARK else it.composer }

private val PILL_DARK = Color(0xFF1F1F1F)

/**
 * The header pill's surface: an opaque fill, a 1px edge (ink 8% light, white 6% dark) and, in light only, a soft two
 * layer drop. The place card uses the same surface, so the pill reads as growing into it.
 */
@Composable
fun Modifier.placeSurface(shape: Shape): Modifier {
    val c = DuskTheme.colors
    val lifted = if (c.dark) this else this
        .dropShadow(shape, Shadow(radius = 12.dp, spread = (-1).dp, offset = DpOffset(0.dp, 4.dp), color = c.ink, alpha = 0.08f))
        .dropShadow(shape, Shadow(radius = 4.dp, spread = (-2).dp, offset = DpOffset(0.dp, 2.dp), color = c.ink, alpha = 0.06f))
    return lifted.clip(shape).background(pillGround()).border(1.dp, if (c.dark) Color(0xFFF5F5F5).copy(alpha = 0.06f) else c.ink.copy(alpha = 0.08f), shape)
}

/**
 * The connected place, top right of Home, on a glass pill. [style] picks the look; every one opens the place sheet and
 * speaks "{name}, {status}. Place and status".
 */
@Composable
fun PlaceControl(view: PlaceView?, style: PlaceStyle, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val interaction = remember { MutableInteractionSource() }
    val name = view?.name ?: "dusk bot"
    val status = view?.statusWord()
    val kind = view?.kind ?: PlaceKind.Cloud
    val lamp = view?.lamp ?: PlaceLamp.Unknown
    val ground = pillGround()
    val base = modifier
        .pressScale(interaction)
        .placeSurface(CircleShape)
        .clickable(interaction, ripple(), role = Role.Button, onClickLabel = "Show place") { haptics.play(Haptic.Light); onClick() }
        .semantics(mergeDescendants = true) { contentDescription = if (status != null) "$name, $status" else name }
    when (style) {
        PlaceStyle.Lamp -> Box(base.size(DuskSize.roundButton), contentAlignment = Alignment.Center) {
            PlaceGlyph(kind, lamp, 22.dp, ground, Modifier.offset(x = 1.dp, y = 1.dp))
        }
        PlaceStyle.Pill -> Row(
            base.height(40.dp).padding(start = 11.dp, end = 15.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            PlaceGlyph(kind, lamp, 18.dp, ground)
            SwapText(name, DuskType.chatTitle.copy(fontSize = 15.sp, lineHeight = 20.sp), c.ink, Modifier.widthIn(max = 150.dp))
        }
        PlaceStyle.Readout -> Row(
            base.heightIn(min = DuskSize.roundButton).padding(start = 12.dp, end = 16.dp, top = 5.dp, bottom = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            PlaceGlyph(kind, lamp, 20.dp, ground)
            Column(Modifier.widthIn(max = 150.dp)) {
                SwapText(name, DuskType.chatTitle.copy(fontSize = 14.sp, lineHeight = 17.sp), c.ink)
                SwapText(status ?: "", DuskType.detail.copy(fontSize = 12.sp, lineHeight = 15.sp), c.inkSecondary)
            }
        }
    }
}

/** A short label that swaps by rising out as the new one rises in, so a place or status change reads as a change. */
@Composable
private fun SwapText(text: String, style: androidx.compose.ui.text.TextStyle, color: Color, modifier: Modifier = Modifier) {
    AnimatedContent(
        text,
        modifier,
        transitionSpec = {
            (fadeIn(DuskMotion.fadeBase()) + slideInVertically(tween(DuskMotion.base, easing = DuskMotion.easeOutB)) { it / 3 }) togetherWith
                (fadeOut(DuskMotion.fadeFast()) + slideOutVertically(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) { -it / 3 })
        },
        label = "swap",
    ) { t -> Text(t, style = style, color = color, maxLines = 1, overflow = TextOverflow.Ellipsis) }
}

/**
 * The place card the top-right control opens into: what the current place is doing in one sentence and the one thing
 * that helps (wake it, try again), then the other places on this phone, linking another computer, and the places part
 * of Settings. It draws its content at full size from the top right, so while it grows out of the control the edges
 * reveal it rather than squeeze it.
 */
@Composable
fun PlaceCard(
    board: PlaceBoard,
    onSwitch: (String) -> Unit,
    onWake: (String) -> Unit,
    onRetry: () -> Unit,
    onLink: (() -> Unit)?,
    onManage: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    Column(modifier.heightIn(max = 560.dp).verticalScroll(rememberScrollState()).padding(top = 20.dp, bottom = 10.dp)) {
        board.current?.let { PlaceHeader(it, onWake = { haptics.play(Haptic.Light); onWake(it.id) }, onRetry = { haptics.play(Haptic.Light); onRetry() }) }
        if (board.others.isNotEmpty()) {
            Text("Switch to", style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(start = 24.dp, top = 22.dp, bottom = 4.dp))
            board.others.forEach { p ->
                CardRow(
                    p.name,
                    detail = p.statusWord(),
                    leading = { PlaceGlyph(p.kind, p.lamp, 20.dp, pillGround(), tint = c.inkSecondary) },
                    label = "Switch to ${p.name}, ${p.statusWord()}",
                ) { haptics.play(Haptic.Selection); onSwitch(p.id) }
            }
        }
        Box(Modifier.padding(horizontal = 24.dp, vertical = 10.dp).fillMaxWidth().height(1.dp).background(c.ink.copy(alpha = 0.06f)))
        if (onLink != null) CardRow("Link another computer", leading = { CardIcon(R.drawable.place_ic_add) }, onClick = onLink)
        CardRow("Places in settings", leading = { CardIcon(R.drawable.place_ic_settings) }, onClick = onManage)
    }
}

@Composable
private fun CardIcon(@DrawableRes icon: Int) {
    Box(Modifier.size(22.dp), contentAlignment = Alignment.Center) {
        Icon(painterResource(icon), null, Modifier.size(20.dp), tint = DuskTheme.colors.inkSecondary)
    }
}

/** A plain row inside the card: no fill of its own, a ripple, 52 tall. */
@Composable
private fun CardRow(text: String, detail: String? = null, leading: @Composable () -> Unit, label: String? = null, onClick: () -> Unit) {
    val c = DuskTheme.colors
    Row(
        Modifier.fillMaxWidth().heightIn(min = DuskSize.groupedRow).padding(horizontal = 8.dp).clip(RoundedCornerShape(16.dp))
            .clickable(role = Role.Button, onClick = onClick).padding(horizontal = 16.dp, vertical = 6.dp)
            .then(if (label != null) Modifier.semantics(mergeDescendants = true) { contentDescription = label } else Modifier),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        leading()
        Column(Modifier.weight(1f)) {
            Text(text, style = DuskType.rowPreview.copy(fontSize = 16.sp, lineHeight = 21.sp), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (detail != null) Text(detail, style = DuskType.detail, color = c.inkSecondary, maxLines = 1)
        }
    }
}

@Composable
private fun PlaceHeader(view: PlaceView, onWake: () -> Unit, onRetry: () -> Unit) {
    val c = DuskTheme.colors
    val (sentence, action) = when (view.lamp) {
        PlaceLamp.Online -> "Connected. Your bots answer from here." to null
        PlaceLamp.Waking -> "Waking up. It usually takes under a minute." to null
        PlaceLamp.Asleep -> if (view.wakeFailed) {
            "It didn't wake up yet. Try again in a moment." to ("Wake it" to onWake)
        } else if (view.kind == PlaceKind.Cloud) {
            "Asleep to save power. Wake it to reach your bots." to ("Wake it" to onWake)
        } else {
            "Asleep. It answers again when the computer wakes." to null
        }
        PlaceLamp.Connecting -> "Connecting\u2026" to null
        PlaceLamp.Offline -> "This phone can't reach it right now. It keeps trying by itself." to ("Try again" to onRetry)
        PlaceLamp.Unknown -> "Saved on this phone." to null
    }
    Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Box(Modifier.size(52.dp).background(c.tonal, CircleShape), contentAlignment = Alignment.Center) {
                PlaceGlyph(view.kind, view.lamp, 24.dp, pillGround().blendTonal(c.tonal), Modifier.offset(x = 1.dp, y = 1.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(view.name, style = DuskType.emptyTitle.copy(fontSize = 19.sp, lineHeight = 24.sp, fontWeight = FontWeight(600)), color = c.ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(view.kind.noun, style = DuskType.detail, color = c.inkSecondary)
            }
        }
        AnimatedContent(
            sentence,
            transitionSpec = { fadeIn(DuskMotion.fadeBase()) togetherWith fadeOut(DuskMotion.fadeFast()) },
            label = "sentence",
        ) { s ->
            Text(s, style = DuskType.emptyBody, color = c.inkSecondary, modifier = Modifier.padding(top = 14.dp).semantics { liveRegion = LiveRegionMode.Polite })
        }
        if (action != null) {
            PrimaryButton(
                action.first,
                action.second,
                Modifier.fillMaxWidth().padding(top = 16.dp),
                icon = if (action.first == "Wake it") R.drawable.place_ic_power else R.drawable.onb_ic_refresh,
            )
        }
    }
}

/** The style the debug lab picked, else the shipped one. */
@Composable
fun rememberPlaceStyle(): PlaceStyle {
    val context = LocalContext.current
    val prefs = remember { PhonePrefs.get(context) }
    val style by prefs.placeStyle.collectAsStateWithLifecycle()
    return style
}
