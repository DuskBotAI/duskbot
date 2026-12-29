package bot.dusk.mobile.ui.chat

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.OpenableColumns
import android.util.LruCache
import android.webkit.MimeTypeMap
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import bot.dusk.core.Dusk
import bot.dusk.core.chat.AskCard
import bot.dusk.core.chat.AskDesk
import bot.dusk.core.chat.WaitCard
import bot.dusk.core.chat.WaitDesk
import bot.dusk.core.chat.LiveReply
import bot.dusk.core.chat.QueuedSend
import bot.dusk.core.chat.SteerResult
import bot.dusk.core.chat.ThreadState
import bot.dusk.core.chat.TurnLive
import bot.dusk.core.data.AttachmentRef
import bot.dusk.core.data.UploadsRepository
import bot.dusk.core.data.ModelsState
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.model.SearchHit
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.StreamState
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.composer.ComposerAttachment
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.profile.conversationsOf
import bot.dusk.mobile.ui.profile.titleOf
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.sessions
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import bot.dusk.mobile.ui.shell.PerfMark
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.async
import kotlinx.coroutines.withContext
import java.util.UUID

/** One chat. A reply is drawn only once it lands as a row; while it streams, [streaming] keeps the working line up. */
class ChatViewModel(private val dusk: Dusk, val botId: String, val threadId: String, context: Context) : ViewModel() {
    private val app = context.applicationContext

    // starts from what is already known (memory or the disk cache) so the chat's first frame has its rows
    val thread: StateFlow<ThreadState> = dusk.thread(threadId, botId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), dusk.threadNow(threadId, botId))
    /** Whether a reply's words are streaming in: flips twice a reply, never per word. */
    val streaming: StateFlow<Boolean> = dusk.fromSession<LiveReply?>(null) { it.chats.reply(threadId) }.map { !it?.text.isNullOrEmpty() }.distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)
    val turn: StateFlow<TurnLive> =dusk.fromSession(TurnLive.UNKNOWN) { it.chats.turn(threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), TurnLive.UNKNOWN)
    val bot: StateFlow<WireBot?> = dusk.fromSession<WireBot?>(null) { s -> s.home.state.map { h -> h.bots.firstOrNull { it.id == botId } } }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)
    val stream: StateFlow<StreamState> = dusk.fromSession<StreamState>(StreamState.Idle) { it.streamState }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), StreamState.Idle)

    private val _attachments = MutableStateFlow<List<ComposerAttachment>>(emptyList())
    val attachments: StateFlow<List<ComposerAttachment>> = _attachments.asStateFlow()

    /** A send is on its way and the turn it starts has not shown yet: the working line shows from the first frame. */
    private val _awaiting = MutableStateFlow(false)
    val awaiting: StateFlow<Boolean> = _awaiting.asStateFlow()
    private var awaitJob: Job? = null
    /** Wall-clock ms of the last send from this screen: the start of the turn it brings. */
    var sentAt: Long? = null
        private set

    private val uploadBytes = HashMap<String, ByteArray>()
    private val uploadJobs = HashMap<String, Job>()

    /** The person's answers to this chat's cards. */
    val asks = AskDesk { dusk.session?.api }
    private val appScope = (app as DuskApplication).appScope

    /** This phone holds the owner's rights on the place, so it may keep a command for good. */
    val admin: Boolean get() = dusk.places.active?.capabilities?.settingsWrite == true

    // both run on the app's scope: leaving the chat never cuts an answer off halfway
    fun decide(card: AskCard, decision: AskDesk.Decision, inRoom: Boolean = false) = appScope.launch {
        val asker = if (inRoom) card.askerId else botId
        asks.decide(card, decision, threadId, asker, inRoom, dusk.homeNow().bots.firstOrNull { it.id == asker }?.alwaysAllow.orEmpty())
    }
    fun answer(card: AskCard) = appScope.launch { asks.answer(card, threadId) }

    /** The steps this chat's bots wait on the person for. */
    val waits = WaitDesk { dusk.session?.api }
    fun take(move: WaitDesk.Move, card: WaitCard) = appScope.launch { waits.take(move, card, card.askerId ?: botId, threadId) }
    /** Security: [typed] is sealed and sent, and kept by nothing on the way. */
    fun submit(card: WaitCard, typed: WaitDesk.Typed) = appScope.async { waits.submit(card, typed, card.askerId ?: botId, threadId) }
    suspend fun connect(card: WaitCard, alias: String?): String? = waits.connect(card, alias, card.askerId ?: botId, threadId)
    suspend fun connected(card: WaitCard): Boolean = waits.connected(card, card.askerId ?: botId, threadId)

    init {
        refresh()
        // replies that land are parsed off the main thread before the list draws them again
        viewModelScope.launch(Dispatchers.Default) {
            thread.map { it.rows }.distinctUntilChanged().collect { ReplyMarkdownCache.warm(it) }
        }
        viewModelScope.launch {
            turn.collect { t -> if (t.turnId != null && !t.ended) settleAwaiting() }
        }
    }

    /** The AIs this place can run, for the chat's model picker. */
    val models: StateFlow<ModelsState> = dusk.fromSession(ModelsState()) { it.models.state }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ModelsState())

    /** The model this chat answers with: its own pick, else the bot's. */
    val model: StateFlow<ModelSelection?> = bot.map { b -> b?.tasks?.firstOrNull { it.threadId == threadId }?.modelSelection ?: b?.modelSelection }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    fun loadModels() = viewModelScope.launch { try { dusk.session?.models?.refresh() } catch (_: DuskException) {} }

    /** Sets this chat's model; while the bot works it applies from the next turn. Throws so the sheet can say it failed. */
    suspend fun selectModel(selection: ModelSelection, busy: Boolean) {
        val session = dusk.session ?: throw DuskException.Network(java.io.IOException("not connected"))
        val answer = session.models.select(botId, threadId, selection, botBusy = busy)
        answer.bot?.let { session.home.apply(ServerFrame.Bot(it)) }
    }

    /** This chat carries an unread mark on home; the screen clears it while it shows the chat ([markSeen]). */
    val unread: StateFlow<Boolean> = dusk.fromSession(false) { it.home.unread(botId, threadId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)

    fun markSeen() = viewModelScope.launch { catching { dusk.session?.home?.markSeen(botId, threadId) } }

    // the read mark is the screen's job (markSeen), so a reload never marks a chat nobody is looking at
    // a chat opened while the place still connects loads once the session is there
    fun refresh() = viewModelScope.launch { catching { (dusk.session ?: dusk.sessions().filterNotNull().first()).chats.open(botId, threadId, markRead = false) } }
    fun loadOlder() = viewModelScope.launch { catching { dusk.session?.chats?.loadOlder(threadId) } }
    fun retry(sendId: String) = viewModelScope.launch { catching { dusk.session?.chats?.retry(threadId, sendId) } }

    /** Sends waiting behind the running turn; the home snapshot's list fills it until the place says more. */
    val queued: StateFlow<List<QueuedSend>> = dusk.fromSession<List<QueuedSend>>(emptyList()) { s ->
        s.chats.seedQueue(threadId, s.home.state.value.queues[threadId].orEmpty())
        s.chats.queued(threadId).map { it.items }
    }.distinctUntilChanged().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** How a Send now went, for the screen to say. */
    enum class SendNow { Steered, Interrupted, HeldForPictures, Failed }

    /**
     * Send now: the queued sends join the running turn. An engine that can't take words mid-turn has the turn stopped
     * instead, so the queue goes out next, as the desktop does.
     */
    suspend fun sendNow(queueId: String): SendNow {
        val chats = dusk.session?.chats ?: return SendNow.Failed
        val seen = chats.turn(threadId).value
        return try {
            when (val r = chats.steer(botId, threadId, queueId)) {
                SteerResult.Steered -> SendNow.Steered
                is SteerResult.StillQueued -> when {
                    r.blockedBy == "images" -> SendNow.HeldForPictures
                    stopsSeenTurn(seen, chats.turn(threadId).value) -> { chats.stop(botId, threadId); SendNow.Interrupted }
                    else -> SendNow.Steered
                }
            }
        } catch (_: DuskException) {
            SendNow.Failed
        }
    }

    // queued sends with an Edit or Delete on its way (main thread only)
    private val queueActions = HashSet<String>()

    /**
     * Takes [queueId] for one Edit or Delete; false while another is on its way, so a double tap is one action and
     * never reads as "already went". [deleteQueued] gives it back.
     */
    fun claimQueued(queueId: String): Boolean = queueActions.add(queueId)

    /** Deletes a queued send: true when removed, false when it had already gone into a turn, null when the place refused. */
    suspend fun deleteQueued(queueId: String): Boolean? = try {
        dusk.session?.chats?.cancelQueued(botId, threadId, queueId)
    } catch (_: DuskException) {
        null
    } finally {
        queueActions.remove(queueId)
    }

    /** Stops the running turn; false when the place refused. */
    suspend fun stop(): Boolean = try { dusk.session?.chats?.stop(botId, threadId)?.ok == true } catch (_: DuskException) { false }

    /** "Delete from here down": false when the place refused (the bot is working, or someone else wrote after it). */
    suspend fun deleteFrom(messageId: String): Boolean = try {
        dusk.session?.chats?.truncateFrom(botId, threadId, messageId) != null
    } catch (_: DuskException) {
        false
    }

    /** A fresh chat of this bot for "Continue in new chat"; null when the place can't make one now. */
    suspend fun newThread(): String? = try { dusk.session?.home?.newThread(botId)?.task?.threadId } catch (_: DuskException) { null }

    /** The message pinned over this conversation, by id. */
    val pinnedId: StateFlow<String?> = bot.map { b -> b?.tasks?.firstOrNull { it.threadId == threadId }?.pinnedMessageId?.takeIf { it.isNotEmpty() } }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    /** This conversation's title, shown under the bot's name once the bot has two or more. */
    val conversationTitle: StateFlow<String?> = bot.map { b ->
        val open = b?.let(::conversationsOf).orEmpty()
        if (open.size < 2) null else open.firstOrNull { it.threadId == threadId }?.let(::titleOf)
    }.distinctUntilChanged().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    /** The person's key in a message's reactions. */
    fun reactor(): String = dusk.session?.chats?.reactor ?: "user"

    /** Sends [text] in place of the person's message [messageId]; false when the place refused it. */
    suspend fun edit(messageId: String, text: String): Boolean = try {
        val chats = dusk.session?.chats ?: return false
        sentAt = System.currentTimeMillis()
        _awaiting.value = true
        awaitJob?.cancel()
        awaitJob = viewModelScope.launch { delay(20_000); _awaiting.value = false }
        chats.edit(botId, threadId, messageId, text)
        true
    } catch (_: DuskException) {
        settleAwaiting(); false
    } catch (_: IllegalArgumentException) {
        settleAwaiting(); false
    }

    /** Asks for the last reply again: the person's last message, sent again as it was. */
    suspend fun regenerate(): Boolean {
        val last = thread.value.branch.lastOrNull { it.role == "user" && it.kind == "text" && !it.id.startsWith("local:") && !it.text.isNullOrBlank() } ?: return false
        return edit(last.id, last.text.orEmpty())
    }

    /** Puts [emoji] on [messageId] or takes it off; false when the place refused. */
    suspend fun react(messageId: String, emoji: String, on: Boolean): Boolean = try {
        dusk.session?.chats?.react(threadId, messageId, emoji, on) != null
    } catch (_: DuskException) { false }

    /** Pins [messageId] over the conversation, or unpins with null; false when the place refused. */
    suspend fun pin(messageId: String?): Boolean = try {
        val profile = dusk.session?.profile ?: return false
        profile.patchThread(botId, threadId, JsonObject(mapOf("pinnedMessageId" to JsonPrimitive(messageId.orEmpty()))))
        true
    } catch (_: DuskException) { false }

    /** Loads the transcript through [messageId] (switching to its branch first when it is on another); false when it is gone. */
    suspend fun land(messageId: String, onActivePath: Boolean): Boolean = try {
        val chats = dusk.session?.chats ?: (dusk.sessions().filterNotNull().first()).chats
        if (!onActivePath) chats.switchBranch(botId, threadId, messageId)
        chats.loadThrough(threadId, messageId)
    } catch (_: DuskException) { false }

    /** Messages of this conversation that match [query], newest first. Throws so the sheet can say it failed. */
    suspend fun find(query: String): List<SearchHit> {
        val search = dusk.session?.search ?: throw DuskException.Network(java.io.IOException("not connected"))
        return search.search(query, limit = 60, threadId = threadId)
    }

    /** True while a place session is open, so a send has somewhere to go (its outbox holds it while the place is away). */
    fun connected(): Boolean = dusk.session != null

    /**
     * Sends the typed text and every finished attachment. Returns false when there is nothing to send yet, or when no
     * place session is open: then nothing leaves and the draft and attachments stay where they are.
     */
    fun send(text: String, replyToId: String?): Boolean {
        // a chat opened from the cached list before the place answered keeps its text until it can go
        val chats = dusk.session?.chats ?: return false
        val ready = _attachments.value
        if (ready.any { it.state != ComposerAttachment.State.Done }) return false
        val refs = ready.mapNotNull { it.ref }
        if (text.isBlank() && refs.isEmpty()) return false
        val body = UploadsRepository.compose(text, refs)
        PerfMark.mark("send")
        _attachments.value = emptyList()
        ready.forEach { uploadBytes.remove(it.id) }
        sentAt = System.currentTimeMillis()
        _awaiting.value = true
        awaitJob?.cancel()
        awaitJob = viewModelScope.launch { delay(20_000); _awaiting.value = false }
        viewModelScope.launch {
            try {
                chats.send(botId, threadId, body, replyToId = replyToId)
            } catch (_: DuskException) {
                settleAwaiting()
            } catch (_: IllegalArgumentException) {
                settleAwaiting()
            }
        }
        return true
    }

    fun settleAwaiting() {
        awaitJob?.cancel()
        _awaiting.value = false
    }

    /** Reads, thumbnails and uploads picked items. [temporary] items (a camera capture) are deleted once read. */
    fun add(uris: List<Uri>, temporary: Boolean = false) {
        uris.take(10 - _attachments.value.size).forEach { uri ->
            val id = UUID.randomUUID().toString()
            _attachments.update { it + ComposerAttachment(id, name = "", mime = null, thumb = null, state = ComposerAttachment.State.Reading) }
            viewModelScope.launch {
                val read = withContext(Dispatchers.IO) { runCatching { readUri(uri) }.getOrNull() }
                if (temporary) withContext(Dispatchers.IO) { runCatching { app.contentResolver.delete(uri, null, null) } }
                if (read == null) {
                    edit(id) { it.copy(name = "File", state = ComposerAttachment.State.Failed) }
                    return@launch
                }
                uploadBytes[id] = read.bytes
                edit(id) { it.copy(name = read.name, mime = read.mime, thumb = read.thumb, state = ComposerAttachment.State.Uploading) }
                upload(id)
            }
        }
    }

    fun remove(id: String) {
        uploadJobs.remove(id)?.cancel()
        uploadBytes.remove(id)
        _attachments.update { list -> list.filterNot { it.id == id } }
    }

    fun retryUpload(id: String) {
        if (uploadBytes[id] == null) return
        edit(id) { it.copy(state = ComposerAttachment.State.Uploading) }
        upload(id)
    }

    private fun upload(id: String) {
        val item = _attachments.value.firstOrNull { it.id == id } ?: return
        val bytes = uploadBytes[id] ?: return
        uploadJobs[id] = viewModelScope.launch {
            val uploads = dusk.session?.uploads
            val ref = try {
                when {
                    uploads == null -> null
                    item.mime in UploadsRepository.IMAGE_MIMES -> uploads.image(bytes, item.mime!!, item.name, uploadId = id)
                    bytes.size <= UploadsRepository.FILE_MAX_BYTES -> uploads.file(bytes, item.name, item.mime, uploadId = id)
                    else -> null
                }
            } catch (_: DuskException) {
                null
            }
            edit(id) { it.copy(ref = ref, state = if (ref != null) ComposerAttachment.State.Done else ComposerAttachment.State.Failed) }
        }
    }

    private fun edit(id: String, change: (ComposerAttachment) -> ComposerAttachment) =
        _attachments.update { list -> list.map { if (it.id == id) change(it) else it } }

    private class Read(val bytes: ByteArray, val name: String, val mime: String?, val thumb: ImageBitmap?)

    private fun readUri(uri: Uri): Read? {
        val resolver = app.contentResolver
        var name: String? = null
        var size = -1L
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                name = c.getString(0)
                if (!c.isNull(1)) size = c.getLong(1)
            }
        }
        // too big to send: refuse before reading, and never hold more than the limit (a provider may not know the size)
        if (size > UploadsRepository.FILE_MAX_BYTES) return null
        val bytes = resolver.openInputStream(uri)?.use { readAtMost(it, UploadsRepository.FILE_MAX_BYTES) } ?: return null
        var mime = resolver.getType(uri)
        if (mime == null) mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name?.substringAfterLast('.', "")?.lowercase())
        val fallback = if (mime?.startsWith("image/") == true) "Photo.${MimeTypeMap.getSingleton().getExtensionFromMimeType(mime) ?: "jpg"}" else "File"
        val thumb = if (mime?.startsWith("image/") == true) decode(bytes, 480) else null
        return Read(bytes, name ?: fallback, mime, thumb)
    }

    /** The stream's bytes, or null once it passes [limit]; reads in 64 KB steps so a huge file never lands whole. */
    private fun readAtMost(input: java.io.InputStream, limit: Int): ByteArray? {
        val out = java.io.ByteArrayOutputStream()
        val buffer = ByteArray(64 * 1024)
        while (true) {
            val n = input.read(buffer)
            if (n < 0) return out.toByteArray()
            if (out.size() + n > limit) return null
            out.write(buffer, 0, n)
        }
    }

    /** A sent image, from this phone's own upload or fetched from the place. */
    // failures already sit in ThreadState.error for the screen; nothing else to do with them here
    private inline fun catching(block: () -> Unit) = try { block() } catch (_: DuskException) {}

    companion object {
        fun decode(bytes: ByteArray, maxSide: Int): ImageBitmap? {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            if (bounds.outWidth <= 0) return null
            var sample = 1
            while (bounds.outWidth / (sample * 2) >= maxSide || bounds.outHeight / (sample * 2) >= maxSide) sample *= 2
            val opts = BitmapFactory.Options().apply { inSampleSize = sample }
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)?.asImageBitmap()
        }
    }
}
