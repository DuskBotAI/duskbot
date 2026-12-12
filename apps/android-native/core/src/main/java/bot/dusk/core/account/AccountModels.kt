package bot.dusk.core.account

import kotlinx.serialization.Serializable

/** The signed-in account as the service names it; `name`, `avatarUrl` (https) and `avatar` are optional. */
@Serializable
data class Account(
    val id: String,
    val email: String,
    val name: String? = null,
    val avatarUrl: String? = null,
    val avatar: String? = null,
)

/** What the service is told about this phone with every sign-in. */
data class AccountDevice(val deviceName: String, val platform: String = "android", val appVersion: String)

enum class OAuthProvider(val wire: String) { Google("google"), Apple("apple") }

/** `payment`: its renewal failed and it runs until `fixBy`. `deleteAfter`: an ended cloud's bots and chats go then. */
data class AccountCloud(
    val id: String,
    val name: String,
    val status: String,
    val origin: String?,
    val primary: Boolean,
    val asleep: Boolean,
    val payment: CloudPayment? = null,
    val deleteAfter: Long? = null,
)

data class CloudPayment(val fixBy: Long, val trial: Boolean)

data class TeamCloud(val id: String, val name: String, val status: String, val origin: String?, val asleep: Boolean)

data class AccountComputer(
    val id: String,
    val name: String,
    val kind: String,
    val presence: String,
    val environmentId: String?,
)

data class AccountPlaces(val clouds: List<AccountCloud>, val teams: List<TeamCloud>, val computers: List<AccountComputer>)

/** A dusk cloud's pairing code: `POST {origin}/api/pair {code}` with the dashes taken out, before `expiresAt`. */
data class CloudPairGrant(val origin: String, val code: String, val expiresAt: Long)

data class EnrollGrant(val enrollToken: String, val dashboardUrl: String)

data class IceServer(val urls: List<String>, val username: String? = null, val credential: String? = null) {
    override fun toString() = "IceServer(urls=$urls)"
}

sealed interface EmailStart {
    data class Sent(val email: String, val expiresAt: Long, val resendAt: Long, val signupOpen: Boolean) : EmailStart
    data object InvalidEmail : EmailStart
    data object Sso : EmailStart
    data object RateLimited : EmailStart
    /** The service has no email route: sign in through the browser instead. */
    data object Browser : EmailStart
    data object Failed : EmailStart
}

sealed interface EmailVerify {
    data object SignedIn : EmailVerify
    data class WrongCode(val triesLeft: Int) : EmailVerify
    data object Expired : EmailVerify
    data object Sso : EmailVerify
    data object TwoFactor : EmailVerify
    data object SignupClosed : EmailVerify
    data object DeviceLimit : EmailVerify
    data object RateLimited : EmailVerify
    data object Browser : EmailVerify
    data object Failed : EmailVerify
}

sealed interface PhoneCode {
    data object SignedIn : PhoneCode
    data object WrongCode : PhoneCode
    data object Expired : PhoneCode
    data object Used : PhoneCode
    data object Limited : PhoneCode
    data object Offline : PhoneCode
    data object Failed : PhoneCode
}

/** Why the provider sign-in did not finish, as the service's `error=` on the return link says. */
enum class OAuthRefusal(val wire: String) {
    Denied("oauth_denied"), Failed("oauth_failed"), Expired("oauth_expired"), ProviderUnavailable("provider_unavailable"),
    SignupClosed("signup_closed"), IdentityTaken("identity_taken"),
}

sealed interface AuthResult {
    data object SignedIn : AuthResult
    /** No pending sign-in, or one for another state, service or older than 15 minutes. */
    data object InvalidState : AuthResult
    data class Refused(val reason: OAuthRefusal) : AuthResult
    data object Failed : AuthResult
}

sealed interface CloudPair {
    data class Paired(val grant: CloudPairGrant) : CloudPair
    data object Asleep : CloudPair
    data object Unavailable : CloudPair
    data object SignedOut : CloudPair
    data object Failed : CloudPair
}

sealed interface ComputerPair {
    /** `link` is a `duskbot://pair?m=…` link for [bot.dusk.core.pairing.PairingInput.parse]. */
    data class Paired(val link: String) : ComputerPair
    /** The computer is not online to answer. */
    data object Asleep : ComputerPair
    data object Unavailable : ComputerPair
    data object Limited : ComputerPair
    data object SignedOut : ComputerPair
    data object Failed : ComputerPair
}

enum class ComputerAction { Ok, SignedOut, NotFound, Invalid, Failed }

enum class DeleteAccount { Deleted, SignedOut, Failed }

enum class AvatarSave { Saved, SignedOut, Failed }

/**
 * The account's dusk plan (`entitlement` of the session read). [tier] is starter, personal, pro or max while [active];
 * [expiresAt] is the end of the paid time; [trialEndsAt] is set while a free trial runs.
 */
data class AccountPlan(val active: Boolean, val tier: String?, val expiresAt: Long?, val trialEndsAt: Long? = null) {
    /** "Free", or the plan's name as the apps print it (src/lib/cloud-plan.ts). */
    val label: String
        get() = if (!active) "Free" else when (tier) {
            null -> "Pro"
            "starter" -> "Plus"
            "personal" -> "Personal"
            "pro" -> "Pro"
            "max" -> "Max"
            else -> "Cloud"
        }
}

/** The website pages the app opens signed in (shared/account-api.ts HANDOFF_PAGES), by their wire name. */
enum class WebPage(val wire: String) { Plans("plans"), Home("home"), Cloud("cloud"), Billing("billing"), Account("account"), Usage("usage") }

@Serializable
internal data class StoredGrant(
    val origin: String,
    val token: String,
    val expiresAt: Long,
    val account: Account,
    val deviceId: String,
) {
    override fun toString() = "StoredGrant(origin=$origin, account=${account.id}, expiresAt=$expiresAt)"
}

@Serializable
internal data class PendingOAuth(val verifier: String, val state: String, val provider: String, val at: Long, val origin: String) {
    override fun toString() = "PendingOAuth(provider=$provider, at=$at)"
}
