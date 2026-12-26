package bot.dusk.mobile.ui.voice

import android.os.SystemClock
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import bot.dusk.core.Dusk
import kotlin.math.PI
import kotlin.math.sin

/**
 * Debug lab entry (ScreenLabActivity). [state] forces one call state for a screenshot, with a made-up level:
 * connecting, listening, hearing, thinking, talking, muted, mic-denied, no-mic, error, paused. `say:<line>` runs a real
 * call where that line stands in for the microphone. Empty runs a real call.
 */
@Composable
fun VoiceLab(dusk: Dusk, state: String, botId: String?, threadId: String?, onBack: () -> Unit) {
    val bot = botId.orEmpty()
    val thread = threadId.orEmpty()
    when {
        state.isEmpty() -> VoiceScreen(bot, thread, onBack)
        state.startsWith("say:") -> VoiceCallScreen(bot, thread, onBack, script = state.removePrefix("say:").ifBlank { "What's on my calendar tomorrow?" })
        else -> {
            val face = rememberBotFace(dusk, bot)
            val call = remember(state) { LabCall(state, face.name) }
            CallScreen(call, face, onBack)
        }
    }
}

/** A call frozen in one state; the level is a made-up voice so the wave and the avatar move as they would. */
private class LabCall(state: String, name: String) : CallModel {
    override var phase by mutableStateOf(
        when (state) {
            "connecting" -> VoiceCall.Phase.Connecting
            "hearing" -> VoiceCall.Phase.Hearing
            "thinking" -> VoiceCall.Phase.Thinking
            "talking" -> VoiceCall.Phase.Speaking
            "mic-denied", "no-mic", "error" -> VoiceCall.Phase.Failed
            "paused" -> VoiceCall.Phase.Paused
            else -> VoiceCall.Phase.Listening
        },
    )
    override val problem = when (state) {
        "mic-denied" -> VoiceCall.Problem.MicrophoneOff
        "no-mic" -> VoiceCall.Problem.NoMicrophone
        "error" -> VoiceCall.Problem.NotConnected
        else -> null
    }
    override var muted by mutableStateOf(state == "muted")
    override var speakerOn by mutableStateOf(true)
    override val heard = if (state == "hearing" || state == "listening") "Can you move my dentist appointment to Thursday afternoon, after the school run" else ""
    override val caption = if (state == "talking") "Sure. I moved it to Thursday at 3:30, and told the clinic you'll be ten minutes early." else ""
    private val started = SystemClock.uptimeMillis()

    override fun sample(): Pair<Float, Floor> {
        val t = (SystemClock.uptimeMillis() - started) / 1000.0
        val syllable = 0.5 + 0.5 * sin(t * 2 * PI * 4.2)
        val phrase = 0.75 + 0.25 * sin(t * 2 * PI / 2.6)
        val voice = (phrase * (0.3 + 0.7 * syllable)).toFloat().coerceIn(0f, 1f)
        return when (phase) {
            VoiceCall.Phase.Speaking -> voice to Floor.Bot
            VoiceCall.Phase.Listening, VoiceCall.Phase.Hearing -> if (muted) 0f to Floor.None else voice to Floor.Person
            else -> 0f to Floor.None
        }
    }

    override fun start() {}
    override fun retry() {}
    override fun hangUp() { phase = VoiceCall.Phase.Ended }
    override fun toggleMute() { muted = !muted }
    override fun toggleSpeaker() { speakerOn = !speakerOn }
    override fun close() {}
}
