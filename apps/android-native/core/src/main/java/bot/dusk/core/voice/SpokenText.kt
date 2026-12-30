package bot.dusk.core.voice

/** Splits a streaming reply into sayable sentences: markdown marks, code and links are dropped or cut to their words. */
object SpokenText {
    private val fence = Regex("```[\\s\\S]*?(```|$)")
    private val image = Regex("!\\[[^\\]]*]\\([^)]*\\)")
    private val link = Regex("\\[([^\\]]+)]\\([^)]*\\)")
    private val code = Regex("`([^`]*)`")
    private val marks = Regex("(\\*\\*|__|\\*|_|~~)")
    private val leaders = Regex("(?m)^\\s{0,3}(#{1,6}\\s+|>\\s?|[-*+]\\s+|\\d+[.)]\\s+)")
    private val tableRule = Regex("(?m)^\\s*\\|?\\s*:?-{3,}:?\\s*(\\|\\s*:?-{3,}:?\\s*)*\\|?\\s*$")
    private val tags = Regex("<[^>]+>")

    fun plain(markdown: String): String = markdown
        .replace(fence, " ")
        .replace(image, "")
        .replace(link) { it.groupValues[1] }
        .replace(code) { it.groupValues[1] }
        .replace(marks, "")
        .replace(leaders, "")
        .replace(tableRule, "")
        .replace('|', ' ')
        .replace(tags, "")

    /** Complete sentences in [text] after [offset], and the offset after the last one. With [final], the rest counts too. */
    fun sentences(text: String, offset: Int, final: Boolean): Pair<List<String>, Int> {
        if (offset >= text.length) return emptyList<String>() to offset
        val out = ArrayList<String>()
        var start = offset
        var consumed = offset
        var i = offset
        while (i < text.length) {
            val ch = text[i]
            val next = i + 1
            val ends = ch == '\n' || ch in "。！？" || (ch in ".!?…:;" && next < text.length && text[next].isWhitespace())
            if (ends) {
                val piece = text.substring(start, next).trim()
                if (piece.length > 1) out += piece
                consumed = next
                start = next
            }
            i = next
        }
        if (final) {
            val piece = text.substring(start).trim()
            if (piece.isNotEmpty()) out += piece
            consumed = text.length
        }
        return out to consumed
    }

    /** Every sayable sentence of a finished markdown reply. */
    fun sentencesOf(markdown: String): List<String> = sentences(plain(markdown), 0, final = true).first
}
