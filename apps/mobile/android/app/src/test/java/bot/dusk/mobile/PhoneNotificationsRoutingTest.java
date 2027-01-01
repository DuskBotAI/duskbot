package bot.dusk.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class PhoneNotificationsRoutingTest {

    @Test
    public void separatesBotsRoomsAndApprovalsIntoDistinctGroups() {
        String botA = PhoneNotifications.groupFor("done", "bot-a", "", "t1");
        String botB = PhoneNotifications.groupFor("done", "bot-b", "", "t2");
        String room = PhoneNotifications.groupFor("mention", "bot-a", "room-1", "t3");
        String approval = PhoneNotifications.groupFor("approval", "bot-a", "", "t1");

        assertNotEquals(botA, botB);
        assertEquals("dusk.bot.bot-a", botA);
        assertEquals("dusk.bot.bot-b", botB);
        assertEquals("dusk.room.room-1", room);
        assertEquals(PhoneNotifications.GROUP_APPROVALS, approval);
    }

    @Test
    public void usesStableConversationShortcutIdsPerBotOrRoom() {
        assertEquals("bot:bot-a", PhoneNotifications.shortcutIdFor("bot-a", "", "t1"));
        assertEquals("room:room-1", PhoneNotifications.shortcutIdFor("bot-a", "room-1", "t3"));
        assertEquals("chat:t9", PhoneNotifications.shortcutIdFor("", "", "t9"));
    }

    @Test
    public void selectsInlineActionCategoriesMatchingSharedPhoneActivityContract() {
        assertEquals(PhoneNotifications.CATEGORY_APPROVAL, PhoneNotifications.actionCategoryFor("approval", "req-1", ""));
        assertNull(PhoneNotifications.actionCategoryFor("approval", "", ""));
        assertEquals(PhoneNotifications.CATEGORY_QUESTION, PhoneNotifications.actionCategoryFor("question", "req-2", ""));
        assertEquals(PhoneNotifications.CATEGORY_MESSAGE, PhoneNotifications.actionCategoryFor("done", "", ""));
        assertEquals(PhoneNotifications.CATEGORY_MESSAGE, PhoneNotifications.actionCategoryFor("wait", "", ""));
        assertNull(PhoneNotifications.actionCategoryFor("mention", "", "room-1"));
        assertNull(PhoneNotifications.actionCategoryFor("routine-failed", "", ""));
    }

    @Test
    public void aButtonPressWithoutThisInstallsKeyOnlyOpensTheChat() {
        assertEquals("dusk.approve", PhoneNotifications.trustedAction("dusk.approve", "key", "key"));
        assertEquals("tap", PhoneNotifications.trustedAction("dusk.approve", null, "key"));
        assertEquals("tap", PhoneNotifications.trustedAction("dusk.reply", "other", "key"));
        assertEquals("tap", PhoneNotifications.trustedAction("dusk.reply", "", ""));
        assertEquals("tap", PhoneNotifications.trustedAction(null, "key", "key"));
    }
}
