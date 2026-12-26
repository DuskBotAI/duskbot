package bot.dusk.core.migration

import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.KeyValueStore
import bot.dusk.core.storage.MemoryKeyValueStore
import bot.dusk.core.storage.SecretStore
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

internal fun resource(name: String): String = CapacitorMigrationTest::class.java.classLoader!!.getResource(name)!!.readText()

/** Seals [plain] exactly as SecureStorage.java encryptString does, with a plain JCE key standing in for the Keystore's. */
internal fun pluginSeal(plain: String, key: SecretKey): String {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key)
    val b64 = Base64.getEncoder().withoutPadding()
    return b64.encodeToString(cipher.doFinal(plain.toByteArray(Charsets.UTF_8))) + '\u0010' + b64.encodeToString(cipher.iv)
}

internal fun aesKey(): SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

internal class FakeLegacyPrefs(val map: Map<String, String>) : LegacyPrefs {
    override fun all(): Map<String, String> = map
}

/** The plugin's SharedPreferences file plus one key per alias, read through the real [SecureStorageValue]. */
internal class FakeSecureStorage : LegacySecrets {
    val stored = HashMap<String, String>()
    val aliases = HashMap<String, SecretKey>()
    val broken = HashSet<String>()

    fun put(prefixedKey: String, plain: String) {
        val key = aesKey()
        aliases[prefixedKey] = key
        stored[prefixedKey] = pluginSeal(plain, key)
    }

    override fun get(prefixedKey: String): String? {
        if (prefixedKey in broken) throw java.security.UnrecoverableKeyException("keystore said no")
        val raw = stored[prefixedKey] ?: return null
        val value = SecureStorageValue.parse(raw) ?: throw java.security.GeneralSecurityException("format")
        val key = aliases[prefixedKey] ?: return null
        return SecureStorageValue.decrypt(value, key)
    }

    override fun keys(prefix: String): Set<String> = stored.keys.filter { it.startsWith(prefix) }.toSet()
}

/** Counts every write across both stores and throws on the [dieAt]-th, as if the process died right there. */
internal class Dying(var dieAt: Int = Int.MAX_VALUE) {
    var writes = 0
    val order = ArrayList<String>()
    fun write(key: String) {
        writes++
        if (writes == dieAt) throw IllegalStateException("died at write $writes")
        order += key
    }
}

internal class DyingPrefs(val inner: MemoryKeyValueStore, private val dying: Dying) : KeyValueStore {
    override suspend fun get(key: String) = inner.get(key)
    override suspend fun put(key: String, value: String?) { dying.write(key); inner.put(key, value) }
    override suspend fun keys(prefix: String) = inner.keys(prefix)
}

internal class DyingSecrets(val inner: MemoryKeyValueStore, private val dying: Dying) : SecretStore {
    override suspend fun get(key: String) = inner.get(key)
    override suspend fun put(key: String, value: String?) { dying.write("secret:$key"); inner.put(key, value) }
}

internal fun prefsFixture(): Map<String, String> =
    DuskJson.parseToJsonElement(resource("migration/capacitor-prefs.json")).let { it as JsonObject }
        .mapValues { it.value.jsonPrimitive.content }

internal suspend fun MemoryKeyValueStore.snapshot(): Map<String, String> = keys("").associateWith { get(it)!! }
