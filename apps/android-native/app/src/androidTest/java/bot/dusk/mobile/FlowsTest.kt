package bot.dusk.mobile

import android.content.Intent
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Key flows against the native-test fixture, paired through the debug extras:
 *   ./gradlew :app:connectedDebugAndroidTest \
 *     -Pandroid.testInstrumentationRunnerArguments.duskUrl=http://10.0.2.2:PORT \
 *     -Pandroid.testInstrumentationRunnerArguments.duskToken=$(node apps/native-test/fixture.mjs get android.token)
 * Needs the fixture's seeded chats (Nova, Tally, folders Work and Home). Without the arguments the tests are skipped.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class FlowsTest {
    @get:Rule val compose = createEmptyComposeRule()
    private var scenario: ActivityScenario<MainActivity>? = null

    @Before fun pair() {
        val args = InstrumentationRegistry.getArguments()
        val url = args.getString("duskUrl")
        val token = args.getString("duskToken")
        assumeTrue("pass duskUrl and duskToken to run against the fixture", url != null && token != null)
        val intent = Intent(ApplicationProvider.getApplicationContext(), MainActivity::class.java)
            .putExtra("duskUrl", url).putExtra("duskToken", token)
        scenario = ActivityScenario.launch(intent)
        // first run asks for AI consent over Home once; answer it so it never covers the list
        compose.waitUntil(LOAD_MS) {
            compose.onAllNodes(hasContentDescription("Nova", substring = true)).fetchSemanticsNodes().isNotEmpty() ||
                compose.onAllNodes(hasText("Allow")).fetchSemanticsNodes().isNotEmpty()
        }
        if (compose.onAllNodes(hasText("Allow")).fetchSemanticsNodes().isNotEmpty()) compose.onNode(hasText("Allow")).performClick()
        compose.waitUntilAtLeastOneExists(hasContentDescription("Nova", substring = true), LOAD_MS)
    }

    @After fun close() { scenario?.close() }

    @Test fun homeListsFoldersAndChats() {
        compose.waitUntilAtLeastOneExists(hasText("Work"), LOAD_MS)
        compose.waitUntilAtLeastOneExists(hasText("Home"), LOAD_MS)
        for (name in listOf("Nova", "Quill", "Rivet", "Tally", "Echo", "Basil")) {
            compose.waitUntilAtLeastOneExists(hasContentDescription(name, substring = true), LOAD_MS)
        }
    }

    @Test fun openChatSendAndReplyAppears() {
        compose.onNode(hasContentDescription("Nova", substring = true)).performClick()
        compose.waitUntilAtLeastOneExists(hasTestTag("transcript"), LOAD_MS)
        val text = "Flow test ${System.currentTimeMillis()}"
        compose.onNode(hasSetTextAction()).performTextInput(text)
        compose.onNodeWithContentDescription("Send message").performClick()
        compose.waitUntilAtLeastOneExists(hasText(text, substring = true), LOAD_MS)
        // the reply streams in (the streaming row), then settles into the transcript
        compose.waitUntilAtLeastOneExists(hasTestTag("streaming"), LOAD_MS)
        compose.waitUntilDoesNotExist(hasTestTag("streaming"), REPLY_MS)
        compose.waitUntilAtLeastOneExists(hasText(text, substring = true), LOAD_MS)
    }

    @Test fun settingsOpens() {
        compose.onNodeWithContentDescription("You and settings").performClick()
        compose.waitUntilAtLeastOneExists(hasText("Appearance"), LOAD_MS)
        compose.waitUntilAtLeastOneExists(hasText("This phone"), LOAD_MS)
    }

    @Test fun searchFilters() {
        compose.onNode(hasText("Search")).performClick()
        compose.waitUntilAtLeastOneExists(hasContentDescription("Search chats"), LOAD_MS)
        compose.onNodeWithContentDescription("Search chats").performTextInput("Tally")
        compose.waitUntilAtLeastOneExists(hasContentDescription("Tally", substring = true), LOAD_MS)
        compose.waitUntilDoesNotExist(hasContentDescription("Nova,", substring = true), LOAD_MS)
    }

    private companion object {
        const val LOAD_MS = 20_000L
        const val REPLY_MS = 30_000L
    }
}
