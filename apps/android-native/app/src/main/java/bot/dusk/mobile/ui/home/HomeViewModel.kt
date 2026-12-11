package bot.dusk.mobile.ui.home

import android.content.SharedPreferences
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.chat.HomeState
import bot.dusk.core.model.SearchHit
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.StreamState
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.Transport
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import bot.dusk.mobile.ui.chat.ReplyMarkdownCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** What home draws: pinned tiles, then folders, then chats in no folder (tiles are left out of both). */
data class HomeLayout(val tiles: List<HomeEntry>, val folders: List<FolderSection>, val loose: List<HomeEntry>) {
    val isEmpty get() = tiles.isEmpty() && folders.isEmpty() && loose.isEmpty()
    val all: List<HomeEntry> get() = tiles + folders.flatMap { it.entries } + loose
}

data class FolderSection(val name: String, val entries: List<HomeEntry>) {
    val unread get() = entries.count { it.unread }
}

/** A failure the user sees: a title, one plain sentence and the fix. */
data class HomeProblem(val title: String, val message: String, val retry: (() -> Unit)?)

val HomeEntry.isDefaultBot get() = this is HomeEntry.Bot && bot.defaultBot != null
val HomeEntry.color: String? get() = (this as? HomeEntry.Bot)?.bot?.color
val HomeEntry.initial: String get() = name.trim().firstOrNull()?.uppercase() ?: "?"

/** A place reached over a computer's companion is a computer; everything else is a dusk cloud. */
val PlaceRecord.isComputer get() = routes.any { it is Transport.Local }

/** What message search shows for the query typed into Home's search field. */
data class SearchState(val query: String = "", val hits: List<SearchHit> = emptyList(), val loading: Boolean = false, val failed: Boolean = false)

@OptIn(FlowPreview::class)
class HomeViewModel(private val dusk: Dusk, private val prefs: SharedPreferences) : ViewModel() {
    val place: StateFlow<PlaceState> = dusk.state
    val places: StateFlow<List<PlaceRecord>> = dusk.places.places
    val activePlaceId: StateFlow<String?> = dusk.places.activeId
    // while the place connects this is the list the disk cache kept, so Home draws its chats on the first frame
    val home: StateFlow<HomeState> = dusk.home.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), dusk.homeNow())
    val stream: StateFlow<StreamState> = dusk.fromSession<StreamState>(StreamState.Idle) { it.streamState }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), StreamState.Idle)

    private val _collapsed = MutableStateFlow(prefs.getStringSet(COLLAPSED, emptySet()).orEmpty().toSet())
    val collapsed: StateFlow<Set<String>> = _collapsed.asStateFlow()

    private val _refreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = _refreshing.asStateFlow()

    private val _problem = MutableStateFlow<HomeProblem?>(null)
    val problem: StateFlow<HomeProblem?> = _problem.asStateFlow()

    private val _starting = MutableStateFlow<String?>(null)
    /** The bot a new chat is being started with. */
    val starting: StateFlow<String?> = _starting.asStateFlow()

    private val query = MutableStateFlow("")
    private val retrySearch = MutableStateFlow(0)
    private val _search = MutableStateFlow(SearchState())
    val search: StateFlow<SearchState> = _search.asStateFlow()

    init {
        viewModelScope.launch {
            combine(query.debounce(SEARCH_DEBOUNCE_MS), retrySearch) { q, _ -> q.trim() }.collectLatest { q ->
                if (q.isEmpty()) { _search.value = SearchState(); return@collectLatest }
                val session = dusk.session ?: return@collectLatest
                _search.update { it.copy(query = q, loading = true, failed = false) }
                _search.value = try {
                    SearchState(q, session.search.search(q))
                } catch (_: DuskException) {
                    SearchState(q, failed = true)
                }
            }
        }
    }

    fun setQuery(q: String) { query.value = q }

    /** A finger is on [entry]'s row: its transcript is read and fetched now, and its replies parsed, before the tap lands. */
    fun prefetch(entry: HomeEntry) {
        val session = dusk.session ?: return
        viewModelScope.launch(Dispatchers.Default) {
            val rows = session.chats.prefetch(entry.id, entry.threadId)
            ReplyMarkdownCache.warm(rows)
        }
    }

    fun retrySearch() { retrySearch.update { it + 1 } }

    fun layout(s: HomeState): HomeLayout {
        val visible = s.folders.flatMap { it.entries } + s.loose
        val primary = visible.firstOrNull { it.isDefaultBot }
        val tiles = listOfNotNull(primary) + visible.filter { it.pinned && it.id != primary?.id }
        val tileIds = tiles.mapTo(HashSet()) { it.id }
        val folders = s.folders.mapNotNull { f -> f.entries.filterNot { it.id in tileIds }.takeIf { it.isNotEmpty() }?.let { FolderSection(f.name, it) } }
        return HomeLayout(tiles, folders, s.loose.filterNot { it.id in tileIds })
    }

    /** Every folder a chat can move to, in the shared order. */
    fun folderNames(s: HomeState): List<String> = (s.folderOrder + s.folders.map { it.name } + s.sections).distinct().filter { it.isNotBlank() }

    fun toggleFolder(name: String) {
        _collapsed.update { if (name in it) it - name else it + name }
        prefs.edit().putStringSet(COLLAPSED, _collapsed.value).apply()
    }

    fun dismissProblem() { _problem.value = null }

    fun refresh(): Job = viewModelScope.launch {
        if (_refreshing.value) return@launch
        _refreshing.value = true
        val started = System.currentTimeMillis()
        try {
            dusk.session?.home?.refresh()
        } catch (_: DuskException) {
            _problem.value = HomeProblem("Your chats didn't load", "Your computer didn't answer this time. It keeps trying by itself, or you can try again now.") { refresh() }
        }
        val left = 450 - (System.currentTimeMillis() - started)
        if (left > 0) delay(left)
        _refreshing.value = false
    }

    /** The problem card's Try again: dial the stream again now, or the place when there is no session. */
    fun retryStream() { dusk.session?.resume() ?: retryConnect() }

    fun retryConnect() = viewModelScope.launch { dusk.places.activeId.value?.let { dusk.connect(it) } }

    fun switchPlace(id: String) = viewModelScope.launch { if (id != dusk.places.activeId.value || dusk.session == null) dusk.connect(id) }

    fun setPinned(entry: HomeEntry, pinned: Boolean) = act("Couldn't ${if (pinned) "pin" else "unpin"} ${entry.name}") { it.home.setPinned(entry.id, pinned) }

    fun setRead(entry: HomeEntry, read: Boolean) = act("Couldn't mark ${entry.name} as ${if (read) "read" else "unread"}") { s ->
        when {
            entry is HomeEntry.Room -> if (read) s.home.markRoomRead(entry.id)
            read -> s.home.markRead(entry.id, entry.threadId)
            else -> s.home.markUnread(entry.id)
        }
    }

    fun move(entry: HomeEntry, folder: String?) = act("Couldn't move ${entry.name}") { it.home.moveToFolder(entry.id, folder) }

    fun reorderFolders(names: List<String>) = act("Couldn't save the folder order") { it.home.reorderFolders(names) }

    /** One folder's bots (or the bots in no folder) in a new order; the rest of the fleet keeps its places. */
    fun reorderChats(group: List<String>) = act("Couldn't save the chat order") { s ->
        val all = s.home.state.value.bots.map { it.id }
        val next = HomeReorder.fleetOrder(all, group)
        if (next != all) s.home.reorderBots(next)
    }

    /** Starts a fresh thread with [botId] (or reuses an empty one) and hands back its id. */
    fun newChat(botId: String, open: (botId: String, threadId: String) -> Unit): Job = viewModelScope.launch {
        val session = dusk.session ?: return@launch
        _starting.value = botId
        try {
            open(botId, session.home.newThread(botId).task.threadId)
        } catch (_: DuskException) {
            _problem.value = HomeProblem("Couldn't start a new chat", "Your computer didn't answer this time. Try again in a moment.") { newChat(botId, open) }
        } finally {
            _starting.value = null
        }
    }

    private fun act(title: String, block: suspend (bot.dusk.core.PlaceSession) -> Unit) {
        viewModelScope.launch {
            val session = dusk.session ?: return@launch
            try {
                block(session)
            } catch (_: DuskException) {
                _problem.value = HomeProblem(title, "Your computer didn't answer this time. Try again in a moment.") { act(title, block) }
            }
        }
    }

    private companion object {
        const val COLLAPSED = "dusk.mobile.home.collapsedFolders"
        const val SEARCH_DEBOUNCE_MS = 180L
    }
}
