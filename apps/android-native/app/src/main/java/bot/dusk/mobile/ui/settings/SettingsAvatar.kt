package bot.dusk.mobile.ui.settings

import androidx.activity.compose.BackHandler
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.account.Account
import bot.dusk.core.account.AvatarSave
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import coil3.compose.AsyncImage
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.put
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/**
 * Your avatar: the account's face, drawn from a seed or the photo of its sign-in. Shuffle rolls a new drawing; Save
 * keeps it on the account, and on the computer this phone is on when that computer shows this account's face.
 */
@Composable
internal fun AvatarPane(session: PlaceSession?, account: AccountStore, onBack: () -> Unit) {
    val grant by account.grant.collectAsStateWithLifecycle()
    val me = grant?.account
    if (me == null) {
        SettingsPage("Your avatar", onBack) {
            item("out") { SettingsSection { NoticeRow("You're signed out", "Sign in to dusk cloud to choose an avatar.", null, {}) } }
        }
        return
    }
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val hasPhoto = me.avatarUrl != null
    val start = remember(me.id) { UserAvatar.plainChoice(UserAvatar.parseChoice(me.avatar), hasPhoto) }
    var choice by remember(me.id) { mutableStateOf(start) }
    val suggested = remember(me.id) { List(SUGGESTIONS) { UserAvatar.newSeed() } }
    var rolled by remember(me.id) {
        mutableStateOf(me.avatar?.takeIf { it.startsWith("g:") }?.removePrefix("g:")?.takeIf { it !in suggested })
    }
    var saving by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }

    fun pick(next: String?) {
        haptics.play(Haptic.Selection)
        choice = next
        failed = false
    }

    val swatches = buildList {
        add(Swatch("default", if (hasPhoto) "drawn" else null, me.id, "Your first avatar"))
        rolled?.let { add(Swatch("g:$it", "g:$it", it, "Shuffled avatar")) }
        suggested.take(if (rolled != null) SUGGESTIONS - 1 else SUGGESTIONS).forEachIndexed { i, seed -> add(Swatch("g:$seed", "g:$seed", seed, "Avatar ${i + 1}")) }
    }

    val save: () -> Unit = save@{
        if (saving) return@save
        saving = true
        failed = false
        haptics.play(Haptic.Light)
        scope.launch {
            val outcome = account.accountClient().setAvatar(choice)
            if (outcome != AvatarSave.Saved) {
                haptics.play(Haptic.Error)
                failed = true
                saving = false
                return@launch
            }
            session?.let { mirrorFace(it, me, choice) }
            haptics.play(Haptic.Success)
            saving = false
            onBack()
        }
    }

    // the face is mirrored to the place after the account saves it: stay until both are done
    BackHandler(saving) {}
    SettingsPage("Your avatar", { if (!saving) onBack() }) {
        item("preview") {
            Column(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                AccountFace(me.copy(avatar = choice), 96.dp)
                Row(
                    Modifier
                        .heightIn(min = DuskSize.touch)
                        .clip(DuskShapes.capsule)
                        .background(c.tonal)
                        .clickable(enabled = !saving, role = Role.Button) { pick("g:${UserAvatar.newSeed().also { rolled = it }}") }
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(painterResource(R.drawable.onb_ic_refresh), null, Modifier.size(18.dp), tint = c.ink)
                    Text("Shuffle", style = DuskType.quietButton, color = c.ink)
                }
            }
        }
        item("swatches") {
            Row(
                Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(c.menu).padding(12.dp)
                    .selectableGroup().semantics { contentDescription = "Avatars to choose from" },
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                swatches.forEach { swatch ->
                    val on = choice == swatch.choice
                    Box(
                        Modifier
                            .weight(1f)
                            .aspectRatio(1f)
                            .heightIn(min = DuskSize.touch)
                            .clip(CircleShape)
                            .background(if (on) c.ink.copy(alpha = 0.08f) else Color.Transparent)
                            .then(if (on) Modifier.border(2.dp, c.ink.copy(alpha = 0.35f), CircleShape) else Modifier)
                            .selectable(on, enabled = !saving, role = Role.RadioButton) { pick(swatch.choice) }
                            .semantics { contentDescription = swatch.label },
                        contentAlignment = Alignment.Center,
                    ) { AvatarDrawing(swatch.seed, 36.dp) }
                }
            }
        }
        me.avatarUrl?.let { url ->
            item("photo") {
                SettingsSection(Modifier.padding(top = 12.dp)) {
                    PhotoRow(url, selected = choice == null, enabled = !saving) { pick(null) }
                }
            }
        }
        item("save") {
            Column(Modifier.padding(horizontal = 16.dp).padding(top = 24.dp)) {
                PrimaryButton("Save", save, Modifier.fillMaxWidth(), enabled = choice != start && !saving, busy = saving)
                if (failed) {
                    Text(
                        "Your avatar wasn't saved. Check your connection, then try again.",
                        style = DuskType.detail,
                        color = c.danger,
                        modifier = Modifier.padding(top = 8.dp, start = 4.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                    )
                }
            }
        }
    }
}

private data class Swatch(val key: String, val choice: String?, val seed: String, val label: String)

private const val SUGGESTIONS = 5

/** The sign-in photo as a choice: the photo, its source in words, and the check when chosen. */
@Composable
private fun PhotoRow(url: String, selected: Boolean, enabled: Boolean, onSelect: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val label = when (UserAvatar.photoSource(url)) {
        "google" -> "Use my Google photo"
        "x" -> "Use my X photo"
        else -> "Use my photo"
    }
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, c.menu)
            .selectable(selected, source, ripple(color = c.ink), enabled = enabled, role = Role.RadioButton, onClick = onSelect)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(32.dp).clip(CircleShape).background(c.tonal))
        Text(label, style = RowLabel, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
        if (selected) Icon(painterResource(R.drawable.onb_ic_check), null, Modifier.size(20.dp), tint = c.accent)
    }
}

/** The account's face at [size]: its photo, or its drawing (shared/user-avatar.ts userAvatarFace). */
@Composable
internal fun AccountFace(account: Account, size: Dp, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    val face = UserAvatar.face(account.id, account.avatarUrl, account.avatar)
    Box(modifier.size(size).clip(CircleShape).background(c.tonal), contentAlignment = Alignment.Center) {
        when (face) {
            is UserAvatar.Face.Photo -> AsyncImage(model = face.url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(size))
            is UserAvatar.Face.Drawn -> AvatarDrawing(face.seed, size)
        }
    }
}

/** A drawn head in a circle: whole device pixels per cell, the tile filling the margin, so it stays crisp at any size. */
@Composable
internal fun AvatarDrawing(seed: String, size: Dp, modifier: Modifier = Modifier) {
    val art = remember(seed) { UserAvatar.draw(seed) }
    Canvas(modifier.size(size).clip(CircleShape)) {
        val cell = max(1f, floor(this.size.minDimension / art.size))
        val pad = (this.size.minDimension - cell * art.size) / 2f
        drawRect(Color(art.tile))
        for (y in 0 until art.size) {
            for (x in 0 until art.size) {
                val ink = art.cells[y * art.size + x]
                if (ink != art.tile) drawRect(Color(ink), Offset(pad + x * cell, pad + y * cell), Size(cell, cell))
            }
        }
    }
}

/** Copies the new face to the computer's profile when that computer shows this account's face, as the old app did. */
private suspend fun mirrorFace(session: PlaceSession, me: Account, choice: String?) {
    val config = session.settings.state.value.config ?: return
    if (config["team"].let { it is JsonObject || (it is JsonPrimitive && it.booleanOrNull == true) }) return
    val shown = (config["profile"] as? JsonObject)?.get("accountFace") as? JsonObject ?: return
    if ((shown["id"] as? JsonPrimitive)?.contentOrNull != me.id) return
    val face = buildJsonObject {
        put("id", me.id)
        put("email", me.email)
        me.avatarUrl?.let { put("avatarUrl", it) }
        choice?.let { put("avatar", it) }
    }
    try {
        session.settings.setAccountFace(face)
    } catch (e: DuskException) {
        android.util.Log.w("Dusk", "account face: ${e.javaClass.simpleName} ${e.detail}")
    }
}

/**
 * The person's avatar choices and the seeded head drawing, ported from shared/user-avatar.ts: the same seed draws the
 * same head on every device, so the numbers and the order random draws are taken in must stay as they are there.
 */
internal object UserAvatar {
    private val CHOICE = Regex("^(?:photo|drawn|g:[a-z0-9]{1,16})$")

    fun parseChoice(value: String?): String? = value?.takeIf { CHOICE.matches(it) }

    /** The same choice in its shortest form: null wherever it shows the default face. */
    fun plainChoice(choice: String?, hasPhoto: Boolean): String? = when {
        choice == "photo" -> null
        choice == "drawn" && !hasPhoto -> null
        else -> choice
    }

    fun newSeed(random: () -> Double = { kotlin.random.Random.nextDouble() }): String =
        buildString { repeat(8) { append(floor(random() * 36).toInt().toString(36)) } }

    sealed interface Face {
        data class Photo(val url: String) : Face
        data class Drawn(val seed: String) : Face
    }

    fun face(id: String, avatarUrl: String?, avatar: String?): Face {
        val choice = parseChoice(avatar)
        if (choice != null && choice.startsWith("g:")) return Face.Drawn(choice.removePrefix("g:"))
        if (choice != "drawn" && avatarUrl != null) return Face.Photo(avatarUrl)
        return Face.Drawn(id)
    }

    fun photoSource(url: String): String? {
        val host = runCatching { Uri.parse(url).host }.getOrNull() ?: return null
        return when {
            host.endsWith("googleusercontent.com") -> "google"
            host.endsWith("twimg.com") -> "x"
            else -> "other"
        }
    }

    class Pixels(val size: Int, val cells: IntArray, val tile: Int)

    private fun hash(text: String): Int {
        var h = 2166136261L.toInt()
        for (ch in text) {
            h = h xor ch.code
            h *= 16777619
        }
        return h
    }

    /** mulberry32, as JavaScript computes it in 32-bit integers. */
    fun seededRandom(seed: String): () -> Double {
        var a = hash(seed).let { if (it == 0) 1 else it }
        return {
            a += 0x6d2b79f5
            var t = (a xor (a ushr 15)) * (1 or a)
            t = (t + ((t xor (t ushr 7)) * (61 or t))) xor t
            ((t xor (t ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
        }
    }

    private fun toLinear(c: Double) = if (c <= 0.04045) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
    private fun toGamma(c: Double) = if (c <= 0.0031308) 12.92 * c else 1.055 * c.pow(1 / 2.4) - 0.055

    private fun oklab(hex: String): DoubleArray {
        val (r, g, b) = listOf(1, 3, 5).map { toLinear(hex.substring(it, it + 2).toInt(16) / 255.0) }
        val l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
        val m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
        val s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        return doubleArrayOf(
            0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
        )
    }

    /** An OKLCH colour as hex, chroma eased down until it fits sRGB, hue held. */
    private fun oklch(lightness: Double, chroma: Double, hue: Double): String {
        var c = chroma
        while (c >= 0) {
            val a = c * cos(hue)
            val b = c * sin(hue)
            val l = (lightness + 0.3963377774 * a + 0.2158037573 * b).pow(3)
            val m = (lightness - 0.1055613458 * a - 0.0638541728 * b).pow(3)
            val s = (lightness - 0.0894841775 * a - 1.291485548 * b).pow(3)
            val rgb = doubleArrayOf(
                4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
            )
            if (rgb.all { it >= -0.0005 && it <= 1.0005 }) {
                return "#" + rgb.joinToString("") { v -> jsRound(toGamma(min(1.0, max(0.0, v))) * 255).toString(16).padStart(2, '0') }
            }
            c -= 0.004
        }
        return "#808080"
    }

    /** Math.round: halves go up. */
    private fun jsRound(v: Double): Long = floor(v + 0.5).toLong()

    private fun hueOf(hex: String): Double = oklab(hex).let { atan2(it[2], it[1]) }
    private fun lightnessOf(hex: String): Double = oklab(hex)[0]
    private fun distance(x: String, y: String): Double {
        val p = oklab(x)
        val q = oklab(y)
        return hypot(hypot(p[0] - q[0], p[1] - q[1]), p[2] - q[2])
    }

    private const val INK = "#1f1a2b"
    private const val WHITE = "#fbf7f0"
    private const val GOLD = "#f2c14e"
    private const val RED = "#ef6f6c"

    private class Skin(val name: String, val family: String, val fill: String, val side: String, val ink: String)
    private class Tile(val name: String, val family: String, val color: String)

    private fun skin(name: String, family: String, fill: String, ink: String = INK) =
        Skin(name, family, fill, oklch(lightnessOf(fill) - 0.07, 0.11, hueOf(fill)), ink)

    private val SKINS: List<Pair<Skin, Double>> by lazy {
        listOf(
            skin("lilac", "lilac", "#b99af2") to 10.0, skin("peach", "peach", "#f6b183") to 10.0, skin("lime", "lime", "#a6dd6c") to 10.0,
            skin("sky", "sky", "#7cc6f2") to 10.0, skin("rose", "rose", "#f4a0c4") to 10.0, skin("lemon", "lemon", "#f6dc62") to 6.0,
            skin("mint", "mint", "#86dcc0") to 2.0, skin("chalk", "chalk", "#ece7f4") to 2.0, skin("ink", "night", "#3a3760", WHITE) to 1.5,
            skin("ember", "rose", "#ef7f6a") to 1.5, skin("gold", "lemon", "#e9b949") to 1.0,
        )
    }

    private fun lightTile(name: String, from: String) = Tile(name, name, oklch(0.94, 0.035, hueOf(from)))
    private fun deepTile(name: String, family: String, from: String) = Tile(name, "deep-$family", oklch(0.36, 0.08, hueOf(from)))

    private val TILES: List<Tile> by lazy {
        listOf(
            lightTile("lilac", "#b99af2"), lightTile("sky", "#7cc6f2"), lightTile("lime", "#a6dd6c"), lightTile("peach", "#f6b183"),
            lightTile("rose", "#f4a0c4"), lightTile("lemon", "#f6dc62"),
            deepTile("dusk", "lilac", "#b99af2"), deepTile("sea", "sky", "#7cc6f2"), deepTile("moss", "lime", "#a6dd6c"), deepTile("plum", "rose", "#f4a0c4"),
        )
    }

    private fun readable(head: Skin, tile: Tile): Boolean =
        head.family != tile.family && "deep-${head.family}" != tile.family && distance(head.fill, tile.color) >= 0.14 &&
            abs(lightnessOf(head.ink) - lightnessOf(head.fill)) >= 0.4

    private class Head(val top: Int, val widths: IntArray, val shift: IntArray? = null)

    private val HEADS: List<Pair<String, Head>> = listOf(
        "round" to Head(3, intArrayOf(3, 5, 6, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3)),
        "tall" to Head(1, intArrayOf(4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5)),
        "wide" to Head(5, intArrayOf(6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7)),
        "pointy" to Head(1, intArrayOf(1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 6, 6)),
        "angular" to Head(3, intArrayOf(3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3)),
        "block" to Head(3, intArrayOf(6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6)),
        "lean" to Head(2, intArrayOf(4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5), intArrayOf(2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0)),
    )
    private val MOODS = listOf(
        "chill" to 4.0, "smirk" to 4.0, "side-eye" to 4.0, "determined" to 3.0, "sleepy" to 3.0, "mischief" to 3.0, "shades" to 3.0,
        "unimpressed" to 3.0, "wink" to 2.0, "shout" to 1.5, "monocle" to 1.0,
    )
    private val GEAR = listOf(
        "none" to 6.0, "headphones" to 2.0, "cap" to 2.0, "visor" to 1.5, "bandana" to 2.0, "antenna" to 1.5, "earring" to 2.0,
        "beanie" to 1.5, "crown" to 0.4, "halo" to 0.4,
    )

    private class Picker(val random: () -> Double) {
        fun <T> pick(items: List<T>): T = items[floor(random() * items.size).toInt()]
        fun <T> weighted(items: List<Pair<T, Double>>): T {
            var roll = random() * items.sumOf { it.second }
            for ((item, w) in items) {
                roll -= w
                if (roll < 0) return item
            }
            return items.last().first
        }
    }

    private const val N = 16

    /** The person's head for a seed (shared/user-avatar.ts drawUserAvatar), as ARGB cells row by row. */
    fun draw(seed: String): Pixels {
        val random = seededRandom("heads:$seed")
        val r = Picker(random)
        val shape = r.pick(HEADS.map { it.first })
        val headShape = HEADS.first { it.first == shape }.second
        val top = headShape.top
        val shift = headShape.shift
        val head = r.weighted(SKINS)
        val mood = r.weighted(MOODS)
        var gear = r.weighted(GEAR)
        if (shape == "pointy" && gear in setOf("cap", "beanie", "headphones", "crown")) gear = "earring"
        val fits = TILES.filter { readable(head, it) }
        val tile = if (fits.isNotEmpty()) r.pick(fits) else TILES[6]
        val g = Array(N) { arrayOfNulls<String>(N) }
        fun set(x: Int, y: Int, c: String) { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c }
        fun paint(x: Int, y: Int, c: String) { if (x >= 0 && y >= 0 && x < N && y < N && g[y][x] != null) g[y][x] = c }

        headShape.widths.forEachIndexed { i, hw ->
            val s = shift?.getOrNull(i) ?: 0
            for (x in 8 - hw + s until 8 + hw + s) set(x, top + i, head.fill)
        }
        for (y in top + 2 until N) {
            val row = g[y]
            val last = row.indices.lastOrNull { row[it] != null } ?: -1
            if (last >= 0) row[last] = head.side
        }

        val ey = max(top + 3, 7)
        val mid = 8 + (shift?.getOrNull(ey - top) ?: 0)
        val pointy = shape == "pointy"
        val lx = if (pointy) mid - 3 else mid - 4
        val rx = if (pointy) mid + 1 else mid + 2
        val fey = if (pointy) 8 else ey
        val my = if (pointy) 12 else ey + 4
        val cx = mid
        val ink = head.ink
        fun eye(x: Int, kind: String) {
            when (kind) {
                "dot" -> { paint(x, fey, ink); paint(x + 1, fey, ink) }
                "tall" -> for ((dx, dy) in SQUARE) paint(x + dx, fey + dy, ink)
                "line" -> { paint(x, fey + 1, ink); paint(x + 1, fey + 1, ink) }
                "lid" -> { paint(x, fey, ink); paint(x + 1, fey, ink); paint(x, fey + 1, WHITE); paint(x + 1, fey + 1, ink) }
                "white" -> for ((dx, dy) in SQUARE) paint(x + dx, fey + dy, WHITE)
            }
        }
        fun brow(x: Int, slope: Int) {
            paint(x, fey - 2 + (if (slope > 0) 1 else 0), ink)
            paint(x + 1, fey - 2 + (if (slope < 0) 1 else 0), ink)
        }
        fun mouth(kind: String) {
            val y = my
            when (kind) {
                "flat" -> { paint(cx - 1, y, ink); paint(cx, y, ink) }
                "smirk" -> { paint(cx - 1, y, ink); paint(cx, y, ink); paint(cx + 1, y - 1, ink) }
                "grin" -> { for (x in cx - 2 until cx + 2) paint(x, y, WHITE); paint(cx - 3, y - 1, ink); paint(cx + 2, y - 1, ink) }
                "o" -> for ((dx, dy) in listOf(-1 to 0, 0 to 0, -1 to 1, 0 to 1)) paint(cx + dx, y + dy, ink)
                "tongue" -> { paint(cx - 1, y, ink); paint(cx, y, ink); paint(cx + 1, y, ink); paint(cx, y + 1, RED) }
            }
        }
        val side = if (random() < 0.5) 0 else 1
        when (mood) {
            "chill" -> { eye(lx, "dot"); eye(rx, "dot"); mouth(r.pick(listOf("flat", "smirk"))) }
            "smirk" -> { eye(lx, "tall"); eye(rx, "tall"); mouth("smirk") }
            "side-eye" -> {
                for (x in listOf(lx, rx)) { eye(x, "white"); paint(x + side, fey, ink); paint(x + side, fey + 1, ink) }
                mouth(r.pick(listOf("flat", "smirk")))
            }
            "determined" -> { eye(lx, "tall"); eye(rx, "tall"); brow(lx, 1); brow(rx, -1); mouth("flat") }
            "sleepy" -> { eye(lx, "line"); eye(rx, "line"); mouth(r.pick(listOf("o", "flat"))) }
            "mischief" -> { eye(lx, "lid"); eye(rx, "lid"); brow(rx, -1); mouth("grin") }
            "shades" -> {
                for (x in lx - 1..rx + 2) paint(x, fey, INK)
                for (x in listOf(lx, lx + 1, rx, rx + 1)) paint(x, fey + 1, INK)
                paint(lx, fey, WHITE)
                mouth(r.pick(listOf("smirk", "flat", "grin")))
            }
            "unimpressed" -> { eye(lx, "lid"); eye(rx, "lid"); mouth("flat") }
            "wink" -> { eye(lx, "tall"); eye(rx, "line"); mouth(r.pick(listOf("tongue", "smirk"))) }
            "shout" -> { eye(lx, "tall"); eye(rx, "tall"); brow(lx, 1); brow(rx, -1); mouth("o") }
            "monocle" -> {
                eye(lx, "dot"); eye(rx, "white"); paint(rx, fey + 1, ink)
                for ((dx, dy) in listOf(-1 to 0, -1 to 1, 2 to 0, 2 to 1, 0 to -1, 1 to -1, 0 to 2, 1 to 2)) paint(rx + dx, fey + dy, GOLD)
                paint(rx + 2, fey + 3, GOLD); paint(rx + 2, fey + 4, GOLD); mouth("flat")
            }
        }

        val span = g.getOrNull(top + 1)?.indices?.filter { g[top + 1][it] != null }.orEmpty()
        val left = span.firstOrNull() ?: 4
        val right = span.lastOrNull() ?: 11
        val w = right - left + 1
        val earY = ey + 1
        val tone = r.pick(SKINS.take(6).map { it.first.fill })
        val dark = oklch(lightnessOf(tone) - 0.22, 0.12, hueOf(tone))
        when (gear) {
            "headphones" -> {
                for (x in left..right) set(x, top - 1, INK)
                set(left - 1, top, INK); set(right + 1, top, INK)
                for (y in top + 1 until earY - 1) { set(left - 1, y, INK); set(right + 1, y, INK) }
                for (y in earY - 1..earY + 1) for (x in listOf(left - 2, left - 1, right + 1, right + 2)) set(x, y, tone)
            }
            "cap" -> {
                for (y in top - 1..top + 1) for (x in left..right) set(x, y, if (y == top + 1) dark else tone)
                if (random() < 0.6) { set(right + 1, top, dark); set(right + 2, top, dark); set(right + 2, top + 1, dark) }
                else for (x in left - 3 until left + 2) set(x, top + 1, dark)
            }
            "visor" -> {
                for (x in left..right) set(x, top + 2, tone)
                for (x in left - 2 until left + 3) set(x, top + 3, dark)
            }
            "bandana" -> {
                for (x in left..right) { set(x, top + 1, RED); set(x, top + 2, if (x % 2 != 0) RED else WHITE) }
                set(right + 1, top + 2, RED); set(right + 1, top + 3, RED); set(right + 2, top + 3, RED)
            }
            "antenna" -> {
                val x = left + w / 2
                set(x, top - 1, INK); set(x, top - 2, INK)
                for ((dx, dy) in listOf(0 to -3, 1 to -3, 0 to -4, 1 to -4)) set(x + dx, top + dy, tone)
            }
            "earring" -> { set(right + 1, earY + 1, GOLD); set(right + 1, earY + 2, GOLD) }
            "beanie" -> {
                for (y in top - 2..top + 1) for (x in left..right) set(x, y, if (y == top + 1) dark else tone)
                set(left + w / 2, top - 3, WHITE)
            }
            "crown" -> {
                val x0 = left + w / 2 - 2
                for (x in x0 until x0 + 5) { set(x, top - 1, GOLD); set(x, top - 2, GOLD); if ((x - x0) % 2 == 0) set(x, top - 3, GOLD) }
            }
            "halo" -> for (x in left + 1 until right) set(x, top - 2, GOLD)
        }

        val mirrored = random() < 0.35
        val tileColor = argb(tile.color)
        val cells = IntArray(N * N)
        for (y in 0 until N) for (x in 0 until N) {
            val c = g[y][if (mirrored) N - 1 - x else x]
            cells[y * N + x] = c?.let(::argb) ?: tileColor
        }
        return Pixels(N, cells, tileColor)
    }

    private val SQUARE = listOf(0 to 0, 1 to 0, 0 to 1, 1 to 1)

    private fun argb(hex: String): Int = (0xff000000L or hex.removePrefix("#").toLong(16)).toInt()
}
