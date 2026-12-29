package bot.dusk.core.net

/**
 * Nothing the person types, says or attaches reaches an AI before they allowed it ("Before you chat"). Every request of a
 * place's session passes here on its way out, whichever screen, worker or queue it came from (iOS: DuskKit AIGate.swift).
 */
object AiGate {
    /** The routes that carry the person's words, voice or files to an AI, ids written as `:id`. */
    private val ROUTES = setOf(
        "POST /api/bots/:id/messages",
        "POST /api/bots/:id/messages/:id/edit",
        "POST /api/groups/:id/messages",
        "POST /api/attachments",
        "POST /api/files",
        "POST /api/voice/local/transcribe",
        "POST /api/tts/transcribe",
    )
    private val OWNERS = setOf("bots", "groups", "threads", "messages")

    /** An answer to a card is guarded where it is made ([bot.dusk.core.chat.ChatRepository.respond]): only one with words goes to an AI. */
    fun guards(method: String, path: String): Boolean = route(method, path) in ROUTES

    /** `POST /api/bots/b1/messages/m1/edit` as `POST /api/bots/:id/messages/:id/edit`. */
    internal fun route(method: String, path: String): String {
        val parts = path.split('/')
        return "${method.uppercase()} " + parts.mapIndexed { i, part -> if (i > 0 && parts[i - 1] in OWNERS) ":id" else part }.joinToString("/")
    }
}
