package bot.dusk.core

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.data.ModelsRepository
import bot.dusk.core.data.ProfileRepository
import bot.dusk.core.data.PushRepository
import bot.dusk.core.data.SearchRepository
import bot.dusk.core.data.SettingsRepository
import bot.dusk.core.data.UploadsRepository
import bot.dusk.core.model.DeviceAdopt
import bot.dusk.core.model.HistoryPage
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.EventStream
import bot.dusk.core.net.StreamState
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.storage.DiskCache
import bot.dusk.core.storage.KeyValueStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/**
 * One connected place: its repositories and the live stream that keeps them current. Screens read the repositories'
 * StateFlows; this class only routes frames.
 */
class PlaceSession(
    val record: PlaceRecord,
    val api: ApiClient,
    private val scope: CoroutineScope,
    prefs: KeyValueStore,
    device: DeviceAdopt,
    /** Whether the person allowed their words and files to go to the AI of this place. */
    private val aiAllowed: () -> Boolean,
    /** This place's disk cache, and the home list read from it, so the session starts with the list on screen. */
    cache: DiskCache? = null,
    cachedHome: DiskCache.Home? = null,
) {
    init { api.aiAllowed = aiAllowed }

    val home = HomeRepository(api, cache, cachedHome)
    val chats = ChatRepository(api, scope, prefs, record.id, cache = cache)
    val models = ModelsRepository(api)
    val uploads = UploadsRepository(api)
    val settings = SettingsRepository(api)
    val push = PushRepository(api, prefs, record.id, device)
    val search = SearchRepository(api)
    val profile = ProfileRepository(api, home)
    val inbox = bot.dusk.core.data.NotificationsRepository(api)
    val planUsage = bot.dusk.core.data.PlanUsageRepository(api)
    val rooms = bot.dusk.core.chat.RoomsRepository(api, chats, home)

    private val stream = EventStream(api, scope, ::onFrame, http = api.streamHttp)
    val streamState: StateFlow<StreamState> = stream.state

    private val _notifications = MutableSharedFlow<ServerFrame.Notify>(extraBufferCapacity = 32)
    /** `notify` frames, for the in-app feed and local notifications. */
    val notifications: SharedFlow<ServerFrame.Notify> = _notifications

    @Volatile private var snapshotCursor: String? = null

    /** Loads the snapshot (and the [selected] bot's open thread), then goes live from its cursor. */
    suspend fun start(selected: String? = null) {
        loadSnapshot(selected)
        stream.start(snapshotCursor)
    }

    /** Loads the snapshot only; [resume] goes live from its cursor once the app is in front. */
    suspend fun load(selected: String? = null) = loadSnapshot(selected)

    private suspend fun loadSnapshot(selected: String?) {
        val snapshot = home.refresh(selected)
        chats.syncQueues(snapshot.botQueuedMessages)
        snapshotCursor = snapshot.cursor
        snapshot.bots.firstOrNull { it.id == selected }?.let { bot ->
            chats.seed(bot.id, bot.threadId, HistoryPage(bot.messages.orEmpty(), bot.hasMore, bot.activeLeafId))
        }
    }

    /** Back in front or network changed: dial again at once, keeping the cursor (the snapshot's before the first frame). */
    fun resume() = stream.start(stream.cursor ?: snapshotCursor)

    /** Gone to the background: the stream is not kept open there. */
    fun pause() = stream.stop()

    fun close() {
        stream.stop()
        api.close()
    }

    private suspend fun onFrame(frame: ServerFrame) {
        when (frame) {
            is ServerFrame.Hello -> {
                if (!frame.resumed) {
                    chats.forgetLive()
                    scope.launch { refreshAfterGap() }
                }
                // what waits stays waiting, not failed, while sharing with the AI is off
                if (aiAllowed()) scope.launch { chats.flushOutbox() }
            }
            is ServerFrame.Notify -> _notifications.tryEmit(frame)
            is ServerFrame.NotificationsRead -> inbox.readElsewhere(frame.ids)
            is ServerFrame.Other -> if (frame.kind == UI_PREFS) scope.launch { home.refreshFolderOrder() }
            else -> Unit
        }
        home.apply(frame)
        chats.apply(frame)
    }

    /** Frames were missed: reload the list and every thread a screen holds. */
    private suspend fun refreshAfterGap() {
        try {
            chats.syncQueues(home.refresh().botQueuedMessages)
            for ((botId, threadId) in chats.loadedThreads()) {
                try { chats.open(botId, threadId, markRead = false) } catch (_: DuskException) { /* kept in that thread's state */ }
            }
        } catch (_: DuskException) {
            // the stream's own retry brings the next hello, which tries again
        }
    }

    private companion object {
        /** The desktop or another phone changed a synced UI pref (the folder order among them); the frame carries no value. */
        const val UI_PREFS = "ui-prefs"
    }
}
