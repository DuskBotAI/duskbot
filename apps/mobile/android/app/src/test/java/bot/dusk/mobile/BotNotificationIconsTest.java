package bot.dusk.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;

import java.util.HashSet;
import java.util.Set;
import org.junit.Test;

public class BotNotificationIconsTest {

    private static final String[] BODIES = {
        "kit", "pip", "hop", "bruin", "boo", "mochi", "loaf", "cheep", "ribbit", "goo",
        "puff", "sprout", "drip", "hearty", "starry", "hoot", "boxo", "egg", "wisp", "tofu",
    };

    @Test
    public void everyMascotBodyMapsToItsOwnStatusBarDrawable() {
        Set<Integer> seen = new HashSet<>();
        for (String body : BODIES) {
            int res = BotNotificationIcons.smallIconFor(body);
            assertNotEquals("body " + body + " should have its own drawable", R.drawable.ic_stat_duskbot, res);
            seen.add(res);
        }
        assertEquals(BODIES.length, seen.size());
    }

    @Test
    public void unknownOrMissingBodyFallsBackToDefaultIcon() {
        assertEquals(R.drawable.ic_stat_duskbot, BotNotificationIcons.smallIconFor(null));
        assertEquals(R.drawable.ic_stat_duskbot, BotNotificationIcons.smallIconFor(""));
        assertEquals(R.drawable.ic_stat_duskbot, BotNotificationIcons.smallIconFor("unknown"));
    }

    @Test
    public void parsesValidHexColorsAndRejectsInvalidOnes() {
        assertEquals(Integer.valueOf(0xFF286EF9), BotNotificationIcons.parseColor("#286ef9"));
        assertEquals(Integer.valueOf(0xFF10A760), BotNotificationIcons.parseColor("#10a760"));
        assertNull(BotNotificationIcons.parseColor(null));
        assertNull(BotNotificationIcons.parseColor(""));
        assertNull(BotNotificationIcons.parseColor("286ef9"));
        assertNull(BotNotificationIcons.parseColor("#zzzzzz"));
    }

    @Test
    public void roundTripsBotMetaEncoding() {
        BotNotificationIcons.Meta decoded = BotNotificationIcons.decode(BotNotificationIcons.encode(new BotNotificationIcons.Meta("boxo", "#286ef9")));
        assertEquals("boxo", decoded.body);
        assertEquals("#286ef9", decoded.color);
    }
}
