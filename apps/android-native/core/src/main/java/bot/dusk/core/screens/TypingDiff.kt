package bot.dusk.core.screens

/**
 * What to send when the phone's field went from [sent] to [now]: backspaces for what changed at the end, then the new
 * text. A keyboard composing a word rewrites it as it goes, so the page follows the word instead of waiting for it.
 */
data class TypingDiff(val backspaces: Int, val insert: String) {
    companion object {
        fun of(sent: String, now: String): TypingDiff {
            var same = 0
            val limit = minOf(sent.length, now.length)
            while (same < limit && sent[same] == now[same]) same++
            return TypingDiff(sent.length - same, now.substring(same))
        }
    }
}
