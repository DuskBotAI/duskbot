package bot.dusk.core

import bot.dusk.core.data.LANGUAGES
import bot.dusk.core.data.effectiveLanguage
import bot.dusk.core.data.languageLabel
import bot.dusk.core.data.languageTag
import bot.dusk.core.data.serverLanguage
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LanguagesTest {
    @Test fun systemComesFirstThenTheShippedPacks() {
        assertEquals("", LANGUAGES.first().code)
        assertEquals("System", LANGUAGES.first().label)
        assertEquals(
            listOf("", "en", "de", "es", "fr", "hi", "ja", "pt-br", "zh", "zh-tw", "uk", "vi", "tr", "pl", "ru", "it", "ko"),
            LANGUAGES.map { it.code },
        )
        assertEquals(LANGUAGES.size, LANGUAGES.map { it.code }.toSet().size)
    }

    @Test fun thePhonesChoiceWinsThenThePlaceThenSystem() {
        assertEquals("de", effectiveLanguage("de", "fr"))
        assertEquals("", effectiveLanguage("", "fr"))
        assertEquals("fr", effectiveLanguage(null, "fr"))
        assertEquals("", effectiveLanguage(null, null))
    }

    @Test fun readsThePlacesLanguageFromConfig() {
        assertEquals("ja", serverLanguage(JsonObject(mapOf("language" to JsonPrimitive("ja")))))
        assertNull(serverLanguage(JsonObject(mapOf("language" to JsonPrimitive(3)))))
        assertNull(serverLanguage(JsonObject(emptyMap())))
        assertNull(serverLanguage(null))
    }

    @Test fun labelsNameEachLanguageInItself() {
        assertEquals("Deutsch", languageLabel("de"))
        assertEquals("Português (Brasil)", languageLabel("pt-br"))
        assertEquals("System", languageLabel(""))
        assertEquals("System", languageLabel("xx"))
    }

    @Test fun eachChoiceHasALocaleTagAndSystemHasNone() {
        assertNull(languageTag(""))
        assertNull(languageTag("xx"))
        assertEquals("de", languageTag("de"))
        assertEquals("pt-BR", languageTag("pt-br"))
        assertEquals("zh-TW", languageTag("zh-tw"))
        LANGUAGES.drop(1).forEach { assertEquals(it.code, languageTag(it.code)!!.lowercase()) }
    }
}
