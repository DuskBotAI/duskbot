package bot.dusk.mobile.push

import android.content.Context
import android.util.Log
import bot.dusk.core.push.PushPayload
import bot.dusk.core.push.PushPreviewKey
import bot.dusk.core.push.PushTokens
import bot.dusk.mobile.DuskApplication
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import bot.dusk.mobile.ui.sessions
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File

/**
 * Data-only dusk pushes (protocol 2.12): the sealed preview opened with the phone's own key and drawn by
 * [ChatNotifications], and a `read` push taking the thread's notification away.
 */
class DuskMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        PushTokens.update(token)
        val app = application as? DuskApplication ?: return
        app.appScope.launch { try { app.dusk.registerPush() } catch (_: Exception) {} }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        // a relay that predates `draws` sends the system-drawn form, which Android hands to the app while it is open
        val data = if (message.data["dusk"] == null && message.notification != null) {
            message.data + mapOf("dusk" to "1", "botName" to message.notification?.title.orEmpty())
        } else message.data
        receive(this, data)
    }

    companion object {
        private const val HOME_WAIT_MS = 2_500L

        /** One push's data, as FCM delivers it. Runs on a worker thread: it may wait briefly for the home list. */
        fun receive(context: Context, data: Map<String, String>) {
            val push = PushPayload.parse(data)
                ?: return Log.w(DuskApplication.TAG, "push without a dusk thread: keys ${data.keys.sorted()}").let {}
            if (push.isRead) return ChatNotifications.read(context, push.threadId, push.id)
            val body = PushPreviewKey(File(context.noBackupFilesDir, PushPreviewKey.FILE_NAME)).open(push.sealed)
            val app = context.applicationContext as? DuskApplication
            // a cold start is still loading the home list; give it a moment so the bot keeps its own colour
            app?.let { a -> runBlocking { withTimeoutOrNull(HOME_WAIT_MS) { a.dusk.sessions().filterNotNull().first().home.state.first { it.loaded } } } }
            ChatNotifications.show(context, app?.dusk, push, body)
        }
    }
}
