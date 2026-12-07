package bot.dusk.core.net

import bot.dusk.core.model.ServerFrame
import bot.dusk.core.relay.RelayGoneException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import kotlin.math.min

sealed interface StreamState {
    data object Idle : StreamState
    data object Connecting : StreamState
    /** Hello arrived. `resumed=false` means frames were missed: the snapshot was (or is being) reloaded. */
    data class Live(val resumed: Boolean) : StreamState
    data class Retrying(val inMs: Long, val error: DuskException?) : StreamState
    /**
     * 401, or the relay dropped this phone's channel: the session ended. The stream stays down until [EventStream.start]
     * is called again; the owner re-runs the connect walk, which re-pairs or reconnects.
     */
    data object Refused : StreamState
}

/** Timers of the live stream (src/lib/live-events.ts:10-26). */
data class StreamTimings(
    val helloMs: Long = 8_000,
    val probeAfterMs: Long = 18_000,
    val deadAfterMs: Long = 40_000,
    val backoffStartMs: Long = 500,
    val backoffMaxMs: Long = 10_000,
)

/**
 * `GET /api/events?screens=off` with reconnect. Frames reach [sink] in order on the stream's coroutine. The cursor of the
 * last frame rides `Last-Event-ID` and `?since=` on every redial so missed frames replay.
 */
class EventStream(
    private val api: ApiClient,
    private val scope: CoroutineScope,
    private val sink: suspend (ServerFrame) -> Unit,
    private val timings: StreamTimings = StreamTimings(),
    private val http: OkHttpClient = HttpClients.stream,
) {
    private val _state = MutableStateFlow<StreamState>(StreamState.Idle)
    val state: StateFlow<StreamState> = _state.asStateFlow()

    @Volatile var cursor: String? = null
        private set

    private var job: Job? = null

    fun start(cursor: String? = this.cursor) {
        this.cursor = cursor
        job?.cancel()
        job = scope.launch { run() }
    }

    fun stop() {
        job?.cancel()
        job = null
        _state.value = StreamState.Idle
    }

    /** Back in front, network changed: dial again now, keeping the cursor. */
    fun redial() = start(cursor)

    private sealed interface Signal {
        data class Frame(val id: String?, val data: String) : Signal
        data class Failed(val error: DuskException?) : Signal
        data object Closed : Signal
    }

    private suspend fun run() {
        var backoff = timings.backoffStartMs
        while (scope.isActive) {
            _state.value = StreamState.Connecting
            val outcome = session()
            if (outcome is Outcome.Refused) { _state.value = StreamState.Refused; return }
            if (outcome is Outcome.WasLive) backoff = timings.backoffStartMs
            val error = (outcome as? Outcome.Dropped)?.error
            val wait = if (error is DuskException.Asleep) timings.backoffMaxMs else backoff
            _state.value = StreamState.Retrying(wait, error)
            delay(wait)
            backoff = min(backoff * 2, timings.backoffMaxMs)
        }
    }

    private sealed interface Outcome {
        data object Refused : Outcome
        data object WasLive : Outcome
        data class Dropped(val error: DuskException?) : Outcome
    }

    private suspend fun session(): Outcome {
        val url = api.url("/api/events", mapOf("since" to cursor, "screens" to "off"))
        try { Cleartext.check(url) } catch (e: DuskException) { return Outcome.Dropped(e) }
        val request = api.request(url).header("Accept", "text/event-stream").apply { cursor?.let { header("Last-Event-ID", it) } }.build()
        val signals = Channel<Signal>(Channel.UNLIMITED)
        val source = EventSources.createFactory(http).newEventSource(request, object : EventSourceListener() {
            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                signals.trySend(Signal.Frame(id, data))
            }
            override fun onClosed(eventSource: EventSource) { signals.trySend(Signal.Closed) }
            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                val error = when {
                    response != null && response.code !in 200..299 ->
                        ApiClient.errorFor(RawAnswer(response.code, response.headers, runCatching { response.body.bytes() }.getOrDefault(ByteArray(0))))
                    t is java.io.IOException -> DuskException.Network(t)
                    t != null -> DuskException.Protocol(t.message ?: "stream failed", t)
                    else -> null
                }
                signals.trySend(Signal.Failed(error))
            }
        })
        var live = false
        var probe: Job? = null
        try {
            var lastFrameAt = System.currentTimeMillis()
            var probed = false
            while (true) {
                val sinceFrame = System.currentTimeMillis() - lastFrameAt
                val wait = when {
                    !live -> timings.helloMs - sinceFrame
                    !probed -> timings.probeAfterMs - sinceFrame
                    else -> timings.deadAfterMs - sinceFrame
                }
                val signal = if (wait <= 0) null else withTimeoutOrNull(wait) { signals.receive() }
                if (signal == null) {
                    if (!live) return Outcome.Dropped(DuskException.Protocol("no hello"))
                    if (!probed) {
                        probed = true
                        probe = scope.launch {
                            val failed = runCatching { api.send("GET", "/api/health", background = true, timeoutMs = 8_000) }.exceptionOrNull()
                            if (failed != null) signals.trySend(Signal.Failed(if (refuses(failed)) failed as DuskException else DuskException.Protocol("health probe failed")))
                        }
                        continue
                    }
                    return if (live) Outcome.WasLive else Outcome.Dropped(null)
                }
                when (signal) {
                    is Signal.Closed -> return if (live) Outcome.WasLive else Outcome.Dropped(null)
                    is Signal.Failed -> {
                        if (refuses(signal.error)) return Outcome.Refused
                        return if (live && signal.error !is DuskException.Asleep) Outcome.WasLive else Outcome.Dropped(signal.error)
                    }
                    is Signal.Frame -> {
                        lastFrameAt = System.currentTimeMillis()
                        probed = false
                        probe?.cancel()
                        if (signal.id != null) cursor = signal.id
                        val frame = ServerFrame.parse(signal.data) ?: continue
                        if (frame is ServerFrame.Hello) {
                            live = true
                            frame.cursor?.let { cursor = it }
                            _state.value = StreamState.Live(frame.resumed)
                        }
                        sink(frame)
                    }
                }
            }
        } finally {
            probe?.cancel()
            source.cancel()
            signals.close()
        }
    }

    private companion object {
        /** Redialling cannot help: the place refused the session, or the relay channel this route rides is gone. */
        fun refuses(e: Throwable?): Boolean = e is DuskException.Unauthorized || (e is DuskException && e.cause is RelayGoneException)
    }
}
