package bot.dusk.core.voice

/** One voice the phone's speech engine offers, reduced to what choosing needs. */
data class VoiceOption(
    val name: String,
    /** BCP 47 ("en-US", "es-ES"). */
    val language: String,
    /** android.speech.tts.Voice quality: 500 very high, 400 high, 300 normal, 200 low, 100 very low. */
    val quality: Int,
    /** Speaks only while online: never picked, a reply must not stall on a slow network. */
    val needsNetwork: Boolean = false,
    /** Listed but its data is not downloaded yet. */
    val notInstalled: Boolean = false,
)

/**
 * Picks the most natural voice the phone can speak offline: the reply's language is guessed from its words (script,
 * then common words for Latin-script languages), then the highest quality local voice of that language wins, the
 * engine's own pick for it breaks a tie, then the person's region.
 */
object BestVoice {
    const val QUALITY_HIGH = 400

    // the most frequent short words of each language; a reply uses several of them in any sentence
    private val commonWords: Map<String, Set<String>> = mapOf(
        "en" to setOf("the", "and", "is", "are", "you", "to", "of", "it", "that", "this", "with", "for", "have", "was", "i", "what", "not", "can", "your", "will"),
        "es" to setOf("el", "la", "los", "las", "es", "y", "de", "que", "en", "un", "una", "por", "para", "con", "no", "lo", "se", "su", "está", "pero", "muy", "también"),
        "fr" to setOf("le", "la", "les", "est", "et", "de", "des", "que", "un", "une", "pour", "avec", "pas", "je", "vous", "nous", "dans", "ce", "qui", "sur", "très", "à"),
        "de" to setOf("der", "die", "das", "und", "ist", "nicht", "ich", "sie", "es", "ein", "eine", "zu", "mit", "auf", "für", "den", "dem", "auch", "habe", "wir"),
        "it" to setOf("il", "lo", "la", "gli", "le", "è", "e", "di", "che", "un", "una", "per", "con", "non", "sono", "ho", "del", "della", "questo", "anche"),
        "pt" to setOf("o", "a", "os", "as", "é", "e", "de", "que", "um", "uma", "para", "com", "não", "do", "da", "em", "no", "na", "você", "também"),
        "nl" to setOf("de", "het", "een", "en", "is", "van", "dat", "niet", "ik", "je", "met", "voor", "op", "zijn", "ook", "maar", "wij", "heb"),
    )

    /**
     * The language [text] is written in as a voice language ("en", "es", "zh-CN"), or [hint] when the text is too
     * short or too mixed to tell.
     */
    fun language(text: String, hint: String? = null): String? {
        val letters = text.filter { it.isLetter() }
        if (letters.isEmpty()) return hint
        scriptLanguage(letters, text)?.let { return it }
        val words = text.lowercase().split(Regex("[^\\p{L}']+")).filter { it.isNotEmpty() }
        if (words.size < 3) return hint
        val scores = commonWords.mapValues { (_, set) -> words.count { it in set } }
        val sorted = scores.entries.sortedByDescending { it.value }
        val (best, top) = sorted[0].key to sorted[0].value
        val second = sorted.getOrNull(1)?.value ?: 0
        if (top < 2 || top == second) return hint
        return best
    }

    private fun scriptLanguage(letters: String, text: String): String? {
        var han = 0; var kana = 0; var hangul = 0; var cyrillic = 0; var arabic = 0; var devanagari = 0
        var greek = 0; var hebrew = 0; var thai = 0
        for (ch in letters) {
            when (Character.UnicodeScript.of(ch.code)) {
                Character.UnicodeScript.HAN -> han++
                Character.UnicodeScript.HIRAGANA, Character.UnicodeScript.KATAKANA -> kana++
                Character.UnicodeScript.HANGUL -> hangul++
                Character.UnicodeScript.CYRILLIC -> cyrillic++
                Character.UnicodeScript.ARABIC -> arabic++
                Character.UnicodeScript.DEVANAGARI -> devanagari++
                Character.UnicodeScript.GREEK -> greek++
                Character.UnicodeScript.HEBREW -> hebrew++
                Character.UnicodeScript.THAI -> thai++
                else -> {}
            }
        }
        val half = letters.length / 2
        return when {
            kana > 0 && kana + han > half -> "ja"
            hangul > half -> "ko"
            han > half -> if (traditional(text)) "zh-TW" else "zh-CN"
            cyrillic > half -> if (text.any { it in "іїєґІЇЄҐ" }) "uk" else "ru"
            arabic > half -> if (text.any { it in "پچژگ" }) "fa" else "ar"
            devanagari > half -> "hi"
            greek > half -> "el"
            hebrew > half -> "he"
            thai > half -> "th"
            else -> null
        }
    }

    // characters common in traditional writing that simplified writing replaces
    private fun traditional(text: String): Boolean {
        val traditional = "們這個來說時會對國學們為無麼當還經過樣於"
        val simplified = "们这个来说时会对国学们为无么当还经过样于"
        return text.count { it in traditional } > text.count { it in simplified }
    }

    private fun base(language: String) = language.substringBefore('-').substringBefore('_').lowercase().let {
        when (it) { "iw" -> "he"; "in" -> "id"; "nb", "nn" -> "no"; else -> it }
    }

    private fun region(language: String) = language.replace('_', '-').split('-').getOrNull(1)?.lowercase()

    /**
     * The best voice in [voices] for [language]. [preferred] is the voice the engine offers for that language by itself
     * (the person's pick in system settings); [region] is the person's region ("US"), used to keep their accent.
     */
    fun choose(language: String, voices: List<VoiceOption>, preferred: String? = null, region: String? = null): VoiceOption? {
        val want = base(language)
        val wantRegion = region(language) ?: region?.lowercase()
        val usable = voices.filter { !it.needsNetwork && !it.notInstalled && base(it.language) == want }
        val pool = if (want == "zh" && region(language) != null) usable.filter { region(it.language) == region(language) }.ifEmpty { usable } else usable
        return pool.sortedWith(
            compareByDescending<VoiceOption> { it.quality }
                .thenByDescending { it.name == preferred }
                .thenByDescending { wantRegion != null && region(it.language) == wantRegion }
                .thenBy { it.name },
        ).firstOrNull()
    }

    /** Whether the best local voice for [language] is below high quality, or there is none. */
    fun needsBetterVoice(language: String, voices: List<VoiceOption>): Boolean =
        (choose(language, voices)?.quality ?: 0) < QUALITY_HIGH
}
