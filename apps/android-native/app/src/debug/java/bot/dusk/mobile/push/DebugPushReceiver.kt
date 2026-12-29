package bot.dusk.mobile.push

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import bot.dusk.core.push.PushPreviewKey
import bot.dusk.core.push.PushTokens
import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.X25519
import bot.dusk.mobile.DuskApplication
import kotlinx.coroutines.launch
import java.io.File
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.concurrent.thread

/**
 * Debug builds only: a push without FCM, sealed to this phone's own preview key the way a place seals it (protocol 2.12).
 * `adb shell am broadcast -n bot.dusk.mobile/.push.DebugPushReceiver --es kind done --es botId B --es threadId T
 * --es botName Nova --es preview 'the reply text' [--es environmentId E --es requestId R --es id M]`, or `--es fcmToken <any>` to register this phone with its place.
 */
class DebugPushReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val extras = intent.extras ?: return
        extras.getString("fcmToken")?.let { return register(context, it) }
        val data = extras.keySet().filter { it != "preview" }.mapNotNull { k -> extras.getString(k)?.let { k to it } }.toMap().toMutableMap()
        data["dusk"] = "1"
        extras.getString("preview")?.let { data["sealed"] = seal(context, it) }
        val pending = goAsync()
        thread { try { DuskMessagingService.receive(context, data) } finally { pending.finish() } }
    }

    /** Stands in for the token FCM would give, so the place sends this phone its pushes (to a local relay in tests). */
    private fun register(context: Context, token: String) {
        val app = context.applicationContext as DuskApplication
        PushTokens.update(token)
        val pending = goAsync()
        app.appScope.launch { try { Log.i(DuskApplication.TAG, "debug push registration: ${app.dusk.registerPush()}") } finally { pending.finish() } }
    }

    private fun seal(context: Context, text: String): String {
        val phonePub = LinkCrypto.unb64(PushPreviewKey(File(context.noBackupFilesDir, PushPreviewKey.FILE_NAME)).publicKey()!!)
        val ephPriv = LinkCrypto.randomBytes(32)
        val key = LinkCrypto.hkdf(X25519.sharedSecret(ephPriv, phonePub), "dusk-push-preview-v1", "seal", 32)
        val iv = LinkCrypto.randomBytes(12)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
        return LinkCrypto.b64url(X25519.publicKey(ephPriv) + iv + cipher.doFinal(text.toByteArray(Charsets.UTF_8)))
    }
}
