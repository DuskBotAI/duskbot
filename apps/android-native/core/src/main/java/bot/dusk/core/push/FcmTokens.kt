package bot.dusk.core.push

import android.content.Context
import android.util.Log
import bot.dusk.core.data.PushTokenSource
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/** The newest FCM token this process heard (FirebaseMessagingService.onNewToken or a fetch). */
object PushTokens {
    private val _latest = MutableStateFlow<String?>(null)
    val latest: StateFlow<String?> = _latest.asStateFlow()

    fun update(token: String?) {
        if (!token.isNullOrBlank()) _latest.value = token
    }
}

/**
 * The FCM token, or null when this build has no Firebase project (no google-services.json) or FCM does not answer.
 * Pushes through the push relay need the shipped app's Firebase project (protocol 2.12).
 */
class FcmTokenSource(private val context: Context) : PushTokenSource {
    override suspend fun token(): String? {
        PushTokens.latest.value?.let { return it }
        if (FirebaseApp.getApps(context).isEmpty()) return null
        val token = withTimeoutOrNull(15_000) {
            suspendCancellableCoroutine { cont ->
                FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                    if (!task.isSuccessful) Log.w(TAG, "fcm token failed: ${task.exception?.javaClass?.simpleName}")
                    cont.resume(if (task.isSuccessful) task.result else null)
                }
            }
        }
        PushTokens.update(token)
        return token
    }

    private companion object { const val TAG = "DuskPush" }
}
