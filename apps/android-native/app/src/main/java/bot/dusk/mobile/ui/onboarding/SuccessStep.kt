package bot.dusk.mobile.ui.onboarding

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.core.net.ApiClient
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.onboarding.parts.StillMascot
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import okhttp3.HttpUrl.Companion.toHttpUrl
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/** A bot as the success screen draws it. */
private data class Flyer(val name: String, val color: String?, val body: String?)

/** The new place's bots, read once with the fresh session (`GET /api/bots?messages=0`); empty when it can't be read. */
private suspend fun botsOf(record: PlaceRecord, app: DuskApplication): List<Flyer> {
    val origin = record.origin ?: return emptyList()
    val token = app.dusk.places.token(record.id) ?: return emptyList()
    return runCatching {
        val api = ApiClient(origin.toHttpUrl(), { token })
        val answer = api.decode(JsonObject.serializer(), api.send("GET", "/api/bots", mapOf("messages" to "0"), background = true, timeoutMs = 4_000))
        (answer["bots"] as? JsonArray).orEmpty().mapNotNull { e ->
            val o = e as? JsonObject ?: return@mapNotNull null
            fun s(k: String) = (o[k] as? JsonPrimitive)?.contentOrNull
            if ((o["hidden"] as? JsonPrimitive)?.contentOrNull == "true") null else Flyer(s("name") ?: return@mapNotNull null, s("color"), s("mascotBody") ?: s("body"))
        }
    }.getOrDefault(emptyList())
}

/**
 * Success (design-spec 2.5): up to eight bots fly in from off screen onto an ellipse round "Linked to {name}", the
 * success haptic lands 380ms after they do, and the screen hands over after at least 1.9s and at most 3.2s.
 */
@Composable
internal fun SuccessStep(record: PlaceRecord, onFinished: () -> Unit) {
    val app = LocalContext.current.applicationContext as DuskApplication
    val haptics = DuskTheme.haptics
    val reduce = rememberReduceMotion()
    val c = DuskTheme.colors
    var bots by remember { mutableStateOf<List<Flyer>?>(null) }
    var total by remember { mutableStateOf(0) }
    val centre = remember { Animatable(0f) }
    val leave = remember { Animatable(1f) }

    LaunchedEffect(record.id) {
        val started = System.currentTimeMillis()
        coroutineScope {
            val read = async { withTimeoutOrNull(1_200) { botsOf(record, app) } ?: emptyList() }
            launch {
                delay(280)
                centre.animateTo(1f, DuskMotion.modal())
            }
            val all = read.await()
            total = all.size
            bots = all.take(8)
            launch { delay(380); haptics.play(Haptic.Success) }
        }
        val shown = System.currentTimeMillis() - started
        delay((1_900 - shown).coerceIn(0, 1_900))
        leave.animateTo(0f, tween(420, easing = DuskMotion.easeOutB))
        onFinished()
    }

    // the float clock is read only while drawing, so the bots drift without recomposing the screen every frame
    val clock = remember { mutableLongStateOf(0L) }
    LaunchedEffect(reduce) {
        if (reduce) return@LaunchedEffect
        val start = withFrameMillis { it }
        while (true) withFrameMillis { clock.longValue = it - start }
    }

    BoxWithConstraints(Modifier.fillMaxSize().background(c.app).graphicsLayer { alpha = leave.value }) {
        val density = LocalDensity.current
        val w = with(density) { maxWidth.toPx() }
        val h = with(density) { maxHeight.toPx() }
        val rx = min(w * 0.36f, with(density) { 150.dp.toPx() })
        val ry = 0.9f * rx
        val cy = h * 0.44f
        val far = hypot(w, h)
        val size = 72.dp
        val sizePx = with(density) { size.toPx() }
        bots?.forEachIndexed { i, bot ->
            val n = bots!!.size
            val angle = (-PI / 2 + i * 2 * PI / n).toFloat()
            val tx = w / 2 + rx * cos(angle) - sizePx / 2
            val ty = cy + ry * sin(angle) - sizePx / 2
            val fly = remember(bot) { Animatable(if (reduce) 1f else 0f) }
            LaunchedEffect(bot) {
                delay(60L * i)
                fly.animateTo(1f, DuskMotion.pacedSpring(260f, 22f))
            }
            val sx = w / 2 + far * cos(angle) - sizePx / 2
            val sy = cy + far * sin(angle) - sizePx / 2
            val period = 5_000 + (i * 271) % 2_000
            Box(
                Modifier.graphicsLayer {
                    val p = fly.value
                    val bob = if (reduce) 0f else (4f + (i % 2)) * sin((clock.longValue % period) / period.toFloat() * 2f * PI.toFloat() + i)
                    translationX = sx + (tx - sx) * p
                    translationY = sy + (ty - sy) * p + bob * density.density
                    val k = 0.7f + 0.3f * p
                    scaleX = k; scaleY = k
                    rotationZ = (1f - p) * 3f * (if (i % 2 == 0) 40f else -40f)
                },
            ) { StillMascot(MascotInk.getValue(BotColor.of(bot.color)), size, shape = bot.body, happy = true) }
        }
        Column(
            Modifier
                .align(Alignment.TopCenter)
                .offset(y = with(density) { (cy).toDp() } - 52.dp)
                .widthIn(max = with(density) { (2 * rx).toDp() } - 72.dp)
                .graphicsLayer { val k = 0.94f + 0.06f * centre.value; scaleX = k; scaleY = k; alpha = centre.value }
                .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text("Linked to", style = DuskType.body.copy(fontSize = 15.sp, fontWeight = FontWeight(500)), color = c.inkSecondary)
            Text(record.label, style = DuskType.successName, color = c.ink, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (total > 0) Text("$total bots ready", style = DuskType.body, color = c.inkSecondary)
        }
    }
}
