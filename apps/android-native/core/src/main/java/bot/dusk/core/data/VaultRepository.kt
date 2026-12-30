package bot.dusk.core.data

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive

/** One saved login (shared/logins.ts LoginSummary). Its password and code are never sent. */
@Serializable
data class SavedLogin(
    val id: String,
    val site: String = "",
    val hosts: List<String> = emptyList(),
    val exactHost: Boolean = false,
    val username: String = "",
    val hasTotp: Boolean = false,
    /** `card`, `settings` or `1password`. */
    val source: String = "settings",
    /** `"all"` or a list of bot ids. */
    val bots: JsonElement = JsonPrimitive("all"),
    val createdAt: Long = 0,
    val lastUsedAt: Long? = null,
    val needsCheck: Long? = null,
) {
    /** A 1Password login is changed in 1Password; the place refuses to delete it. */
    val readOnly: Boolean get() = source == "1password"
}

/** One saved secret (shared/saved-secrets.ts). Its value is never sent. */
@Serializable
data class SavedSecret(
    val id: String,
    val label: String = "",
    val bots: List<String> = emptyList(),
    val createdAt: Long = 0,
    val updatedAt: Long = 0,
    val lastUsedAt: Long? = null,
    val needsCheck: Long? = null,
)

/** Which bots may use an item: every bot, or the ones listed. */
sealed interface VaultBots {
    data object All : VaultBots
    data class Some(val ids: List<String>) : VaultBots
}

/** One row of the Vault: a login or a secret. */
sealed interface VaultItem {
    val id: String
    val title: String
    val bots: VaultBots

    data class Login(val login: SavedLogin) : VaultItem {
        override val id get() = login.id
        override val title get() = login.site.ifBlank { login.hosts.firstOrNull().orEmpty() }
        override val bots get() = vaultBots(login.bots)
    }

    data class Secret(val secret: SavedSecret) : VaultItem {
        override val id get() = secret.id
        override val title get() = secret.label
        override val bots get() = VaultBots.Some(secret.bots)
    }
}

internal fun vaultBots(raw: JsonElement): VaultBots = when (raw) {
    is JsonArray -> VaultBots.Some(raw.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content })
    else -> VaultBots.All
}

/** What the Vault read: logins first, then secrets; [partly] when one of the two lists didn't load. */
data class VaultLoad(val items: List<VaultItem>, val partly: Boolean = false)

/** The Vault's logins and saved secrets (src/mobile/sheets/VaultSheet.tsx). Adding one is done on the computer. */
class VaultRepository(private val api: ApiClient) {
    /**
     * `GET /api/logins` and `GET /api/saved-secrets`: logins first, then secrets. One list that fails leaves the other
     * shown, marked [VaultLoad.partly]; only both failing throws (the logins' failure).
     */
    suspend fun load(): VaultLoad {
        var failure: DuskException? = null
        val logins = try {
            api.get<LoginsAnswer>("/api/logins").logins
        } catch (e: DuskException) {
            failure = e
            null
        }
        val secrets = try {
            api.get<SecretsAnswer>("/api/saved-secrets").secrets
        } catch (e: DuskException) {
            failure?.let { throw it }
            failure = e
            null
        }
        return VaultLoad(logins.orEmpty().map(VaultItem::Login) + secrets.orEmpty().map(VaultItem::Secret), partly = failure != null)
    }

    /**
     * `DELETE /api/logins/:id` or `DELETE /api/saved-secrets/:id`. One already gone (404) counts as deleted. A
     * 1Password login is never sent: it is refused here as the place would (409).
     */
    suspend fun delete(item: VaultItem) {
        if (item is VaultItem.Login && item.login.readOnly) throw DuskException.Conflict("409 a 1Password login is changed in 1Password", "read_only")
        if (!ID.matches(item.id)) throw DuskException.Protocol("bad id")
        try {
            when (item) {
                is VaultItem.Login -> api.send("DELETE", "/api/logins/${item.id}")
                is VaultItem.Secret -> api.send("DELETE", "/api/saved-secrets/${item.id}")
            }
        } catch (e: DuskException.NotFound) {
            // already gone: what the person wanted
        }
    }

    @Serializable private data class LoginsAnswer(val logins: List<SavedLogin> = emptyList())
    @Serializable private data class SecretsAnswer(val secrets: List<SavedSecret> = emptyList())

    private companion object {
        val ID = Regex("[A-Za-z0-9_-]{1,128}")
    }
}
