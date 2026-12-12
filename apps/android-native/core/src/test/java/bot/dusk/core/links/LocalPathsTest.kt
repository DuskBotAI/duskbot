package bot.dusk.core.links

import bot.dusk.core.links.LocalPaths.ImageSource
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LocalPathsTest {
    @Test fun placePathsAlwaysOpen() {
        assertTrue(LocalPaths.attachmentAllowed("/Users/me/report.pdf", ownPendingSend = false))
        assertTrue(LocalPaths.attachmentAllowed("C:\\Users\\me\\report.pdf", ownPendingSend = false))
        assertTrue(LocalPaths.attachmentAllowed("uploads/a.png", ownPendingSend = false))
    }

    @Test fun phonePathsOnlyOnThisPhonesPendingSend() {
        assertTrue(LocalPaths.attachmentAllowed("content://media/external/images/1", ownPendingSend = true))
        assertTrue(LocalPaths.attachmentAllowed("file:///data/user/0/bot.dusk.mobile/cache/x.jpg", ownPendingSend = true))
        assertFalse(LocalPaths.attachmentAllowed("content://bot.dusk.mobile.files/cache/secret", ownPendingSend = false))
        assertFalse(LocalPaths.attachmentAllowed("file:///data/data/bot.dusk.mobile/shared_prefs/x.xml", ownPendingSend = false))
        assertFalse(LocalPaths.attachmentAllowed("FILE:///etc/hosts", ownPendingSend = false))
    }

    @Test fun otherSchemesNeverOpen() {
        assertFalse(LocalPaths.attachmentAllowed("https://evil.example/x.png", ownPendingSend = true))
        assertFalse(LocalPaths.attachmentAllowed("javascript:alert(1)", ownPendingSend = true))
        assertFalse(LocalPaths.attachmentAllowed("  ", ownPendingSend = true))
    }

    @Test fun sharedInFiles() {
        val ours = setOf("bot.dusk.mobile.files")
        assertTrue(LocalPaths.sharedInAllowed("content", "com.google.android.apps.photos.contentprovider", ours))
        assertFalse(LocalPaths.sharedInAllowed("file", null, ours))
        assertFalse(LocalPaths.sharedInAllowed("content", "bot.dusk.mobile.files", ours))
        assertFalse(LocalPaths.sharedInAllowed("content", "BOT.DUSK.MOBILE.FILES", ours))
        assertFalse(LocalPaths.sharedInAllowed("content", "", ours))
        assertFalse(LocalPaths.sharedInAllowed(null, "x", ours))
    }

    @Test fun markdownImages() {
        assertEquals(ImageSource.Place("/api/attachments/a.png"), LocalPaths.imageSource("/api/attachments/a.png"))
        assertEquals(ImageSource.Remote("https://cdn.example/a.png"), LocalPaths.imageSource("https://cdn.example/a.png"))
        assertEquals(ImageSource.Blocked, LocalPaths.imageSource("//evil.example/a.png"))
        assertEquals(ImageSource.Blocked, LocalPaths.imageSource("/\\evil.example/a.png"))
        assertEquals(ImageSource.Blocked, LocalPaths.imageSource("file:///sdcard/a.png"))
        assertEquals(ImageSource.Blocked, LocalPaths.imageSource("content://bot.dusk.mobile.files/a"))
        assertEquals(ImageSource.Blocked, LocalPaths.imageSource("data:image/png;base64,AAAA"))
    }
}
