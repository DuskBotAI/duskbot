package bot.dusk.core.migration

import android.content.Context
import java.security.GeneralSecurityException
import java.security.KeyStore

/** @capacitor/preferences 8.0.1 on Android: SharedPreferences "CapacitorStorage", keys stored as given. */
class CapacitorPrefs(context: Context) : LegacyPrefs {
    private val prefs = context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    override fun all(): Map<String, String> = prefs.all.mapNotNull { (key, value) -> (value as? String)?.let { key to it } }.toMap()

    companion object {
        const val FILE = "CapacitorStorage"
    }
}

/**
 * @aparajita/capacitor-secure-storage 8.0.1 on Android: SharedPreferences "WSSecureStorageSharedPreferences", entry
 * name = the prefixed key, sealed with an AndroidKeyStore AES key whose alias is that same prefixed key.
 */
class CapacitorSecureStorage(context: Context) : LegacySecrets {
    private val prefs = context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    override fun get(prefixedKey: String): String? {
        val raw = prefs.all[prefixedKey] ?: return null
        if (raw !is String) throw GeneralSecurityException("not a string")
        val value = SecureStorageValue.parse(raw) ?: throw GeneralSecurityException("not the plugin's format")
        val keystore = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        val entry = keystore.getEntry(prefixedKey, null) as? KeyStore.SecretKeyEntry ?: return null
        return SecureStorageValue.decrypt(value, entry.secretKey)
    }

    override fun keys(prefix: String): Set<String> = prefs.all.keys.filter { it.startsWith(prefix) }.toSet()

    companion object {
        const val FILE = "WSSecureStorageSharedPreferences"
        private const val KEYSTORE = "AndroidKeyStore"
    }
}
