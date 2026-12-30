package bot.dusk.mobile.push

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.RemoteInput
import bot.dusk.mobile.DuskApplication

/** The notification's Reply: hands the typed text to [ReplyWorker], which outlives this receiver's few seconds. */
class ReplyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(ChatNotifications.REPLY_KEY)?.toString()?.trim()
        val push = ChatNotifications.payload(intent)
        if (text.isNullOrEmpty() || push == null) return
        val extras = intent.extras ?: return
        try {
            ReplyWorker.enqueue(context, push.threadId, extras.keySet().mapNotNull { k -> extras.getString(k)?.let { k to it } }.toMap(), text)
        } catch (e: Exception) {
            Log.w(DuskApplication.TAG, "notification reply not queued: ${e.javaClass.simpleName}")
            ChatNotifications.replied(context, null, push, text, sent = false)
        }
    }
}
