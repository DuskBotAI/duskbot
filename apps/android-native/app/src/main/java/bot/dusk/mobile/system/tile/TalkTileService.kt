package bot.dusk.mobile.system.tile

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import bot.dusk.mobile.R
import bot.dusk.mobile.system.Launches
import bot.dusk.mobile.system.RecentBots

/** "Talk to {bot}": a Quick Settings tile that starts a voice call with the bot you spoke to last. */
class TalkTileService : TileService() {
    override fun onStartListening() {
        val tile = qsTile ?: return
        val bot = RecentBots.read(this).firstOrNull()
        tile.label = bot?.let { "Talk to ${it.name}" } ?: getString(R.string.app_name)
        tile.subtitle = if (bot != null) "Voice call" else "Not linked yet"
        tile.contentDescription = bot?.let { "Start a voice call with ${it.name}" } ?: getString(R.string.app_name)
        tile.icon = Icon.createWithResource(this, R.drawable.onb_ic_phone_in_talk)
        tile.state = Tile.STATE_INACTIVE
        tile.updateTile()
    }

    override fun onClick() {
        val bot = RecentBots.read(this).firstOrNull()
        val intent = Launches.view(this, Launches.callLink(bot?.id))
        if (isLocked) unlockAndRun { open(intent) } else open(intent)
    }

    @SuppressLint("StartActivityAndCollapseDeprecated")
    private fun open(intent: Intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(intent)
        }
    }

    companion object {
        /** Redraws the tile's label after the recent bot changes. */
        fun refresh(context: Context) {
            runCatching { requestListeningState(context, ComponentName(context, TalkTileService::class.java)) }
        }
    }
}
