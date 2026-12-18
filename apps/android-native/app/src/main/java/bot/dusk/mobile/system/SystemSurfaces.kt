package bot.dusk.mobile.system

import android.content.Context
import android.util.Log
import bot.dusk.core.Dusk
import bot.dusk.core.PlaceState
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.system.tile.TalkTileService
import bot.dusk.mobile.system.widget.BotsWidget
import bot.dusk.mobile.ui.fromSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/** Keeps the launcher shortcuts, share targets, widget and Quick Settings tile in step with the home list. */
object SystemSurfaces {
    @OptIn(FlowPreview::class)
    fun start(context: Context, dusk: Dusk, scope: CoroutineScope) {
        val app = context.applicationContext
        scope.launch {
            dusk.fromSession<List<RecentBot>?>(null) { s -> s.home.state.map { h -> if (h.loaded) RecentBots.from(h) else null } }
                .filterNotNull()
                .distinctUntilChanged()
                .debounce(800)
                .collect { bots -> runCatching { refresh(app, bots) }.onFailure { Log.w(DuskApplication.TAG, "system surfaces: ${it.javaClass.simpleName}") } }
        }
        // NoPlace is also the state before saved places load, so only a place going away counts as unlinking
        scope.launch {
            var hadPlace = false
            dusk.state.map { it is PlaceState.NoPlace }.distinctUntilChanged().collect { none ->
                if (!none) hadPlace = true else if (hadPlace) refresh(app, emptyList())
            }
        }
    }

    private suspend fun refresh(context: Context, bots: List<RecentBot>) {
        if (!RecentBots.write(context, bots)) return
        if (bots.isEmpty()) BotShortcuts.clear(context) else BotShortcuts.publish(context, bots)
        BotsWidget.refresh(context)
        TalkTileService.refresh(context)
    }
}
