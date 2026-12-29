package bot.dusk.mobile.push

import android.Manifest
import android.os.Build
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.core.app.NotificationManagerCompat
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.ui.settings.PhonePrefs
import kotlinx.coroutines.launch

/**
 * The phone's own notifications question, asked once: right after a message went out, when its reply is what a
 * notification would bring (protocol 2.12). Never at launch, and never in a build that has no notifications.
 */
@Composable
fun rememberNotificationAsk(): () -> Unit {
    val context = LocalContext.current
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        val app = context.applicationContext as DuskApplication
        if (ok) app.appScope.launch { runCatching { app.dusk.registerPush() }.onFailure { Log.w(DuskApplication.TAG, "push: ${it.javaClass.simpleName}") } }
    }
    return remember(context, launcher) {
        {
            val prefs = PhonePrefs.get(context)
            if (BuildConfig.PUSH && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !prefs.askedNotifications &&
                !NotificationManagerCompat.from(context).areNotificationsEnabled()
            ) {
                prefs.askedNotifications = true
                launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }
}
