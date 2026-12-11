package bot.dusk.core.data

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** One app of the connected-apps catalog (`GET /api/connectors/catalog`). */
@Serializable
data class ConnectorCard(
    val slug: String,
    val label: String,
    val blurb: String = "",
    val logo: String? = null,
    /** Works with no sign-in. */
    val noAuth: Boolean = false,
    val domain: String? = null,
    val categories: List<String> = emptyList(),
)

@Serializable
data class ConnectorCatalog(
    val configured: Boolean = false,
    /** `managed`, `self-hosted` or `unavailable`. */
    val mode: String = "unavailable",
    /** `ready`, `needs-setup` or `service-unavailable`. */
    val setup: String? = null,
    val source: String? = null,
    val cards: List<ConnectorCard> = emptyList(),
)

@Serializable
data class ConnectorAccount(val id: String, val alias: String? = null, val status: String = "") {
    val active: Boolean get() = status.equals("active", ignoreCase = true)
    /** A sign-in still in progress. */
    val unfinished: Boolean get() = status.lowercase() in UNFINISHED

    private companion object {
        val UNFINISHED = setOf("initiated", "initializing", "pending")
    }
}

@Serializable
data class ConnectorService(
    val connected: Boolean = false,
    val pending: Boolean = false,
    val status: String? = null,
    val accounts: List<ConnectorAccount> = emptyList(),
) {
    /** Connected only through an active account; with no account list the place's flag stands (src/lib/connector-status.ts). */
    val active: Boolean get() = if (accounts.isNotEmpty()) accounts.any { it.active } else connected
}

/** `GET /api/connectors/connected`. */
@Serializable
data class ConnectedApps(
    val configured: Boolean = false,
    /** `ok`, or `unavailable` when the place cannot read its saved keys. */
    val credentialStore: String = "ok",
    val services: Map<String, ConnectorService> = emptyMap(),
    /** Apps connected through dusk cloud's own connect service. */
    val composioConnect: List<String> = emptyList(),
) {
    fun isConnected(slug: String): Boolean = services[slug]?.active == true || slug in composioConnect
}

/** `POST /api/connectors/:slug/authorize`: the sign-in page to open. */
@Serializable
data class ConnectorAuthorization(val url: String, val returnsHere: Boolean = false)

/** Why the list cannot be used yet. */
enum class ConnectorSetupNotice { NeedsSetup, Unavailable }

/** What the Connected apps page lists: the connected ones, then the rest. */
data class ConnectorList(val connected: List<ConnectorCard>, val rest: List<ConnectorCard>)

/** The place's connected apps (src/components/connect-apps/use-connectors.ts). */
class ConnectorsRepository(private val api: ApiClient) {
    suspend fun catalog(): ConnectorCatalog = api.get("/api/connectors/catalog")

    suspend fun connected(): ConnectedApps = api.get("/api/connectors/connected")

    /** Starts a sign-in for [slug]; [alias] names a second account of the same app. 403 `managed_policy` when the team refuses it. */
    suspend fun authorize(slug: String, alias: String? = null): ConnectorAuthorization {
        val body = JsonObject(alias?.trim()?.take(ALIAS_MAX)?.trim()?.takeIf { it.isNotEmpty() }?.let { mapOf("alias" to JsonPrimitive(it)) } ?: emptyMap())
        val answer = api.json<JsonObject, AuthorizeAnswer>("POST", "/api/connectors/${slug(slug)}/authorize", body)
        val url = answer.url?.takeIf { it.startsWith("https://") || it.startsWith("http://") }
            ?: throw DuskException.Protocol("authorize answered without a page")
        return ConnectorAuthorization(url, answer.returnsHere == true)
    }

    /** `DELETE /api/connectors/:slug/accounts/:accountId`; answers how many went. */
    suspend fun removeAccount(slug: String, accountId: String): Int {
        if (!ACCOUNT.matches(accountId)) throw DuskException.Protocol("bad account id")
        return api.decode(RemoveAnswer.serializer(), api.send("DELETE", "/api/connectors/${slug(slug)}/accounts/$accountId")).removed
    }

    @Serializable private data class AuthorizeAnswer(val url: String? = null, val returnsHere: Boolean? = null)
    @Serializable private data class RemoveAnswer(val removed: Int = 0)

    companion object {
        private val SLUG = Regex("[A-Za-z0-9_-]{1,128}")
        private val ACCOUNT = Regex("[A-Za-z0-9][A-Za-z0-9_-]{0,127}")
        /** Apps a managed place cannot connect without the person's own developer app (shared/connector-availability.ts). */
        private val SELF_HOST_ONLY = setOf("twitter", "x")

        private fun slug(value: String): String = value.also { if (!SLUG.matches(it)) throw DuskException.Protocol("bad app") }

        private val ALIAS_REQUIRED = Regex("account alias.*existing connection.*not replaced", RegexOption.IGNORE_CASE)
        private val ALIAS_TAKEN = Regex("account alias .* is already in use", RegexOption.IGNORE_CASE)

        /** The longest account name the phone sends. */
        const val ALIAS_MAX = 40

        /** The account Sign in again replaces: one that stopped working, when the app has no working one (src/lib/connector-status.ts). */
        fun accountToReconnect(accounts: List<ConnectorAccount>): ConnectorAccount? =
            if (accounts.any { it.active }) null else accounts.firstOrNull { !it.active && !it.unfinished }

        /** A free name for one more account: "Account 2", then the next one not taken (account-choices.ts nextAccountName). */
        fun nextAccountName(accounts: List<ConnectorAccount>, word: String = "Account"): String {
            val taken = accounts.mapNotNull { it.alias?.trim()?.lowercase() }.toSet()
            var n = maxOf(2, accounts.size + 1)
            while ("$word $n".lowercase() in taken) n++
            return "$word $n"
        }

        /** The place refused a sign-in because the app already has a working account and the new one has no name. */
        fun needsAlias(e: DuskException): Boolean = ALIAS_REQUIRED.containsMatchIn(e.detail)

        /** The place refused a sign-in because another account of the app already has that name. */
        fun aliasTaken(e: DuskException): Boolean = ALIAS_TAKEN.containsMatchIn(e.detail)

        /** The notice the page shows instead of its list, or null when apps can be connected (connector-helpers.ts). */
        fun setupNotice(catalog: ConnectorCatalog?, connected: ConnectedApps?): ConnectorSetupNotice? {
            if (connected?.configured == true || catalog?.configured == true) return null
            if (connected?.composioConnect?.isNotEmpty() == true) return null
            if (connected == null && catalog == null) return null
            if (connected?.credentialStore == "unavailable") return ConnectorSetupNotice.Unavailable
            return if (catalog?.setup == "needs-setup") ConnectorSetupNotice.NeedsSetup else ConnectorSetupNotice.Unavailable
        }

        /**
         * The catalog split into connected and not, each in catalog order, an app listed once. A self-host-only app is
         * left out of a managed place unless it is already connected. [query] keeps the apps whose name, slug or blurb
         * has it.
         */
        fun list(catalog: ConnectorCatalog, connected: ConnectedApps?, query: String = ""): ConnectorList {
            val needle = query.trim()
            val seen = HashSet<String>()
            val cards = catalog.cards.filter { seen.add(it.slug) }
                .filter { catalog.mode != "managed" || it.slug.lowercase() !in SELF_HOST_ONLY || connected?.isConnected(it.slug) == true }
                .filter { needle.isEmpty() || it.label.contains(needle, true) || it.slug.contains(needle, true) || it.blurb.contains(needle, true) }
            val (on, off) = cards.partition { connected?.isConnected(it.slug) == true }
            return ConnectorList(on, off)
        }
    }
}
