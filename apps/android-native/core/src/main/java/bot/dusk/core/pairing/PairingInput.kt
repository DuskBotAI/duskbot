package bot.dusk.core.pairing

import bot.dusk.core.net.Cleartext
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.Transport
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.net.URLDecoder
import java.util.Base64

@Serializable
data class PairWorkspace(val name: String, val environmentId: String? = null, val kind: String)

@Serializable
data class PairGrant(val id: String, val secret: String, val expiresAt: Long, val issuedAt: Long? = null)

@Serializable
data class PairSignIn(val code: String, val email: String, val service: String? = null)

/** v2 pairing payload (shared/mobile-link.ts MobileLinkPayload), validated. */
@Serializable
data class MobileLinkPayload(
    val v: Int,
    val workspace: PairWorkspace,
    val grant: PairGrant,
    val via: List<Transport>,
    val signIn: PairSignIn? = null,
)

/** What a scanned QR, opened link or typed text means (src/mobile/connection/pair.ts:59-101). */
sealed interface PairingInput {
    data class V2(val payload: MobileLinkPayload, val typedCode: String?) : PairingInput
    /** Older links and a server's own QR: `POST {origin}/api/pair`. */
    data class Legacy(val origin: String, val credential: String?, val code: String?, val name: String?) : PairingInput
    /** 12 chars: looked up through the link service ([CodeLookup]). */
    data class TypedCode(val code: String) : PairingInput
    /** 8 letters: a desktop's phone sign-in code (account sign-in, not a place). */
    data class PhoneSignInCode(val code: String) : PairingInput
    data class SignInLink(val email: String, val code: String?, val service: String?, val cloud: String?) : PairingInput
    /** The desktop's store QR: the person already has the app. */
    data object StoreLink : PairingInput
    data object Unknown : PairingInput

    companion object {
        private const val VERSION = 2
        private val B64URL = Regex("^[A-Za-z0-9_-]+$")
        private val RELAY_ID = Regex("^[a-z2-7]{10}$")
        private val LEGACY_CREDENTIAL = Regex("^(dusk|omb)_pair_[A-Za-z0-9_-]{16,200}$")
        private val CLOUD_ORIGIN = Regex("^https://d[0-9a-f]{20}\\.dusk\\.bot$")
        private val TYPED = Regex("^[A-Z0-9]{12}$")
        private val LETTERS8 = Regex("^[A-Z]{8}$")
        private val EMAIL = Regex("^[^\\s@]+@[^\\s@]+$")

        fun parse(raw: String): PairingInput {
            val text = raw.trim()
            if (text.isEmpty()) return Unknown
            if (text.startsWith("https://apps.apple.com/") || text.startsWith("https://play.google.com/") || text.trimEnd('/') == "https://dusk.bot/download") return StoreLink
            val app = appLinkFromUniversal(text) ?: text
            if (app.startsWith("duskbot:", ignoreCase = true)) return parseAppLink(app)
            Regex("^(https?://\\S+)\\s+([A-Za-z0-9 -]{12,20})$").matchEntire(text)?.let { m ->
                val code = normalize(m.groupValues[2])
                val origin = origin(m.groupValues[1])
                if (origin != null && TYPED.matches(code)) return Legacy(origin, null, code, null)
            }
            text.toHttpUrlOrNull()?.let { url ->
                // a server's own `duskbot serve` QR: https://host/pair#code=XXXX-XXXX-XXXX
                val code = url.fragment?.let { query(it)["code"] }?.let(::normalize)
                if (url.encodedPath == "/pair" && code != null && TYPED.matches(code)) return Legacy(origin("${url.scheme}://${url.host}:${url.port}") ?: return Unknown, null, code, null)
                return Unknown
            }
            val code = normalize(text)
            if (LETTERS8.matches(code)) return PhoneSignInCode(code)
            if (TYPED.matches(code)) return TypedCode(code)
            return Unknown
        }

        fun normalize(code: String): String = code.uppercase().replace("-", "").replace(" ", "")

        /** `https://dusk.bot/m/{pair,signin,open}` as the `duskbot://` link it stands for. */
        fun appLinkFromUniversal(link: String): String? {
            val url = link.trim().toHttpUrlOrNull() ?: return null
            if (!url.isHttps || url.host != "dusk.bot" || url.port != 443 || url.username.isNotEmpty() || url.password.isNotEmpty()) return null
            val fragment = url.encodedFragment.orEmpty()
            return when (url.encodedPath) {
                "/m/open" -> "duskbot://open" + (url.encodedQuery ?: fragment).let { if (it.isEmpty()) "" else "?$it" }
                "/m/pair" -> if (fragment.isNotEmpty() && url.encodedQuery == null) "duskbot://pair?$fragment" else null
                "/m/signin" -> if (url.encodedQuery == null) "duskbot://signin" + if (fragment.isEmpty()) "" else "?$fragment" else null
                else -> null
            }
        }

        private fun parseAppLink(link: String): PairingInput {
            val rest = link.substringAfter(':').trimStart('/')
            val host = rest.substringBefore('?').substringBefore('#').trimEnd('/')
            val q = query(rest.substringAfter('?', ""))
            return when (host) {
                "pair" -> {
                    val m = q["m"]
                    if (m != null) {
                        val payload = decodePayload(m) ?: return Unknown
                        val typed = q["c"]?.let(::normalize)?.takeIf { TYPED.matches(it) }
                        val signIn = payload.signIn ?: cleanSignIn(q["a"], q["ae"], q["as"])
                        return V2(payload.copy(signIn = signIn), typed)
                    }
                    val credential = q["token"] ?: return Unknown
                    if (!LEGACY_CREDENTIAL.matches(credential)) return Unknown
                    val code = q["code"]?.also { if (!Regex("^[A-Za-z0-9]{6,12}$").matches(it)) return Unknown }
                    val origin = origin(q["address"] ?: return Unknown, allowHttp = true) ?: return Unknown
                    Legacy(origin, credential, code, q["name"]?.trim()?.ifEmpty { null })
                }
                "signin" -> {
                    val email = q["email"].orEmpty().trim()
                    val code = q["c"].orEmpty().uppercase()
                    SignInLink(
                        email = if (email.length <= 254 && EMAIL.matches(email)) email else "",
                        code = code.takeIf { LETTERS8.matches(it) },
                        service = q["s"]?.takeIf { it == "production" || it == "preview" },
                        cloud = q["o"]?.takeIf { CLOUD_ORIGIN.matches(it) },
                    )
                }
                else -> Unknown
            }
        }

        fun decodePayload(encoded: String): MobileLinkPayload? {
            if (encoded.length > 8192 || !B64URL.matches(encoded)) return null
            val json = runCatching { String(Base64.getUrlDecoder().decode(encoded), Charsets.UTF_8) }.getOrNull() ?: return null
            val obj = runCatching { DuskJson.parseToJsonElement(json).jsonObject }.getOrNull() ?: return null
            return validatePayload(obj)
        }

        fun validatePayload(obj: JsonObject): MobileLinkPayload? {
            if ((obj["v"] as? JsonPrimitive)?.intOrNull != VERSION) return null
            val ws = obj["workspace"] as? JsonObject ?: return null
            val grant = obj["grant"] as? JsonObject ?: return null
            val viaRaw = obj["via"] as? JsonArray ?: return null
            val name = ws.str("name") ?: return null
            val kind = ws.str("kind")?.takeIf { it in setOf("vps", "mac", "server") } ?: return null
            val grantId = grant.str("id") ?: return null
            val secret = grant.str("secret") ?: return null
            val expiresAt = (grant["expiresAt"] as? JsonPrimitive)?.longOrNull ?: return null
            val issuedAt = (grant["issuedAt"] as? JsonPrimitive)?.longOrNull?.takeIf { it <= expiresAt }
            val via = transports(viaRaw)
            if (via.isEmpty()) return null
            val signIn = (obj["signIn"] as? JsonObject)?.let { cleanSignIn(it.str("code"), it.str("email"), it.str("service")) }
            return MobileLinkPayload(VERSION, PairWorkspace(name.take(80), ws.str("environmentId"), kind), PairGrant(grantId, secret, expiresAt, issuedAt), via, signIn)
        }

        /** Keeps only well-formed routes, drops duplicates, caps at 10 (shared/mobile-link.ts:175-202). */
        fun transports(list: JsonArray): List<Transport> {
            val out = mutableListOf<Transport>()
            val seen = mutableSetOf<String>()
            val companions = mutableListOf<Transport.Local>()
            for (item in list) {
                val one = item as? JsonObject ?: continue
                when (one.str("kind")) {
                    "https" -> {
                        val url = origin(one.str("url") ?: continue, allowHttp = false) ?: continue
                        if (!seen.add(url)) continue
                        out += Transport.Https(url, one.str("spki")?.takeIf { Regex("^[A-Za-z0-9+/]{43}=$").matches(it) })
                    }
                    "relay" -> {
                        val base = origin(one.str("base") ?: continue, allowHttp = true) ?: continue
                        val channel = one.str("channel")?.takeIf { RELAY_ID.matches(it) } ?: continue
                        val token = one.str("token")?.takeIf { B64URL.matches(it) && it.length <= 200 } ?: continue
                        val key = one.str("key")?.takeIf { B64URL.matches(it) && it.length == 43 } ?: continue
                        out += Transport.Relay(base, channel, token, key)
                    }
                    "companion" -> {
                        val net = one.str("net") ?: continue
                        val url = origin(one.str("url") ?: continue, allowHttp = true) ?: continue
                        val host = url.toHttpUrlOrNull()?.host ?: continue
                        val ok = when (net) {
                            "hosted" -> url.startsWith("https://")
                            "tailnet" -> host.endsWith(".ts.net")
                            "lan", "bonjour" -> true
                            else -> false
                        }
                        if (ok) companions += Transport.Local(url, net, (one["priority"] as? JsonPrimitive)?.intOrNull ?: 0)
                    }
                }
            }
            for (c in companions.sortedByDescending { it.priority }) if (seen.add(c.url)) out += c
            return out.take(10)
        }

        /** `scheme://host[:port]` of a bare origin, or null. Plain http only where [Cleartext] allows it. */
        fun origin(value: String, allowHttp: Boolean = true): String? {
            if (value.length > 2048) return null
            val url = value.toHttpUrlOrNull() ?: return null
            if (!url.isHttps && (!allowHttp || !Cleartext.allowed(url.host))) return null
            if (url.username.isNotEmpty() || url.password.isNotEmpty() || url.encodedPath != "/" || url.encodedQuery != null || url.encodedFragment != null) return null
            val defaultPort = if (url.isHttps) 443 else 80
            val host = if (url.host.contains(':')) "[${url.host}]" else url.host
            return "${url.scheme}://$host" + if (url.port == defaultPort) "" else ":${url.port}"
        }

        private fun cleanSignIn(code: String?, email: String?, service: String?): PairSignIn? {
            val c = code?.replace(Regex("[^a-zA-Z]"), "")?.uppercase() ?: return null
            val e = email?.trim() ?: return null
            if (!LETTERS8.matches(c) || e.length > 254 || !EMAIL.matches(e)) return null
            return PairSignIn(c, e, service?.takeIf { it == "production" || it == "preview" })
        }

        private fun query(q: String): Map<String, String> = q.split('&').filter { it.isNotEmpty() }.associate { part ->
            val k = part.substringBefore('=')
            val v = part.substringAfter('=', "")
            dec(k) to dec(v)
        }

        private fun dec(s: String) = runCatching { URLDecoder.decode(s, "UTF-8") }.getOrDefault(s)
        private fun JsonObject.str(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
    }
}
