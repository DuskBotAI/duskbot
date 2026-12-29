package bot.dusk.core

import bot.dusk.core.cards.CardFormula
import bot.dusk.core.cards.CardPiece
import bot.dusk.core.cards.CardSum
import bot.dusk.core.cards.ChatCard
import bot.dusk.core.cards.ChatCard.Item
import bot.dusk.core.cards.ReplyPart
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The phone reads a card exactly as every other app does: the shared fixtures (shared/fixtures/chat-card-format.json). */
class ChatCardTest {
    private val cases = Json.parseToJsonElement(javaClass.classLoader!!.getResource("chat-card-format.json")!!.readText()).jsonArray.map { it.jsonObject }
    private fun JsonObject.words(key: String) = this[key]?.jsonPrimitive?.contentOrNull

    /** A card as cardData (shared/chat-card.ts) writes it. */
    private fun data(card: ChatCard): JsonObject {
        val values = card.values()
        fun sum(one: CardSum): JsonElement = when (one) {
            is CardSum.Num -> JsonPrimitive(one.value)
            is CardSum.Name -> buildJsonObject { put("name", one.key) }
            is CardSum.Op -> buildJsonArray { add(JsonPrimitive(one.operator)); one.parts.forEach { add(sum(it)) } }
        }
        fun side(one: ChatCard.Side) = buildJsonObject { put("name", one.name); put("score", one.score) }
        val items = card.items.map { item ->
            buildJsonObject {
                put("kind", item::class.simpleName!!.lowercase())
                when (item) {
                    is Item.Title -> put("text", item.text)
                    is Item.Section -> put("text", item.text)
                    is Item.Text -> put("text", item.text)
                    is Item.Button -> put("text", item.text)
                    is Item.Fact -> { put("label", item.label); put("value", item.value) }
                    is Item.Progress -> { put("label", item.label); put("value", item.value); put("ratio", item.ratio) }
                    is Item.Chart -> { put("label", item.label); put("points", JsonArray(item.points.map { p -> buildJsonObject { put("label", p.label); put("value", p.value); put("text", p.text) } })) }
                    is Item.Step -> { put("text", item.text); put("done", item.done) }
                    is Item.Table -> { put("rows", JsonArray(item.rows.map { row -> JsonArray(row.map(::JsonPrimitive)) })); put("head", item.head) }
                    is Item.Event -> { put("when", item.at); put("text", item.text) }
                    is Item.Day -> { put("label", item.label); put("value", item.value); put("text", item.text); item.low?.let { put("low", it) }; put("high", item.high); put("unit", item.unit) }
                    is Item.Score -> { put("label", item.label); put("sides", JsonArray(listOf(side(item.home), side(item.away)))) }
                    is Item.Slider -> {
                        put("key", item.key); put("label", item.label); put("min", item.min); put("max", item.max); put("step", item.step); put("start", item.start)
                        put("prefix", item.prefix); put("suffix", item.suffix); put("shown", item.shown())
                    }
                    is Item.Result -> {
                        put("key", item.key); put("label", item.label); if (item.working) put("working", true)
                        put("sum", sum(item.formula.sum)); put("prefix", item.prefix); put("unit", item.formula.unit); put("shown", card.shown(item, values))
                    }
                }
            }
        }
        return buildJsonObject { put("template", card.template.name.lowercase()); put("items", JsonArray(items)); put("constants", JsonObject(card.constants.mapValues { JsonPrimitive(it.value) })) }
    }

    /** 20 and 20.0 are one number. */
    private fun even(value: JsonElement): Any? = when (value) {
        is JsonNull -> null
        is JsonObject -> value.mapValues { even(it.value) }
        is JsonArray -> value.map(::even)
        is JsonPrimitive -> if (value.isString) value.content else value.booleanOrNull ?: value.doubleOrNull
    }

    @Test fun everyCaseReadsAsTheSharedFixturesSay() {
        assertTrue(cases.size > 25)
        for (case in cases) {
            val name = case.words("name")!!
            val reply = case.words("reply")
            if (reply != null) {
                val pieces = CardPiece.of(reply).map { piece ->
                    when (piece) { is CardPiece.Words -> mapOf("kind" to "markdown", "text" to piece.text); is CardPiece.Card -> mapOf("kind" to "card", "lines" to piece.body) }
                }
                assertEquals(name, even(case["blocks"]!!), pieces)
                continue
            }
            val open = case["open"] != null
            val piece = CardPiece.of("```${case.words("fence")}${if (open) " open" else ""}\n${case.words("lines")}\n```").single() as CardPiece.Card
            val card = ChatCard.read(piece.body, piece.open, piece.template)
            assertEquals(name, even(case["card"]!!), card?.let { even(data(it)) })
            card ?: continue
            assertEquals(name, case["plain"]!!.jsonArray.map { it.jsonPrimitive.content }, card.lines())
            case["move"]?.jsonObject?.let { move ->
                val values = card.values(move.mapValues { it.value.jsonPrimitive.content.toDouble() })
                assertEquals(name, even(case["moved"]!!), card.items.filterIsInstance<Item.Result>().associate { it.key to card.shown(it, values) })
            }
        }
    }

    @Test fun allTenKindsAreAmongThem() =
        assertEquals(ChatCard.Template.entries.map { it.name.lowercase() }.toSet(), cases.mapNotNull { (it["card"] as? JsonObject)?.words("template") }.toSet())

    @Test fun anyTextGivesACardOrNothingAndNeverThrows() {
        listOf(
            "", "```", "|", "| a |", "= = =", ": : :", "[", "[]()", "a = ((((((((((((((((((((((((((((1", "x = 1/0\ny = x*x", "٣: ٤", "Total: ٣٤", "\u0000", "a\u00a0:\u00a0b",
            "Bill: 1 to 2 to 3", "z = round(,)", "z = max()", "Mon: 1\nTue: ٢", "a|b\n|", "- [x]", "🗹 done", "%: %", "1e999: 1e999", "s = sqrt(-1)", "Q: ${"9".repeat(400)}",
        ).forEach { text ->
            ChatCard.read(text)?.lines()
            ChatCard.read(text, open = true)?.lines()
            CardPiece.of("```card\n$text\n```")
        }
    }

    @Test fun aNumberNobodyCanReckonShowsADash() {
        val card = ChatCard.read("Hours: 0 to 8, 0\nSpeed = 100 / Hours km/h")!!
        assertEquals("–", card.shown(card.items.filterIsInstance<Item.Result>().single()))
        assertNull(CardFormula.compile("java.lang.Runtime", emptyMap()))
        assertNotNull(CardFormula.compile("2 * (3 + 4)", emptyMap()))
    }

    @Test fun aReplyIsCutIntoItsWordsAndItsCards() {
        val parts = ReplyPart.of("Here:\n\n```card\nGate: B12\n```\n\nAnything else?")!!
        assertEquals(listOf("Words", "Drawn", "Words"), parts.map { it::class.simpleName })
        assertEquals("Anything else?", (parts[2] as ReplyPart.Words).markdown)
    }

    @Test fun aReplyWithNoCardToDrawStaysItsPlainText() {
        listOf(null, "", "Just words", "```js\nGate: 1\n```", "```card\nJust words here.\n```", "```card\n{\n \"a\": 1\n}\n```").forEach { assertNull(it, ReplyPart.of(it)) }
    }
}
