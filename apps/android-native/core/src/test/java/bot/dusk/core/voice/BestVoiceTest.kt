package bot.dusk.core.voice

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BestVoiceTest {
    @Test fun `a reply's language is read from its words`() {
        val cases = mapOf(
            "Sure, I moved the meeting to Thursday afternoon and told everyone it is done." to "en",
            "Claro, he movido la reunión al jueves por la tarde y se lo dije a todos." to "es",
            "Bien sûr, j'ai déplacé la réunion à jeudi et je vous ai prévenu." to "fr",
            "Klar, ich habe das Treffen auf Donnerstag verschoben und es ist nicht schlimm." to "de",
            "Certo, ho spostato la riunione a giovedì e non è un problema per il team." to "it",
            "Claro, eu mudei a reunião para quinta e não é um problema para você." to "pt",
            "好的，我已经把会议改到星期四下午，并通知了大家。" to "zh-CN",
            "好的，我們已經把會議改到星期四下午，這個時間對大家來說可以。" to "zh-TW",
            "はい、会議を木曜日の午後に移動して、皆さんに伝えました。" to "ja",
            "네, 회의를 목요일 오후로 옮기고 모두에게 알렸습니다." to "ko",
            "Конечно, я перенёс встречу на четверг и всем сообщил." to "ru",
            "मैंने मीटिंग को गुरुवार दोपहर में बदल दिया है।" to "hi",
        )
        for ((text, language) in cases) assertEquals(text, language, BestVoice.language(text))
    }

    @Test fun `a few words keep the reply's language`() {
        assertEquals("es", BestVoice.language("OK.", hint = "es"))
        assertEquals("es", BestVoice.language("Sí, claro.", hint = "es"))
        assertNull(BestVoice.language("Done!"))
    }

    @Test fun `a clear sentence wins over the hint`() {
        assertEquals("fr", BestVoice.language("Je pense que nous devons partir avec le train de demain matin.", hint = "en"))
    }

    private val voices = listOf(
        VoiceOption("en-us-x-sfg-local", "en-US", 300),
        VoiceOption("en-gb-x-gba-local", "en-GB", 400),
        VoiceOption("en-us-x-iom-local", "en-US", 400),
        VoiceOption("en-us-x-tpd-network", "en-US", 500, needsNetwork = true),
        VoiceOption("en-us-x-new-local", "en-US", 500, notInstalled = true),
        VoiceOption("es-es-x-eea-local", "es-ES", 300),
        VoiceOption("es-us-x-sfb-local", "es-US", 400),
        VoiceOption("cmn-cn-x-ccc-local", "zh-CN", 400),
        VoiceOption("cmn-tw-x-ctc-local", "zh-TW", 300),
    )

    @Test fun `higher quality local voices win`() {
        assertEquals("es-us-x-sfb-local", BestVoice.choose("es", voices)?.name)
    }

    @Test fun `network and missing voices are never picked`() {
        val name = BestVoice.choose("en", voices)?.name
        assertTrue(name, name?.endsWith("-local") == true && name != "en-us-x-new-local")
    }

    @Test fun `the person's region breaks a tie in quality`() {
        assertEquals("en-us-x-iom-local", BestVoice.choose("en", voices, region = "US")?.name)
        assertEquals("en-gb-x-gba-local", BestVoice.choose("en", voices, region = "GB")?.name)
        assertEquals("en-gb-x-gba-local", BestVoice.choose("en-GB", voices)?.name)
    }

    @Test fun `the engine's own pick wins a tie but never beats a better voice`() {
        assertEquals("en-gb-x-gba-local", BestVoice.choose("en", voices, preferred = "en-gb-x-gba-local", region = "US")?.name)
        assertEquals("en-us-x-iom-local", BestVoice.choose("en", voices, preferred = "en-us-x-sfg-local", region = "US")?.name)
    }

    @Test fun `Mandarin and Taiwanese Mandarin are different voices`() {
        assertEquals("cmn-cn-x-ccc-local", BestVoice.choose("zh-CN", voices)?.name)
        assertEquals("cmn-tw-x-ctc-local", BestVoice.choose("zh-TW", voices)?.name)
    }

    @Test fun `no voice for the language is null and asks for a better one`() {
        assertNull(BestVoice.choose("ko", voices))
        assertTrue(BestVoice.needsBetterVoice("ko", voices))
        assertTrue(BestVoice.needsBetterVoice("zh-TW", voices))
        assertFalse(BestVoice.needsBetterVoice("en", voices))
    }

    @Test fun `markdown is said as words`() {
        val plain = SpokenText.plain(
            """
            ## Plan
            - **Move** the [meeting](https://x.com/a) to `Thursday`.
            ```kotlin
            val x = 1
            ```
            > Note: ~~old~~ new.
            | a | b |
            |---|---|
            | 1 | 2 |
            """.trimIndent(),
        )
        for (gone in listOf("**", "https", "val x", "#", "`", "|", "---")) assertFalse(gone, plain.contains(gone))
        assertTrue(plain, plain.contains("Move the meeting to Thursday."))
        assertTrue(plain, plain.contains("Note: old new."))
    }

    @Test fun `a finished reply splits into sentences`() {
        assertEquals(listOf("Hi there.", "Done now!", "Next line"), SpokenText.sentencesOf("Hi there. **Done** now!\nNext line"))
        assertEquals(listOf("好的。", "我改好了！"), SpokenText.sentencesOf("好的。我改好了！"))
    }
}
