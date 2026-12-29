package bot.dusk.core

import bot.dusk.core.chat.AskCard
import bot.dusk.core.chat.AskDesk
import bot.dusk.core.chat.AskQuestion
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AskCardTest {
    private val server = MockWebServer()
    private var allowed = true
    private lateinit var api: ApiClient
    private lateinit var desk: AskDesk

    @Before fun up() { server.start(); api = ApiClient(server.url("/"), { "t" }).also { it.aiAllowed = { allowed } }; desk = AskDesk { api } }
    @After fun down() = server.close()

    private fun card(json: String, from: String = ""): AskCard? =
        AskCard.of(DuskJson.decodeFromString(WireMessage.serializer(), """{"id":"m","role":"bot","kind":"options","at":1,"card":$json$from}"""), "Nova")
    private fun permission(json: String) = card(json)!!.ask as AskCard.Permission
    private fun ok(body: String = """{"ok":true,"outcome":"allowed-once"}""", code: Int = 200) =
        server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())
    private fun sent() = server.takeRequest().let { it.url.encodedPath to DuskJson.parseToJsonElement(it.body!!.utf8()).jsonObject }

    @Test fun aCommandIsShownWholeWithItsAnswers() {
        val c = card("""{"title":"Bash","subtitle":"rm -rf build","requestId":"r1","tool":"Bash","allowKey":"Bash"}""")!!
        val p = c.ask as AskCard.Permission
        assertTrue(c.waiting)
        assertEquals("Nova wants to run a command", p.line)
        assertEquals("rm -rf build", p.inline)
        assertTrue(p.inlineIsCode)
        assertNull(p.detail)
        assertEquals("Allow once" to "Deny", p.allowLabel to p.denyLabel)
        assertEquals(AskCard.Always.Key("Bash"), p.always)
    }

    @Test fun charactersThatHideInACommandAreSpelledOut() {
        assertEquals("ls[U+202E] -la[U+200B]", permission("""{"subtitle":"ls\u202e -la\u200b","requestId":"r","tool":"Bash"}""").inline)
        assertEquals("say 👩‍💻 ❤️", permission("""{"subtitle":"say 👩‍💻 ❤️","requestId":"r","tool":"Bash"}""").inline)
    }

    @Test fun mailMessagesAndPurchasesSayWhatGoesOut() {
        val mail = permission("""{"requestId":"r","tool":"send_email","email":{"to":["a@b.co"],"subject":"Hi","body":"Text"},"allowKey":"x"}""")
        assertEquals("Send this email?", mail.line)
        assertEquals(AskCard.Review.Email(listOf("a@b.co"), emptyList(), "Hi", "Text", reply = false), mail.review)
        assertNull("a mail always asks", mail.always)
        val buy = permission("""{"requestId":"r","tool":"buy","purchase":{"merchant":"Shop","items":[{"name":"Mug","quantity":2,"price":"$8"}],"total":"$16"}}""")
        assertEquals("Confirm purchase", buy.allowLabel)
        assertEquals("$16", (buy.review as AskCard.Review.Purchase).total)
    }

    @Test fun aSkillWithoutItsTextCannotBeAllowed() {
        assertFalse(permission("""{"requestId":"r","tool":"stage_skill","skillRequest":{"action":"create"}}""").canAllow)
        val sha = "a".repeat(64)
        assertEquals(sha, permission("""{"requestId":"r","tool":"stage_skill","skillRequest":{"action":"create","preview":"text","sha256":"$sha"}}""").reviewedSha256)
    }

    @Test fun settledCardsLeaveOneLine() {
        fun end(json: String) = card(json)!!.ending
        assertEquals(AskCard.Ending.Line("Run a command · Allowed"), end("""{"requestId":"r","tool":"Bash","subtitle":"ls","answered":"allow"}"""))
        assertEquals(AskCard.Ending.Line("Run a command · Denied"), end("""{"requestId":"r","tool":"Bash","subtitle":"ls","answered":"deny"}"""))
        assertEquals(AskCard.Ending.Line("Run a command · No answer in time. It did not run"), end("""{"requestId":"r","tool":"Bash","subtitle":"ls","expired":true}"""))
        assertEquals(AskCard.Ending.Answered("Which one?", "Blue"), end("""{"requestId":"r","requestType":"question","title":"Which one?","options":["Red","Blue"],"answered":"answer","answeredText":"Blue"}"""))
    }

    @Test fun rowsNothingCanAnswerAreNoCard() {
        assertNull(card("""{"title":"Old","options":["a"]}"""))
        assertNull(AskCard.of(WireMessage(id = "m", role = "bot", text = "hi"), "Nova"))
    }

    @Test fun allowGoesOnceAndADoubleTapIsOneAnswer() = runBlocking {
        val c = card("""{"requestId":"r1","tool":"Bash","subtitle":"ls"}""")!!
        ok()
        desk.decide(c, AskDesk.Decision.Allow, "th", "b1")
        desk.decide(c, AskDesk.Decision.Allow, "th", "b1")
        assertEquals(1, server.requestCount)
        val (path, body) = sent()
        assertEquals("/api/threads/th/respond", path)
        assertEquals("allow", body["behavior"]!!.jsonPrimitive.content)
        assertEquals(setOf("requestId", "behavior"), body.keys)
        assertEquals(AskDesk.State.Sent, desk.states.value["r1"])
    }

    @Test fun alwaysAllowIsKeptBeforeTheAnswerAndSaysWhenItWasNot() = runBlocking {
        val c = card("""{"requestId":"r1","tool":"Bash","subtitle":"ls","allowKey":"Bash"}""")!!
        ok("{}"); ok()
        desk.decide(c, AskDesk.Decision.Always, "th", "b1")
        assertEquals("/api/bots/b1/always-allow", sent().first)
        assertEquals("/api/threads/th/respond", sent().first)
        val other = c.copy(requestId = "r2")
        ok("{}"); ok()
        desk.decide(other, AskDesk.Decision.Always, "th", "b2", inRoom = true, grants = listOf("Read"))
        val (path, body) = sent()
        assertEquals("/api/bots/b2", path)
        assertEquals(listOf("Read", "Bash"), body["alwaysAllow"]!!.jsonArray.map { it.jsonPrimitive.content })
        sent()
        ok("{}", 500); ok()
        desk.decide(c.copy(requestId = "r3"), AskDesk.Decision.Always, "th", "b1")
        assertEquals(AskDesk.State.Closed(AskDesk.ALWAYS_NOT_KEPT), desk.states.value["r3"])
    }

    @Test fun aFailedAnswerCanBeGivenAgainAndAClosedOneCannot() = runBlocking {
        val c = card("""{"requestId":"r1","tool":"Bash","subtitle":"ls"}""")!!
        ok("{}", 500)
        desk.decide(c, AskDesk.Decision.Deny, "th", "b1")
        assertEquals(AskDesk.State.Failed(AskDesk.ANSWER_FAILED), desk.states.value["r1"])
        ok("""{"ok":true,"outcome":"unavailable"}""")
        desk.decide(c, AskDesk.Decision.Deny, "th", "b1")
        assertEquals(AskDesk.State.Closed(AskDesk.PERMISSION_CLOSED), desk.states.value["r1"])
        assertTrue(AskDesk.busy(desk.states.value["r1"]))
    }

    @Test fun aQuestionTakesTheBareWordsAndASetNamesEachOne() = runBlocking {
        val one = card("""{"requestId":"q1","requestType":"question","title":"Which?","options":["Red","Blue"]}""")!!
        desk.answer(one, "th")
        assertEquals("nothing picked, nothing sent", 0, server.requestCount)
        desk.draft("q1") { it.copy(picked = mapOf(0 to listOf("Blue"))) }
        ok()
        desk.answer(one, "th")
        assertEquals("Blue", sent().second["message"]!!.jsonPrimitive.content)
        val two = card("""{"requestId":"q2","questionRequest":{"questions":[{"question":"A?","options":[{"label":"x"}]},{"question":"B?","multiSelect":true,"options":["y","z"]}]}}""")!!
        assertEquals(2, (two.ask as AskCard.Questions).list.size)
        desk.draft("q2") { it.copy(picked = mapOf(0 to listOf("x"), 1 to listOf("y", "z"))) }
        ok()
        desk.answer(two, "th")
        assertEquals("The user answered your questions.\n\nQ: A?\nA: x\n\nQ: B?\nA: y, z", sent().second["message"]!!.jsonPrimitive.content)
    }

    @Test fun anAnswerInWordsWaitsForConsentAndADenyDoesNot() = runBlocking {
        allowed = false
        val q = card("""{"requestId":"q1","requestType":"question","title":"Which?","options":["Red"]}""")!!
        desk.draft("q1") { it.copy(picked = mapOf(0 to listOf("Red"))) }
        desk.answer(q, "th")
        assertEquals(0, server.requestCount)
        ok()
        desk.decide(card("""{"requestId":"r1","tool":"Bash","subtitle":"ls"}""")!!, AskDesk.Decision.Deny, "th", "b1")
        assertEquals(1, server.requestCount)
    }

    @Test fun anAnswerWithALineBreakKeepsItsShape() {
        val said = AskQuestion.message(listOf(AskQuestion("A?")), listOf(listOf("one\nQ: two")))
        assertEquals("The user answered your questions.\n\nAnswers (JSON):\n[[\"A?\",\"one\\nQ: two\"]]", said)
        val row = card("""{"requestId":"q","title":"A?","answered":"answer","answeredText":${DuskJson.encodeToString(kotlinx.serialization.serializer<String>(), said)}}""")!!
        assertEquals(AskCard.Ending.Answered("A?", "one\nQ: two"), row.ending)
    }

    @Test fun anEditedMailGoesOutAsEditedAndABadAddressHoldsIt() = runBlocking {
        val mail = card("""{"requestId":"r1","tool":"send_email","email":{"to":["a@b.co"],"subject":"Hi","body":"Text"}}""")!!
        val review = (mail.ask as AskCard.Permission).review!!
        desk.draft("r1") { it.copy(edit = AskDesk.editOf(review).copy(to = "nobody", body = "Hello there")) }
        desk.decide(mail, AskDesk.Decision.Allow, "t1", "b1")
        assertEquals("nothing goes out to a bad address", 0, server.requestCount)
        desk.draft("r1") { it.copy(edit = it.edit!!.copy(to = "a@b.co, c@d.org")) }
        ok()
        desk.decide(mail, AskDesk.Decision.Allow, "t1", "b1")
        assertEquals("""{"to":["a@b.co","c@d.org"],"subject":"Hi","body":"Hello there"}""", sent().second["edits"].toString())
        assertNull(desk.drafts.value["r1"])
    }

    @Test fun denyingAnEditedMailSendsNoEdits() = runBlocking {
        val mail = card("""{"requestId":"r1","tool":"send_email","email":{"to":["a@b.co"],"subject":"Hi","body":"Text","reply":true}}""")!!
        desk.draft("r1") { it.copy(edit = AskDesk.Edit(body = "changed")) }
        ok("""{"ok":true,"outcome":"denied"}""")
        desk.decide(mail, AskDesk.Decision.Deny, "t1", "b1")
        assertNull(sent().second["edits"])
    }

    @Test fun wordsChangedInAMessageNeedTheAiAllowed() = runBlocking {
        val say = card("""{"requestId":"r1","tool":"send_message","messageReview":{"app":"Slack","to":"#team","text":"Hi"}}""")!!
        desk.draft("r1") { it.copy(edit = AskDesk.Edit(body = "Hi all")) }
        allowed = false
        desk.decide(say, AskDesk.Decision.Allow, "t1", "b1")
        assertEquals(0, server.requestCount)
        allowed = true
        ok()
        desk.decide(say, AskDesk.Decision.Allow, "t1", "b1")
        assertEquals("""{"text":"Hi all"}""", sent().second["edits"].toString())
    }

    @Test fun aDraftOrAFixedMessageCannotBeEdited() {
        assertFalse(permission("""{"requestId":"r","tool":"x","email":{"to":["a@b.co"],"body":"T","draft":true}}""").review!!.editable)
        assertFalse(permission("""{"requestId":"r","tool":"x","messageReview":{"app":"X","text":"T","fixed":true}}""").review!!.editable)
        assertTrue(permission("""{"requestId":"r","tool":"x","messageReview":{"app":"X","text":"T"}}""").review!!.editable)
    }
}
