package bot.dusk.mobile.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.core.app.NotificationCompat
import bot.dusk.core.push.PushPayload
import bot.dusk.core.push.PushPreviewKey
import bot.dusk.core.push.PushTokens
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.launch
import java.io.File

/**
 * Data-only dusk pushes (protocol 2.12): one notification per thread (tag = threadId, channel `messages`), the sealed
 * preview opened with the phone's own key, and a `read` push taking the thread's notification away. A tap opens the chat
 * through the app's `duskbot://open` link.
 */
class DuskMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        PushTokens.update(token)
        val app = application as? DuskApplication ?: return
        app.appScope.launch { try { app.dusk.registerPush() } catch (_: Exception) {} }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        // a relay that predates `draws` sends the system-drawn form, which Android hands to the app while it is open
        val push = PushPayload.parse(message.data)
            ?: message.notification?.let { n -> PushPayload.parse(message.data + mapOf("dusk" to "1", "botName" to n.title.orEmpty())) }
            ?: return Log.w(DuskApplication.TAG, "push without a dusk thread: keys ${message.data.keys.sorted()}").let {}
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (push.isRead) {
            manager.cancel(push.threadId, MESSAGE_ID)
            return
        }
        if (!manager.areNotificationsEnabled()) return Log.w(DuskApplication.TAG, "push dropped: notifications are off").let {}
        ensureChannel(manager)
        val title = push.botName ?: applicationInfo.loadLabel(packageManager).toString()
        val body = PushPreviewKey(File(noBackupFilesDir, PushPreviewKey.FILE_NAME)).open(push.sealed) ?: NEW_MESSAGE
        val open = Intent(Intent.ACTION_VIEW, Uri.parse(push.openLink())).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val tap = PendingIntent.getActivity(this, push.threadId.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_duskbot)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(tap)
            .apply { push.badge?.let(::setNumber) }
            .build()
        manager.notify(push.threadId, MESSAGE_ID, notification)
    }

    private fun ensureChannel(manager: NotificationManager) {
        if (manager.getNotificationChannel(CHANNEL) != null) return
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Messages", NotificationManager.IMPORTANCE_HIGH))
    }

    companion object {
        /** The Capacitor app's channel and id, so notifications it left behind are replaced, not doubled. */
        const val CHANNEL = "messages"
        const val MESSAGE_ID = 7101
        private const val NEW_MESSAGE = "New message"

        fun cancel(context: Context, threadId: String) {
            context.getSystemService(NotificationManager::class.java)?.cancel(threadId, MESSAGE_ID)
        }
    }
}
