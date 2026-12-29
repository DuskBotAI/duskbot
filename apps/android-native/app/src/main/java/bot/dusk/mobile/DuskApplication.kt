package bot.dusk.mobile

import android.app.Application
import android.util.Log
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import bot.dusk.core.Dusk
import bot.dusk.mobile.push.SeenPushes
import bot.dusk.mobile.system.SystemSurfaces
import bot.dusk.mobile.ui.shell.Presence
import bot.dusk.mobile.ui.shell.duskImageLoader
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class DuskApplication : Application(), SingletonImageLoader.Factory {
    lateinit var dusk: Dusk
        private set
    val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    override fun onCreate() {
        super.onCreate()
        dusk = Dusk.create(this, BuildConfig.VERSION_NAME, aiAllowed = { PhonePrefs.get(this).aiConsent.value == AiConsent.Allowed })
        bot.dusk.mobile.ui.settings.applySavedLanguage(this)
        appScope.launch { runCatching { dusk.start() }.onFailure { Log.w(TAG, "start failed", it) } }
        Presence.start(dusk, appScope)
        SeenPushes.start(this, dusk, appScope)
        SystemSurfaces.start(this, dusk, appScope)
        // the live stream runs only while the process is at least STARTED; a push, widget or tile wake never opens it
        ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStart(owner: LifecycleOwner) { dusk.setForeground(true); Presence.foreground(true); SeenPushes.foreground(true) }
            override fun onStop(owner: LifecycleOwner) { Presence.foreground(false); SeenPushes.foreground(false); dusk.setForeground(false) }
        })
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader = duskImageLoader(context) { dusk }

    companion object { const val TAG = "Dusk" }
}
