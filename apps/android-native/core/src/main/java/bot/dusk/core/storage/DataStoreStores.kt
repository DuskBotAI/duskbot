package bot.dusk.core.storage

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.ProviderException
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private val Context.prefsStore: DataStore<Preferences> by preferencesDataStore(name = "dusk_prefs")
private val Context.secretsStore: DataStore<Preferences> by preferencesDataStore(name = "dusk_secrets")

class DataStoreKeyValueStore(context: Context) : KeyValueStore {
    private val store = context.applicationContext.prefsStore
    override suspend fun get(key: String): String? = store.data.first()[stringPreferencesKey(key)]
    override suspend fun put(key: String, value: String?) {
        store.edit { if (value == null) it.remove(stringPreferencesKey(key)) else it[stringPreferencesKey(key)] = value }
    }
    override suspend fun keys(prefix: String): Set<String> =
        store.data.first().asMap().keys.map { it.name }.filter { it.startsWith(prefix) }.toSet()
}

/**
 * Secrets sealed with an AES-256-GCM key that never leaves the Android Keystore, stored as base64(iv | ciphertext+tag)
 * in their own DataStore file. The entry name is the AAD, so a sealed value moved to another name does not open.
 */
class KeystoreSecretStore(context: Context) : SecretStore {
    private val store = context.applicationContext.secretsStore

    override suspend fun get(key: String): String? = withContext(Dispatchers.IO) { open(key) }

    override suspend fun put(key: String, value: String?) = withContext(Dispatchers.IO) { seal(key, value) }

    private suspend fun open(key: String): String? {
        val sealed = store.data.first()[stringPreferencesKey(key)] ?: return null
        return opening(key) {
            val raw = Base64.decode(sealed, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, raw, 0, IV_BYTES))
            cipher.updateAAD(key.toByteArray())
            String(cipher.doFinal(raw, IV_BYTES, raw.size - IV_BYTES), Charsets.UTF_8)
        }
    }

    private suspend fun seal(key: String, value: String?) {
        if (value == null) {
            store.edit { it.remove(stringPreferencesKey(key)) }
            return
        }
        val sealed = try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, key())
            cipher.updateAAD(key.toByteArray())
            cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        } catch (e: GeneralSecurityException) {
            throw SecretUnavailableException(e)
        } catch (e: ProviderException) {
            throw SecretUnavailableException(e)
        }
        store.edit { it[stringPreferencesKey(key)] = Base64.encodeToString(sealed, Base64.NO_WRAP) }
    }

    @Synchronized
    private fun key(): SecretKey {
        val keystore = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        (keystore.getEntry(ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }

    internal companion object {
        private const val TAG = "DuskSecrets"

        /**
         * Opens one sealed value. A value that can never open (a bad tag after the key was replaced, not base64) is gone:
         * null. Anything else from the Keystore (a ProviderException, a KeyStoreException) is a passing failure and
         * throws [SecretUnavailableException], so a hiccup never reads as "no session" and never offers re-pairing.
         */
        internal fun opening(key: String, open: () -> String): String? = try {
            open()
        } catch (e: AEADBadTagException) {
            Log.w(TAG, "secret $key did not open: ${e.javaClass.simpleName}")
            null
        } catch (e: IllegalArgumentException) {
            Log.w(TAG, "secret $key is not base64")
            null
        } catch (e: GeneralSecurityException) {
            Log.w(TAG, "secret $key unavailable: ${e.javaClass.simpleName}")
            throw SecretUnavailableException(e)
        } catch (e: ProviderException) {
            Log.w(TAG, "secret $key unavailable: ${e.javaClass.simpleName}")
            throw SecretUnavailableException(e)
        }

        private const val KEYSTORE = "AndroidKeyStore"
        private const val ALIAS = "dusk.secrets.v1"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val IV_BYTES = 12
    }
}
