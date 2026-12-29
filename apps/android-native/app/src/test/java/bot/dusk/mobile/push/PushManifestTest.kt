package bot.dusk.mobile.push

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/** Another app must never be able to press a notification's Approve, Deny or Reply. */
class PushManifestTest {
    @Test fun nothingBehindANotificationKeyIsOpenToOtherApps() {
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(File("src/main/AndroidManifest.xml"))
        val open = listOf("receiver", "activity", "service").flatMap { tag ->
            val nodes = doc.getElementsByTagName(tag)
            (0 until nodes.length).map { nodes.item(it).attributes }
        }.filter { it.getNamedItem("android:name").nodeValue.startsWith(".push.") }
            .associate { it.getNamedItem("android:name").nodeValue to it.getNamedItem("android:exported").nodeValue }
        assertEquals(
            listOf(".push.DecideActivity", ".push.DecideReceiver", ".push.DuskMessagingService", ".push.OpenChatActivity", ".push.ReplyReceiver").associateWith { "false" },
            open.toSortedMap().toMap(),
        )
    }
}
