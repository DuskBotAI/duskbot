package bot.dusk.mobile.push

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.MainActivity
import bot.dusk.core.PlaceState
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * A notification tap: switches to the place the push came from when another one is active, then opens its chat
 * through the app's `duskbot://open` link. Draws nothing.
 */
class OpenChatActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val push = ChatNotifications.payload(intent)
        if (push == null) return finish()
        ChatNotifications.cancel(this, push.threadId)
        val app = application as DuskApplication
        lifecycleScope.launch {
            val dusk = app.dusk
            val wanted = push.environmentId?.let { env -> dusk.places.places.value.firstOrNull { it.environmentId == env } }
            if (wanted != null && dusk.places.active?.id != wanted.id) {
                app.appScope.launch { dusk.connect(wanted.id) }
                // the chat opens on the new place's session, not the one it replaces
                withTimeoutOrNull(SWITCH_MS) { dusk.state.first { it.place()?.id == wanted.id } }
            }
            startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse(push.openLink()), this@OpenChatActivity, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            )
            finish()
            @Suppress("DEPRECATION") overridePendingTransition(0, 0)
        }
    }

    private fun PlaceState.place() = when (this) {
        is PlaceState.Connecting -> record
        is PlaceState.Ready -> record
        is PlaceState.Asleep -> record
        is PlaceState.Refused -> record
        is PlaceState.Unreachable -> record
        is PlaceState.Gone -> record
        PlaceState.NoPlace -> null
    }

    private companion object { const val SWITCH_MS = 2_000L }
}
