package bot.dusk.mobile.ui.computer

import android.graphics.BitmapFactory
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.screens.BrowserLive
import bot.dusk.core.screens.BrowserLiveEvents
import bot.dusk.core.screens.BrowserTab
import bot.dusk.core.screens.Controller
import bot.dusk.core.screens.Extent
import bot.dusk.core.screens.PadMode
import bot.dusk.core.screens.PadOutput
import bot.dusk.core.screens.PadTuning
import bot.dusk.core.screens.ScreenPad
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * One open view of a bot's browser: the stream, the decoded picture, the hand on it and the hold. Frames are decoded
 * off the main thread and swapped in whole, then acknowledged, so the server never runs ahead of what is drawn.
 */
class ComputerSession(private val dusk: Dusk, val botId: String, density: Float) : ViewModel() {
    val pad = ScreenPad(PadTuning.forDensity(density))
    var picture by mutableStateOf<ImageBitmap?>(null); private set
    var connected by mutableStateOf(false); private set
    var gone by mutableStateOf(false); private set
    var alert by mutableStateOf<String?>(null); private set
    var toast by mutableStateOf<String?>(null); private set
    var controller by mutableStateOf(Controller.Unclaimed); private set
    var tabs by mutableStateOf<List<BrowserTab>>(emptyList()); private set
    var url by mutableStateOf(""); private set
    var trackpad by mutableStateOf(false); private set
    var finishing by mutableStateOf(false); private set
    /** Bumped whenever the pad's view or cursor moves: read while drawing, so only the canvas redraws. */
    val moved = mutableIntStateOf(0)

    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var live: BrowserLive? = null
    private var toastJob: Job? = null
    private var copyAsked = false

    val painted: Boolean get() = picture != null

    private val events = object : BrowserLiveEvents {
        override fun onConnected(connected: Boolean) = main {
            this@ComputerSession.connected = connected
            if (connected) { gone = false; alert = null }
        }
        override fun onFrame(seq: Long, jpeg: ByteArray, viewport: Extent) {
            io.launch(Dispatchers.Default) {
                val bitmap = BitmapFactory.decodeByteArray(jpeg, 0, jpeg.size)?.asImageBitmap() ?: return@launch
                bitmap.prepareToDraw()
                withContext(Dispatchers.Main) {
                    pad.setRemote(viewport)
                    picture = bitmap
                    moved.intValue++
                }
                live?.ack(seq)
            }
        }
        override fun onViewport(viewport: Extent) = main { pad.setRemote(viewport); moved.intValue++ }
        override fun onControl(controller: Controller) = main { this@ComputerSession.controller = controller }
        override fun onTabs(tabs: List<BrowserTab>) = main {
            this@ComputerSession.tabs = tabs
            tabs.firstOrNull { it.active }?.let { url = it.url }
        }
        override fun onUrl(url: String) = main { this@ComputerSession.url = url }
        override fun onClipboard(text: String) = main {
            val asked = copyAsked
            copyAsked = false
            if (text.isEmpty()) { if (asked) say("Nothing selected to copy") } else clipboardOut?.invoke(text)
        }
        override fun onNotice(message: String) = main { if (message != "asleep") alert = message }
        override fun onGone(reason: String?) = main {
            connected = false
            gone = true
            picture = null
            alert = reason
        }
    }

    /** Where text copied from the remote goes; the screen sets it to the phone's clipboard. */
    var clipboardOut: ((String) -> Unit)? = null

    private fun main(block: () -> Unit) { viewModelScope.launch { block() } }

    fun open() {
        if (live != null) return
        val api = (dusk.state.value as? PlaceState.Ready)?.session?.api
        if (api == null) { gone = true; alert = "Your computer didn't answer. Check that it's online, then try again."; return }
        live = BrowserLive(api, botId, io, events).also { it.start() }
    }

    fun reconnect() {
        gone = false
        alert = null
        live?.reconnect() ?: open()
    }

    fun close() {
        live?.stop()
        live = null
    }

    /** Hands the browser back to the bot, then [then]. */
    fun handBack(then: () -> Unit) {
        if (finishing) return
        finishing = true
        val current = live
        viewModelScope.launch {
            withContext(Dispatchers.IO) { current?.release() }
            finishing = false
            close()
            then()
        }
    }

    fun takeControl() { live?.take() }

    fun apply(out: PadOutput): PadOutput {
        val current = live
        if (current != null) for (e in out.events) current.input(e)
        moved.intValue++
        return out
    }

    fun useTrackpad(on: Boolean) {
        trackpad = on
        apply(pad.setMode(if (on) PadMode.Trackpad else PadMode.Direct))
    }

    fun recenter() { pad.recenter(); moved.intValue++ }

    fun type(text: String) { live?.text(text) }
    fun backspace() { live?.key("Backspace", "Backspace", 8) }
    fun enter() { live?.key("Enter", "Enter", 13, "\r") }

    fun command(body: JsonObject) { live?.command(body) }
    fun navigate(to: String) = command(buildJsonObject { put("type", "navigate"); put("url", to) })
    fun copyFromRemote() { copyAsked = true; command(buildJsonObject { put("type", "copy") }) }

    fun say(message: String) {
        toast = message
        toastJob?.cancel()
        toastJob = viewModelScope.launch { delay(1_800); toast = null }
    }

    fun dismissAlert() { alert = null }

    override fun onCleared() {
        close()
        io.cancel()
    }
}
