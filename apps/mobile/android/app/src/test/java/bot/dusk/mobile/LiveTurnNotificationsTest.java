package bot.dusk.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

public class LiveTurnNotificationsTest {

    @Test
    public void manifestDeclaresPromotedNotificationsPermission() throws Exception {
        String manifest = new String(Files.readAllBytes(Paths.get("src/main/AndroidManifest.xml")), StandardCharsets.UTF_8);
        assertTrue(manifest.contains("android.permission.POST_PROMOTED_NOTIFICATIONS"));
    }

    @Test
    public void detectsActivityPushesOnlyWhenMarkerAndThreadIdPresent() {
        Map<String, String> valid = new HashMap<>();
        valid.put("dusk_activity", "1");
        valid.put("threadId", "t1");
        assertTrue(LiveTurnNotifications.isActivityPush(valid));

        Map<String, String> missingThread = Collections.singletonMap("dusk_activity", "1");
        assertFalse(LiveTurnNotifications.isActivityPush(missingThread));

        Map<String, String> regularMessage = new HashMap<>();
        regularMessage.put("dusk", "1");
        regularMessage.put("threadId", "t1");
        assertFalse(LiveTurnNotifications.isActivityPush(regularMessage));
    }

    @Test
    public void formatsShortAndLongPhaseAndStepLabelsMatchingIosWidget() {
        assertEquals("Thinking", LiveTurnNotifications.shortLabel("working", ""));
        assertEquals("Running", LiveTurnNotifications.shortLabel("working", "command"));
        assertEquals("Searching", LiveTurnNotifications.shortLabel("working", "web"));
        assertEquals("Reading", LiveTurnNotifications.shortLabel("working", "read"));
        assertEquals("Reading", LiveTurnNotifications.shortLabel("working", "fetch"));
        assertEquals("Writing", LiveTurnNotifications.shortLabel("working", "write"));
        assertEquals("Editing", LiveTurnNotifications.shortLabel("working", "edit"));
        assertEquals("Looking", LiveTurnNotifications.shortLabel("working", "search"));
        assertEquals("Working", LiveTurnNotifications.shortLabel("working", "tool"));
        assertEquals("Needs you", LiveTurnNotifications.shortLabel("needs-you", "command"));
        assertEquals("Done", LiveTurnNotifications.shortLabel("done", ""));
        assertEquals("Stopped", LiveTurnNotifications.shortLabel("stopped", ""));

        assertEquals("Running a command", LiveTurnNotifications.longLabel("working", "command", ""));
        assertEquals("Reading a page", LiveTurnNotifications.longLabel("working", "fetch", ""));
        assertEquals("Wants your approval", LiveTurnNotifications.longLabel("needs-you", "", "approve"));
        assertEquals("Has a question for you", LiveTurnNotifications.longLabel("needs-you", "", "answer"));
        assertEquals("Done", LiveTurnNotifications.longLabel("done", "", ""));
        assertEquals("Didn't finish", LiveTurnNotifications.longLabel("stopped", "", ""));
    }

    @Test
    public void formatsStepCountsAndIdsCleanly() {
        assertNull(LiveTurnNotifications.stepLine(0));
        assertEquals("1 step", LiveTurnNotifications.stepLine(1));
        assertEquals("4 steps", LiveTurnNotifications.stepLine(4));
        assertEquals("t-42", LiveTurnNotifications.threadIdOf(LiveTurnNotifications.idFor("t-42")));
    }
}
