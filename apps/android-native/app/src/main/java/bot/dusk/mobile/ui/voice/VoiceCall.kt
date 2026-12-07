package bot.dusk.mobile.ui.voice

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import android.os.SystemClock
import android.speech.SpeechRecognizer
import android.util.Log
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceSession
import bot.dusk.core.PlaceState
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.filterIsInstance
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.UUID
import kotlin.math.min

/** Who holds the floor right now, for the wave and the avatar. */
internal enum class Floor { None, Person, Bot }

/** What the call screen reads and drives. [VoiceCall] is the real call; the debug lab drives a stand-in. */
@Stable
internal interface CallModel {
    val phase: VoiceCall.Phase
    val problem: VoiceCall.Problem?
    val muted: Boolean
    val speakerOn: Boolean
    /** What the bot heard the person say this turn. */
    val heard: String
    /** What the bot is saying now. */
    val caption: String
    /** Loudness 0 to 1 and whose it is, read once per frame. */
    fun sample(): Pair<Float, Floor>
    fun start()
    fun retry()
    fun hangUp()
    fun toggleMute()
    fun toggleSpeaker()
    fun close()
}

internal val CallModel.live: Boolean
    get() = phase == VoiceCall.Phase.Listening || phase == VoiceCall.Phase.Hearing || phase == VoiceCall.Phase.Thinking || phase == VoiceCall.Phase.Speaking

/**
 * One voice call with a bot, taking turns (protocol.md 2.14): listen until the person stops, send what they said to the
 * thread, say the reply as it streams in, listen again. Hearing uses the place's built-in model when it is ready, then
 * the place's account key, then the phone's own recognizer; speaking uses the place's voice when ready, else the phone's.
 */
@Stable
internal class VoiceCall(
    private val context: Context,
    private val dusk: Dusk,
    val botId: String,
    val threadId: String,
    private val vocabulary: () -> List<String>,
    private val script: String? = null,
) : CallModel {
    enum class Phase { Connecting, Listening, Hearing, Thinking, Speaking, Paused, Failed, Ended }

    enum class Problem { MicrophoneOff, NoMicrophone, MicrophoneFailed, SpeechOff, VoiceFailed, NotConnected }

    override var phase by mutableStateOf(Phase.Connecting)
        private set
    override var problem by mutableStateOf<Problem?>(null)
        private set
    override var muted by mutableStateOf(false)
        private set
    override var speakerOn by mutableStateOf(true)
        private set
    override var heard by mutableStateOf("")
        private set
    override var caption by mutableStateOf("")
        private set

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val callId = "vc-" + UUID.randomUUID().toString().replace("-", "").take(16)
    private var loop: Job? = null
    private var watcher: Job? = null
    private var route: CallRoute? = null
    private var mic: CallMicrophone? = null
    private var listener: CallListener? = null
    private var speaker: CallSpeaker? = null
    @Volatile private var builtIn: PlaceVoice.Status? = null
    private var keys = PlaceVoice.Keys(serverHears = false, accountSpeaks = false)
    private var lastSent = ""

    override fun sample(): Pair<Float, Floor> = when (phase) {
        Phase.Speaking -> (speaker?.level ?: 0f) to Floor.Bot
        Phase.Listening, Phase.Hearing -> if (muted) 0f to Floor.None else (listener?.level ?: 0f) to Floor.Person
        else -> 0f to Floor.None
    }

    override fun start() {
        if (loop?.isActive == true) return
        problem = null
        phase = Phase.Connecting
        loop = scope.launch {
            try {
                run()
            } catch (e: MicFailure) {
                fail(e.problem)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "call failed", e)
                fail(Problem.MicrophoneFailed)
            }
        }
    }

    override fun retry() {
        teardown()
        start()
    }

    override fun hangUp() {
        if (phase == Phase.Ended) return
        teardown()
        phase = Phase.Ended
    }

    override fun toggleMute() {
        muted = !muted
        listener?.setMuted(muted)
        if (muted && phase == Phase.Hearing) phase = Phase.Listening
    }

    override fun toggleSpeaker() {
        val next = !speakerOn
        speakerOn = route?.route(next) ?: next
    }

    override fun close() {
        teardown()
        scope.cancel()
    }

    private fun teardown() {
        loop?.cancel()
        loop = null
        watcher?.cancel()
        watcher = null
        listener?.release()
        listener = null
        speaker?.release()
        speaker = null
        mic?.stop()
        mic = null
        route?.release()
        route = null
        heard = ""
        caption = ""
    }

    private fun fail(p: Problem) {
        teardown()
        problem = p
        phase = Phase.Failed
    }

    /** Another call or app took the line. */
    private fun pause() {
        if (!live) return
        teardown()
        phase = Phase.Paused
    }

    // the turn loop

    private suspend fun run() {
        if (script == null && ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return fail(Problem.MicrophoneOff)
        val session = withTimeoutOrNull(10_000) { dusk.state.filterIsInstance<PlaceState.Ready>().first().session } ?: return fail(Problem.NotConnected)
        val place = PlaceVoice(session.api)
        if (script == null) {
            builtIn = place.status()
            keys = place.keys()
            builtIn?.let { if (it.available && (!it.hear || !it.speak)) watcher = scope.launch { watch(place) } }
        }
        val r = CallRoute(context) { pause() }
        route = r
        speakerOn = r.activate(speakerOn)
        listener = makeListener(place).also { it.setMuted(muted) }
        Log.i(TAG, "call connected: hears with ${listener?.javaClass?.simpleName}, built-in ${builtIn?.phase}, server hears ${keys.serverHears}")
        val sp = CallSpeaker(context, scope, ::placeVoice, place) { caption = it }
        speaker = sp
        if (placeVoice() == null && !sp.warm()) return fail(Problem.VoiceFailed)
        phase = Phase.Listening
        while (scope.isActive) {
            val said = listenTurn(place) ?: break
            reply(session, said)
        }
    }

    /** Which of the place's voices speaks the next sentence: false the built-in one, true the account's, null the phone's. */
    private fun placeVoice(): Boolean? = when {
        script != null -> null
        builtIn?.speak == true -> false
        builtIn?.available != true && keys.accountSpeaks -> true
        else -> null
    }

    private fun makeListener(place: PlaceVoice): CallListener {
        if (script != null) return ScriptedListener(script)
        val status = builtIn
        return when {
            status?.hear == true -> recorded(place, server = false)
            keys.serverHears -> recorded(place, server = true)
            SpeechRecognizer.isRecognitionAvailable(context) -> SystemListener(context, vocabulary())
            status?.available == true -> recorded(place, server = false)
            else -> throw MicFailure(Problem.SpeechOff)
        }
    }

    private fun recorded(place: PlaceVoice, server: Boolean): CallListener {
        val m = mic ?: CallMicrophone(context).also { it.start(); mic = it }
        return RecordedListener(m, { wav, partial ->
            if (!server) awaitHearing()
            place.transcribe(wav, server, partial)
        }, partials = !server)
    }

    private suspend fun awaitHearing() {
        val deadline = SystemClock.uptimeMillis() + 90_000
        while (builtIn?.hear != true && SystemClock.uptimeMillis() < deadline) delay(250)
    }

    /** Follows the built-in model in while it downloads, asking for it again if a download fails. */
    private suspend fun watch(place: PlaceVoice) {
        place.prepare()
        var askedAt = SystemClock.uptimeMillis()
        while (true) {
            delay(2_000)
            val now = place.status() ?: continue
            builtIn = now
            if (now.hear && now.speak) return
            if (now.phase == "failed" && SystemClock.uptimeMillis() - askedAt > 60_000) {
                askedAt = SystemClock.uptimeMillis()
                place.prepare()
            }
        }
    }

    /** Listens until the person has said something new; null when the call ended. */
    private suspend fun listenTurn(place: PlaceVoice): String? {
        // the phone's recognizer stands in only until the place's own model can hear
        if (listener is SystemListener && builtIn?.hear == true) {
            listener?.release()
            listener = recorded(place, server = false).also { it.setMuted(muted) }
        }
        val l = listener ?: return null
        while (scope.isActive) {
            phase = Phase.Listening
            heard = ""
            val said = l.listen(
                onVoice = { if (!muted && phase == Phase.Listening) phase = Phase.Hearing },
                onHeard = { text ->
                    if (phase == Phase.Listening || phase == Phase.Hearing) {
                        heard = text
                        if (!muted) phase = Phase.Hearing
                    }
                },
            ).trim()
            if (said.isNotEmpty() && said != lastSent) {
                heard = said
                return said
            }
        }
        return null
    }

    /** Sends what the person said and says the reply as it streams in. */
    private suspend fun reply(session: PlaceSession, text: String) {
        val sp = speaker ?: return
        phase = Phase.Thinking
        caption = ""
        lastSent = text
        val sentAt = System.currentTimeMillis()
        val known = session.chats.thread(threadId).value.branch.mapTo(HashSet()) { it.id }
        val turnBefore = session.chats.turn(threadId).value.turnId
        sp.begin()
        if (!send(session.api, text)) return fail(Problem.NotConnected)
        Log.i(TAG, "turn sent, ${text.length} chars")
        var spoken = 0
        var endedAt = 0L
        val deadline = SystemClock.uptimeMillis() + 120_000
        while (scope.isActive && SystemClock.uptimeMillis() < deadline) {
            val landed = session.chats.thread(threadId).value.rows.lastOrNull {
                it.role == "bot" && it.kind == "text" && it.id !in known && it.at >= sentAt - 2_000 && !it.text.isNullOrBlank()
            }
            val source = landed?.text ?: session.chats.reply(threadId).value?.text.orEmpty()
            val plain = SpokenText.plain(source)
            val (sentences, offset) = SpokenText.sentences(plain, min(spoken, plain.length), final = landed != null)
            spoken = offset
            sentences.forEach(sp::enqueue)
            if (sp.speaking) phase = Phase.Speaking
            if (landed != null) break
            // a turn that ended with nothing to say (tools only, a refusal) frees the floor after a short grace
            val turn = session.chats.turn(threadId).value
            if (turn.ended && turn.turnId != null && turn.turnId != turnBefore && source.isEmpty()) {
                if (endedAt == 0L) endedAt = SystemClock.uptimeMillis() else if (SystemClock.uptimeMillis() - endedAt > 1_500) break
            }
            delay(80)
        }
        if (sp.speaking) phase = Phase.Speaking
        sp.finish()
        caption = ""
    }

    /** `POST /api/bots/:id/messages` marked as said on this call; one retry with the same `sendId`. */
    private suspend fun send(api: ApiClient, text: String): Boolean {
        val body = buildJsonObject {
            put("text", text)
            put("threadId", threadId)
            put("sendId", UUID.randomUUID().toString())
            putJsonObject("voiceCall") { put("callId", callId) }
        }
        val bytes = DuskJson.encodeToString(kotlinx.serialization.json.JsonObject.serializer(), body)
        repeat(2) { attempt ->
            try {
                api.send("POST", "/api/bots/$botId/messages", body = bytes.toRequestBody(ApiClient.JSON), timeoutMs = 20_000)
                return true
            } catch (e: DuskException) {
                Log.w(TAG, "call send failed: ${e.javaClass.simpleName} ${e.message}")
                if (!e.retryable || attempt == 1) return false
                delay(800)
            }
        }
        return false
    }

    private companion object {
        const val TAG = "DuskCall"
    }
}
