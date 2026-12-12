package bot.dusk.mobile.ui.account

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import bot.dusk.mobile.DuskApplication
import bot.dusk.mobile.MainActivity
import kotlinx.coroutines.launch

/**
 * Where a browser sign-in comes back (`duskbot://auth?code=&state=` or `error=`). It hands the link to the account and
 * brings the app forward over the Custom Tab, then goes away.
 */
class AuthCallbackActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val link = intent?.dataString
        if (link != null) {
            val app = application as DuskApplication
            app.appScope.launch { AccountStore.get(app).browserFinish(link) }
        }
        startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        finish()
    }
}
