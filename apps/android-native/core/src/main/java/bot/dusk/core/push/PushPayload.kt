package bot.dusk.core.push

/**
 * A data-only dusk push (protocol 2.12, server/mobile/push.ts fcmMessage with `draws`): `kind` is `done`, `approval`,
 * `question`, `mention`, `read`, … and `read` means the thread was read elsewhere, so its notification goes.
 */
data class PushPayload(
    val kind: String,
    val botId: String,
    val threadId: String,
    val id: String,
    val botName: String?,
    val environmentId: String?,
    val groupId: String?,
    val requestId: String?,
    val sealed: String?,
    val badge: Int?,
) {
    val isRead: Boolean get() = kind == READ

    /** The deep link a tap opens (`duskbot://open`, protocol 1.3), on the place the push came from. */
    fun openLink(): String {
        val query = listOfNotNull(
            environmentId?.let { "env=$it" },
            (groupId ?: botId).takeIf { it.isNotEmpty() }?.let { if (groupId != null) "group=$it" else "bot=$it" },
            "thread=$threadId",
            id.takeIf { it.isNotEmpty() }?.let { "message=$it" },
        ).joinToString("&") { part -> part.substringBefore('=') + "=" + java.net.URLEncoder.encode(part.substringAfter('='), "UTF-8") }
        return "duskbot://open?$query"
    }

    companion object {
        const val READ = "read"
        private val ID = Regex("^[A-Za-z0-9_.:-]{1,200}$")

        /** Null for anything that is not a dusk push with a usable thread id. */
        fun parse(data: Map<String, String>): PushPayload? {
            if (data["dusk"] != "1") return null
            val threadId = data["threadId"]?.takeIf(ID::matches) ?: return null
            fun id(key: String) = data[key]?.takeIf(ID::matches)
            return PushPayload(
                kind = data["kind"]?.takeIf { it.isNotBlank() && it.length <= 40 } ?: "done",
                botId = id("botId").orEmpty(),
                threadId = threadId,
                id = id("id").orEmpty(),
                botName = data["botName"]?.trim()?.take(100)?.takeIf { it.isNotEmpty() },
                environmentId = id("environmentId"),
                groupId = id("groupId"),
                requestId = id("requestId"),
                sealed = data["sealed"]?.takeIf { it.isNotEmpty() && it.length <= 8192 },
                badge = data["badge"]?.toIntOrNull()?.takeIf { it >= 0 },
            )
        }
    }
}
