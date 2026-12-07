package bot.dusk.core.screens

import org.junit.Assert.assertEquals
import org.junit.Test

class TypingDiffTest {
    @Test fun appends() = assertEquals(TypingDiff(0, "lo"), TypingDiff.of("hel", "hello"))
    @Test fun deletes() = assertEquals(TypingDiff(2, ""), TypingDiff.of("hello", "hel"))
    @Test fun rewritesACorrectedWord() = assertEquals(TypingDiff(2, "he "), TypingDiff.of("teh", "the "))
    @Test fun fromNothing() = assertEquals(TypingDiff(0, "Ada Lovelace"), TypingDiff.of("", "Ada Lovelace"))
}
