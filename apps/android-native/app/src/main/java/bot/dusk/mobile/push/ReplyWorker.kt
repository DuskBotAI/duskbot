package bot.dusk.mobile.push

import android.content.Context
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.ForegroundInfo
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import bot.dusk.core.chat.SendStatus
import bot.dusk.core.push.PushPayload
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

/**
 * A reply typed into a notification: an answer to the bot's question goes through its card (`respond`), anything else
 * is sent to the chat like the composer sends it (same outbox, so a send that cannot reach the place now goes later).
 * It talks to the push's own place and never changes which place the app has open.
 */
class ReplyWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val text = inputData.getString(TEXT)?.trim()
        val push = PushPayload.parse(inputData.keyValueMap.mapNotNull { (k, v) -> (v as? String)?.takeIf { k != TEXT }?.let { k to it } }.toMap())
        if (text.isNullOrEmpty() || push == null) return Result.success()
        val app = applicationContext as? DuskApplication ?: return Result.success()
        var sent = false
        try {
            sent = deliver(app, push, text)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(DuskApplication.TAG, "notification reply failed: ${e.javaClass.simpleName}")
        } finally {
            ChatNotifications.replied(app, app.dusk, push, text, sent)
        }
        return Result.success()
    }

    // before Android 12 expedited work runs as a foreground service, which must show a notification
    override suspend fun getForegroundInfo(): ForegroundInfo {
        ChatNotifications.ensureChannel(applicationContext)
        val sending = NotificationCompat.Builder(applicationContext, ChatNotifications.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_duskbot)
            .setContentText("Sending your reply")
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
        return ForegroundInfo(SENDING_ID, sending)
    }

    private suspend fun deliver(app: DuskApplication, push: PushPayload, text: String): Boolean {
        // nothing goes to the AI before this phone allowed sharing with it; the chat asks
        if (PhonePrefs.get(app).aiConsent.value != AiConsent.Allowed) return false
        return app.dusk.onPushPlace(push.environmentId) { session ->
            val requestId = push.requestId
            if (push.kind == "question" && requestId != null) {
                session.chats.respond(push.threadId, requestId, "answer", text).ok
            } else {
                val sendId = session.chats.send(push.botId, push.threadId, text)
                // send() settles the first try before returning; a failed one stays in the thread's sends
                val status = withTimeoutOrNull(1_000) { session.chats.thread(push.threadId).first { sendId !in it.sends || it.sends[sendId] == SendStatus.Failed } }
                status != null && status.sends[sendId] != SendStatus.Failed
            }
        } ?: false
    }

    companion object {
        private const val TEXT = "dusk.replyText"
        private const val SENDING_ID = 7102

        /** Queues [text] for the chat of [extras]; replies to one chat go in the order they were typed. */
        fun enqueue(context: Context, threadId: String, extras: Map<String, String>, text: String) {
            val input = Data.Builder().apply { extras.forEach { (k, v) -> putString(k, v) } }.putString(TEXT, text).build()
            val request = OneTimeWorkRequestBuilder<ReplyWorker>()
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .setInputData(input)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork("reply.$threadId", ExistingWorkPolicy.APPEND_OR_REPLACE, request)
        }
    }
}
