package bot.dusk.mobile.ui.onboarding.connection

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.onboarding.parts.FirstRunScreen
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.onboarding.parts.StillMascot
import bot.dusk.mobile.ui.onboarding.parts.TonalButton
import bot.dusk.mobile.ui.onboarding.parts.WorkingDots
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Seconds between automatic tries: 5, 10, 20, 40, then every 60 (design-spec 2.14). */
internal fun retryDelay(attempt: Int): Int = listOf(5, 10, 20, 40).getOrElse(attempt) { 60 }

/**
 * The full-screen states for a place that does not answer: unreachable (counts down and tries again on its own),
 * refused (link again), gone (remove it) and a paused dusk cloud. Hosted wherever the app shows [PlaceState].
 * [onRelink] opens first run's scan / code steps; [onOpenAnother] the place switcher.
 */
@Composable
fun ConnectionState(dusk: Dusk, place: PlaceState, onRelink: () -> Unit, onOpenAnother: () -> Unit, modifier: Modifier = Modifier) {
    // connecting swaps what is on screen and would cancel this composable's own scope, so it runs on the app's
    val context = androidx.compose.ui.platform.LocalContext.current
    val scope = (context.applicationContext as bot.dusk.mobile.DuskApplication).appScope
    val haptics = DuskTheme.haptics
    val places by dusk.places.places.collectAsStateWithLifecycle()
    val record = when (place) {
        is PlaceState.Unreachable -> place.record
        is PlaceState.Refused -> place.record
        is PlaceState.Gone -> place.record
        else -> return
    }
    val others = places.filter { it.id != record.id }
    fun retry() = scope.launch { dusk.connect(record.id) }
    fun remove() = scope.launch {
        haptics.play(Haptic.Medium)
        dusk.removePlace(record.id)
    }
    // a dusk cloud stopped for its plan says so, on whichever account here owns it
    val account = remember { AccountStore.get(context) }
    val paused by account.paused.collectAsStateWithLifecycle()
    LaunchedEffect(place) { account.load(); account.checkPaused() }
    paused[record.id]?.let { p ->
        // bought back meanwhile, it opens when the app comes to the front again
        LifecycleEventEffect(Lifecycle.Event.ON_START) { retry() }
        return Paused(p.keptUntil?.let(::keptDay), others.isNotEmpty(), onOpenAnother, ::remove, modifier)
    }
    when (place) {
        is PlaceState.Unreachable -> Unreachable(record.label, others, ::retry, onOpenAnother, ::remove, modifier)
        is PlaceState.Refused -> Refused(record.label, ::retry, onRelink, ::remove, modifier)
        is PlaceState.Gone -> Gone(record.label, others.isNotEmpty(), onOpenAnother, ::remove, modifier)
    }
}

/** "December 20", with the year once it isn't this one. */
private fun keptDay(at: Long): String {
    val day = java.time.Instant.ofEpochMilli(at).atZone(java.time.ZoneId.systemDefault()).toLocalDate()
    return java.time.format.DateTimeFormatter.ofPattern(if (day.year == java.time.LocalDate.now().year) "MMMM d" else "MMMM d, yyyy").format(day)
}

@Composable
internal fun Unreachable(name: String, others: List<PlaceRecord>, onRetry: () -> Unit, onOpenAnother: () -> Unit, onRemove: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    var attempt by remember { mutableIntStateOf(0) }
    var left by remember { mutableIntStateOf(retryDelay(0)) }
    var trying by remember { mutableStateOf(false) }
    LaunchedEffect(attempt) {
        left = retryDelay(attempt)
        while (left > 0) { delay(1_000); left-- }
        trying = true
        onRetry()
        delay(1_500)
        trying = false
        attempt++
    }
    FirstRunScreen(
        title = "Can't reach $name",
        message = "It may be restarting or offline. This phone is still linked, so there's no need to pair again.",
        modifier = modifier,
        art = { PixelArtImage(PixelArt.Computer, 84.dp) },
        content = {
            Row(
                Modifier.padding(top = 20.dp).semantics { liveRegion = LiveRegionMode.Polite },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                AnimatedContent(trying, transitionSpec = { fadeIn(DuskMotion.fadeFast()) togetherWith fadeOut(DuskMotion.fadeFast()) }, label = "trying") { now ->
                    if (now) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            StillMascot(MascotInk.getValue(BotColor.Green), 22.dp)
                            Text("Trying again...", style = DuskType.pill, color = c.inkSecondary)
                        }
                    } else {
                        Text("Trying again in $left s", style = DuskType.pill.copy(fontFeatureSettings = "tnum"), color = c.inkSecondary)
                    }
                }
            }
            if (others.isNotEmpty()) {
                Column(Modifier.fillMaxWidth().padding(top = 28.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Other computers", style = DuskType.section.copy(fontWeight = FontWeight(600)), color = c.inkSecondary)
                    others.take(3).forEach { o ->
                        Text(
                            o.label,
                            style = DuskType.rowName,
                            color = c.ink,
                            modifier = Modifier.fillMaxWidth().background(c.tonal, DuskTheme.shapes.listRow).padding(horizontal = 16.dp, vertical = 14.dp),
                        )
                    }
                }
            }
        },
    ) {
        PrimaryButton("Try again", { attempt++ ; onRetry() })
        if (others.isNotEmpty()) TonalButton("Open another place", onOpenAnother)
        QuietButton("Remove from this phone", onRemove)
    }
}

@Composable
internal fun Refused(name: String, onRetry: () -> Unit, onRelink: () -> Unit, onRemove: () -> Unit, modifier: Modifier = Modifier) {
    FirstRunScreen(
        title = "Can't reach $name",
        message = "It answered but didn't take this phone's link. It may still be starting, so this phone keeps trying. If it keeps happening, link this phone again.",
        modifier = modifier,
        art = { PixelArtImage(PixelArt.Computer, 84.dp) },
    ) {
        PrimaryButton("Link this phone again", onRelink)
        TonalButton("Try again", onRetry)
        QuietButton("Remove from this phone", onRemove)
    }
}

@Composable
internal fun Gone(name: String, hasOthers: Boolean, onOpenAnother: () -> Unit, onRemove: () -> Unit, modifier: Modifier = Modifier) {
    FirstRunScreen(
        title = "$name was deleted",
        message = "This dusk cloud no longer exists, so there is nothing to reconnect to. Remove it from this phone, or open another place.",
        modifier = modifier,
        art = { PixelArtImage(PixelArt.Cloud, 84.dp) },
    ) {
        PrimaryButton("Remove from this phone", onRemove)
        if (hasOthers) QuietButton("Open another place", onOpenAnother)
    }
}

/** A paused dusk cloud. Native apps never offer to buy here (App Store 3.1.1); [keptUntil] is a formatted date. */
@Composable
internal fun Paused(keptUntil: String?, hasOthers: Boolean, onOpenAnother: () -> Unit, onRemove: () -> Unit, modifier: Modifier = Modifier) {
    FirstRunScreen(
        title = "Your cloud is paused",
        message = keptUntil?.let { "Your bots and their chats are kept until $it." } ?: "Your bots and their chats are kept for now.",
        modifier = modifier,
        art = { PixelArtImage(PixelArt.Cloud, 84.dp) },
    ) {
        if (hasOthers) PrimaryButton("Open another place", onOpenAnother)
        QuietButton("Remove from this phone", onRemove)
    }
}

/** How long the place has been quiet decides what the card on Home says (design-spec 2.14). */
enum class Quiet { Reconnecting, Stuck, StuckCloud, Asleep, Waking, WakeSlow }

/** Nothing for 2.5s, then reconnecting; stuck after 15s; a cloud slow to wake after 90s. */
fun quietAfter(ms: Long, cloud: Boolean, waking: Boolean): Quiet? = when {
    ms < 2_500 -> null
    waking && ms >= 90_000 -> Quiet.WakeSlow
    ms >= 15_000 -> if (cloud) Quiet.StuckCloud else Quiet.Stuck
    else -> Quiet.Reconnecting
}

/** The problem card on Home: radius 20, ink 5%, 44 art, title, one sentence, "Try again" / "Trying". */
@Composable
fun ConnectionProblemCard(name: String, quiet: Quiet, trying: Boolean, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    val c = DuskTheme.colors
    if (quiet == Quiet.Reconnecting) {
        Row(
            modifier.background(c.tonal, DuskTheme.shapes.capsule).padding(horizontal = 14.dp, vertical = 8.dp).semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            WorkingDots(c.inkSecondary)
            Text("Reconnecting", style = DuskType.pill, color = c.inkSecondary)
        }
        return
    }
    val (title, body) = when (quiet) {
        Quiet.Reconnecting -> return
        Quiet.Stuck -> "Can't reach $name" to "Check that it's on and online. New messages won't show up here until it answers."
        Quiet.StuckCloud -> "Can't reach $name" to "Your dusk cloud isn't answering, so new messages won't show up here yet."
        Quiet.Asleep -> "$name is asleep" to "Your cloud sleeps while nobody's using it. Waking it takes under a minute."
        Quiet.Waking -> "$name is waking up" to "Usually under a minute."
        Quiet.WakeSlow -> "$name is taking a while to wake" to "It usually wakes in under a minute. Try again, or check back in a moment."
    }
    Row(
        modifier
            .fillMaxWidth()
            .background(c.tonal, DuskTheme.shapes.bubble)
            .padding(16.dp)
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        PixelArtImage(if (quiet == Quiet.Stuck) PixelArt.Computer else PixelArt.Cloud, 44.dp)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = DuskType.rowName.copy(fontWeight = FontWeight(600)), color = c.ink)
            Text(body, style = DuskType.rowPreview.copy(lineHeight = 21.sp), color = c.inkSecondary)
            if (quiet != Quiet.Waking) QuietButton(if (quiet == Quiet.Asleep) "Wake it up" else if (trying) "Trying" else "Try again", onRetry, enabled = !trying, modifier = Modifier.padding(top = 4.dp).offset(x = (-12).dp))
        }
    }
}
