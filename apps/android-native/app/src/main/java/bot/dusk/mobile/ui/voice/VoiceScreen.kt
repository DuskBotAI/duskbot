package bot.dusk.mobile.ui.voice

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import bot.dusk.mobile.ui.glass.DuskGlassStyle
import bot.dusk.mobile.ui.glass.duskGlass
import bot.dusk.mobile.ui.glass.duskGlassSource
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.clickable
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import bot.dusk.mobile.system.call.OngoingCallEffect
import bot.dusk.mobile.ui.onboarding.AiConsentSheet
import bot.dusk.mobile.system.letsSend
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.net.DuskJson
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.StillMascot
import bot.dusk.mobile.ui.onboarding.parts.pressScale
import bot.dusk.mobile.ui.onboarding.parts.rememberReduceMotion
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskElevation.floatShadow
import bot.dusk.mobile.ui.theme.DuskMotion
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.system.call.OngoingCall
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import bot.dusk.mobile.ui.theme.identity
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull
import androidx.compose.runtime.snapshotFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.util.concurrent.ConcurrentHashMap

/**
 * A take-turns voice call with one bot, full screen: the bot on the stage, the call keys in a pill at the bottom.
 * Speaking to a bot sends what is said to its AI like a typed message, so "Before you chat" is answered first;
 * Not now closes the call before the microphone or the call notification start.
 */
@Composable
fun VoiceScreen(botId: String, threadId: String, onBack: () -> Unit, onHangUp: () -> Unit = onBack) {
    val context = LocalContext.current
    val prefs = remember { PhonePrefs.get(context) }
    val consent by prefs.aiConsent.collectAsStateWithLifecycle()
    if (!consent.letsSend()) {
        val dusk = (context.applicationContext as DuskApplication).dusk
        Box(Modifier.fillMaxSize().background(DuskTheme.colors.app))
        AiConsentSheet(dusk.places.active?.label, providers = null) { allowed -> if (!allowed) onBack() }
        return
    }
    VoiceCallScreen(botId, threadId, onBack, script = null)
    OngoingCallEffect(botId, onHangUp)
}

/** Holds the call across rotation and theme changes, so turning the phone never hangs up and dials again. */
internal class VoiceCallHolder(context: android.content.Context, dusk: Dusk, botId: String, threadId: String, script: String?) : ViewModel() {
    @Volatile var name: String = "Your bot"
    val call = VoiceCall(context, dusk, botId, threadId, vocabulary = { listOf(name, "dusk bot") }, script = script)
    var started = false

    override fun onCleared() { call.close() }
}

/** [script], debug lab only, stands in for the microphone with one spoken line; the send, the reply and the voice are real. */
@Composable
internal fun VoiceCallScreen(botId: String, threadId: String, onBack: () -> Unit, script: String?) {
    val context = LocalContext.current
    val dusk = (context.applicationContext as DuskApplication).dusk
    val face = rememberBotFace(dusk, botId)
    val holder = viewModel(key = "voice:$botId:$threadId") { VoiceCallHolder(context.applicationContext, dusk, botId, threadId, script) }
    SideEffect { holder.name = face.name }
    val call = holder.call
    DisposableEffect(call) { val unbind = OngoingCall.bind(call::hangUp); onDispose { unbind() } }
    LaunchedEffect(call) { snapshotFlow { call.phase }.collect { OngoingCall.settle(it == VoiceCall.Phase.Failed || it == VoiceCall.Phase.Ended) } }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { call.start() }
    LaunchedEffect(call) {
        if (holder.started) return@LaunchedEffect
        holder.started = true
        if (script != null || granted(context)) call.start() else ask.launch(Manifest.permission.RECORD_AUDIO)
    }
    // back from the app's settings with the microphone allowed: call again
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle, call) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && call.phase == VoiceCall.Phase.Failed && call.problem == VoiceCall.Problem.MicrophoneOff && granted(context)) call.retry()
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    CallScreen(call, face, onBack)
}

private fun granted(context: android.content.Context) =
    ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

/** What the stage draws of the bot. */
internal data class BotFace(val name: String, val color: String?, val body: String?, val known: Boolean = true)

private val bodies = ConcurrentHashMap<String, String>()

/** The bot's name and colour from the home list; its mascot body once, from `GET /api/bots` (the core model drops it). */
@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
@Composable
internal fun rememberBotFace(dusk: Dusk, botId: String): BotFace {
    val bot by remember(dusk, botId) {
        dusk.state.flatMapLatest { s -> if (s is PlaceState.Ready) s.session.home.state.map { h -> h.bots.firstOrNull { it.id == botId } } else flowOf(null) }
    }.collectAsState(null)
    var body by remember(botId) { mutableStateOf(bodies[botId]) }
    LaunchedEffect(botId) {
        if (body != null) return@LaunchedEffect
        val session = (dusk.state.value as? PlaceState.Ready)?.session ?: return@LaunchedEffect
        try {
            val bots = DuskJson.parseToJsonElement(session.api.send("GET", "/api/bots", mapOf("messages" to "0"), background = true).text).jsonObject["bots"]?.jsonArray.orEmpty()
            bots.forEach { b -> val o = b.jsonObject; val id = o["id"]?.jsonPrimitive?.contentOrNull; val m = o["mascotBody"]?.jsonPrimitive?.contentOrNull; if (id != null && m != null) bodies[id] = m }
        } catch (_: Exception) {}
        body = bodies[botId]
    }
    return BotFace(bot?.name ?: "Your bot", bot?.color, body, known = bot != null)
}

private val PressEase = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
private val DropEase = CubicBezierEasing(0.4f, 0f, 1f, 1f)
private const val AVATAR = 168

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
internal fun CallScreen(call: CallModel, face: BotFace, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val context = LocalContext.current
    val reduce = rememberReduceMotion()
    val scope = rememberCoroutineScope()
    val phase = call.phase
    val live = call.live
    val meter = rememberCallMeter(call, live, reduce)
    val botColor = BotColor.of(face.color)
    val voiceColor = if (botColor == BotColor.Silver || botColor == BotColor.Chrome) MascotInk.getValue(botColor) else c.identity(face.color).bubble

    var connected by remember { mutableStateOf(false) }
    LaunchedEffect(phase) {
        when {
            live && !connected -> { connected = true; haptics.play(Haptic.Success) }
            phase == VoiceCall.Phase.Failed -> { connected = false; haptics.play(Haptic.Error) }
            phase == VoiceCall.Phase.Connecting || phase == VoiceCall.Phase.Paused -> connected = false
            else -> Unit
        }
    }

    val arrive = remember { Animatable(if (reduce) 1f else 0f) }
    val faceNow by rememberUpdatedState(face)
    LaunchedEffect(Unit) {
        withTimeoutOrNull(1_500) { snapshotFlow { faceNow.known }.first { it } }
        arrive.animateTo(1f, tween(DuskMotion.base, easing = DuskMotion.easeOutB))
    }
    val leave = remember { Animatable(0f) }
    var leaving by remember { mutableStateOf(false) }
    val hangUp = {
        if (!leaving) {
            leaving = true
            haptics.play(Haptic.Medium)
            call.hangUp()
            scope.launch {
                leave.animateTo(1f, tween(200, easing = DropEase))
                onBack()
            }
        }
    }
    BackHandler(onBack = hangUp)

    val status = statusLine(call, face.name)
    Box(Modifier.fillMaxSize().background(c.app).safeDrawingPadding()) {
        Column(
            Modifier.fillMaxSize().duskGlassSource().padding(bottom = 96.dp).padding(horizontal = 24.dp)
                .graphicsLayer { alpha = 1f - leave.value },
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.weight(0.8f))
            Box(Modifier.beat(arrive.value, 0, reduce)) {
                BobbingAvatar(meter, AVATAR.dp, reduce) {
                    StillMascot(MascotInk.getValue(botColor), AVATAR.dp, shape = face.body ?: "kit")
                }
            }
            Spacer(Modifier.height(20.dp))
            Column(Modifier.beat(arrive.value, 1, reduce), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(face.name, style = DuskType.chatTitle.copy(fontSize = 18.sp, lineHeight = 24.sp), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.semantics { heading() })
                Spacer(Modifier.height(20.dp))
                val trouble = call.problem.takeIf { phase == VoiceCall.Phase.Failed }?.let { problemCopy(it, face.name) }
                    ?: if (phase == VoiceCall.Phase.Paused) PausedCopy else null
                AnimatedContent(
                    trouble,
                    transitionSpec = { fadeIn(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) togetherWith fadeOut(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) },
                    label = "trouble",
                ) { copy ->
                    if (copy == null) {
                        StatusCaption(status.shown, status.spoken)
                    } else {
                        ProblemBlock(copy) {
                            when (copy.fix) {
                                FixSettings -> context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                                else -> call.retry()
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.weight(1f))
        }

        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 16.dp).padding(bottom = 16.dp)
                .beat(arrive.value, 2, reduce)
                .graphicsLayer {
                    translationY = leave.value * 22.dp.toPx()
                    alpha = 1f - leave.value
                },
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            HeardLine(call.heard.takeIf { phase == VoiceCall.Phase.Hearing && !call.muted }.orEmpty())
            Spacer(Modifier.height(10.dp))
            Row(
                Modifier.fillMaxWidth().height(48.dp).floatShadow(DuskTheme.shapes.composer).duskGlass(DuskGlassStyle.Pill, DuskTheme.shapes.composer).padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy((-4).dp),
            ) {
                Box(Modifier.padding(start = 10.dp).size(CallMeter.width, 32.dp), contentAlignment = Alignment.CenterStart) {
                    AnimatedContent(
                        phase == VoiceCall.Phase.Connecting,
                        transitionSpec = { fadeIn(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) togetherWith fadeOut(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) },
                        label = "wave",
                    ) { connecting ->
                        if (connecting) LoadingIndicator(Modifier.size(28.dp), color = c.inkTertiary) else CallWave(meter, voiceColor, c.ink, Modifier.clearAndSetSemantics { })
                    }
                }
                Spacer(Modifier.weight(1f))
                CallDisc(
                    icon = if (call.muted) R.drawable.onb_ic_mic_off else R.drawable.onb_ic_mic,
                    label = if (call.muted) "Unmute" else "Mute",
                    on = call.muted,
                    fill = c.ink,
                    glyph = if (call.muted) c.app else c.ink,
                ) { haptics.play(Haptic.Selection); call.toggleMute() }
                CallDisc(
                    icon = if (call.speakerOn) R.drawable.onb_ic_volume_up else R.drawable.onb_ic_volume_off,
                    label = "Speaker",
                    on = call.speakerOn,
                    fill = c.ink,
                    glyph = if (call.speakerOn) c.app else c.ink,
                    toggle = true,
                ) { haptics.play(Haptic.Selection); call.toggleSpeaker() }
                CallDisc(R.drawable.onb_ic_call_end, "Hang up on ${face.name}", on = true, fill = c.danger, glyph = Color.White, glyphSize = 18.dp, squaresWhenOn = false) { hangUp() }
            }
        }
    }
}

/** Fades and rises 8 into place, one beat after another (28ms apart); reduced motion keeps the fade. */
private fun Modifier.beat(progress: Float, index: Int, reduce: Boolean): Modifier = graphicsLayer {
    val local = ((progress * (1f + index * 0.09f)) - index * 0.09f).coerceIn(0f, 1f)
    alpha = local
    if (!reduce) translationY = (1f - local) * 8.dp.toPx()
}

private class Status(val shown: String, val spoken: String)

private fun statusLine(call: CallModel, name: String): Status = when (call.phase) {
    VoiceCall.Phase.Connecting -> Status("Connecting…", "Connecting…")
    VoiceCall.Phase.Listening -> if (call.muted) Status("Muted", "Muted") else Status("Listening", "Listening")
    VoiceCall.Phase.Hearing -> if (call.muted) Status("Muted", "Muted") else Status("Hearing you", "Hearing you")
    VoiceCall.Phase.Thinking -> "$name is thinking".let { Status(it, it) }
    VoiceCall.Phase.Speaking -> "$name is talking".let { Status(call.caption.ifBlank { it }, it) }
    VoiceCall.Phase.Paused -> Status("Call paused", "Call paused")
    VoiceCall.Phase.Failed, VoiceCall.Phase.Ended -> Status("Call ended", "Call ended")
}

/** The 15pt line under the name: what the call is doing, or the sentence the bot is saying. Screen readers hear the state. */
@Composable
private fun StatusCaption(shown: String, spoken: String) {
    val c = DuskTheme.colors
    Box(
        Modifier.widthIn(max = 520.dp).heightIn(min = 48.dp).semantics {
            contentDescription = spoken
            liveRegion = LiveRegionMode.Polite
        },
        contentAlignment = Alignment.TopCenter,
    ) {
        AnimatedContent(
            shown,
            transitionSpec = { fadeIn(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) togetherWith fadeOut(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)) },
            label = "status",
        ) { line ->
            Text(line, style = DuskType.rowPreview.copy(fontSize = 15.sp, lineHeight = 24.sp), color = c.inkSecondary, textAlign = TextAlign.Center, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.clearAndSetSemantics { })
        }
    }
}

/** What the person is saying while they say it, the end kept in view: 13pt secondary on ink 5.5%. */
@Composable
private fun HeardLine(text: String) {
    val c = DuskTheme.colors
    val last = remember { mutableStateOf(text) }.apply { if (text.isNotEmpty()) value = text }.value
    AnimatedVisibility(
        text.isNotEmpty(),
        enter = fadeIn(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)),
        exit = fadeOut(tween(DuskMotion.fast, easing = DuskMotion.easeOutB)),
    ) {
        Box(Modifier.fillMaxWidth(0.9f), contentAlignment = Alignment.Center) {
            Text(
                last,
                style = DuskType.detail.copy(fontSize = 13.sp, lineHeight = 18.sp),
                color = c.inkSecondary,
                maxLines = 1,
                overflow = TextOverflow.StartEllipsis,
                modifier = Modifier.background(c.ink.copy(alpha = 0.055f), DuskTheme.shapes.capsule).padding(horizontal = 14.dp, vertical = 6.dp),
            )
        }
    }
}

/** A 32 disc in a 44 touch area; "on" is a filled disc. Presses in to .9 over 90ms and comes back on the release spring. */
@Composable
private fun CallDisc(
    @DrawableRes icon: Int,
    label: String,
    on: Boolean,
    fill: Color,
    glyph: Color,
    toggle: Boolean = false,
    glyphSize: Dp = 20.dp,
    squaresWhenOn: Boolean = true,
    onClick: () -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    val bg by animateColorAsState(if (on) fill else fill.copy(alpha = 0f), tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "disc")
    val tint by animateColorAsState(glyph, tween(DuskMotion.fast, easing = DuskMotion.easeOutB), label = "glyph")
    val action = if (toggle) {
        Modifier.toggleable(on, source, ripple(bounded = false, radius = 20.dp, color = DuskTheme.colors.ink), role = Role.Switch) { onClick() }
            .semantics { contentDescription = label; stateDescription = if (on) "On" else "Off" }
    } else {
        Modifier.clickable(source, ripple(bounded = false, radius = 20.dp, color = DuskTheme.colors.ink), role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label }
    }
    // a key that is on squares off into a rounded square, and every disc squares off a little while held: the
    // expressive icon button's morph, on the fast spatial spring
    val pressed by source.collectIsPressedAsState()
    val corner = animateDpAsState(
        when {
            pressed -> 8.dp
            squaresWhenOn && on -> 10.dp
            else -> 16.dp
        },
        MaterialTheme.motionScheme.fastSpatialSpec(),
        label = "discCorner",
    )
    Box(Modifier.size(44.dp).then(action), contentAlignment = Alignment.Center) {
        Box(
            Modifier.size(32.dp).callPress(source)
                .graphicsLayer { shape = RoundedCornerShape(corner.value); clip = true }
                .background(bg),
            contentAlignment = Alignment.Center,
        ) {
            Icon(painterResource(icon), null, Modifier.size(glyphSize), tint = tint)
        }
    }
}

@Composable
private fun Modifier.callPress(source: InteractionSource): Modifier {
    val pressed by source.collectIsPressedAsState()
    val s by animateFloatAsState(
        if (pressed) 0.9f else 1f,
        if (pressed) tween(90, easing = PressEase) else DuskMotion.pressRelease(),
        label = "callPress",
    )
    return graphicsLayer { scaleX = s; scaleY = s }
}

// problems: a title, one plain sentence, one fix

private const val FixSettings = "Open settings"

internal data class ProblemCopy(val title: String, val body: String, val fix: String)

private val PausedCopy = ProblemCopy("Call paused", "Another call or app took the microphone.", "Resume")

private fun problemCopy(p: VoiceCall.Problem, name: String): ProblemCopy = when (p) {
    VoiceCall.Problem.MicrophoneOff -> ProblemCopy("Microphone is off", "Microphone access is off for dusk bot.", FixSettings)
    VoiceCall.Problem.NoMicrophone -> ProblemCopy("No microphone found", "Connect a headset, or try again without one.", "Try again")
    VoiceCall.Problem.MicrophoneFailed -> ProblemCopy("The microphone couldn't start", "Another app may be using it.", "Try again")
    VoiceCall.Problem.SpeechOff -> ProblemCopy("Speech recognition is off", "dusk bot needs it to turn what you say into text.", "Try again")
    VoiceCall.Problem.VoiceFailed -> ProblemCopy("$name's voice couldn't start", "This phone's voice didn't load.", "Try again")
    VoiceCall.Problem.NotConnected -> ProblemCopy("Can't reach your bots", "Check your connection, then call $name again.", "Try again")
}

@Composable
private fun ProblemBlock(copy: ProblemCopy, onFix: () -> Unit) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    Column(
        Modifier.widthIn(max = 300.dp).semantics(mergeDescendants = false) { liveRegion = LiveRegionMode.Assertive },
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(copy.title, style = DuskType.emptyTitle, color = c.ink, textAlign = TextAlign.Center)
        Spacer(Modifier.height(4.dp))
        Text(copy.body, style = DuskType.emptyBody, color = c.inkSecondary, textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        Box(
            Modifier.heightIn(min = 44.dp).pressScale(source).clip(DuskTheme.shapes.capsule).background(c.ink)
                .clickable(source, ripple(color = c.app), role = Role.Button, onClick = onFix)
                .padding(horizontal = 24.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(copy.fix, style = DuskType.quietButton, color = c.app)
        }
    }
}
