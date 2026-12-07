package bot.dusk.mobile.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.core.chat.HomeState
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.StreamState
import bot.dusk.mobile.ui.fromSession
import bot.dusk.mobile.ui.session
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class HomeViewModel(private val dusk: Dusk) : ViewModel() {
    val place: StateFlow<PlaceState> = dusk.state
    val home: StateFlow<HomeState> = dusk.fromSession(HomeState()) { it.home.state }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), HomeState())
    val stream: StateFlow<StreamState> = dusk.fromSession<StreamState>(StreamState.Idle) { it.streamState }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), StreamState.Idle)

    // a failed refresh is already in HomeState.error; a failed connect is already in PlaceState
    fun refresh() = viewModelScope.launch { try { dusk.session?.home?.refresh() } catch (_: DuskException) {} }
    fun retryConnect() = viewModelScope.launch { dusk.places.activeId.value?.let { dusk.connect(it) } }
}
