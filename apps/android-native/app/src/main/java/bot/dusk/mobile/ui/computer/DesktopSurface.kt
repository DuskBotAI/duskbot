package bot.dusk.mobile.ui.computer

import android.graphics.Bitmap
import android.util.Log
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
import bot.dusk.core.screens.Controller
import bot.dusk.core.screens.DesktopLive
import bot.dusk.core.screens.DesktopLiveEvents
import bot.dusk.core.screens.DesktopPhase
import bot.dusk.core.screens.Extent
import bot.dusk.core.screens.Framebuffer
import bot.dusk.core.screens.Keysyms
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

/**
 * One open view of a bot's whole desktop: the RFB stream, the picture, the hand on it and the hold. Each finished
 * update is copied into whichever of two bitmaps is not on screen, on the socket's thread, then swapped in on the main
 * thread and acknowledged, so the desktop never runs ahead of what is drawn and no frame allocates. Each stream gets
 * its own events tagged with a generation, so a late frame or word from a closed stream is dropped.
 */
internal class DesktopSession(
    private val dusk: Dusk,
    val botId: String,
    private val threadId: String?,
    private val computer: String?,
    density: Float,
) : ViewModel(), RemoteScreen {
    override val pad = ScreenPad(PadTuning.forDensity(density))
    override var picture by mutableStateOf<ImageBitmap?>(null); private set
    var connected by mutableStateOf(false); private set
    override var gone by mutableStateOf(false); private set
    override var alert by mutableStateOf<String?>(null); private set
    override var toast by mutableStateOf<String?>(null); private set
    override var controller by mutableStateOf(Controller.Unclaimed); private set
    override var trackpad by mutableStateOf(false); private set
    override var finishing by mutableStateOf(false); private set
    var phase by mutableStateOf(DesktopPhase.Finding); private set
    /** The place refused this phone (a Team member's phone without owner rights): there is nothing to take. */
    var refused by mutableStateOf(false); private set
    override val moved = mutableIntStateOf(0)
    override var clipboardOut: ((String) -> Unit)? = null

    override val painted: Boolean get() = picture != null
    override val offersTake: Boolean get() = !gone && !refused && controller != Controller.You
    override val goneText: String get() = "Computer disconnected"
    override val waitingText: String get() = if (phase == DesktopPhase.Starting) "Starting the computer…" else "Connecting…"

    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    @Volatile private var live: DesktopLive? = null
    private var toastJob: Job? = null
    // written on a socket's thread one update at a time; the lock keeps a closing stream's thread off the next one's
    private val bitmaps = arrayOfNulls<Bitmap>(2)
    private val images = arrayOfNulls<ImageBitmap>(2)
    @Volatile private var shown = -1
    @Volatile private var generation = 0
    /** Closed while the app was in the background; opened again when it comes back. */
    private var paused = false

    private inner class Events(private val at: Int) : DesktopLiveEvents {
        private val current get() = at == generation
        override fun onPhase(phase: DesktopPhase) = main { this@DesktopSession.phase = phase }
        override fun onConnected(connected: Boolean) = main {
            this@DesktopSession.connected = connected
            if (connected) { gone = false; alert = null }
        }
        override fun onFrame(screen: Framebuffer) {
            val w = screen.width
            val h = screen.height
            val stream = live
            if (!current || stream == null) return
            if (w <= 0 || h <= 0) { stream.ack(); return }
            val (slot, image) = synchronized(bitmaps) {
                if (!current) return
                val slot = if (shown == 0) 1 else 0
                var bitmap = bitmaps[slot]
                if (bitmap == null || bitmap.width != w || bitmap.height != h) {
                    bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                    bitmaps[slot] = bitmap
                    images[slot] = bitmap.asImageBitmap()
                }
                bitmap.setPixels(screen.pixels, 0, w, 0, 0, w, h)
                bitmap.prepareToDraw()
                slot to (images[slot] ?: return)
            }
            main {
                pad.setRemote(Extent(w.toFloat(), h.toFloat()))
                picture = image
                shown = slot
                moved.intValue++
                stream.ack()
            }
        }
        override fun onControl(controller: Controller) = main { this@DesktopSession.controller = controller }
        override fun onClipboard(text: String) {}
        override fun onNotice(message: String) = main {
            if (message == DesktopLive.OWNER_ONLY) refused = true
            alert = message
        }
        override fun onGone(reason: String?) = main {
            if (reason == null) Log.w("dusk", "whole computer view ended without a reason")
            if (reason == DesktopLive.OWNER_ONLY) refused = true
            connected = false
            gone = true
            picture = null
            dropBitmaps()
            alert = reason
        }

        private fun main(block: () -> Unit) { viewModelScope.launch { if (current) block() } }
    }

    fun open() {
        if (live != null) return
        val api = (dusk.state.value as? PlaceState.Ready)?.session?.api
        if (api == null) { gone = true; alert = "Your computer didn't answer. Check that it's online, then try again."; return }
        gone = false
        alert = null
        refused = false
        phase = DesktopPhase.Finding
        live = DesktopLive(api, botId, threadId, computer, io, Events(generation)).also { it.start() }
    }

    /** The app went to the background: the stream closes and the hold goes back to the bot. */
    fun pause() {
        if (live == null || finishing) return
        paused = true
        close()
    }

    /** The app is back: a view closed by [pause] opens again. */
    fun resume() {
        if (!paused) return
        paused = false
        open()
    }

    override fun reconnect() {
        gone = false
        alert = null
        // a fresh stream, so nothing the old one still says reaches the screen
        if (live != null) close()
        open()
    }

    fun close() {
        live?.stop()
        live = null
        connected = false
        controller = Controller.Unclaimed
        picture = null
        dropBitmaps()
    }

    private fun dropBitmaps() {
        synchronized(bitmaps) {
            generation++
            bitmaps.fill(null)
            images.fill(null)
            shown = -1
        }
    }

    /** Hands the computer back to the bot, then [then]. */
    override fun handBack(then: () -> Unit) {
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

    override fun takeControl() { live?.take() }

    override fun apply(out: PadOutput): PadOutput {
        val current = live
        if (current != null) for (e in out.events) current.input(e)
        moved.intValue++
        return out
    }

    override fun useTrackpad(on: Boolean) {
        trackpad = on
        apply(pad.setMode(if (on) PadMode.Trackpad else PadMode.Direct))
    }

    override fun recenter() { pad.recenter(); moved.intValue++ }

    override fun type(text: String) { live?.text(text) }
    override fun backspace() { live?.key(Keysyms.BACKSPACE) }
    override fun enter() { live?.key(Keysyms.RETURN) }

    /** The desktop's clipboard as it last told us; nothing is sent to the phone until asked. */
    override fun copyFromRemote() {
        val text = live?.clipboard
        if (text.isNullOrEmpty()) say("Nothing copied on the computer yet") else clipboardOut?.invoke(text)
    }

    override fun say(message: String) {
        toast = message
        toastJob?.cancel()
        toastJob = viewModelScope.launch { delay(1_800); toast = null }
    }

    override fun dismissAlert() { alert = null }

    override fun onCleared() {
        close()
        io.cancel()
    }
}
