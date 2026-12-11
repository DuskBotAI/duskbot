package bot.dusk.mobile.ui.home

/** Plain rules behind reordering chats on Home and handing a chat to the desktop app. */
object HomeReorder {
    /** [list] with the item at [from] moved to [to]; out of range leaves it as it was. */
    fun <T> move(list: List<T>, from: Int, to: Int): List<T> {
        if (from !in list.indices || to !in list.indices || from == to) return list
        return list.toMutableList().apply { add(to, removeAt(from)) }
    }

    /**
     * The whole fleet's order after one group (a folder, or the chats in no folder) was put in [group]'s order: the
     * group's bots take the same places in [all] they held before, in their new order; every other bot stays put.
     */
    fun fleetOrder(all: List<String>, group: List<String>): List<String> {
        val members = group.toSet()
        if (members.size != group.size) return all
        val next = group.filter { it in all }.iterator()
        return all.map { id -> if (id in members && next.hasNext()) next.next() else id }
    }

    /**
     * What a drop of [group] sends: its bots that [all] still has, in the new order, or null when there is nothing to
     * save (a repeated id, fewer than two bots, or the order it already has).
     */
    fun groupOrder(all: List<String>, group: List<String>): List<String>? {
        if (group.toSet().size != group.size) return null
        val known = group.filter { it in all }
        if (known.size < 2 || fleetOrder(all, known) == all) return null
        return known
    }

    /** A thread the desktop app opens (electron/chat-link.mjs): the bot's, or a room's with no bot. */
    fun desktopLink(threadId: String, botId: String?): String =
        "duskbot://thread/" + uriComponent(threadId) + (botId?.let { "?bot=" + uriComponent(it) } ?: "")

    /** encodeURIComponent: everything but letters, digits and - _ . ! ~ * ' ( ) as UTF-8 percent escapes. */
    fun uriComponent(value: String): String = buildString {
        for (b in value.toByteArray(Charsets.UTF_8)) {
            val c = b.toInt() and 0xff
            val ch = c.toChar()
            if (c < 0x80 && (ch.isLetterOrDigit() || ch in "-_.!~*'()")) append(ch)
            else append('%').append(HEX[c shr 4]).append(HEX[c and 0xf])
        }
    }

    private const val HEX = "0123456789ABCDEF"
}
