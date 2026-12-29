package bot.dusk.core.chat

import bot.dusk.core.model.WireMessage
import kotlinx.serialization.json.JsonElement
import java.net.URI

/**
 * A step only the person can take: a secret to type, a site to sign in to, an app to connect. The same cards, words
 * included, as the iPhone app's (DuskKit WaitCard.swift), itself a port of the web chat's SecretRequestCard.tsx,
 * SignInRequestCard.tsx and ConnectorCard.tsx.
 */
data class WaitCard(
    /** The row it is on, which is what its answers name. */
    val id: String,
    /** The room member that asks; null in a bot's own chat. */
    val askerId: String?,
    val step: Step,
    /** The quiet line it leaves once nobody has to do anything. */
    val ending: String?,
    /** Done, but the bot didn't go on: what went wrong, until it is tried again. */
    val stuck: String?,
) {
    val waiting: Boolean get() = ending == null

    sealed interface Step

    /** Where a secret goes, and so who gets to use it. */
    sealed interface Use {
        /** Kept behind the card: dusk bot's own tools, or the bot's commands. */
        data object Tools : Use
        data object Commands : Use
        data class Email(val address: String) : Use
        /** A site's login, typed in for the bot. */
        data object Login : Use
        /** A key of the place's own settings, at this path. */
        data class Setting(val path: List<String>) : Use
        data object OnePassword : Use
    }

    data class Secret(val label: String, val sentence: String, val placeholder: String, val help: String?, val use: Use, val requestKey: String) : Step {
        val isLogin: Boolean get() = use == Use.Login
        /** The person may keep it in the Vault, or have it used once. */
        val canBeKept: Boolean get() = use == Use.Tools || use == Use.Commands || use == Use.Login
        /** Changes the place's own settings, which not every phone may. */
        val needsAdmin: Boolean get() = use is Use.Setting || use == Use.OnePassword
        val note: String get() = when (use) {
            Use.Commands -> "Private. Your bot's commands can use it for 24 hours."
            Use.Login -> "Private. Filled in for you, never shown to your bot."
            else -> "Private. Your bot never sees it."
        }

        companion object {
            /** `credentialConfigPatch` (shared/credential-request.ts). */
            val SETTINGS: Map<String, List<String>> = mapOf(
                "xaiApiKey" to listOf("xai", "key"), "opencodeGoApiKey" to listOf("opencodeGo", "apiKey"), "ttsKey" to listOf("tts", "key"),
                "geminiTtsKey" to listOf("tts", "geminiKey"), "fishAudioKey" to listOf("tts", "fishKey"), "openaiImageApiKey" to listOf("imageGen", "key"),
                "composioApiKey" to listOf("composio", "apiKey"), "openaiApiKey" to listOf("openai", "key"), "anthropicApiKey" to listOf("anthropic", "key"),
                "openrouterApiKey" to listOf("openrouter", "key"), "mistralApiKey" to listOf("mistral", "key"), "cerebrasApiKey" to listOf("cerebras", "key"),
                "groqApiKey" to listOf("groq", "key"), "greenferenceApiKey" to listOf("greenference", "key"), "metaApiKey" to listOf("meta", "key"),
                "deepseekApiKey" to listOf("deepseek", "key"),
            )

            internal fun of(card: JsonElement): Secret? {
                val label = card["label"].words() ?: return null
                val target = card["target"].words() ?: return null
                var sentence = card["description"].words().orEmpty()
                val use = when (target) {
                    "customSecret" -> {
                        sentence = card["reason"].words() ?: sentence
                        when (card["delivery"].string()) {
                            "email" -> Use.Email(card["address"].words().orEmpty())
                            "login" -> Use.Login
                            "file" -> Use.Commands
                            else -> Use.Tools
                        }
                    }
                    "onePasswordToken" -> Use.OnePassword
                    else -> Use.Setting(SETTINGS[target] ?: return null)
                }
                return Secret(label, sentence, card["placeholder"].words().orEmpty(), card["helpUrl"].words()?.takeIf(::isPage), use, card["requestKey"].string().orEmpty())
            }
        }
    }

    data class SignIn(
        val site: String,
        val reason: String?,
        /** A "verify you are human" page rather than a login. */
        val isCheck: Boolean,
        /** The page is in the bot's own browser, which the phone can show and hand over. */
        val opensHere: Boolean,
        /** Where to do it. */
        val sentence: String,
    ) : Step {
        val title: String get() = if (isCheck) "Human check on $site" else "Sign in to $site"

        companion object {
            internal fun of(card: JsonElement, name: String): SignIn? {
                val site = card["site"].words() ?: return null
                val check = card["check"].truthy
                val place = card["place"].string()
                return SignIn(site, card["reason"].words(), check, opensHere = place == "browser", sentence = when (place) {
                    "browser" -> if (check) "$site wants a quick human check. Open the browser, clear it, then tap Done."
                    else "Open $name's browser, sign in there, then tap Done. $name never sees the password."
                    "vm", "cloud" -> "Open dusk bot on your computer, sign in on the desktop $name works on, then tap Done."
                    else -> "Sign in on the computer your bots run on, in the browser window $name is using, then tap Done."
                })
            }
        }
    }

    data class Connector(
        val label: String,
        val sentence: String,
        val state: State,
        /** A sign-in to an MCP server, which members may do; connecting an app is an admin's. */
        val isServer: Boolean,
        val error: String?,
    ) : Step {
        enum class State { Required, Authorizing, Connected, Failed }

        val title: String get() = if (isServer) "Sign in to $label" else "Connect $label"

        companion object {
            internal fun of(card: JsonElement): Connector? {
                val label = card["label"].words() ?: card["slug"].words() ?: return null
                val state = State.entries.firstOrNull { it.name.equals(card["status"].string(), ignoreCase = true) } ?: State.Required
                return Connector(label, isServer = card["source"].string() == "mcp", state = state, error = card["error"].words(), sentence = when (state) {
                    State.Authorizing -> "Waiting for sign-in…"
                    State.Connected -> "Connected. Continue the paused task when you're ready."
                    else -> card["description"].words() ?: "Your bot needs $label to go on."
                })
            }
        }
    }

    companion object {
        private const val STUCK = "Your bot didn't go on after this. Try again."

        /** Null for any other row, for a card this app doesn't know, and for a connection card put away, which leaves no trace. */
        fun of(message: WireMessage, botName: String): WaitCard? {
            val (step, end) = when (message.kind) {
                "secret" -> message.secret?.let { card -> Secret.of(card)?.let { it to secretEnding(card, it) } }
                "signin" -> message.signIn?.let { card ->
                    SignIn.of(card, message.from?.name ?: botName.ifEmpty { "Your bot" })?.let { it to signInEnding(card, it) }
                }
                "connector" -> message.connector?.takeUnless { it["dismissed"].truthy || it["superseded"].truthy }?.let { card ->
                    Connector.of(card)?.let { it to (connectorEnding(card, it) to null) }
                }
                else -> null
            } ?: return null
            return WaitCard(message.id, message.from?.botId, step, end.first, end.second)
        }

        /** Security: only an https page without a name or password in its address is ever opened. */
        internal fun isPage(url: String): Boolean = try {
            val at = URI(url)
            at.scheme.equals("https", ignoreCase = true) && !at.host.isNullOrEmpty() && at.userInfo == null
        } catch (_: java.net.URISyntaxException) { false }

        private fun stuck(card: JsonElement) = STUCK.takeIf { !card["resumed"].truthy && !card["stopped"].truthy && card["error"].words() != null }

        private fun secretEnding(card: JsonElement, secret: Secret): Pair<String?, String?> {
            val provided = card["provided"].truthy
            val dismissed = card["dismissed"].truthy
            if (card["superseded"].truthy) return "Replaced by a newer request · ${secret.label}" to null
            if (provided == dismissed) return "Stopped · ${secret.label}".takeIf { card["stopped"].truthy } to null
            val line = if (dismissed) "Cancelled" else if (card["kept"].string() == "once") "Used once" else "Saved"
            return "$line · ${secret.label}" to stuck(card)
        }

        private fun signInEnding(card: JsonElement, signIn: SignIn): Pair<String?, String?> {
            val what = signIn.title
            if (card["answeredInChat"].truthy) return "You answered in the chat · $what" to null
            if (card["superseded"].truthy) return "Replaced by a newer request · $what" to null
            val done = card["done"].truthy
            if (!done && !card["cancelled"].truthy) return "Stopped · $what".takeIf { card["stopped"].truthy } to null
            val line = card["savedLogin"].words()?.let { "Login saved for $it" }
                ?: if (!done) "Skipped · $what" else if (signIn.isCheck) "$what cleared" else "Signed in to ${signIn.site}"
            return line to stuck(card)
        }

        private fun connectorEnding(card: JsonElement, connector: Connector): String? {
            val connected = connector.state == Connector.State.Connected
            return when {
                connected && (card["resumed"].truthy || card["stopped"].truthy) -> "Connected · ${connector.label}"
                !connected && card["stopped"].truthy -> "Stopped · ${connector.label}"
                else -> null
            }
        }
    }
}
