package bot.dusk.mobile.push

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.ForegroundInfo
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import bot.dusk.core.push.PushPayload
import bot.dusk.mobile.DuskApplication
import kotlinx.coroutines.CancellationException

/** Approve or Deny on an approval's notification: the notification goes at once and [DecideWorker] sends the answer. */
class DecideReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = DecideWorker.pressed(context, intent)
}

/** The same key before Android 12, where only starting an activity makes a locked phone ask for its lock. Draws nothing. */
class DecideActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        DecideWorker.pressed(this, intent)
        finish()
    }
}

/** Answers the permission on the push's own place, without changing which place the app has open. */
class DecideWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val push = PushPayload.parse(inputData.keyValueMap.mapNotNull { (k, v) -> (v as? String)?.let { k to it } }.toMap())
        val app = applicationContext as? DuskApplication
        val requestId = push?.requestId
        if (app == null || requestId == null) return Result.success()
        val behavior = if (inputData.getBoolean(ALLOW, false)) "allow" else "deny"
        val problem = try {
            val answer = app.dusk.onPushPlace(push.environmentId) { it.chats.respond(push.threadId, requestId, behavior) }
            when {
                answer == null || !answer.ok -> FAILED
                answer.outcome == "unavailable" -> CLOSED
                else -> null
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(DuskApplication.TAG, "notification answer failed: ${e.javaClass.simpleName}")
            FAILED
        }
        if (problem != null) ChatNotifications.undecided(app, app.dusk, push, problem)
        return Result.success()
    }

    override suspend fun getForegroundInfo(): ForegroundInfo = sendingInfo(applicationContext, "Sending your answer")

    companion object {
        const val ALLOW = "dusk.allow"
        private const val FAILED = "Your answer wasn't sent. Open the chat to try again."
        private const val CLOSED = "This isn't waiting for an answer any more, so nothing was sent."

        fun pressed(context: Context, intent: Intent) {
            val push = ChatNotifications.payload(intent)?.takeIf { it.requestId != null } ?: return
            if (!intent.hasExtra(ALLOW)) return
            ChatNotifications.cancel(context, push.threadId)
            val input = Data.Builder().apply {
                ChatNotifications.extras(push).let { all -> all.keySet().forEach { k -> putString(k, all.getString(k)) } }
                putBoolean(ALLOW, intent.getBooleanExtra(ALLOW, false))
            }.build()
            val request = OneTimeWorkRequestBuilder<DecideWorker>()
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .setInputData(input)
                .build()
            // the first press on a question counts
            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork("decide.${push.threadId}.${push.requestId}", ExistingWorkPolicy.KEEP, request)
        }
    }
}
