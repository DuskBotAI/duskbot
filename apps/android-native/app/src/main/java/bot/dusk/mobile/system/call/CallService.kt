package bot.dusk.mobile.system.call

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.IconCompat
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.MainActivity
import bot.dusk.mobile.R
import bot.dusk.mobile.system.BotShortcuts
import bot.dusk.mobile.system.RecentBot
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Keeps a voice call's microphone working while dusk bot is in the background (Android only lets a foreground service
 * of type microphone record then), and shows the call as an ongoing notification with Hang up.
 */
class CallService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            HANG_UP -> {
                OngoingCall.requestHangUp()
                stop()
            }
            START -> {
                val bot = intent.getStringExtra(EXTRA_BOT_ID)
                val name = intent.getStringExtra(EXTRA_BOT_NAME) ?: getString(R.string.app_name)
                val since = intent.getLongExtra(EXTRA_SINCE, System.currentTimeMillis())
                val started = runCatching {
                    ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(bot, name, intent.getStringExtra(EXTRA_COLOR), since), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
                }
                started.onFailure { Log.w(DuskApplication.TAG, "call service: ${it.javaClass.simpleName}"); stopSelf() }
            }
            else -> stop()
        }
        return START_NOT_STICKY
    }

    private fun stop() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun notification(botId: String?, name: String, color: String?, since: Long): android.app.Notification {
        val manager = getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL) == null) {
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "Voice calls", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        }
        val avatar = botId?.let { IconCompat.createWithBitmap(BotShortcuts.swatch(this, RecentBot(it, name, name.trim().take(1).uppercase(), color, "", "", 0, false), 192, round = true)) }
        val person = Person.Builder().setName(name).setIcon(avatar).setBot(true).build()
        val back = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val hangUp = PendingIntent.getService(this, 1, Intent(this, CallService::class.java).setAction(HANG_UP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_duskbot)
            .setContentTitle(name)
            .setContentText("Voice call")
            .setContentIntent(back)
            .setStyle(NotificationCompat.CallStyle.forOngoingCall(person, hangUp))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setUsesChronometer(true)
            .setWhen(since)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addPerson(person)
            .build()
    }

    companion object {
        private const val CHANNEL = "calls"
        private const val NOTIFICATION_ID = 7201
        private const val START = "bot.dusk.mobile.call.START"
        private const val HANG_UP = "bot.dusk.mobile.call.HANG_UP"
        private const val EXTRA_BOT_ID = "botId"
        private const val EXTRA_BOT_NAME = "botName"
        private const val EXTRA_COLOR = "color"
        private const val EXTRA_SINCE = "since"

        fun start(context: Context, botId: String, name: String, color: String?, since: Long) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return
            val intent = Intent(context, CallService::class.java).setAction(START)
                .putExtra(EXTRA_BOT_ID, botId).putExtra(EXTRA_BOT_NAME, name).putExtra(EXTRA_COLOR, color).putExtra(EXTRA_SINCE, since)
            runCatching { ContextCompat.startForegroundService(context, intent) }
                .onFailure { Log.w(DuskApplication.TAG, "call service start: ${it.javaClass.simpleName}") }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, CallService::class.java))
        }
    }
}

/**
 * The bridge between the call notification's Hang up and the call on screen. The shell pops the call screen on
 * [hangUps]; the call itself [bind]s its own hang up so it ends at once even while the app is in the background,
 * where the screen cannot change until it comes back.
 */
object OngoingCall {
    private val _hangUps = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
    val hangUps: SharedFlow<Unit> = _hangUps.asSharedFlow()

    @Volatile private var bound: (() -> Unit)? = null
    private val _over = MutableStateFlow(false)

    /** True while the bound call has failed or ended: its notification is taken down until a retry makes it live. */
    val over: StateFlow<Boolean> = _over.asStateFlow()

    /** Registers [hangUp] as the live call's; call the returned function when the call goes away. */
    fun bind(hangUp: () -> Unit): () -> Unit {
        bound = hangUp
        _over.value = false
        return { if (bound === hangUp) bound = null }
    }

    /** The call on screen reports whether it has failed or ended. */
    fun settle(over: Boolean) { _over.value = over }

    internal fun requestHangUp() {
        bound?.invoke()
        _hangUps.tryEmit(Unit)
    }
}
