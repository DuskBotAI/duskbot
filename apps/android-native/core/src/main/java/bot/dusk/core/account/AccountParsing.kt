package bot.dusk.core.account

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.text.Normalizer

/** Validators and parsers ported from src/mobile/account/account-client.ts, electron/cloud-signin.mjs and shared/. */
object AccountParsing {
    const val SIGN_IN_TRIES = 5
    private const val MAX_SAFE = 9_007_199_254_740_991L
    private const val MAX_CLOUDS = 20
    private const val MAX_COMPUTERS = 50
    private const val MAX_GRANT_MS = 10 * 60_000L
    /** the service stamps a grant's end by its clock; a phone this far off either way still takes it */
    private const val CLOCK_SLACK_MS = 10 * 60_000L

    internal val TOKEN = Regex("^omc_[A-Za-z0-9_-]{43}$")
    internal val OPAQUE = Regex("^[A-Za-z0-9_-]{43}$")
    private val APP_VERSION = Regex("^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$")
    private val CLOUD_ID = Regex("^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
    private val GRANT_CODE = Regex("^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$")
    private val WORKSPACE_ID = Regex("^ws_[A-Za-z0-9_-]{1,64}$")
    private val ENVIRONMENT_ID = Regex("^[A-Za-z0-9_-]{1,80}$")
    private val COMPUTER_KINDS = setOf("vps", "mac", "linux", "windows")
    private val PRESENCE = setOf("online", "asleep", "offline")
    private val COMPUTER_LINK = Regex("^duskbot://pair\\?m=[A-Za-z0-9_-]+$")
    private val AVATAR_CHOICE = Regex("^(?:photo|drawn|g:[a-z0-9]{1,16})$")
    private val TURN_URL = Regex("^(?:stun|turns?):[a-z0-9.-]+(?::\\d{1,5})?(?:\\?transport=(?:udp|tcp))?$", RegexOption.IGNORE_CASE)
    private val TURNS = Regex("^turns?:", RegexOption.IGNORE_CASE)

    private val INVISIBLE = Regex("[\\u00ad\\u180e\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2064\\ufeff]")
    private const val ATOM = "[a-z0-9!#$%&'*+/=?^_`{|}~-]+"
    private val LOCAL = Regex("^$ATOM(?:\\.$ATOM)*$")
    private val LABEL = Regex("^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
    private val TLD = Regex("^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$")

    /** An address the service's own check would take, lower-cased; anything else is null. */
    fun cleanEmail(value: String): String? {
        if (value.length > 512) return null
        val email = INVISIBLE.replace(Normalizer.normalize(value, Normalizer.Form.NFKC), "").trim().lowercase()
        if (email.length > 254) return null
        val at = email.lastIndexOf('@')
        if (at < 1) return null
        val local = email.substring(0, at)
        val labels = email.substring(at + 1).split('.')
        if (local.length > 64 || !LOCAL.matches(local) || labels.size < 2) return null
        return if (labels.all { LABEL.matches(it) } && TLD.matches(labels.last())) email else null
    }

    private fun stripSpacing(value: String) = value.filterNot { it == '-' || Character.isWhitespace(it) || Character.isSpaceChar(it) }

    /** Eight digits as typed or pasted with spaces or a dash. */
    fun cleanCode(value: String): String? {
        if (value.length > 32) return null
        val digits = stripSpacing(value)
        return if (digits.length == 8 && digits.all { it in '0'..'9' }) digits else null
    }

    /** A desktop's phone sign-in code: eight letters, upper-cased, dashes and spaces dropped. */
    fun cleanPhoneSignInCode(value: String): String? {
        if (value.length > 40) return null
        val code = stripSpacing(value).uppercase()
        return if (code.length == 8 && code.all { it in 'A'..'Z' }) code else null
    }

    fun cleanAppVersion(value: String): String = if (APP_VERSION.matches(value)) value else "0.0.0"

    fun avatarChoice(value: String?): String? = value?.takeIf { AVATAR_CHOICE.matches(it) }

    fun avatarUrl(value: String?): String? {
        if (value == null || value.length > 1024) return null
        val url = value.toHttpUrlOrNull() ?: return null
        return if (url.isHttps && url.username.isEmpty() && url.password.isEmpty() && url.port == 443) url.toString() else null
    }

    /** `https://host[:port]` exactly as an origin prints, or null. */
    fun httpsOrigin(value: String?): String? {
        if (value == null) return null
        val url = value.toHttpUrlOrNull() ?: return null
        if (!url.isHttps || url.username.isNotEmpty() || url.password.isNotEmpty()) return null
        return if (originOf(url) == value) value else null
    }

    internal fun originOf(url: okhttp3.HttpUrl): String {
        val host = if (url.host.contains(':')) "[${url.host}]" else url.host
        val defaultPort = if (url.isHttps) 443 else 80
        return "${url.scheme}://$host" + if (url.port == defaultPort) "" else ":${url.port}"
    }

    internal data class SignInStart(val attempt: String, val expiresIn: Long, val resendAfter: Long, val signupOpen: Boolean)

    internal fun parseSignInStart(value: JsonElement?): SignInStart? {
        val o = value.obj() ?: return null
        if (o["cloudContractVersion"].safeLong() != 1L) return null
        val attempt = o.str("attempt")?.takeIf { OPAQUE.matches(it) } ?: return null
        val expiresIn = o["expiresIn"].safeLong()?.takeIf { it in 60..3600 } ?: return null
        val resendAfter = o["resendAfter"].safeLong()?.takeIf { it in 0..600 } ?: 30
        val signupOpen = (o["signupOpen"] as? JsonPrimitive)?.let { !it.isString && it.content == "false" } != true
        return SignInStart(attempt, expiresIn, resendAfter, signupOpen)
    }

    /** The account's name and face from a grant or session read, only in the shapes the service sends. */
    internal fun profile(id: String, email: String, account: JsonObject): Account {
        val name = account.str("name")?.trim()?.takeIf { it.isNotEmpty() }?.take(120)
        return Account(id, email, name, avatarUrl(account.str("avatarUrl")), avatarChoice(account.str("avatar")))
    }

    internal fun identity(value: JsonElement?): JsonObject? {
        val o = value.obj() ?: return null
        val id = o.str("id")
        val email = o.str("email")
        return if (!id.isNullOrEmpty() && email != null && cleanEmail(email) != null) o else null
    }

    internal fun validStored(grant: StoredGrant): Boolean =
        TOKEN.matches(grant.token) && grant.expiresAt in 1..MAX_SAFE && grant.account.id.isNotEmpty() &&
            cleanEmail(grant.account.email) != null && grant.deviceId.isNotEmpty()

    /** An AppGrant this phone may keep: an `omc_` token, a future end, the device's id and the account's id and email. */
    internal fun parseAppGrant(value: JsonElement?, origin: String, now: Long): StoredGrant? {
        val o = value.obj() ?: return null
        if (o["cloudContractVersion"].safeLong() != 1L) return null
        val token = o.str("accessToken")?.takeIf { TOKEN.matches(it) } ?: return null
        val expiresAt = o["expiresAt"].safeLong()?.takeIf { it > 0 && it > now } ?: return null
        val deviceId = o["device"].obj()?.str("id")?.takeIf { it.isNotEmpty() } ?: return null
        val account = identity(o["account"]) ?: return null
        return StoredGrant(origin, token, expiresAt, profile(account.str("id")!!, account.str("email")!!, account), deviceId)
    }

    fun parseOwnClouds(input: JsonElement?): List<AccountCloud> {
        val list = input as? JsonArray ?: return emptyList()
        val seen = mutableSetOf<String>()
        val clouds = mutableListOf<AccountCloud>()
        for (item in list.take(MAX_CLOUDS)) {
            val entry = item.obj() ?: continue
            val id = entry.str("id")?.takeIf { CLOUD_ID.matches(it) && it !in seen } ?: continue
            val teamId = entry["teamId"]
            if (entry.str("role") != "owner" || (teamId != null && teamId != JsonNull) || entry.bool("managed") == false) continue
            val status = entry.str("status") ?: continue
            seen += id
            val name = entry.str("name")?.trim()?.takeIf { it.isNotEmpty() }?.take(40) ?: "my cloud"
            val power = entry["power"].obj()?.str("state")
            val asleep = status == "ready" && (power == "asleep" || power == "waking")
            val payment = entry["payment"].obj()
            val fixBy = payment?.get("fixBy").safeLong()?.takeIf { it > 0 }
            val trial = payment?.bool("trial") == true
            val deleteAfter = if (status == "ended") entry["deleteAfter"].safeLong()?.takeIf { it > 0 } else null
            clouds += AccountCloud(id, name, status, httpsOrigin(entry.str("origin")), entry.bool("primary") == true, asleep,
                fixBy?.let { CloudPayment(it, trial) }, deleteAfter)
        }
        return clouds.sortedByDescending { it.primary }
    }

    fun parseTeamClouds(input: JsonElement?): List<TeamCloud> {
        val list = input as? JsonArray ?: return emptyList()
        val seen = mutableSetOf<String>()
        val teams = mutableListOf<TeamCloud>()
        for (item in list.take(MAX_CLOUDS)) {
            val entry = item.obj() ?: continue
            val id = entry.str("id")?.takeIf { CLOUD_ID.matches(it) && it !in seen } ?: continue
            val machine = entry["machine"].obj() ?: continue
            val status = machine.str("state") ?: continue
            seen += id
            val name = entry.str("name")?.trim()?.takeIf { it.isNotEmpty() }?.take(40) ?: "team cloud"
            val power = machine["power"].obj()?.str("state")
            teams += TeamCloud(id, name, status, httpsOrigin(machine.str("origin")), status == "ready" && (power == "asleep" || power == "waking"))
        }
        return teams
    }

    fun parseComputers(input: JsonElement?): List<AccountComputer> {
        val o = input.obj() ?: return emptyList()
        if (o["v"].safeLong() != 1L) return emptyList()
        val list = o["computers"] as? JsonArray ?: return emptyList()
        val seen = mutableSetOf<String>()
        val computers = mutableListOf<AccountComputer>()
        for (item in list.take(MAX_COMPUTERS)) {
            val entry = item.obj() ?: continue
            val id = entry.str("id")?.takeIf { WORKSPACE_ID.matches(it) && it !in seen } ?: continue
            val kind = entry.str("kind")?.takeIf { it in COMPUTER_KINDS } ?: continue
            val presence = entry.str("presence")?.takeIf { it in PRESENCE } ?: continue
            seen += id
            val name = entry.str("name")?.trim()?.takeIf { it.isNotEmpty() }?.take(60) ?: if (kind == "vps") "server" else "computer"
            computers += AccountComputer(id, name, kind, presence, entry.str("environmentId")?.takeIf { ENVIRONMENT_ID.matches(it) })
        }
        return computers
    }

    /** The computer's pairing link, only a v2 phone link whose grant is still live. */
    fun parseComputerPair(input: JsonElement?, now: Long): String? {
        val o = input.obj() ?: return null
        if (o["v"].safeLong() != 1L) return null
        val link = o.str("link")?.takeIf { it.length <= 8192 && COMPUTER_LINK.matches(it) } ?: return null
        val expiresAt = o["expiresAt"].safeLong()?.takeIf { it > 0 } ?: return null
        return if (expiresAt > now - CLOCK_SLACK_MS && expiresAt <= now + MAX_GRANT_MS + CLOCK_SLACK_MS) link else null
    }

    fun parsePairGrant(input: JsonElement?, origin: String?, now: Long): CloudPairGrant? {
        val o = input.obj() ?: return null
        if (o["cloudContractVersion"].safeLong() != 1L) return null
        val grantOrigin = httpsOrigin(o.str("origin")) ?: return null
        if (origin != null && grantOrigin != origin) return null
        val code = o.str("code")?.takeIf { GRANT_CODE.matches(it) } ?: return null
        val expiresAt = o["expiresAt"].safeLong()?.takeIf { it > 0 } ?: return null
        if (expiresAt <= now - CLOCK_SLACK_MS || expiresAt > now + MAX_GRANT_MS + CLOCK_SLACK_MS) return null
        return CloudPairGrant(grantOrigin, code, expiresAt)
    }

    fun parseProviders(input: JsonElement?): List<OAuthProvider>? {
        val o = input.obj() ?: return null
        if (o["v"].safeLong() != 1L) return null
        val list = o["providers"] as? JsonArray ?: return null
        val on = list.mapNotNull { it.obj()?.takeIf { one -> one.bool("enabled") == true }?.str("id") }.toSet()
        return OAuthProvider.entries.filter { it.wire in on }
    }

    fun cleanIce(input: JsonElement?): List<IceServer> {
        val list = input as? JsonArray ?: return emptyList()
        val out = mutableListOf<IceServer>()
        for (item in list.take(8)) {
            val entry = item.obj() ?: continue
            val urls = when (val raw = entry["urls"]) {
                is JsonArray -> raw.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }
                is JsonPrimitive -> listOfNotNull(raw.takeIf { it.isString }?.content)
                else -> emptyList()
            }.filter { TURN_URL.matches(it) }
            if (urls.isEmpty()) continue
            val turn = urls.any { TURNS.containsMatchIn(it) }
            val username = entry.str("username")
            val credential = entry.str("credential")
            if (turn && (username == null || credential == null)) continue
            out += if (turn) IceServer(urls, username, credential) else IceServer(urls)
        }
        return out
    }

    /** The plan in a session read: paid only for an active `pro` entitlement; anything else is free. */
    fun parsePlan(input: JsonElement?): AccountPlan? {
        val session = input.obj() ?: return null
        val entitlement = session["entitlement"].obj() ?: return AccountPlan(false, null, null)
        val active = entitlement.str("plan") == "pro" && entitlement.str("status") == "active"
        if (!active) return AccountPlan(false, null, null)
        val tier = entitlement.str("tier")?.takeIf { TIER.matches(it) }
        val expiresAt = entitlement["expiresAt"].safeLong()?.takeIf { it > 0 }
        val trial = session["trial"].obj()
        val trialEndsAt = if (trial?.str("state") in TRIAL_RUNNING) trial?.get("endsAt").safeLong()?.takeIf { it > 0 } else null
        return AccountPlan(true, tier, expiresAt, trialEndsAt)
    }

    /**
     * A web handoff link the app may open: `{origin}/handoff#t=<token>` (or `/dashboard/handoff`) on the account service
     * itself, nothing in the query, the one-time token only in the fragment (electron/cloud-web-pages.mjs).
     */
    fun parseHandoff(input: JsonElement?, origin: String): String? {
        val o = input.obj() ?: return null
        if (o["v"].safeLong() != 1L) return null
        val value = o.str("url")?.takeIf { it.length <= 512 } ?: return null
        val url = value.toHttpUrlOrNull() ?: return null
        if (originOf(url) != origin || url.username.isNotEmpty() || url.password.isNotEmpty() || url.encodedQuery != null) return null
        val path = url.encodedPath.takeIf { it in HANDOFF_PATHS } ?: return null
        val fragment = url.encodedFragment?.takeIf { HANDOFF_FRAGMENT.matches(it) } ?: return null
        return value.takeIf { it == "$origin$path#$fragment" }
    }

    private val TIER = Regex("^[a-z][a-z0-9_-]{0,31}$")
    private val TRIAL_RUNNING = setOf("active", "ending", "processing")
    private val HANDOFF_PATHS = setOf("/handoff", "/dashboard/handoff")
    private val HANDOFF_FRAGMENT = Regex("^t=[A-Za-z0-9_-]{43}$")

    internal fun JsonElement?.obj(): JsonObject? = this as? JsonObject
    internal fun JsonObject.str(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content
    internal fun JsonObject.bool(key: String): Boolean? = (this[key] as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toBooleanStrictOrNull()

    /** A JSON number that is a safe integer, as `Number.isSafeInteger` takes it. */
    internal fun JsonElement?.safeLong(): Long? {
        val p = this as? JsonPrimitive ?: return null
        if (p.isString || p is JsonNull) return null
        val n = p.content.toLongOrNull() ?: p.content.toDoubleOrNull()?.takeIf { it % 1.0 == 0.0 && kotlin.math.abs(it) <= MAX_SAFE }?.toLong() ?: return null
        return n.takeIf { kotlin.math.abs(it) <= MAX_SAFE }
    }
}
